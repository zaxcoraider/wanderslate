import { randomBytes, randomUUID } from "node:crypto";
import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import { GUEST_PASSES_PER_DAY_TOTAL, GUEST_PASSES_PER_IP_PER_DAY } from "@/server/config";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";
import { visitorKey } from "@/server/visitor";

// POST /api/guest: makes a hidden guest account for this browser and returns its sign-in details.
// There is no sign-up in Wanderslate (accounts are on the roadmap): each browser gets a guest, and
// row level security keeps every guest's trips and photos private, exactly as it did for accounts.
// The browser keeps the details in localStorage and signs in with them (src/lib/guest.ts).

export async function POST() {
  const db = adminDb();
  const today = new Date().toISOString().slice(0, 10);

  const { data: rows, error: readError } = await db.from("guest_passes").select("made").eq("day", today);
  if (readError) return fail(503, "guest_unavailable", "We can't start a new trip right now. Try again in a minute.");
  const madeToday = ((rows ?? []) as { made: number }[]).reduce((n, r) => n + r.made, 0);
  if (madeToday >= GUEST_PASSES_PER_DAY_TOTAL) {
    return fail(429, "guest_daily_total", "Wanderslate is very busy today. Try again tomorrow, or flip through the demo storybook.");
  }

  const { data: count, error: countError } = await db.rpc("take_guest_pass", { p_ip_hash: await visitorKey("guest") });
  if (countError || typeof count !== "number") return fail(503, "guest_unavailable", "We can't start a new trip right now. Try again in a minute.");
  // The local dev server skips the per-connection cap (every test run shares one address).
  if (count > GUEST_PASSES_PER_IP_PER_DAY && process.env.NODE_ENV === "production") {
    return fail(429, "guest_ip_limit", "This connection has started a lot of new sessions today. Try again tomorrow, or use the browser you started with.");
  }

  const email = `guest-${randomUUID()}@guest.wanderslate.app`;
  const password = randomBytes(24).toString("base64url");
  const admin = createServerAdmin({ baseUrl: `${process.env.AMPLIFY_BACKEND_URL}/auth` });
  const { error } = await admin.createUser({ email, password, name: "Guest" });
  if (error) {
    console.error("guest: createUser failed", error.code ?? error.message);
    return fail(503, "guest_unavailable", "We can't start a new trip right now. Try again in a minute.");
  }
  return ok({ email, password });
}
