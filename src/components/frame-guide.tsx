"use client";

import { useState } from "react";
import { cameraShy, describeFraming, inferDirection, seated, soloSteps, POSE_LABEL } from "@/lib/direction";
import { PoseDiagram } from "./pose-diagram";

type Mode = "shot" | "shy" | "seated" | "solo";
const MODES: [Mode, string][] = [
  ["shot", "Shot"],
  ["shy", "Camera-shy"],
  ["seated", "Seated"],
  ["solo", "Solo"],
];

/** "How to frame it": a pose and framing diagram for one shot card, with easier alternatives. */
export function FrameGuide({ card, landmark }: { card: { pose?: string | null; angle?: string | null; prop?: string | null }; landmark: string }) {
  const [mode, setMode] = useState<Mode>("shot");
  const base = inferDirection(card);
  const shy = cameraShy(base, card.prop);
  const [pick, setPick] = useState(0);
  const d = mode === "seated" ? seated(base) : mode === "shy" ? shy[pick]!.direction : base;
  const caption = describeFraming(d, landmark);
  return (
    <section aria-labelledby="frame-guide" className="rounded border border-board bg-white p-4">
      <h2 id="frame-guide" className="title text-lg">
        How to frame it
      </h2>
      <div role="group" aria-label="Show" className="mt-2 grid grid-cols-[5fr_11fr_7fr_5fr] rounded-md border border-board p-1">
        {MODES.map(([key, name]) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            className="btn min-h-10 px-1 text-xs whitespace-nowrap aria-pressed:bg-ink aria-pressed:text-paper"
            onClick={() => setMode(key)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="mt-3">
        <PoseDiagram direction={d} label={POSE_LABEL[d.pose] + ". " + caption} />
      </div>
      <p className="mt-2 text-sm" aria-live="polite">
        <span className="font-bold">{POSE_LABEL[d.pose]}.</span> {caption}
      </p>
      {mode === "shy" && (
        <div className="mt-3 space-y-2">
          {shy.map((s, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={pick === i}
              className="btn-secondary w-full px-3 text-left text-sm aria-pressed:border-tape aria-pressed:bg-tape/20"
              onClick={() => setPick(i)}
            >
              {s.line}
            </button>
          ))}
          <p className="text-sm text-slate">Or shoot the landmark on its own, with nobody in the frame.</p>
        </div>
      )}
      {mode === "seated" && <p className="mt-2 text-sm text-slate">Find a bench, step or low wall nearby. Keep the same action and look.</p>}
      {mode === "solo" && (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
          {soloSteps(base).map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
    </section>
  );
}
