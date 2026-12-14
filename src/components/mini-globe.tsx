import "./mini-globe.css";

// The small logo for the header and footer: the globe picture with the plane circling it (CSS only, no 3D).
export function MiniGlobe({ className = "" }: { className?: string }) {
  return (
    <span className={`mg ${className}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny static picture */}
      <img src="/globe/poster.webp" alt="" width={560} height={560} />
      <span className="mg-orbit">
        <svg viewBox="-8 -8 16 16">
          <path
            d="M6 0 L1.2 -1.1 L-1.5 -6 L-3.3 -6 L-1.8 -1.1 L-4.6 -1.1 L-6.2 -3 L-7.2 -3 L-6.2 0 L-7.2 3 L-6.2 3 L-4.6 1.1 L-1.8 1.1 L-3.3 6 L-1.5 6 L1.2 1.1 Z"
            fill="#F5B700"
            stroke="#1D2B3A"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </span>
  );
}
