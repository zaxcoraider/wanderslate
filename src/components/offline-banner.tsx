"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

// A strip of gaffer tape along the bottom when the phone loses signal (common on a walk).
// Server render and first paint assume "online", so nothing flashes.
export function OfflineBanner() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-[var(--bottom-nav,0px)] z-50 bg-tape px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-6px_16px_-8px_rgba(29,43,58,0.4)] text-center text-sm text-ink print:hidden"
    >
      You&apos;re offline. Take your shots with your phone camera, then add them
      from your gallery when you have signal.
    </div>
  );
}
