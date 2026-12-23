"use client";

import { travelStats, type LibraryTrip } from "@/lib/library";
import { STYLE_INFO } from "@/lib/schemas";
import { usePickedFilm } from "@/lib/use-film";

/** The account page's badge, like the one worn on a film set. It takes the colours of the picked film (tokens). */
export function CrewPass({ email, trips }: { email: string | null; trips: LibraryTrip[] | null }) {
  const film = usePickedFilm();
  const stats = trips?.length ? travelStats(trips) : null;
  return (
    <section aria-label={email ? "Your crew pass" : "Your guest pass"} className="overflow-hidden rounded-xl border-2 border-ink bg-sheet">
      <div className="bg-slab px-5 pb-4 pt-3 text-onslab">
        {/* The slot the lanyard goes through. */}
        <span aria-hidden className="mx-auto mb-3 block h-2.5 w-16 rounded-full bg-onslab/70" />
        <p className="flex items-baseline justify-between gap-3">
          <span className="title text-xl">{email ? "Crew pass" : "Guest pass"}</span>
          <span className="text-xs font-semibold">Wanderslate</span>
        </p>
      </div>
      <div aria-hidden className="slate-stripes h-3" />
      <div className="flex items-center gap-4 p-5 md:flex-col md:gap-3 md:py-7 md:text-center">
        <span aria-hidden className="title grid size-20 shrink-0 place-items-center rounded-full border-2 border-ink bg-tape text-3xl text-ontape md:size-28 md:text-[4rem]">
          {email ? email[0]!.toUpperCase() : "?"}
        </span>
        <div className="min-w-0">
          <p className="title text-xl">{email ? "Director" : "Visiting director"}</p>
          <p className="mt-1 text-sm wrap-anywhere">{email ?? "Not signed in"}</p>
          {film && <p className="mt-1 text-xs text-slate">Now in {STYLE_INFO[film].name} colours</p>}
        </div>
      </div>
      {stats && (
        <dl className="grid grid-cols-3 border-t border-board/70 text-center">
          {(
            [
              [stats.trips === 1 ? "Trip" : "Trips", stats.trips],
              [stats.photos === 1 ? "Scene shot" : "Scenes shot", stats.photos],
              [stats.places === 1 ? "Place" : "Places", stats.places],
            ] as const
          ).map(([label, n]) => (
            <div key={label} className="flex flex-col-reverse border-l border-board/70 px-1 py-3 first:border-l-0">
              <dt className="text-xs text-slate">{label}</dt>
              <dd className="title text-2xl">{n}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
