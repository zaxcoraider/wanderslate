import "server-only";

import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import { inFolders, isGuestEmail } from "@/lib/account-rules";
import { adminDb } from "./db";
import { removePhotoFiles } from "./storage";

/**
 * The photo folders this person may use: their own, plus those of guests whose trips moved to their account.
 * Skips the lookup when every key is already in their own folder. Throws if the lookup fails.
 */
export async function photoOwners(userId: string, keys: string[]): Promise<string[]> {
  if (keys.every((k) => inFolders(k, [userId]))) return [userId];
  const { data, error } = await adminDb().from("account_links").select("guest_id").eq("user_id", userId);
  if (error) throw new Error(error.message);
  return [userId, ...((data ?? []) as { guest_id: string }[]).map((r) => r.guest_id)];
}

/** Removes every stored copy of these photos. A failed owner lookup counts as "not removed", never as done. */
export async function removeUserPhotos(userId: string, keys: string[]): Promise<{ failed: number }> {
  try {
    return await removePhotoFiles(await photoOwners(userId, keys), keys);
  } catch (err) {
    console.error("photo owner lookup failed", err);
    return { failed: keys.length };
  }
}

/** Checks a guest's saved details by signing in with them. Returns the guest's id, null when they no longer work. */
export async function verifyGuest(email: string, password: string): Promise<string | null> {
  if (!isGuestEmail(email)) return null;
  const res = await fetch(`${process.env.AMPLIFY_BACKEND_URL}/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY! },
    body: JSON.stringify({ email, password }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`guest check answered ${res.status}`);
  const body = (await res.json()) as { user?: { id?: string; email?: string } };
  return body.user?.id && isGuestEmail(body.user.email ?? "") ? body.user.id : null;
}

/** Moves a checked guest's trips to the account in one step, then removes the empty guest. */
export async function claimGuest(guestId: string, userId: string): Promise<number> {
  const { data, error } = await adminDb().rpc("claim_guest", { p_guest: guestId, p_user: userId });
  if (error || typeof data !== "number") throw new Error(error?.message ?? "claim failed");
  // The guest owns nothing now. If this fails, an empty guest is left behind, which harms nobody.
  const { error: gone } = await deleteUser(guestId);
  if (gone) console.error("claimed guest not removed", gone.code ?? gone.message);
  return data;
}

export function deleteUser(userId: string) {
  return createServerAdmin({ baseUrl: `${process.env.AMPLIFY_BACKEND_URL}/auth` }).deleteUser({ userId });
}

/** Every row of a table this person owns, past the API's page size. */
export async function allRows<T>(table: string, columns: string, userId: string): Promise<T[]> {
  const out: T[] = [];
  const PAGE = 500;
  for (;;) {
    const { data, error } = await adminDb()
      .from(table)
      .select(columns)
      .eq("user_id", userId)
      .order("id")
      .range(out.length, out.length + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}
