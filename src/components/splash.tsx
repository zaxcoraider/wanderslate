import Link from "next/link";
import "./splash.css";

// Loading screen: the globe logo (its still poster, so it shows before any script runs) with a plane circling it.
// overlay: the first-visit screen in the root layout, hidden by CSS once the page has loaded (see SPLASH_SCRIPT).
export function Splash({ overlay = false }: { overlay?: boolean }) {
  return (
    <div
      id={overlay ? "ws-splash" : undefined}
      className={overlay ? "ws-splash ws-splash-overlay" : "ws-splash"}
      role="status"
    >
      <Link
        href="/"
        className="ws-splash-logo no-underline"
        aria-label="Wanderslate home"
      >
        <span className="ws-splash-globe">
          {/* eslint-disable-next-line @next/next/no-img-element -- static poster, needed before any script */}
          <img
            src="/globe/poster.webp"
            alt=""
            width={560}
            height={560}
            fetchPriority="high"
          />
          <span className="ws-splash-orbit" aria-hidden="true">
            <svg viewBox="-8 -8 16 16">
              <path
                d="M6 0 L1.2 -1.1 L-1.5 -6 L-3.3 -6 L-1.8 -1.1 L-4.6 -1.1 L-6.2 -3 L-7.2 -3 L-6.2 0 L-7.2 3 L-6.2 3 L-4.6 1.1 L-1.8 1.1 L-3.3 6 L-1.5 6 L1.2 1.1 Z"
                fill="#F5B700"
                stroke="#1D2B3A"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </span>
        <span className="title brand ws-splash-word">Wanderslate</span>
      </Link>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

// Runs before the overlay is parsed: show it once per browser session, and hide it when the page has loaded.
export const SPLASH_SCRIPT = `try{var h=document.documentElement;if(sessionStorage.getItem("ws-seen"))h.classList.add("ws-seen");sessionStorage.setItem("ws-seen","1");addEventListener("load",function(){setTimeout(function(){h.classList.add("ws-loaded")},350)})}catch(e){}`;
