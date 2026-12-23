import "server-only";

// All tunable numbers and IDs live here (rules.md 5.3).

export const DAILY_LIMITS = {
  story: 5,
  search: 120,
  scout: 5,
  note: 30,
  assemble: 10,
  /** Each new picture counts once; reused art is free and not counted. About 2 new trips' worth. */
  art: 16,
  /** Trailer narration: one per trailer made (each new line is a few hundred characters of Polly). */
  voice: 10,
} as const;

export type UsageKind = keyof typeof DAILY_LIMITS;

/**
 * Hard stop for Bedrock + Amazon Location, all users together, per rolling 30 days (USD).
 * Counted from usage_events.cost_estimate (story, note, assemble). Art has its own cap (ART_MONTHLY_CAP_USD).
 * After the AWS credits end (Dec 31, 2026) this is what keeps a burst of sign-ups from running up the card.
 */
export const AI_MONTHLY_CAP_USD = 5;
/** Rough Amazon Location cost of one new story (geocode + nearby search + route), added to its cost estimate. */
export const LOCATION_COST_PER_SEARCH = 0.002;
export const LOCATION_COST_PER_STORY = 0.01; // 6 place searches + route + map

/** Model: BEDROCK_MODEL_ID comes from the Amplify bedrock integration (pinned with --arn). */
export const AI_MODEL_ID = process.env.BEDROCK_MODEL_ID ?? process.env.AI_MODEL_ID ?? "global.amazon.nova-2-lite-v1:0";
export const AI_REGION = process.env.BEDROCK_REGION ?? "ap-south-1";

/** rules.md 5.4: every AI call has a 12 s timeout (time to first output) and a fallback. */
export const AI_TIMEOUT_MS = 12_000;
/** Hard cap for a whole streamed script, well inside Amplify's 60 s request limit. */
export const AI_STORY_TOTAL_MS = 40_000;

/** Rough Nova 2 Lite on-demand prices (USD per 1K tokens), for usage_events.cost_estimate only. */
// Measured from the AWS bill, Dec 2026 (Nova 2 Lite, global cross-region): $0.227 for 648.7K input, $0.2015 for 68.3K output.
export const AI_PRICE_PER_1K = { input: 0.00035, output: 0.00295 } as const;

/** Bump to invalidate cached scripts when prompts change. */
export const PROMPT_VERSION = "story-v10";

export const LOCATION_REGION = process.env.LOCATION_REGION ?? "ap-south-1";
export const LOCATION_TIMEOUT_MS = 6_000;

// Landmark photos for the storyboard (Wikipedia + Wikimedia Commons, free licences, credited).
// Generic client name on purpose: no personal or account details go to outside services.
export const WIKI_USER_AGENT = "LandmarkPreview/1.0 (landmark photos for walking routes)";
export const WIKI_TIMEOUT_MS = 5_000;
/** How many nearby places the AI chooses from, and how far to look (metres). */
export const CANDIDATE_LIMIT = 20;
export const CANDIDATE_RADIUS_M = 3_000;
/** How far from the trip centre a traveller may add their own landmark. */
export const ADD_RADIUS_M = 5_000;

/** Director's notes: bump to re-check photos when the rubric changes. */
export const NOTE_PROMPT_VERSION = "note-v3";
/** Vision gets the small review copy (rules.md 4.2), never the full photo. */
export const REVIEW_MAX_BYTES = 2 * 1024 * 1024;
/** Diary captions: bump to rewrite cached captions when the prompt changes. */
export const CAPTION_PROMPT_VERSION = "captions-v2";

/**
 * AI page art through the dgrid.ai gateway (OpenAI GPT Image 2.5 Flare; dgrid dropped Nano Banana 3 in Dec 2026).
 * Only text prompts and our own cover art are sent: visitors' photos never leave AWS.
 */
export const ART_API_URL = "https://api.dgrid.ai/v1/images";
export const ART_MODEL_ID = "openai/gpt-image-2.5-flare";
/** Bump to make fresh art when the art prompts change. */
export const ART_PROMPT_VERSION = "art-v1";
/** One picture must finish well inside Amplify's 60 s request limit. */
export const ART_TIMEOUT_MS = 48_000;
/** A picture that fails its check this many times falls back to the drawn border for good. */
export const ART_MAX_ATTEMPTS = 2;
/** Hard stop for all users together, per rolling 30 days (USD, from the usage each reply reports). */
export const ART_MONTHLY_CAP_USD = 15;

/** Guest passes (no sign-up): hidden accounts made by /api/guest. Caps stop anyone minting guests to drain the AI budget. */
// 30, not fewer: phones on one mobile network, a café or an office share an address. The monthly caps guard the budget.
export const GUEST_PASSES_PER_IP_PER_DAY = 30;
export const GUEST_PASSES_PER_DAY_TOTAL = 500;
