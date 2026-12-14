"use client";

import { createClient } from "@aws-amplifygen3/backend-client-js";

// One browser client per page load. The URL and publishable key are inlined at build
// (next.config.ts `env`) and are safe in the browser: RLS protects every row.
// sessionStore 'cookie' keeps the session in a cookie on our own host, so server
// routes can read the signed-in user with createServerAuth (src/server/auth.ts).
let client: ReturnType<typeof createClient> | undefined;

export function backend() {
  if (!client) {
    client = createClient(
      process.env.AMPLIFY_BACKEND_URL!,
      process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!,
      { auth: { sessionStore: "cookie" } },
    );
  }
  return client;
}

// A tiny "auth changed" signal so pages update once the guest pass has signed in.
const AUTH_EVENT = "wanderslate:auth";
export function announceAuthChange() {
  window.dispatchEvent(new Event(AUTH_EVENT));
}
export function onAuthChange(handler: () => void) {
  window.addEventListener(AUTH_EVENT, handler);
  return () => window.removeEventListener(AUTH_EVENT, handler);
}

/** Turns a backend error code into a sentence a person can act on. */
export function friendlyError(error: { code?: string; message?: string } | null | undefined): string {
  switch (error?.code) {
    case "WRITE_CONFLICT":
      return "That change wasn't allowed. Refresh the page and try again.";
    default:
      return "Something went wrong on our side. Check your connection and try again.";
  }
}
