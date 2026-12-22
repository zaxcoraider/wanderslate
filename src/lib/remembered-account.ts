"use client";

import { useSyncExternalStore } from "react";

// The email last signed in on this device. When its session runs out we ask to sign in, never start a new guest.
// Kept apart from lib/account.ts so the header can read it without loading the backend client on every page.
const KEY = "wanderslate:account";
const EVENT = "wanderslate:account";

export function rememberedAccount(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
export function rememberAccount(email: string) {
  localStorage.setItem(KEY, email);
  dispatchEvent(new Event(EVENT));
}
export function forgetAccount() {
  localStorage.removeItem(KEY);
  dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  addEventListener(EVENT, cb);
  addEventListener("storage", cb);
  return () => {
    removeEventListener(EVENT, cb);
    removeEventListener("storage", cb);
  };
}

/** The remembered email, or null for a guest (and while the page first loads). */
export function useRememberedAccount(): string | null {
  return useSyncExternalStore(subscribe, rememberedAccount, () => null);
}
