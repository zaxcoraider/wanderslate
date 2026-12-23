"use client";

import { isGuestEmail } from "@/lib/account-rules";
import { fetchRetry } from "@/lib/retry";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { TripListSkeleton } from "@/components/skeleton";
import { RequireAuth } from "@/components/require-auth";
import { StylePoster } from "@/components/style-poster";
import { TravelGlobe } from "@/components/travel-globe";
import { TripCover as Cover } from "@/components/trip-cover";
import {
  anniversaries,
  byMonth,
  continueTrip,
  filterTrips,
  nextStep,
  STAGES,
  stageOf,
  travelStats,
  tripHref,
  yearRecaps,
  type Filter,
  type LibraryTrip,
} from "@/lib/library";
import { offlineIndex, reachable, type OfflineIndexEntry } from "@/lib/offline-trip";
import { STYLE_INFO } from "@/lib/schemas";

export default function DiariesPage() {
  return <RequireAuth>{(user) => <Library guest={isGuestEmail(user.email)} />}</RequireAuth>;
}

type View = "shelf" | "calendar" | "map";
const VIEWS: { id: View; label: string }[] = [
  { id: "shelf", label: "Shelf" },
  { id: "calendar", label: "Calendar" },
  { id: "map", label: "Map" },
];
const styleName = (s: LibraryTrip["style"]) => STYLE_INFO[s].name;
const href = tripHref;
const REMIND_KEY = "wanderslate:anniversary-reminders";

