import { useId } from "react";
import type { Direction, PoseKey } from "@/lib/direction";

// Simple, reusable line figures in a 60×100 box (feet on y = 100), facing right (toward the landmark).
type P = [number, number];
type Figure = {
  head: P;
  neck: P;
  hip: P;
  arms: [P, P][];
  legs: [P, P][];
  face: "front" | "side" | "up" | "back";
  extra?: "bench" | "wall" | "prop";
};
const FIGURES: Record<Exclude<PoseKey, "hands">, Figure> = {
  stand: {
    head: [30, 12],
    neck: [30, 22],
    hip: [30, 56],
    arms: [
      [
        [24, 38],
        [22, 54],
      ],
      [
        [36, 38],
        [38, 54],
      ],
    ],
    legs: [
      [
        [27, 78],
        [25, 100],
      ],
      [
        [33, 78],
        [35, 100],
      ],
    ],
    face: "front",
  },
  "walk-toward": {
    head: [30, 12],
    neck: [30, 22],
    hip: [30, 56],
    arms: [
      [
        [24, 38],
        [19, 50],
      ],
      [
        [37, 38],
        [43, 47],
      ],
    ],
    legs: [
      [
        [25, 78],
        [20, 99],
      ],
      [
        [36, 77],
        [39, 97],
      ],
    ],
    face: "front",
  },
  "walk-away": {
    head: [30, 12],
    neck: [30, 22],
    hip: [30, 56],
    arms: [
      [
        [24, 38],
        [20, 50],
      ],
      [
        [36, 38],
        [41, 48],
      ],
    ],
    legs: [
      [
        [26, 78],
        [22, 99],
      ],
      [
        [35, 77],
        [38, 97],
      ],
    ],
    face: "back",
  },
  "look-back": {
    head: [32, 12],
    neck: [30, 22],
    hip: [30, 56],
    arms: [
      [
        [24, 38],
        [23, 54],
      ],
      [
        [36, 38],
        [37, 54],
      ],
    ],
    legs: [
      [
        [27, 78],
        [25, 100],
      ],
      [
        [33, 78],
        [36, 100],
      ],
    ],
    face: "side",
  },
  point: {
    head: [30, 12],
    neck: [30, 22],
    hip: [30, 56],
    arms: [
      [
        [24, 38],
        [22, 54],
      ],
      [
        [42, 27],
        [56, 20],
      ],
    ],
    legs: [
      [
        [27, 78],
        [25, 100],
      ],
      [
        [33, 78],
        [35, 100],
      ],
    ],
    face: "side",
  },
  sit: {
    head: [28, 30],
    neck: [28, 40],
    hip: [28, 72],
    arms: [
      [
        [24, 56],
        [34, 68],
      ],
      [
        [33, 56],
        [42, 68],
      ],
    ],
    legs: [
      [
        [44, 72],
        [44, 100],
      ],
      [
        [47, 73],
        [48, 100],
      ],
    ],
    face: "side",
    extra: "bench",
  },
  crouch: {
    head: [36, 46],
    neck: [33, 55],
    hip: [24, 78],
    arms: [
      [
        [38, 68],
        [46, 86],
      ],
      [
        [35, 67],
        [42, 84],
      ],
    ],
    legs: [
      [
        [40, 80],
        [39, 100],
      ],
      [
        [33, 88],
        [20, 100],
      ],
    ],
    face: "side",
  },
  lean: {
    head: [22, 14],
    neck: [24, 24],
    hip: [30, 58],
    arms: [
      [
        [16, 36],
        [11, 44],
      ],
      [
        [32, 40],
        [34, 56],
      ],
    ],
    legs: [
      [
        [33, 80],
        [39, 100],
      ],
      [
        [30, 80],
        [28, 100],
      ],
    ],
    face: "side",
    extra: "wall",
  },
  "hold-up": {
    head: [30, 12],
    neck: [30, 22],
    hip: [30, 56],
    arms: [
      [
        [24, 38],
        [22, 54],
      ],
      [
        [39, 17],
        [41, 3],
      ],
    ],
    legs: [
      [
        [27, 78],
        [25, 100],
      ],
      [
        [33, 78],
        [35, 100],
      ],
    ],
    face: "front",
    extra: "prop",
  },
  "look-up": {
    head: [30, 12],
    neck: [30, 22],
    hip: [30, 56],
    arms: [
      [
        [24, 38],
        [22, 54],
      ],
      [
        [36, 38],
        [38, 54],
      ],
    ],
    legs: [
      [
        [27, 78],
        [25, 100],
      ],
      [
        [33, 78],
        [35, 100],
      ],
    ],
    face: "up",
  },
  "arms-open": {
    head: [30, 12],
    neck: [30, 22],
    hip: [30, 56],
    arms: [
      [
        [19, 30],
        [8, 20],
      ],
      [
        [41, 30],
        [52, 20],
      ],
    ],
    legs: [
      [
        [26, 78],
        [23, 100],
      ],
      [
        [34, 78],
        [37, 100],
      ],
    ],
    face: "front",
  },
};

