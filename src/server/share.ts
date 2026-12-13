import "server-only";

import { z } from "zod";
import { adminDb } from "./db";

const tokenSchema = z.string().regex(/^[\w-]{20,40}$/);

/** The diary id behind a share token, only while sharing is on. */
export async function sharedDiaryId(token: string): Promise<string | null> {
  if (!tokenSchema.safeParse(token).success) return null;
  const { data } = await adminDb().from("diaries").select("id").eq("share_token", token).eq("is_public", true).maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}
