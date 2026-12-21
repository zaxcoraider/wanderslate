// Guardrail check on the LOCAL stack: the AI off switch and the shared monthly cap both pause AI calls.
// Creates one throwaway user, adds fake spend, checks, then removes the fake rows and puts the switch back.
// Run (with `aws amplifygen3 local run` going):
//   AMPLIFY_BACKEND_URL=<local endpoint from amplify.local.json> npx tsx --conditions=react-server scripts/check-limits.mts
import { randomBytes } from "node:crypto";
import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import { AI_MONTHLY_CAP_USD } from "@/server/config";
import { adminDb } from "@/server/db";
import { checkLimit, recordUsage } from "@/server/limits";

if (!/^http:\/\/(localhost|127\.0\.0\.1)/.test(process.env.AMPLIFY_BACKEND_URL ?? "")) throw new Error("local stack only");

const email = `check-limits-${Date.now()}@example.com`;
const created = await createServerAdmin({ baseUrl: `${process.env.AMPLIFY_BACKEND_URL}/auth` }).createUser({ email, password: randomBytes(24).toString("base64url"), name: "limits" });
if (created.error) throw new Error(`create user failed: ${created.error.code ?? created.error.message}`);
const { data: row } = await adminDb().from("user").select("id").eq("email", email).maybeSingle();
const userId = (created.data as { user?: { id?: string } } | null)?.user?.id ?? (row as { id: string } | null)?.id;
if (!userId) throw new Error("no id for the test user");
console.log("test user:", email);

const db = adminDb();
const results: [string, boolean][] = [];
const setSwitch = (on: boolean) => db.from("app_settings").update({ value: on }).eq("key", "ai_enabled");
const { data: before } = await db.from("app_settings").select("value").eq("key", "ai_enabled").single();

try {
  await setSwitch(true);
  results.push(["switch on, no spend → allowed", (await checkLimit(userId, "note")).ok]);

  await setSwitch(false);
  const off = await checkLimit(userId, "note");
  results.push(["switch off → paused", !off.ok && off.reason === "ai_paused"]);
  await setSwitch(true);

  const fake = await db.from("usage_events").insert({ user_id: userId, kind: "story", cost_estimate: AI_MONTHLY_CAP_USD + 0.01 }).select("id");
  if (fake.error) throw fake.error;
  const capped = await checkLimit(userId, "note");
  results.push([`spend over $${AI_MONTHLY_CAP_USD} → paused for every user`, !capped.ok && capped.reason === "monthly_cap"]);
  await db.from("usage_events").delete().eq("user_id", userId);

  results.push(["fake spend removed → allowed again", (await checkLimit(userId, "note")).ok]);

  // Simultaneous requests can't slip under the daily limit: 12 story requests at once (5 a day) → exactly 5.
  await db.from("usage_events").delete().eq("user_id", userId);
  const burst = await Promise.all(Array.from({ length: 12 }, () => checkLimit(userId, "story")));
  results.push(["12 simultaneous story requests → exactly 5 allowed", burst.filter((r) => r.ok).length === 5]);
  // A reservation that is never recorded (the AI call failed) stops counting after 3 minutes.
  await db.from("usage_events").update({ created_at: new Date(Date.now() - 4 * 60_000).toISOString() }).eq("user_id", userId).eq("pending", true);
  const again = await checkLimit(userId, "story");
  results.push(["failed calls' reservations expire → allowed again", again.ok]);
  // Recording fills that reservation instead of adding a second row.
  await recordUsage(userId, "story", 0.001);
  const { count: fresh } = await db.from("usage_events").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", new Date(Date.now() - 60_000).toISOString());
  results.push(["recording fills its reservation (one row, not two)", fresh === 1]);
} finally {
  await db.from("usage_events").delete().eq("user_id", userId);
  await db.from("app_settings").update({ value: (before as { value: unknown } | null)?.value ?? true }).eq("key", "ai_enabled");
}

for (const [name, pass] of results) console.log(pass ? "PASS" : "FAIL", name);
console.log(`remove the test user: aws amplifygen3 local backend user delete --email ${email} --yes`);
process.exit(results.every(([, p]) => p) ? 0 : 1);
