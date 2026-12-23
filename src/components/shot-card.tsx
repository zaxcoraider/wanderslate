import { withNames, type Preferences } from "@/lib/planner";
import { sceneTitle } from "@/lib/titles";

export type ShotCardData = {
  scene: number;
  take?: number;
  location: string;
  title: string;
  beat?: string | null;
  pose?: string | null;
  angle?: string | null;
  expression?: string | null;
  prop?: string | null;
  dialogue?: string | null;
  note?: string | null;
};

/** The signature element: an index card with a clapperboard slate header. */
// `cast` (the owner's own trip only) swaps nicknames into the text on this screen; they never reach the AI or a shared book.
export function ShotCard({
  card: raw,
  className = "",
  cast,
}: {
  card: ShotCardData;
  className?: string;
  cast?: Preferences["cast"];
}) {
  const card = cast
    ? {
        ...raw,
        beat: withNames(raw.beat ?? null, cast),
        pose: withNames(raw.pose ?? null, cast),
        angle: withNames(raw.angle ?? null, cast),
      }
    : raw;
  const rows: [string, string | null | undefined][] = [
    ["Pose", card.pose],
    ["Angle", card.angle],
    ["Look", card.expression],
    ["Prop", card.prop],
  ];
  return (
    <article
      className={`relative overflow-hidden rounded border border-board bg-sheet ${className}`}
    >
      <header className="flex items-stretch bg-slab text-onslab">
        <div className="slate-stripes w-6 shrink-0" aria-hidden />
        <dl className="grid flex-1 grid-cols-[auto_auto_1fr] gap-x-4 px-3 py-2 text-xs">
          <dt className="text-onslab/70">Scene</dt>
          <dt className="text-onslab/70">Take</dt>
          <dt className="text-onslab/70">Location</dt>
          <dd className="title text-lg">{card.scene}</dd>
          <dd className="title text-lg">{card.take ?? 1}</dd>
          <dd className="title truncate text-lg">{card.location}</dd>
        </dl>
      </header>
      <div className="space-y-2 p-4 font-script">
        <h3 className="title text-lg">
          {sceneTitle(card.title, card.location)}
        </h3>
        {card.beat && <p className="text-sm">{card.beat}</p>}
        <dl className="space-y-1 text-sm">
          {rows.map(([label, value]) =>
            value ? (
              <div key={label} className="flex gap-2">
                <dt className="w-14 shrink-0 font-bold">{label}</dt>
                <dd>{value}</dd>
              </div>
            ) : null,
          )}
        </dl>
        {card.dialogue && (
          <p className="border-l-4 border-board pl-3 text-sm italic">
            &ldquo;{card.dialogue}&rdquo;
          </p>
        )}
      </div>
      {card.note && (
        <p className="tape drop-in mx-2 font-script mb-3 -rotate-1 px-4 py-2 text-sm font-bold text-ink">
          <span className="sr-only">Director&apos;s note: </span>
          {card.note}
        </p>
      )}
    </article>
  );
}