function Library({ guest }: { guest: boolean }) {
  const [trips, setTrips] = useState<LibraryTrip[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // No signal: the trips saved on this phone with "Save for offline".
  const [saved, setSaved] = useState<OfflineIndexEntry[] | null>(null);
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState<Filter["stage"]>("all");
  const [view, setView] = useState<View>("shelf");
  const [focus, setFocus] = useState<string | null>(null);
  const [remind, setRemind] = useState(true);
  const [starError, setStarError] = useState<string | null>(null);

  useEffect(() => {
    // Reading a saved preference after the first render keeps the server and browser HTML the same.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of a local preference
    setRemind(localStorage.getItem(REMIND_KEY) !== "off");
    void (async () => {
      const res = await fetchRetry("/api/library", { cache: "no-store" })
        .then(async (r) => ({ ok: r.ok, body: await r.json().catch(() => null) }))
        .catch(() => null);
      if (res?.ok && res.body?.ok) return setTrips(res.body.trips as LibraryTrip[]);
      if (offlineIndex().length && (!navigator.onLine || !(await reachable()))) return setSaved(offlineIndex());
      setError(res?.body?.message ?? "We couldn't load your trips. Check your connection and try again.");
    })();
  }, []);

  const shown = useMemo(() => (trips ? filterTrips(trips, { query, stage }, styleName) : []), [trips, query, stage]);
  const stats = useMemo(() => travelStats(trips ?? []), [trips]);
  const current = useMemo(() => (trips ? continueTrip(trips) : null), [trips]);
  const recaps = useMemo(() => yearRecaps(trips ?? []), [trips]);
  const dates = useMemo(() => (trips && remind ? anniversaries(trips) : []), [trips, remind]);

  async function star(t: LibraryTrip) {
    const favorite = !t.favorite;
    setStarError(null);
    setTrips((all) => all?.map((x) => (x.id === t.id ? { ...x, favorite } : x)) ?? null);
    const res = await fetchRetry(`/api/diaries/${t.id}/favorite`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ favorite }),
    })
      .then((r) => r.json())
      .catch(() => null);
    if (!res?.ok) {
      setTrips((all) => all?.map((x) => (x.id === t.id ? { ...x, favorite: !favorite } : x)) ?? null);
      setStarError(res?.message ?? "Couldn't save that star. Try again.");
    }
  }

  function toggleReminders(on: boolean) {
    localStorage.setItem(REMIND_KEY, on ? "on" : "off");
    setRemind(on);
  }

  const many = (trips?.length ?? 0) > 1;
  const places = (trips ?? [])
    .filter((t) => t.position)
    .filter((t, i, all) => all.findIndex((o) => o.place.toLowerCase() === t.place.toLowerCase()) === i)
    .map((t) => ({ id: t.id, name: t.place, lat: t.position![1], lng: t.position![0] }));

  return (
    <div className="w-full space-y-6">
      <h1 className="title text-2xl">My trips</h1>

      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {saved && <SavedOffline saved={saved} />}
      {!error && !saved && trips === null && <TripListSkeleton />}
      {trips?.length === 0 && <Empty />}

      {trips && trips.length > 0 && (
        <>
          {dates.map(({ trip, years }) => (
            <p key={trip.id} className="notice flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                🎞 <span className="font-bold">{years === 1 ? "A year ago" : `${years} years ago`} this week:</span> {trip.title}, {trip.place}.
              </span>
              <Link href={href(trip)} className="font-semibold underline underline-offset-4">
                Open the storybook
              </Link>
            </p>
          ))}

          {current && <ContinueCard trip={current} />}

          <section aria-labelledby="stats-h" className="space-y-2">
            <h2 id="stats-h" className="sr-only">
              Your travel in numbers
            </h2>
            <dl className="card grid grid-cols-3 gap-y-1 py-2 sm:grid-cols-6 sm:divide-x sm:divide-board/60">
              {(
                [
                  [stats.trips === 1 ? "Trip" : "Trips", stats.trips],
                  [stats.finished === 1 ? "Storybook" : "Storybooks", stats.finished],
                  [stats.places === 1 ? "Place" : "Places", stats.places],
                  [stats.countries === 1 ? "Country" : "Countries", stats.countries],
                  [stats.scenes === 1 ? "Scene" : "Scenes", stats.scenes],
                  [stats.photos === 1 ? "Photo kept" : "Photos kept", stats.photos],
                ] as const
              ).map(([label, n]) => (
                <div key={label} className="px-2 py-1 text-center">
                  <dd className="title text-2xl">{n}</dd>
                  <dt className="text-xs text-slate">{label}</dt>
                </div>
              ))}
            </dl>
          </section>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* One trip needs no search and no filters. */}
              {many && (
              <label className="w-full min-w-0 sm:w-auto sm:flex-1">
                <span className="sr-only">Search trips</span>
                <input
                  type="search"
                  className="field w-full"
                  placeholder="Search by title, place, country or style"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              )}
              <div role="radiogroup" aria-label="View" className="grid w-full grid-cols-3 overflow-hidden rounded-md border-2 border-ink sm:w-auto">
                {VIEWS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    aria-checked={view === v.id}
                    onClick={() => setView(v.id)}
                    className={"min-h-11 px-3 text-sm font-semibold " + (view === v.id ? "bg-slab text-onslab" : "bg-sheet")}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
            {many && (
            <div role="radiogroup" aria-label="Show" className="flex flex-wrap gap-2">
              {[{ id: "all", label: "All" }, ...STAGES, { id: "favorites", label: "★ Favourites" }].map((s) => {
                const n = s.id === "all" ? trips.length : s.id === "favorites" ? trips.filter((t) => t.favorite).length : trips.filter((t) => stageOf(t) === s.id).length;
                // An empty group is only in the way, unless it is the one being shown.
                if (n === 0 && stage !== s.id) return null;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={stage === s.id}
                    onClick={() => setStage(s.id as Filter["stage"])}
                    className={"min-h-11 rounded-full border-2 border-ink px-3 text-sm " + (stage === s.id ? "bg-tape font-bold" : "bg-sheet")}
                  >
                    {s.label} <span className="text-slate">{n}</span>
                  </button>
                );
              })}
            </div>
            )}
            {starError && (
              <p role="alert" className="alert">
                {starError}
              </p>
            )}
          </div>

          {shown.length === 0 && view !== "map" && (
            <p className="rounded border-2 border-dashed border-board p-6 text-center">
              No trips match. {query && <>Try a shorter search, or </>}
              <button type="button" className="underline underline-offset-4" onClick={() => (setQuery(""), setStage("all"))}>
                show all trips
              </button>
              .
            </p>
          )}

          {view === "shelf" && shown.length > 0 && <Shelf trips={shown} onStar={star} next={shown.length === trips.length} />}
          {view === "calendar" && shown.length > 0 && (
            <div className="space-y-6">
              {byMonth(shown).map((m) => (
                <section key={m.key} aria-label={m.label} className="space-y-2">
                  <h2 className="title text-lg">{m.label}</h2>
                  <ol className="space-y-2 border-l-4 border-tape pl-4">
                    {m.trips.map((t) => (
                      <li key={t.id}>
                        <TripRow trip={t} onStar={star} />
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          )}
          {view === "map" && (
            <section aria-label="Your travel map" className="-mx-5 grid overflow-x-clip px-5 items-start gap-6 sm:grid-cols-2">
              {places.length ? <TravelGlobe places={places} focus={focus} /> : <p className="notice">Your trips&apos; places will show on the globe.</p>}
              <div className="space-y-3">
                <h2 className="title text-lg">
                  {stats.places} {stats.places === 1 ? "place" : "places"} in {stats.countries || "—"} {stats.countries === 1 ? "country" : "countries"}
                </h2>
                {stats.countryNames.length > 0 && <p className="text-sm text-slate">{stats.countryNames.join(" · ")}</p>}
                <ul className="divide-y divide-board border-y border-board">
                  {places.map((p) => {
                    const here = (trips ?? []).filter((t) => t.place.toLowerCase() === p.name.toLowerCase());
                    return (
                      <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                        <button type="button" className="text-left underline-offset-4 hover:underline" onClick={() => setFocus(p.id)} aria-label={`Turn the globe to ${p.name}`}>
                          📍 <span className="font-semibold">{p.name}</span>
                          {here[0]?.country && here[0].country !== p.name && <span className="text-slate">, {here[0].country}</span>}
                        </button>
                        <span className="shrink-0 whitespace-nowrap text-xs text-slate">
                          {here.length} {here.length === 1 ? "trip" : "trips"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </section>
          )}

          {recaps.length > 0 && (
            <section aria-labelledby="recap-h" className="space-y-3">
              <h2 id="recap-h" className="title text-xl">
                Your year in film
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {recaps.map((r) => (
                  <article key={r.year} className={"flex items-center justify-between gap-6 rounded border-2 border-ink bg-slab p-4 text-onslab " + (recaps.length === 1 ? "sm:col-span-2 sm:p-6" : "")}>
                    <div className="min-w-0">
                    <p className="title text-3xl text-tape">{r.year}</p>
                    <p className="mt-1">
                      {r.stats.trips} {r.stats.trips === 1 ? "trip" : "trips"} · {r.stats.finished} {r.stats.finished === 1 ? "storybook" : "storybooks"} · {r.stats.photos}{" "}
                      {r.stats.photos === 1 ? "photo" : "photos"} kept
                    </p>
                    <p className="mt-1 text-sm text-onslab/80">
                      {r.firstPlace === r.lastPlace ? (
                        <>Filmed in {r.firstPlace}</>
                      ) : (
                        <>
                          From {r.firstPlace} to {r.lastPlace}
                        </>
                      )}
                      {r.stats.countries > 0 && (
                        <>
                          {" "}
                          · {r.stats.countries} {r.stats.countries === 1 ? "country" : "countries"}
                        </>
                      )}
                      {r.favoriteStyle && <> · mostly {STYLE_INFO[r.favoriteStyle].name.toLowerCase()}</>}
                    </p>
                    </div>
                    {recaps.length === 1 && (
                      <div aria-hidden className="hidden shrink-0 pr-2 sm:flex">
                        {trips
                          .filter((t) => t.createdAt.startsWith(String(r.year)))
                          .slice(0, 5)
                          .map((t, i) => (
                            <Cover key={t.id} trip={t} className={"h-32 w-24 rounded border-2 border-onslab " + (i ? "-ml-8 " : "") + (i % 2 ? "rotate-3" : "-rotate-3")} />
                          ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" className="mt-[0.1rem] size-5 shrink-0 accent-ink" checked={remind} onChange={(e) => toggleReminders(e.target.checked)} />
            Remind me here when a finished trip turns a year old
          </label>
        </>
      )}

      {guest ? (
        <p className="notice">
          These trips open only in this browser. <Link href="/account" className="font-semibold underline underline-offset-4">Save them to an account</Link> to
          keep them if you clear your data or change phones. No password needed.
        </p>
      ) : (
        <p className="border-t border-ink/10 pt-4 text-sm text-slate">
          Your trips are saved to your account. <Link href="/account" className="underline underline-offset-4">Account settings</Link>
        </p>
      )}
    </div>
  );
}

function Progress({ trip }: { trip: LibraryTrip }) {
  if (trip.status !== "shooting") return null;
  return (
    <span className="block">
      <span className="block h-1.5 overflow-hidden rounded bg-board/30" aria-hidden>
        <span className="block h-full bg-tape" style={{ width: `${Math.min(100, (trip.shot / trip.scenes) * 100)}%` }} />
      </span>
      <span className="text-xs text-slate">
        {trip.shot} of {trip.scenes} scenes shot
      </span>
    </span>
  );
}

function StarButton({ trip, onStar, className = "" }: { trip: LibraryTrip; onStar: (t: LibraryTrip) => void; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={trip.favorite}
      aria-label={(trip.favorite ? "Remove from favourites: " : "Add to favourites: ") + trip.title}
      onClick={() => onStar(trip)}
      className={"flex size-11 items-center justify-center rounded-full text-xl " + className}
    >
      <span aria-hidden className={trip.favorite ? "text-tape [text-shadow:0_0_2px_#1d2b3a]" : "text-onslab [text-shadow:0_0_3px_#1d2b3a]"}>
        {trip.favorite ? "★" : "☆"}
      </span>
    </button>
  );
}

function ContinueCard({ trip }: { trip: LibraryTrip }) {
  return (
    <section aria-label="Continue where you left off" className="flex items-center gap-4 rounded border-2 border-ink bg-sheet p-3 sm:p-4">
      <Cover trip={trip} eager className="h-24 w-18 shrink-0 rounded border border-ink/20" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate">Continue where you left off</p>
        <p className="title text-lg wrap-anywhere">{trip.title}</p>
        <Progress trip={trip} />
        <Link href={href(trip)} className="btn-primary mt-2 w-full px-3 text-sm sm:w-auto sm:px-5">
          {nextStep(trip)} →
        </Link>
      </div>
    </section>
  );
}

// How many columns the "next film" space takes, so the last row of the shelf is always full (2, 3 or 4 books a row).
const FILL_2 = ["col-span-2", "col-span-1"];
const FILL_3 = ["sm:col-span-3", "sm:col-span-2", "sm:col-span-1"];
const FILL_4 = ["md:col-span-4", "md:col-span-3", "md:col-span-2", "md:col-span-1"];

/** The free space on the shelf: room for the next film. */
function NextFilm({ count }: { count: number }) {
  const wide = count % 4 !== 3;
  return (
    <Link
      href="/trips/new"
      className={`flex min-h-44 items-center justify-between gap-6 overflow-hidden rounded-md border-2 border-dashed border-board p-4 no-underline hover:border-ink md:p-6 ${FILL_2[count % 2]} ${FILL_3[count % 3]} ${FILL_4[count % 4]}`}
    >
      <span className="block min-w-0 space-y-3">
        <span className="title block text-lg leading-tight md:text-xl">Your next film goes here</span>
        <span className="block text-sm text-slate">A walk in your own city counts. Four scenes take about an hour.</span>
        <span className="btn-primary px-4">Start a trip</span>
      </span>
      {wide && (
        <span aria-hidden className="hidden shrink-0 pr-2 md:flex">
          {(["mystery", "scifi", "adventure"] as const).map((s, i) => (
            <span key={s} className={`block w-28 ${i ? "-ml-10" : ""} ${["-rotate-6", "rotate-2", "rotate-6"][i]} ${i && count % 4 === 2 ? "hidden" : ""}`}>
              <StylePoster style={s} place="" />
            </span>
          ))}
        </span>
      )}
    </Link>
  );
}

function Shelf({ trips, onStar, next }: { trips: LibraryTrip[]; onStar: (t: LibraryTrip) => void; next: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 border-b-8 border-[#8a5a33] pb-2 sm:grid-cols-3 md:grid-cols-4">
    <ul className="contents" aria-label="Your trips">
      {trips.map((t, i) => {
        const stage = stageOf(t);
        return (
          <li key={t.id} className="relative">
            <Link
              href={href(t)}
              className="group block no-underline"
              aria-label={`${t.title}, ${t.place}. ${stage === "finished" ? "Storybook" : stage === "shooting" ? `Shooting, ${t.shot} of ${t.scenes} scenes` : "Planning"}`}
            >
              <span className="relative block aspect-[3/4] overflow-hidden rounded-r-md rounded-l-sm border-2 border-ink shadow-[4px_4px_0_#1d2b3a] transition-transform group-hover:-translate-y-1">
                <Cover trip={t} eager={i < 8} className="absolute inset-0 size-full" />
                <span className="absolute inset-y-0 left-0 w-2 bg-slab/40" aria-hidden />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/95 via-ink/70 to-transparent p-2 pt-8">
                  <span className="title block text-base leading-tight text-onslab wrap-anywhere">{t.title}</span>
                  <span className="block text-xs text-onslab/80">
                    {t.place} · {styleName(t.style)}
                  </span>
                </span>
                {stage !== "finished" && (
                  <span className="absolute left-3 top-2 rounded bg-tape px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-ink">
                    {stage === "planning" ? "Planning" : `${t.shot}/${t.scenes} shot`}
                  </span>
                )}
              </span>
            </Link>
            <StarButton trip={t} onStar={onStar} className="absolute right-0 top-0" />
          </li>
        );
      })}
    </ul>
    {next && <NextFilm count={trips.length} />}
    </div>
  );
}

function TripRow({ trip, onStar }: { trip: LibraryTrip; onStar: (t: LibraryTrip) => void }) {
  return (
    <div className="flex items-center gap-3 rounded border border-board bg-sheet p-2">
      <Cover trip={trip} className="h-16 w-12 shrink-0 rounded border border-ink/20" />
      <Link href={href(trip)} className="min-w-0 flex-1 no-underline">
        <span className="title block wrap-anywhere">{trip.title}</span>
        <span className="block text-xs text-slate">
          {new Date(trip.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · {trip.place} · {styleName(trip.style)} ·{" "}
          {STAGES.find((s) => s.id === stageOf(trip))!.label}
        </span>
        <Progress trip={trip} />
      </Link>
      <StarButton trip={trip} onStar={onStar} className="bg-slab/70" />
    </div>
  );
}

function Empty() {
  return (
    <div className="space-y-4 rounded border-2 border-dashed border-board p-8 text-center">
      <p className="title text-lg">Nothing in the can yet.</p>
      <p>Start one for your next trip, or for a walk in your own city. A short walk with 4 scenes takes about an hour.</p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <Link href="/trips/new" className="btn-primary">
          Start your first trip
        </Link>
        <Link href="/demo" className="underline underline-offset-4">
          See a finished storybook
        </Link>
      </div>
    </div>
  );
}

function SavedOffline({ saved }: { saved: OfflineIndexEntry[] }) {
  return (
    <section aria-label="Saved on this phone" className="space-y-3">
      <p role="status" className="notice">
        <span className="font-bold">No signal.</span> These trips are saved on this phone and open without signal.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {saved.map((t) => (
          <li key={t.id}>
            <Link href={`/trips/${t.id}`} className="block rounded border-2 border-ink bg-sheet p-4 hover:bg-tape/10">
              <span className="title block text-lg wrap-anywhere">{t.title}</span>
              <span className="text-xs text-slate">
                {t.scenes} scenes · saved {new Date(t.savedAt).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
