"use client";

// The hidden guest's sign-in details, kept only in this browser (src/lib/guest.ts makes and uses them).
const KEY = "wanderslate:guest";
export type GuestPass = { email: string; password: string };

export const savedGuestPass = (): GuestPass | null => {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null") as GuestPass | null;
    return p?.email && p?.password ? { email: p.email, password: p.password } : null;
  } catch {
    return null;
  }
};
export const saveGuestPass = (p: GuestPass) => localStorage.setItem(KEY, JSON.stringify(p));
export const forgetGuestPass = () => localStorage.removeItem(KEY);
