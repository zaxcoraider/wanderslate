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

/** Estimated Bedrock + Location spend for everyone over the last 30 days. Fails closed (Infinity). */
export async function aiSpentThisMonth(): Promise<number> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await adminDb().rpc("trip_spend", { p_since: since });
  const spent = Number(data);
  return error || data == null || !Number.isFinite(spent) ? Infinity : spent;
}

/** Checks the off switch, the shared monthly cap and the user's daily limit for one kind of AI call. */
export async function checkLimit(userId: string, kind: UsageKind): Promise<LimitCheck> {
  if (kind !== "search" && kind !== "scout" && !(await aiEnabled())) {
    return { ok: false, reason: "ai_paused", message: PAUSED };
  }
  if ((await aiSpentThisMonth()) >= AI_MONTHLY_CAP_USD) {
    console.warn(`AI monthly cap reached ($${AI_MONTHLY_CAP_USD}); AI calls are paused`);
    return { ok: false, reason: "monthly_cap", message: PAUSED };
  }
  // Reserve this call's slot in one locked step, so simultaneous requests can't all slip under the limit.
  const { data: reservation, error } = await adminDb().rpc("reserve_usage", { p_user: userId, p_kind: kind, p_limit: DAILY_LIMITS[kind] });
  if (error) {
    return { ok: false, reason: "ai_paused", message: "We couldn't check your usage. Try again in a minute." };
  }
  if (reservation == null) {
    return { ok: false, reason: "daily_limit", message: `You've reached today's limit for this (${DAILY_LIMITS[kind]} a day). Come back tomorrow.` };
  }
  const key = `${userId}:${kind}`;
  reserved.set(key, [...(reserved.get(key) ?? []), Number(reservation)]);
  return { ok: true };
}

/** Records one AI call against the user's daily limit: fills its reservation, or adds a row if there is none. */
export async function recordUsage(userId: string, kind: UsageKind, costEstimate = 0): Promise<void> {
  const key = `${userId}:${kind}`;
  const queue = reserved.get(key) ?? [];
  const id = queue.shift();
  if (queue.length) reserved.set(key, queue);
  else reserved.delete(key);
  if (id != null) {
    const { data, error } = await adminDb()
      .from("usage_events")
      .update({ pending: false, cost_estimate: costEstimate })
      .eq("id", id)
      .eq("user_id", userId)
      .select("id");
    if (!error && data?.length) return;
  }
  const { error } = await adminDb().from("usage_events").insert({ user_id: userId, kind, cost_estimate: costEstimate });
  if (error) throw new Error("Could not record usage.");
}

/** Reservations made by checkLimit in this server, waiting for recordUsage (oldest first). */
const reserved = new Map<string, number[]>();

/**
 * One heavy job per trip at a time (script, storybook): true if this request got the trip, false if another
 * request is already on it. The claim lasts `seconds` at most; call releaseDiary when done.
 */
export async function claimDiary(diaryId: string, userId: string, seconds = 150): Promise<boolean> {
  const { data, error } = await adminDb().rpc("claim_diary", { p_id: diaryId, p_user: userId, p_seconds: seconds });
  return !error && data === true;
}

export async function releaseDiary(diaryId: string, userId: string): Promise<void> {
  await adminDb().from("diaries").update({ busy_until: null }).eq("id", diaryId).eq("user_id", userId);
}
