"use client";

import { useState } from "react";
import {
  cameraShy,
  describeFraming,
  forGroup,
  groupTip,
  inferDirection,
  seated,
  soloSteps,
  POSE_LABEL,
} from "@/lib/direction";
import { PoseDiagram } from "./pose-diagram";

type Mode = "shot" | "shy" | "seated" | "solo";

type Props = {
  card: { pose?: string | null; angle?: string | null; prop?: string | null };
  landmark: string;
  /** How many people are in the shot (the trip's cast). */
  people?: number;
  /** The lead's role for this scene, for the group tip ("Detective"). */
  lead?: string;
  /** Scenery-only: nobody in the frame, and the director's note won't ask for a person. */
  scenery?: boolean;
  onScenery?: (on: boolean) => void;
};

/** "How to frame it": a pose and framing diagram for one shot card, with easier alternatives. */
export function FrameGuide({
  card,
  landmark,
  people = 1,
  lead,
  scenery = false,
  onScenery,
}: Props) {
  const [mode, setMode] = useState<Mode>(scenery ? "shy" : "shot");
  const base = forGroup(inferDirection(card), people);
  const shy = cameraShy(base, card.prop);
  const [pick, setPick] = useState(scenery ? shy.length : 0);
  const showScenery = mode === "shy" && pick === shy.length;
  const d =
    mode === "seated"
      ? seated(base)
      : mode === "shy"
        ? (shy[pick]?.direction ?? { ...base, size: "wide" as const })
        : base;
  const inFrame = showScenery ? 0 : d.pose === "hands" ? 1 : people;
  const caption = showScenery
    ? `${d.frame === "portrait" ? "Upright" : "Sideways"} phone. ${landmark} on its own, a little off-centre, with sky or street around it.`
    : describeFraming(d, landmark);
  const tip = inFrame > 1 && mode !== "solo" ? groupTip(people, lead) : null;
  const modes: [Mode, string][] = [
    ["shot", "Shot"],
    ["shy", "Camera-shy"],
    ["seated", "Seated"],
    ["solo", people > 1 ? "Timer" : "Solo"],
  ];
  function choose(i: number) {
    setPick(i);
    onScenery?.(i === shy.length);
  }
  return (
    <section
      aria-labelledby="frame-guide"
      className="rounded border border-board bg-sheet p-4"
    >
      <h2 id="frame-guide" className="title text-lg">
        How to frame it
      </h2>
      <div
        role="group"
        aria-label="Show"
        className="mt-2 grid grid-cols-[1fr_auto_1fr_1fr] gap-0.5 sm:grid-cols-4 rounded-md border border-board p-1"
      >
        {modes.map(([key, name]) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            className="btn min-h-10 px-1 text-xs whitespace-nowrap aria-pressed:bg-slab aria-pressed:text-onslab"
            onClick={() => setMode(key)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="mt-3">
        <PoseDiagram
          direction={d}
          people={inFrame}
          label={
            (showScenery ? "Scenery only. " : POSE_LABEL[d.pose] + ". ") +
            caption
          }
        />
      </div>
      <p className="mt-2 text-sm" aria-live="polite">
        <span className="font-bold">
          {showScenery ? "Scenery only." : POSE_LABEL[d.pose] + "."}
        </span>{" "}
        {caption}
      </p>
      {tip && (
        <p className="mt-2 border-l-4 border-board pl-3 text-sm">{tip}</p>
      )}
      {mode === "shy" && (
        <div className="mt-3 space-y-2">
          {[
            ...shy.map((s) => s.line),
            "Scenery only: the landmark, nobody in the frame.",
          ].map((line, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={pick === i}
              className="btn-secondary w-full px-3 text-left text-sm aria-pressed:border-tape aria-pressed:bg-tape/20"
              onClick={() => choose(i)}
            >
              {line}
            </button>
          ))}
          {showScenery && (
            <p className="text-sm text-slate">
              The director&apos;s note won&apos;t ask for a person in this
              scene.
            </p>
          )}
        </div>
      )}
      {mode === "seated" && (
        <p className="mt-2 text-sm text-slate">
          Find a bench, step or low wall nearby. Keep the same action and look.
        </p>
      )}
      {mode === "solo" && (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
          {soloSteps(base).map((step) => (
            <li key={step}>{step}</li>
          ))}
          {people > 1 && (
            <li>
              Leave a gap on your third for whoever sets the timer, so they can
              run in.
            </li>
          )}
        </ol>
      )}
    </section>
  );
}
