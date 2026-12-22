"use client";

import { useEffect } from "react";

/**
 * Google sends people back to the site's front page with a one-time code. The backend client swaps the code for a
 * sign-in as soon as it exists, then opens the page they were going to. The front page doesn't load it otherwise.
 */
export function AuthLanding() {
  useEffect(() => {
    if (/[?&]amplifygen3_/.test(window.location.search)) void import("@/lib/backend").then((m) => m.backend().auth.getSession());
  }, []);
  return null;
}
