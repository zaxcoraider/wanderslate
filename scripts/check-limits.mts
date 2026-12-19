// Guardrail check on the LOCAL stack: the AI off switch and the shared monthly cap both pause AI calls.
// Creates one throwaway user, adds fake spend, checks, then removes the fake rows and puts the switch back.
// Run (with `aws amplifygen3 local run` going):
//   AMPLIFY_BACKEND_URL=http://localhost:3001 AMPLIFY_BACKEND_PUBLISHABLE_KEY=... CHECK_LOGIN_PASSWORD="$(openssl rand -base64 18)" \
//   npx tsx --conditions=react-server scripts/check-limits.mts
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { AI_MONTHLY_CAP_USD } from "@/server/config";
import { adminDb } from "@/server/db";
import { checkLimit } from "@/server/limits";

if (!/^http:\/\/(localhost|127\.0\.0\.1)/.test(process.env.AMPLIFY_BACKEND_URL ?? "")) throw new Error("local stack only");

const email = `check-limits-${Date.now()}@example.com`;
const client = createClientFromEnv();
const signUp = await client.auth.signUp.email({ email, password: process.env.CHECK_LOGIN_PASSWORD!, name: "limits" });
const userId = (signUp.data as { user?: { id?: string } } | null)?.user?.id;
if (!userId) throw new Error(`sign up failed: ${JSON.stringify(signUp.error)}`);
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
} finally {
  await db.from("usage_events").delete().eq("user_id", userId);
  await db.from("app_settings").update({ value: (before as { value: unknown } | null)?.value ?? true }).eq("key", "ai_enabled");
}

for (const [name, pass] of results) console.log(pass ? "PASS" : "FAIL", name);
console.log(`remove the test user: aws amplifygen3 local backend user delete --email ${email} --yes`);
process.exit(results.every(([, p]) => p) ? 0 : 1);