function Head({ at, face }: { at: P; face: Figure["face"] }) {
  const [x, y] = at;
  return (
    <g>
      <circle
        cx={x}
        cy={y}
        r={8}
        className={face === "back" ? "fill-ink" : "fill-white"}
      />
      {face === "front" && (
        <>
          <circle
            cx={x - 3}
            cy={y - 1}
            r={1.1}
            className="fill-ink stroke-none"
          />
          <circle
            cx={x + 3}
            cy={y - 1}
            r={1.1}
            className="fill-ink stroke-none"
          />
        </>
      )}
      {face === "up" && (
        <>
          <circle
            cx={x - 3}
            cy={y - 4}
            r={1.1}
            className="fill-ink stroke-none"
          />
          <circle
            cx={x + 3}
            cy={y - 4}
            r={1.1}
            className="fill-ink stroke-none"
          />
        </>
      )}
      {face === "side" && (
        <path d={`M${x + 8} ${y - 1} l3 2 l-3 1`} fill="none" />
      )}
    </g>
  );
}

/** One line figure. `flip` faces it left. */
export function LineFigure({
  pose,
  flip = false,
}: {
  pose: PoseKey;
  flip?: boolean;
}) {
  if (pose === "hands") {
    return (
      <g
        transform={flip ? "translate(60 0) scale(-1 1)" : undefined}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-ink"
      >
        <path d="M2 100 L14 64 Q18 56 24 60 L28 66" className="fill-white" />
        <path d="M58 100 L46 64 Q42 56 36 60 L32 66" className="fill-white" />
        <rect
          x={20}
          y={44}
          width={20}
          height={24}
          rx={3}
          className="fill-tape"
        />
      </g>
    );
  }
  const f = FIGURES[pose];
  const line = (from: P, [a, b]: [P, P]) =>
    `M${from[0]} ${from[1]} L${a[0]} ${a[1]} L${b[0]} ${b[1]}`;
  return (
    <g
      transform={flip ? "translate(60 0) scale(-1 1)" : undefined}
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="stroke-ink"
      fill="none"
    >
      {f.extra === "bench" && (
        <path
          d="M10 74 H50 M14 74 V100 M46 74 V100"
          className="stroke-slate"
          strokeWidth={3}
        />
      )}
      {f.extra === "wall" && (
        <path d="M8 0 V100" className="stroke-slate" strokeWidth={4} />
      )}
      <path d={`M${f.neck[0]} ${f.neck[1]} L${f.hip[0]} ${f.hip[1]}`} />
      {f.arms.map((a, i) => (
        <path key={"a" + i} d={line(f.neck, a)} />
      ))}
      {f.legs.map((l, i) => (
        <path key={"l" + i} d={line(f.hip, l)} />
      ))}
      <Head at={f.head} face={f.face} />
      {f.extra === "prop" && (
        <rect
          x={36}
          y={-6}
          width={10}
          height={9}
          rx={2}
          className="fill-tape"
          strokeWidth={2}
        />
      )}
    </g>
  );
}

/** A generic landmark (tower with a gate), 60×120, base on y = 120. Never a real building's likeness. */
function Landmark() {
  return (
    <g className="fill-board/35 stroke-board" strokeWidth={2}>
      <rect x={8} y={60} width={44} height={60} />
      <rect x={18} y={24} width={24} height={36} />
      <path d="M14 24 L30 2 L46 24 Z" />
      <path d="M22 120 V100 a8 8 0 0 1 16 0 V120" className="fill-paper" />
    </g>
  );
}

const SIZES = { portrait: [100, 178], landscape: [200, 112] } as const;

/**
 * The framing diagram: a phone frame with thirds, the figure on its third, the landmark on the other,
 * and a side view of the phone height. Decorative words are in the caption, so the drawing is aria-hidden
 * by the caller or labelled with `label`.
 */
