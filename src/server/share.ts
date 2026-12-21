import "server-only";

import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { z } from "zod";
import { adminDb } from "./db";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const tokenSchema = z.string().regex(/^[\w-]{20,40}$/);

export type ShareState = { kind: "none" } | { kind: "expired" } | { kind: "locked"; id: string } | { kind: "open"; id: string };

/** Salted scrypt hash of a share password: "s1$salt$hash". */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `s1$${salt.toString("base64url")}$${(await scrypt(password.normalize("NFC"), salt, 32)).toString("base64url")}`;
}

export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [v, salt, hash] = stored.split("$");
  if (v !== "s1" || !salt || !hash) return false;
  const got = await scrypt(password.normalize("NFC"), Buffer.from(salt, "base64url"), 32);
  const want = Buffer.from(hash, "base64url");
  return got.length === want.length && timingSafeEqual(got, want);
}

/** The cookie that remembers a correct password for one link. Its value changes when the password does. */
export const unlockCookie = (token: string) => `ws_share_${createHash("sha256").update(token).digest("hex").slice(0, 16)}`;
export const unlockValue = (token: string, passHash: string) => createHash("sha256").update(`unlock:${token}:${passHash}`).digest("base64url");

async function lookup(token: string) {
  if (!tokenSchema.safeParse(token).success) return null;
  const db = adminDb();
  const { data } = await db.from("diaries").select("id, share_expires_at").eq("share_token", token).eq("is_public", true).maybeSingle();
  const row = data as { id: string; share_expires_at: string | null } | null;
  if (!row) return null;
  const { data: lock } = await db.from("share_locks").select("pass_hash").eq("diary_id", row.id).maybeSingle();
  return {
    id: row.id,
    expired: !!row.share_expires_at && new Date(row.share_expires_at) <= new Date(),
    passHash: (lock as { pass_hash: string } | null)?.pass_hash ?? null,
  };
}

/** Whether a share link shows its book: off, ended, waiting for the password, or open. */
export async function shareState(token: string): Promise<ShareState> {
  const row = await lookup(token);
  if (!row) return { kind: "none" };
  if (row.expired) return { kind: "expired" };
  if (row.passHash) {
    const have = Buffer.from((await cookies()).get(unlockCookie(token))?.value ?? "");
    const want = Buffer.from(unlockValue(token, row.passHash));
    if (have.length !== want.length || !timingSafeEqual(have, want)) return { kind: "locked", id: row.id };
  }
  return { kind: "open", id: row.id };
}

/** The diary id behind a share token: only while sharing is on, not ended, and unlocked if it has a password. */
export async function sharedDiaryId(token: string): Promise<string | null> {
  const s = await shareState(token);
  return s.kind === "open" ? s.id : null;
}

/** For the unlock route: the link's password hash, or null when it has none or the link isn't live. */
export async function shareLock(token: string): Promise<{ id: string; passHash: string } | null> {
  const row = await lookup(token);
  return row && !row.expired && row.passHash ? { id: row.id, passHash: row.passHash } : null;
}
