import "server-only";

import { DAILY_LIMITS, type UsageKind } from "./config";
import { adminDb } from "./db";

export type LimitCheck = { ok: true } | { ok: false; reason: "ai_paused" | "daily_limit"; message: string };

/** Global off switch (app_settings.ai_enabled). Fails closed: if we can't read it, AI is off. */
export async function aiEnabled(): Promise<boolean> {
  const { data, error } = await adminDb().from("app_settings").select("value").eq("key", "ai_enabled").maybeSingle();
  if (error || !data) return false;
  return (data as { value: unknown }).value === true;
}

/** Checks the off switch and the user's daily limit for one kind of AI call. */
export async function checkLimit(userId: string, kind: UsageKind): Promise<LimitCheck> {
  if (!(await aiEnabled())) {
    return { ok: false, reason: "ai_paused", message: "AI is paused right now. You can still use ready-made scripts and your saved diaries." };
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
