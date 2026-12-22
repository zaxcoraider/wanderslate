"use client";

// Optional email accounts. A guest adds an email with a 6-digit code (no password); their trips move to the
// account, and the same email opens them on any phone or computer. Also: sign out, download and delete.
import { cleanCode, cleanEmail, fileSafe, isGuestEmail } from "./account-rules";
import { announceAuthChange, backend } from "./backend";
import { setCurrentTrip } from "./current-trip";
import { buildZip, type ZipFile } from "./export-zip";
import { forgetGuestPass, savedGuestPass } from "./guest-pass";
import { listAllPending, removePending } from "./offline-queue";
import { offlineIndex, removeOfflineTrip, TRIPS_CACHE } from "./offline-trip";

/** The email last signed in on this device. When its session runs out we ask to sign in, never start a new guest. */
const ACCOUNT = "wanderslate:account";
export const rememberedAccount = () => {
  try {
    return localStorage.getItem(ACCOUNT);
  } catch {
    return null;
  }
};
export const forgetAccount = () => localStorage.removeItem(ACCOUNT);

const OFFLINE = "We can't reach Wanderslate. Check your connection and try again.";
type Answer<T = object> = ({ ok: true } & T) | { ok: false; code?: string; message: string };

export async function sendCode(raw: string): Promise<Answer<{ email: string }>> {
  const email = cleanEmail(raw);
  if (!email) return { ok: false, message: "That doesn't look like an email address. Check it and try again." };
  const { error } = await backend().auth.emailOtp.sendVerificationOtp({ email });
  if (!error) return { ok: true, email };
  if (error.status === 0) return { ok: false, message: OFFLINE };
  if (error.status === 429) return { ok: false, message: "That's a lot of codes in a short time. Wait a minute, then try again." };
  return { ok: false, message: "We couldn't send a code right now. Try again in a minute." };
}

/** Signs in with the code, then moves this browser's guest trips over. */
export async function signInWithCode(email: string, raw: string): Promise<Answer<{ moved: number; warning?: string }>> {
  const otp = cleanCode(raw);
  if (otp.length !== 6) return { ok: false, message: "The code is 6 digits. Check the email and try again." };
  const { data, error } = await backend().auth.signIn.emailOtp({ email, otp });
  if (error || !data?.session) {
    if (error?.status === 0) return { ok: false, message: OFFLINE };
    if (error?.status === 429 || error?.code === "TOO_MANY_ATTEMPTS") return { ok: false, message: "Too many tries. Ask for a new code and try again." };
    if ((error?.status ?? 0) >= 500) return { ok: false, message: "We couldn't sign you in right now. Try again in a minute." };
    return { ok: false, message: "That code didn't work. It may be mistyped or too old; you can ask for a new one." };
  }
  return settleAccount(email);
}

/** After any sign-in: remember the account on this device and bring this browser's guest trips along. */
async function settleAccount(email: string) {
  localStorage.setItem(ACCOUNT, email);
  const claim = await claimGuestTrips();
  announceAuthChange();
  return claim.ok ? { ok: true as const, moved: claim.moved } : { ok: true as const, moved: 0, warning: claim.message };
}

/** True once the backend has Google switched on (amplify.jsonc), so the button never leads nowhere. */
export async function googleAvailable(): Promise<boolean> {
  const { data } = await backend().auth.getMethods().catch(() => ({ data: null }));
  return !!data && [...data.social, ...data.oauth].some((p) => p.id === "google");
}

/** Leaves for Google. People come back to /account?from=google (or ?error=… if they cancelled). */
export async function startGoogle(): Promise<Answer> {
  const { data, error } = await backend()
    .auth.signIn.social({ provider: "google", callbackURL: `${window.location.origin}/account?from=google` })
    .catch(() => ({ data: null, error: { status: 0 } }));
  if (error?.status === 0) return { ok: false, message: OFFLINE };
  if (error || !data?.url) return { ok: false, message: "We couldn't open Google right now. Try again in a minute, or use your email." };
  window.location.assign(data.url);
  return { ok: true };
}

/** Back from Google: finishes the sign-in. The guest stays signed in as they were when it didn't work. */
export async function finishGoogle(failure: string | null): Promise<Answer<{ moved: number; warning?: string }>> {
  const { data } = await backend().auth.getSession().catch(() => ({ data: null }));
  const email = data?.session?.user?.email;
  if (failure === "account_not_linked") return { ok: false, message: "That email already has an account here. Use an email code below to open it." };
  if (failure || !email || isGuestEmail(email)) return { ok: false, message: "Google sign-in didn't finish. Nothing has changed: try again, or use your email." };
  return settleAccount(email);
}

