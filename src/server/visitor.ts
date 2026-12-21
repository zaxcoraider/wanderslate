import "server-only";

import { createHash } from "node:crypto";
import { headers } from "next/headers";

/** The visitor's address, from the CDN's headers. Never stored: only a salted daily hash, per purpose. */
export async function visitorKey(purpose: string): Promise<string> {
  const h = await headers();
  const ip = (h.get("cloudfront-viewer-address")?.replace(/:\d+$/, "") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "unknown").trim();
  const day = new Date().toISOString().slice(0, 10);
  return createHash("sha256").update(`wanderslate-${purpose}:${day}:${ip}`).digest("hex");
}