export function PoseDiagram({
  direction: d,
  label,
  people = 1,
}: {
  direction: Direction;
  label: string;
  people?: number;
}) {
  const [w, h] = SIZES[d.frame];
  const fx = d.frame === "portrait" ? 56 : 6;
  const fy = (200 - h) / 2;
  const ground = fy + h * 0.86;
  const third = (n: 1 | 2) => fx + (w * n) / 3;
  const personX = d.spot === "left" ? third(1) : third(2);
  const markX = d.spot === "left" ? third(2) : third(1);

  // Figure scale and baseline: wide = whole body, small; mid = waist up; close = head and shoulders.
  // Each size maps a slice of the 100-unit figure (from the top of the head) onto part of the frame height.
  const slice = { wide: [100, 0.6], mid: [76, 0.62], close: [40, 0.62] }[
    d.size
  ] as [number, number];
  const s =
    d.pose === "hands"
      ? (h * 0.7) / 100
      : (Math.min(h, w * 1.6) * slice[1]) / slice[0];
  const base =
    d.pose === "hands"
      ? fy + h
      : d.size === "wide"
        ? ground
        : fy + h + (100 - slice[0]) * s;
  const ms = d.size === "wide" ? (h * 0.7) / 120 : (h * 0.85) / 120;
  const mBase = d.size === "wide" ? ground : fy + h * 0.95;

  const phoneY = { low: 168, eye: 128, high: 84 }[d.height];
  const clip = "frame" + useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 320 200" role="img" aria-label={label} className="w-full">
      <defs>
        <clipPath id={clip}>
          <rect x={fx} y={fy} width={w} height={h} rx={6} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect x={fx} y={fy} width={w} height={h} className="fill-paper" />
        {d.size === "wide" && (
          <path
            d={`M${fx} ${ground} H${fx + w}`}
            className="stroke-board"
            strokeWidth={1.5}
          />
        )}
        <g
          transform={`translate(${markX - 30 * ms} ${mBase - 120 * ms}) scale(${ms})`}
          opacity={d.size === "wide" ? 1 : 0.6}
        >
          <Landmark />
        </g>
        <path
          d={`M${third(1)} ${fy} V${fy + h} M${third(2)} ${fy} V${fy + h} M${fx} ${fy + h / 3} H${fx + w} M${fx} ${fy + (2 * h) / 3} H${fx + w}`}
          className="stroke-slate"
          strokeWidth={1}
          strokeDasharray="3 4"
          opacity={0.6}
        />
        {/* Others first (behind): a half step back, toward the centre, a little smaller. */}
        {d.pose !== "hands" &&
          [1, 2].slice(0, Math.max(0, Math.min(2, people - 1))).map((n) => {
            const k = 0.86;
            const x =
              personX +
              (d.spot === "left" ? 1 : -1) * w * (n === 1 ? 0.13 : -0.13);
            const b =
              d.size === "wide"
                ? ground - h * 0.03
                : base - (base - (fy + h)) * 0.1;
            return (
              <g
                key={n}
                transform={`translate(${x - 30 * s * k} ${b - 100 * s * k}) scale(${s * k})`}
                opacity={0.75}
              >
                <LineFigure
                  pose="stand"
                  flip={n === 1 ? d.spot === "left" : d.spot === "right"}
                />
              </g>
            );
          })}
        {people > 0 && (
          <g
            transform={`translate(${personX - 30 * s} ${base - 100 * s}) scale(${s})`}
          >
            <LineFigure pose={d.pose} flip={d.spot === "right"} />
          </g>
        )}
      </g>
      <rect
        x={fx}
        y={fy}
        width={w}
        height={h}
        rx={6}
        fill="none"
        className="stroke-ink"
        strokeWidth={3}
      />
      {people > 3 && (
        <text
          x={fx + w - 8}
          y={fy + 18}
          textAnchor="end"
          className="fill-ink text-[12px] font-bold"
        >
          +{people - 3}
        </text>
      )}

      {/* Side view: how high the phone is. */}
      <g>
        <path d="M232 186 H314" className="stroke-board" strokeWidth={1.5} />
        {people > 0 && (
          <g transform="translate(262 108) scale(0.78)">
            <LineFigure
              pose={
                d.pose === "hands"
                  ? "stand"
                  : d.pose === "sit"
                    ? "sit"
                    : d.pose === "crouch"
                      ? "crouch"
                      : "stand"
              }
              flip
            />
          </g>
        )}
        <path
          d={`M250 ${phoneY} L284 ${d.pose === "sit" ? 142 : 132}`}
          className="stroke-slate"
          strokeWidth={1.5}
          strokeDasharray="3 3"
        />
        <rect
          x={240}
          y={phoneY - 9}
          width={10}
          height={18}
          rx={2}
          className="fill-tape stroke-ink"
          strokeWidth={2}
        />
        <text
          x={273}
          y={20}
          textAnchor="middle"
          className="fill-slate text-[11px]"
        >
          Phone height
        </text>
      </g>
    </svg>
  );
}