/** Moves the trips of the guest this browser used to be. Safe to repeat; the guest details stay until it worked. */
export async function claimGuestTrips(): Promise<Answer<{ moved: number }>> {
  const pass = savedGuestPass();
  if (!pass) return { ok: true, moved: 0 };
  const res = await fetch("/api/account/claim", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(pass),
  }).catch(() => null);
  const body = (await res?.json().catch(() => null)) as Answer<{ moved: number }> | null;
  if (!body?.ok) return { ok: false, message: body?.message ?? "You're signed in, but this browser's trips haven't moved yet. They're safe; open My trips to try again." };
  forgetGuestPass();
  return body;
}

/** Removes everything Wanderslate keeps on this device, so the next person here can't see it. */
async function clearDevice() {
  for (const p of await listAllPending()) await removePending(p.id).catch(() => {});
  for (const t of offlineIndex()) await removeOfflineTrip(t.id).catch(() => {});
  if ("caches" in window) await caches.delete(TRIPS_CACHE).catch(() => false);
  setCurrentTrip(null);
  for (const key of Object.keys(localStorage)) if (key.startsWith("wanderslate:")) localStorage.removeItem(key);
}

export async function signOut(): Promise<Answer> {
  const waiting = (await listAllPending()).length;
  if (waiting)
    return {
      ok: false,
      message: `${waiting === 1 ? "1 photo is" : `${waiting} photos are`} still waiting to upload from this device. Open the trip with signal first, so nothing is lost.`,
    };
  const { error } = await backend().auth.signOut();
  if (error) return { ok: false, message: error.status === 0 ? OFFLINE : "We couldn't sign you out. Try again." };
  await clearDevice();
  announceAuthChange();
  return { ok: true };
}

export async function deleteEverything(): Promise<Answer> {
  const res = await fetch("/api/account", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ confirm: "delete everything" }),
  }).catch(() => null);
  const body = (await res?.json().catch(() => null)) as Answer | null;
  if (!body?.ok) return { ok: false, message: body?.message ?? OFFLINE };
  await backend().auth.signOut().catch(() => {}); // the session died with the account; this clears our copy of it
  await clearDevice();
  return { ok: true };
}

type Export = {
  trips: { id: string; title: string }[];
  scenes: { id: string; diary_id: string; order_index: number }[];
  photos: { id: string; scene_id: string; kind: string; url: string | null }[];
  notes: unknown[];
  pages: unknown[];
};

/** Builds "wanderslate-trips.zip": trips.json plus every full photo, in a folder per trip. */
export async function downloadEverything(progress: (label: string) => void): Promise<Answer<{ missing: number }>> {
  progress("Gathering your trips…");
  const res = await fetch("/api/account/export", { cache: "no-store" }).catch(() => null);
  const body = (await res?.json().catch(() => null)) as Answer<Export> | null;
  if (!body?.ok) return { ok: false, message: body?.message ?? OFFLINE };

  const names = new Map(body.trips.map((t, i) => [t.id, `${i + 1} ${fileSafe(t.title)}`]));
  const scenes = new Map(body.scenes.map((s) => [s.id, s]));
  const files: ZipFile[] = [];
  const perScene = new Map<string, number>();
  const photos: Record<string, string | null> = {};
  let done = 0;
  let missing = 0;
  for (const p of body.photos) {
    progress(`Photo ${++done} of ${body.photos.length}…`);
    const scene = scenes.get(p.scene_id);
    const data = p.url
      ? await fetch(p.url, { mode: "cors", cache: "no-store" })
          .then(async (r) => (r.ok ? new Uint8Array(await r.arrayBuffer()) : null))
          .catch(() => null)
      : null;
    if (!data) {
      missing++;
      photos[p.id] = null;
      continue;
    }
    const n = (perScene.get(p.scene_id) ?? 0) + 1;
    perScene.set(p.scene_id, n);
    const name = `${(scene && names.get(scene.diary_id)) ?? "trip"}/scene ${(scene?.order_index ?? 0) + 1} photo ${n}.jpg`;
    photos[p.id] = name;
    files.push({ name, data });
  }
  const info = {
    saved_at: new Date().toISOString(),
    trips: body.trips,
    scenes: body.scenes,
    photos: body.photos.map((p) => ({ id: p.id, scene_id: p.scene_id, kind: p.kind, file: photos[p.id] })),
    directors_notes: body.notes,
    storybook_pages: body.pages,
  };
  files.unshift({ name: "trips.json", data: new TextEncoder().encode(JSON.stringify(info, null, 2)) });
  const url = URL.createObjectURL(new Blob([buildZip(files) as BlobPart], { type: "application/zip" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "wanderslate-trips.zip";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return { ok: true, missing };
}

