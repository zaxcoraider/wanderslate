"use client";

import { useEffect } from "react";

/** Registers the offline helper (public/sw.js) in production builds. Dev servers change code too often for it. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
  return null;
}
