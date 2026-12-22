"use client";

// Photos taken with no signal wait here (IndexedDB, on this phone only) and upload by themselves when signal
// returns. They are already prepared: resized JPEGs with no location data. The traveller can remove any of them.
import type { PreparedPhoto } from "@/lib/prepare-photo";
import { PhotoError } from "@/lib/prepare-photo";
import { sendPrepared } from "@/lib/upload-photo";

export type Pending = { id: string; tripId: string; sceneId: string; createdAt: string } & PreparedPhoto;

const DB = "wanderslate";
const STORE = "pending-photos";
const CHANGED = "wanderslate:pending";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error ?? req.error);
    });
  } finally {
    db.close();
  }
}

const announce = () => window.dispatchEvent(new Event(CHANGED));
export function onPendingChange(handler: () => void) {
  window.addEventListener(CHANGED, handler);
  return () => window.removeEventListener(CHANGED, handler);
}

export async function addPending(tripId: string, sceneId: string, photo: PreparedPhoto) {
  const item: Pending = { id: crypto.randomUUID(), tripId, sceneId, createdAt: new Date().toISOString(), ...photo };
  await run("readwrite", (s) => s.put(item));
  announce();
  return item;
}

/** Every waiting photo on this device, for all trips. */
export async function listAllPending(): Promise<Pending[]> {
  if (typeof indexedDB === "undefined") return [];
  return run("readonly", (s) => s.getAll() as IDBRequest<Pending[]>).catch(() => [] as Pending[]);
}

export async function listPending(tripId: string): Promise<Pending[]> {
  return (await listAllPending()).filter((p) => p.tripId === tripId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function removePending(id: string) {
  await run("readwrite", (s) => s.delete(id));
  announce();
}

let flushing: Promise<number> | null = null;

/**
 * Uploads this trip's waiting photos, oldest first, as takes. Stops at the first network failure (still no
 * signal) and keeps the rest. A photo the server refuses (limit reached, scene gone) is dropped with a reason.
 * Returns how many uploaded. One flush at a time per page.
 */
export function flushPending(tripId: string, report: (message: string) => void = () => {}): Promise<number> {
  if (flushing) return flushing;
  flushing = (async () => {
    let sent = 0;
    for (const item of await listPending(tripId)) {
      if (!navigator.onLine) break;
      try {
        await sendPrepared(item.sceneId, item, "take", (label) => report(`Photo ${sent + 1}: ${label}`));
        await removePending(item.id);
        sent++;
      } catch (err) {
        if (err instanceof PhotoError && !err.retryable) {
          await removePending(item.id);
          report(`A waiting photo couldn't be added: ${err.message}`);
          continue;
        }
        break;
      }
    }
    return sent;
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}
