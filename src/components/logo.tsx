/** The Wanderslate mark: a clapper stick as the top bar of a W. Decorative next to the wordmark. */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <g transform="rotate(-10 8 20)">
        <rect x="6" y="11" width="52" height="10" rx="1.5" fill="#1D2B3A" />
        <path d="M14 11h7l-6 10h-7zM29 11h7l-6 10h-7zM44 11h7l-6 10h-7z" fill="#F5B700" />
      </g>
      <polyline points="9,29 19,55 32,37 45,55 55,29" fill="none" stroke="#1D2B3A" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
