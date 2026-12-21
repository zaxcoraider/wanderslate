import type { Preferences } from "@/lib/planner";

// Line figures for "Who's travelling?": one drawing per kind of trip, in the same style as the pose diagrams.

type Fig = { x: number; s?: number };
const FIGURES: Record<Preferences["mode"], Fig[]> = {
  Solo: [{ x: 32 }],
  Couple: [{ x: 24 }, { x: 40 }],
  Friends: [{ x: 16 }, { x: 32 }, { x: 48 }],
  Family: [{ x: 18 }, { x: 34 }, { x: 48, s: 0.7 }],
  Creator: [{ x: 24 }],
};

function Figure({ x, s = 1 }: Fig) {
  const foot = 52;
  const h = 34 * s;
  const top = foot - h;
  return (
    <g transform={`translate(${x} 0)`}>
      <circle cx={0} cy={top + 4.5 * s} r={4.5 * s} />
      <path d={`M0 ${top + 9 * s} V${top + 22 * s} M0 ${top + 22 * s} L${-5 * s} ${foot} M0 ${top + 22 * s} L${5 * s} ${foot} M${-7 * s} ${top + 14 * s} L0 ${top + 12 * s} L${7 * s} ${top + 14 * s}`} />
    </g>
  );
}

export function PartyIcon({ mode }: { mode: Preferences["mode"] }) {
  return (
    <svg viewBox="0 0 64 56" className="h-14 w-16" aria-hidden fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      {FIGURES[mode].map((f, i) => (
        <Figure key={i} {...f} />
      ))}
      {mode === "Creator" && (
        // A camera on a little tripod, filming the figure.
        <g>
          <rect x={38} y={22} width={14} height={10} rx={1.5} />
          <circle cx={45} cy={27} r={2.6} />
          <path d="M45 32 V40 M45 40 L40 52 M45 40 L50 52" />
        </g>
      )}
      {mode === "Couple" && <path d="M32 14 c-1.6 -2.6 -5 -1 -3 1.8 L32 19 L35 15.8 c2 -2.8 -1.4 -4.4 -3 -1.8 Z" fill="var(--color-tape)" stroke="none" />}
    </svg>
  );
}
