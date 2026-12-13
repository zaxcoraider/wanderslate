import "server-only";

// All tunable numbers live here (rules.md 5.3). Model IDs are added in Phase 2.
export const DAILY_LIMITS = {
  story: 3,
  note: 30,
  assemble: 3,
  art: 0,
} as const;

export type UsageKind = keyof typeof DAILY_LIMITS;

export const AI_TIMEOUT_MS = 12_000;
