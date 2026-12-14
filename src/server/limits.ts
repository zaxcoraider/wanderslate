import "server-only";

import { AI_MONTHLY_CAP_USD, DAILY_LIMITS, type UsageKind } from "./config";
import { adminDb } from "./db";

export type LimitCheck = { ok: true } | { ok: false; reason: "ai_paused" | "monthly_cap" | "daily_limit"; message: string };

/** Global off switch (app_settings.ai_enabled). Fails closed: if we can't read it, AI is off. */
export async function aiEnabled(): Promise<boolean> {
  const { data, error } = await adminDb().from("app_settings").select("value").eq("key", "ai_enabled").maybeSingle();
  if (error || !data) return false;
  return (data as { value: unknown }).value === true;
}

const PAUSED = "AI is paused right now. You can still use ready-made scripts and your saved trips.";
/** The kinds that call Bedrock / Location and count toward AI_MONTHLY_CAP_USD (art has its own cap). */
const CAPPED_KINDS: UsageKind[] = ["story", "note", "assemble"];

/** Estimated Bedrock + Location spend for everyone over the last 30 days. Fails closed (Infinity). */
export async function aiSpentThisMonth(): Promise<number> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await adminDb().from("usage_events").select("cost_estimate").in("kind", CAPPED_KINDS).gte("created_at", since);
  if (error) return Infinity;
  return ((data ?? []) as { cost_estimate: number | string | null }[]).reduce((sum, r) => sum + Number(r.cost_estimate ?? 0), 0);
}

/** Checks the off switch, the shared monthly cap and the user's daily limit for one kind of AI call. */
export async function checkLimit(userId: string, kind: UsageKind): Promise<LimitCheck> {
  if (!(await aiEnabled())) {
    return { ok: false, reason: "ai_paused", message: PAUSED };
  }
  if ((await aiSpentThisMonth()) >= AI_MONTHLY_CAP_USD) {
    console.warn(`AI monthly cap reached ($${AI_MONTHLY_CAP_USD}); AI calls are paused`);
    return { ok: false, reason: "monthly_cap", message: PAUSED };
  }
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error } = await adminDb()
    .from("usage_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("kind", kind)
    .gte("created_at", since);
  if (error) {
    return { ok: false, reason: "ai_paused", message: "We couldn't check your usage. Try again in a minute." };
  }
  if ((count ?? 0) >= DAILY_LIMITS[kind]) {
    return { ok: false, reason: "daily_limit", message: `You've reached today's limit for this (${DAILY_LIMITS[kind]} a day). Come back tomorrow.` };
  }
  return { ok: true };
}

/** Records one AI call against the user's daily limit. */
export async function recordUsage(userId: string, kind: UsageKind, costEstimate = 0): Promise<void> {
  await adminDb().from("usage_events").insert({ user_id: userId, kind, cost_estimate: costEstimate });
}
