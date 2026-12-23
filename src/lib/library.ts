import type { StoryStyle } from "./schemas";

/** One trip on My trips, as the library route sends it. */
export type LibraryTrip = {
  id: string;
  title: string;
  place: string;
  country: string | null;
  position: [number, number] | null;
  style: StoryStyle;
  status: "draft" | "shooting" | "assembled";
  scenes: number;
  shot: number;
  favorite: boolean;
  /** A walk is saved but the script isn't written yet. */
  walkSaved?: boolean;
  cover: string | null;
  /** The full-size photo, for older photos that have no small copy. */
  coverFull?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Stage = "planning" | "shooting" | "finished";
export const STAGES: { id: Stage; label: string }[] = [
  { id: "planning", label: "Planning" },
  { id: "shooting", label: "Shooting" },
  { id: "finished", label: "Finished" },
];

/** Planning = no script yet; shooting = script written, storybook not made; finished = storybook made. */
export function stageOf(t: Pick<LibraryTrip, "status">): Stage {
  return t.status === "draft" ? "planning" : t.status === "shooting" ? "shooting" : "finished";
}

/** What to do next on an unfinished trip, as a button label. */
export function nextStep(t: Pick<LibraryTrip, "status" | "scenes" | "shot" | "walkSaved">): string {
  if (t.status === "draft") return t.walkSaved ? "Finish planning your walk" : "Plan the walk and write the script";
  if (t.status === "assembled") return "Open the storybook";
  if (t.shot >= t.scenes) return "Make the storybook";
  return `Shoot scene ${t.shot + 1} of ${t.scenes}`;
}

/** Where a trip opens: its storybook once made, its storyboard before that. */
export const tripHref = (t: Pick<LibraryTrip, "id" | "status">) => (t.status === "assembled" ? `/trips/${t.id}/view` : `/trips/${t.id}`);

/** The trip to show off: the newest storybook, or the newest trip when none is finished. */
export function latestTrip(trips: LibraryTrip[]): LibraryTrip | null {
  const newest = [...trips].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return newest.find((t) => t.status === "assembled") ?? newest[0] ?? null;
}

/** The unfinished trip touched most recently, if any. */
export function continueTrip(trips: LibraryTrip[]): LibraryTrip | null {
  return trips.filter((t) => t.status !== "assembled").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
}

const fold = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export type Filter = { query?: string; stage?: Stage | "all" | "favorites" };

/** Search (title, place, country, style) and filter (stage or favourites). Favourites come first in every view. */
export function filterTrips(trips: LibraryTrip[], f: Filter, styleName: (s: StoryStyle) => string = (s) => s): LibraryTrip[] {
  const words = fold(f.query ?? "").split(/\s+/).filter(Boolean);
  return trips
    .filter((t) => (f.stage === "favorites" ? t.favorite : !f.stage || f.stage === "all" || stageOf(t) === f.stage))
    .filter((t) => {
      const hay = fold([t.title, t.place, t.country ?? "", styleName(t.style)].join(" "));
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.createdAt.localeCompare(a.createdAt));
}

export type Stats = { trips: number; finished: number; scenes: number; photos: number; places: number; countries: number; countryNames: string[] };

export function travelStats(trips: LibraryTrip[]): Stats {
  const places = new Set(trips.map((t) => fold(t.place)));
  const countryNames = [...new Set(trips.map((t) => t.country).filter((c): c is string => !!c))].sort();
  return {
    trips: trips.length,
    finished: trips.filter((t) => t.status === "assembled").length,
    scenes: trips.reduce((n, t) => n + (t.status === "draft" ? 0 : t.scenes), 0),
    photos: trips.reduce((n, t) => n + t.shot, 0),
    places: places.size,
    countries: countryNames.length,
    countryNames,
  };
}

/** Trips grouped by the month they were started, newest month first ("December 2026"). */
export function byMonth(trips: LibraryTrip[], locale?: string): { key: string; label: string; trips: LibraryTrip[] }[] {
  const groups = new Map<string, LibraryTrip[]>();
  for (const t of [...trips].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const key = t.createdAt.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  return [...groups].map(([key, list]) => ({
    key,
    label: new Date(`${key}-15T12:00:00Z`).toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" }),
    trips: list,
  }));
}

export type Recap = { year: number; stats: Stats; favoriteStyle: StoryStyle | null; firstPlace: string; lastPlace: string };

/** A year in film: one recap per year that has trips, newest first. */
export function yearRecaps(trips: LibraryTrip[]): Recap[] {
  const years = [...new Set(trips.map((t) => Number(t.createdAt.slice(0, 4))))].sort((a, b) => b - a);
  return years.map((year) => {
    const list = trips.filter((t) => Number(t.createdAt.slice(0, 4)) === year).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const counts = new Map<StoryStyle, number>();
    for (const t of list) counts.set(t.style, (counts.get(t.style) ?? 0) + 1);
    // Only a clear favourite counts (no ties).
    const ranked = [...counts].sort((a, b) => b[1] - a[1]);
    const favoriteStyle = ranked[0] && ranked[0][1] > (ranked[1]?.[1] ?? 0) ? ranked[0][0] : null;
    return { year, stats: travelStats(list), favoriteStyle, firstPlace: list[0]!.place, lastPlace: list.at(-1)!.place };
  });
}

/** Finished trips whose start date was about a year ago or more (same week of the year), for "revisit" reminders. */
export function anniversaries(trips: LibraryTrip[], now = new Date()): { trip: LibraryTrip; years: number }[] {
  const day = (d: Date) => Math.floor(Date.UTC(2000, d.getUTCMonth(), d.getUTCDate()) / 86_400_000);
  return trips
    .filter((t) => t.status === "assembled")
    .map((t) => {
      const d = new Date(t.createdAt);
      const years = now.getUTCFullYear() - d.getUTCFullYear();
      const gap = Math.abs(day(now) - day(d));
      return { trip: t, years, near: Math.min(gap, 366 - gap) <= 3 };
    })
    .filter((a) => a.years >= 1 && a.near)
    .map(({ trip, years }) => ({ trip, years }));
}
