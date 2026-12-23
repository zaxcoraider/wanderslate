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

// A slim strip of gaffer tape above the bottom bar when the phone loses signal (common on a walk).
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
      className="pointer-events-none fixed inset-x-0 bottom-[var(--bottom-nav,0px)] z-50 flex justify-center px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] print:hidden"
    >
      {/* One slim line: it must not hide the shot card or the waiting photos. */}
      <span className="flex max-w-full min-w-0 items-center gap-2 rounded-full border border-ink bg-tape px-3 py-1 text-xs font-bold text-ink shadow">
        <span aria-hidden className="size-2 shrink-0 rounded-full bg-slab" />
        {/* The dot sits beside the words, so the words themselves must shrink with a "…" on narrow screens. */}
        <span className="min-w-0 truncate">Offline · saved trips still work</span>
      </span>
    </div>
  );
}
