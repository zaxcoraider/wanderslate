// ── When the AI service is down ──────────────────────────────────────────
// After 3 service failures (timeouts, 5xx, throttling) within 3 minutes, AI features go straight to their
// ready-made fallbacks instead of making every traveller wait for a timeout. One success, or 3 quiet minutes,
// lets the AI be tried again. Per server instance, which is enough to spare most waits.
const WINDOW_MS = 3 * 60_000;
const failures: number[] = [];

/** True for errors that mean the service is unwell, not that one answer was bad. */
export function isServiceFailure(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; statusCode?: number; message?: string; cause?: unknown };
  if (/timeout|abort/i.test(e.name ?? "") || /timed? ?out|aborted/i.test(e.message ?? "")) return true;
  if (typeof e.statusCode === "number") return e.statusCode >= 500 || e.statusCode === 429;
  if (/ECONNRESET|ENOTFOUND|ETIMEDOUT|fetch failed|ThrottlingException|ServiceUnavailable/i.test(e.message ?? "")) return true;
  return e.cause ? isServiceFailure(e.cause) : false;
}

export function noteAiFailure(err: unknown, now = Date.now()) {
  if (!isServiceFailure(err)) return;
  failures.push(now);
}

export function noteAiSuccess() {
  failures.length = 0;
}

/** The AI failed repeatedly just now: use the fallback straight away. */
export function aiResting(now = Date.now()): boolean {
  while (failures.length && now - failures[0]! > WINDOW_MS) failures.shift();
  return failures.length >= 3;
}
