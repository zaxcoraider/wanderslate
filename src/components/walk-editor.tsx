"use client";

import { useEffect, useRef, useState } from "react";
import {
  estimate,
  legs,
  recommend,
  scoutSchema,
  selectedStops,
  shorterWalk,
  dayCount,
  dayIndex,
  preferenceSchema,
  savedWalkSchema,
  splitDays,
  breakAfter,
  withoutStop,
  type Ends,
  type Stop,
  type Preferences,
} from "@/lib/planner";
import { fitMap, spreadPins } from "@/lib/map-fit";
import { directionsUrl, routeUrl } from "@/lib/maps";
import { TripOptions } from "./trip-options";
import { AddLandmark } from "./add-landmark";
import { SunHint } from "./sun-hint";
import { WeatherHint } from "./weather-hint";
import { StreetLine } from "./street-line";
import { useStopHours } from "@/lib/use-stop-hours";
import type { DiaryRow } from "@/lib/types";
import Link from "next/link";

type Props = {
  trip: DiaryRow;
  initial: Preferences;
  write: (
    readyMade: boolean,
    order?: string[],
    preferences?: Preferences,
  ) => void;
  problem: string | null;
};

export function WalkEditor({ trip, initial, write, problem }: Props) {
  const [plan, setPlan] = useState(initial);
  const [pool, setPool] = useState<Stop[]>([]);
  const [route, setRoute] = useState<Stop[]>([]);
  const [edit, setEdit] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [attempt, retry] = useState(0);
  const [ends, setEnds] = useState<Ends>({});
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [added, setAdded] = useState<Stop | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [streets, setStreets] = useState(false);
  const hours = useStopHours(trip.id, route.map((p) => p.id));
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  // Saved on the trip as the traveller edits (so the walk survives closing the tab and opens from My trips).
  const [save, setSave] = useState<{ state: "idle" | "saving" | "saved" | "failed"; at?: string }>({ state: "idle" });
  const [parked, setParked] = useState(false);
  const loaded = useRef(false);
  const list = useRef<HTMLOListElement>(null);
  const request = useRef<Promise<{
    ok: boolean;
    message?: string;
    places?: unknown;
  }> | null>(null);
  const key = "wanderslate:walk:" + trip.id;

  useEffect(() => {
    let live = true;
    const response = (request.current ??= fetch(
      "/api/diaries/" + trip.id + "/scout",
      { method: "POST" },
    ).then((res) => res.json()));
    void response
      .then((body) => {
        if (!live) return;
        if (!body.ok) {
          setError(body.message || "Could not load the stops. Try again.");
          return;
        }
        const places = scoutSchema.parse(body.places);
        const server = savedWalkSchema.safeParse(body.walk).data ?? null;
        if (places.length < trip.scene_count) {
          setError(
            "Only " +
              places.length +
              " stops nearby. Try a larger area or a ready-made script.",
          );
          return;
        }
        setPool(places);
        let saved = null;
        let removed = new Set<string>();
        try {
          const ids = JSON.parse(sessionStorage.getItem(key) ?? "null");
          if (Array.isArray(ids))
            saved = selectedStops(places, ids, trip.scene_count);
          const extra = JSON.parse(
            sessionStorage.getItem(key + ":extra") ?? "null",
          );
          if (extra && Array.isArray(extra.skip))
            removed = new Set(
              extra.skip.filter((x: unknown) => typeof x === "string"),
            );
          if (saved && extra?.ends)
            setEnds({ start: !!extra.ends.start, end: !!extra.ends.end });
        } catch {
          /* Private browsing may not have storage. */
        }
        // Nothing in this tab: open the walk saved on the trip (another visit, another device).
        if (!saved && server) {
          saved = selectedStops(places, server.ids, trip.scene_count);
          if (saved) {
            removed = new Set(server.skip);
            setEnds({ start: !!server.ends.start, end: !!server.ends.end });
            setSave({ state: "saved" });
          }
        }
        // Never hide so many places that a full walk can't be made.
        if (places.filter((p) => !removed.has(p.id)).length < trip.scene_count)
          removed = new Set();
        setSkip(removed);
        setRoute(
          saved ?? recommend(places, trip.scene_count, initial, removed),
        );
        loaded.current = true;
      })
      .catch(() => {
        if (live)
          setError(
            "Could not scout the area. Check your connection and try again.",
          );
      });
    return () => {
      live = false;
    };
  }, [trip.id, trip.scene_count, key, attempt, initial]);

  function apply(
    next: Stop[],
    msg: string,
    nextEnds: Ends = ends,
    nextSkip: Set<string> = skip,
  ) {
    setRoute(next);
    setEnds(nextEnds);
    setSkip(nextSkip);
    setNotice(msg);
    try {
      sessionStorage.setItem(key, JSON.stringify(next.map((p) => p.id)));
      sessionStorage.setItem(
        key + ":extra",
        JSON.stringify({ ends: nextEnds, skip: [...nextSkip] }),
      );
    } catch {}
  }
  async function saveWalk(): Promise<boolean> {
    if (!route.length) return false;
    setSave({ state: "saving" });
    const preferences = preferenceSchema.safeParse(plan);
    const res = await fetch(`/api/diaries/${trip.id}/walk`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        walk: { ids: route.map((p) => p.id), ends, skip: [...skip] },
        ...(preferences.success ? { preferences: preferences.data } : {}),
      }),
    })
      .then((r) => r.json())
      .catch(() => null);
    setSave(res?.ok ? { state: "saved", at: res.savedAt } : { state: "failed" });
    return !!res?.ok;
  }
  const saveRef = useRef(saveWalk);
  useEffect(() => {
    saveRef.current = saveWalk;
  });
  // Save a moment after each change (one request per burst of edits).
  const changeKey = JSON.stringify([route.map((p) => p.id), ends, [...skip], plan]);
  const firstKey = useRef<string | null>(null);
  useEffect(() => {
    if (!loaded.current || !route.length) return;
    firstKey.current ??= changeKey;
    if (firstKey.current === changeKey) return; // what was just loaded is already saved (or is a fresh suggestion)
    firstKey.current = "";
    const t = setTimeout(() => void saveRef.current(), 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- changeKey stands for the walk and plan
  }, [changeKey]);

  /** Moving a stop into or out of a pinned end unpins that end. */
  function unpinned(i: number, j: number): Ends {
    const last = route.length - 1;
    return {
      start: ends.start && i !== 0 && j !== 0,
      end: ends.end && i !== last && j !== last,
    };
  }
  function move(i: number, j: number) {
    const next = [...route];
    [next[i], next[j]] = [next[j]!, next[i]!];
    apply(next, "Moved to stop " + (j + 1) + ".", unpinned(i, j));
    setEdit(j);
  }
  /** Drag and drop: take stop i out and put it at position j (the move buttons swap neighbours instead). */
  function relocate(i: number, j: number) {
    if (i === j) return;
    const next = [...route];
    const [stop] = next.splice(i, 1);
    next.splice(j, 0, stop!);
    apply(next, stop!.name + " moved to stop " + (j + 1) + ".", unpinned(i, j));
    setEdit(null);
  }
  function pin(i: number, at: "start" | "end") {
    const next = route.filter((_, j) => j !== i);
    if (at === "start") next.unshift(route[i]!);
    else next.push(route[i]!);
    const nextEnds = { ...ends, [at]: true };
    // Pinning a stop that was the other pinned end frees that end.
    if (at === "start" && i === route.length - 1) nextEnds.end = false;
    if (at === "end" && i === 0) nextEnds.start = false;
    apply(
      next,
      route[i]!.name +
        (at === "start"
          ? " is now where you start."
          : " is now where you finish."),
      nextEnds,
    );
    setEdit(at === "start" ? 0 : next.length - 1);
  }
  function unpin(at: "start" | "end") {
    apply(
      route,
      at === "start"
        ? "Your start is free to change again."
        : "Your finish is free to change again.",
      { ...ends, [at]: false },
    );
  }
  function remove(i: number) {
    const gone = route[i]!;
    const nextSkip = new Set(skip).add(gone.id);
    const next = withoutStop(pool, route, i, nextSkip);
    if (!next) {
      setNotice(
        "There are no other nearby landmarks to swap in. Add one below first.",
      );
      return;
    }
    const last = route.length - 1;
    apply(
      next,
      "Removed " + gone.name + ". " + next[i]!.name + " takes its place.",
      { start: ends.start && i !== 0, end: ends.end && i !== last },
      nextSkip,
    );
    setEdit(null);
  }

  if (error)
    return (
      <div className="space-y-3">
        <p role="alert">{error}</p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              request.current = null;
              setError("");
              retry((n) => n + 1);
            }}
          >
            Try again
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => write(true)}
          >
            Use a ready-made script
          </button>
        </div>
      </div>
    );
  if (!route.length) return <p role="status">Scouting nearby landmarks…</p>;
  const days = dayCount(plan, route.length);
  const starts = splitDays(route, days);
  const dayStops = starts.map((s, d) => route.slice(s, starts[d + 1] ?? route.length));
  const dayEst = dayStops.map((d) => estimate(d));
  // Totals add up the days: getting from one day's end to the next day's start isn't part of the walk.
  const e = dayEst.reduce((t, d) => ({ metres: t.metres + d.metres, walk: t.walk + d.walk, minutes: t.minutes + d.minutes }), { metres: 0, walk: 0, minutes: 0 });
  // Close stops would hide each other's numbers on a phone: spread them so each can be read and tapped.
  const pins = spreadPins(fitMap(route.map((p) => p.position), 400, 150).pins, 400, 150, 36);
  // Limits are per day; walking between days doesn't count.
  const overKm = dayEst.some((d) => d.metres > plan.km * 1000);
  const over = overKm || dayEst.some((d) => d.minutes > plan.minutes);
  const others = pool.filter((p) => !route.includes(p) && !skip.has(p.id));
  const ids = route.map((p) => p.id);
  const parts = legs(route);
  // Breaks restart each day, and there's no walk from one day's last stop to the next day's first.
  const breaks = starts.flatMap((s, d) => breakAfter(legs(dayStops[d]!).map((l) => l.minutes)).map((i) => s + i));
  const dayEnd = (i: number) => days > 1 && starts.includes(i + 1);
  const whole = routeUrl(route);
  const last = route.length - 1;
  return (
    <section className="space-y-4">
      <div className="card p-4">
        <h2 className="title text-xl">Review your walk</h2>
        <div className="my-3" aria-live="polite">
          <p className="title text-lg">
            {days > 1 ? `${days} days · ` : ""}~{(e.metres / 1000).toFixed(1)} km · {e.minutes} min
            {days > 1 && <span className="text-sm text-slate"> in all</span>}
          </p>
          <p className="text-sm text-slate">
            Estimate · {e.walk} min walking + {route.length * 10} min shooting.
            {streets ? " The map shows the walk on real streets." : " Check paths and access in Maps."}
          </p>
          {over && (
            <p className="mt-2 border-l-4 border-tape pl-3 text-sm">
              Over your {overKm ? "walking" : "time"} limit{days > 1 ? " on a day" : ""}.
              Swap a stop or change your plan.
            </p>
          )}
        </div>
        <div
          className="relative rounded bg-board/15"
          style={{ aspectRatio: "400/150" }}
        >
          <svg
            viewBox="0 0 400 150"
            className="absolute inset-0 w-full"
            aria-hidden
          >
            <defs>
              <pattern
                id="squares"
                width="18"
                height="18"
                patternUnits="userSpaceOnUse"
              >
                <path d="M18 0H0V18" className="stroke-board/40" fill="none" />
              </pattern>
            </defs>
            <rect width="400" height="150" fill="url(#squares)" />
            {!streets && (
              <polyline
                points={pins.map((p) => p.left * 4 + "," + p.top * 1.5).join(" ")}
                fill="none"
                strokeWidth="2"
                strokeDasharray="5 4"
                className="stroke-ink"
              />
            )}
            <StreetLine tripId={trip.id} ids={ids} positions={route.map((p) => p.position)} onPath={setStreets} />
          </svg>
          {pins.map((pin, i) => (
            <button
              type="button"
              key={i}
              aria-label={"Stop " + (i + 1) + ": " + route[i]!.name}
              title={route[i]!.name}
              onClick={() => setEdit(edit === i ? null : i)}
              style={{ left: pin.left + "%", top: pin.top + "%" }}
              className={
                "title absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-content-center rounded-full border-2 border-ink hover:scale-110 " +
                (edit === i ? "z-10 bg-ink text-paper" : "bg-tape text-ink")
              }
            >
              {i + 1}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate">
          Stop order · tap a number to edit that stop · {streets ? "the line follows real streets" : "straight lines between landmarks"}
        </p>
        {days > 1 ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {dayStops.map((d, i) => {
              const url = routeUrl(d);
              return url ? (
                <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="btn-secondary flex items-center justify-center">
                  Day {i + 1} in Maps ↗
                </a>
              ) : null;
            })}
          </div>
        ) : whole && (
          <a
            href={whole}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary mt-3 flex w-full items-center justify-center"
          >
            Whole walk in Maps ↗
          </a>
        )}
        <SunHint position={route[0]!.position} minutes={e.minutes} />
        <WeatherHint position={route[0]!.position} minutes={e.minutes} />
        <details>
          <summary className="cursor-pointer py-3 text-sm underline underline-offset-4">
            {plan.mode} · {days > 1 ? `${days} days · ` : ""}
            {plan.minutes} min · {plan.km} km{days > 1 ? " a day" : ""} · Edit plan
          </summary>
          <TripOptions plan={plan} onChange={setPlan} />
          <button
            className="btn-secondary mt-4 w-full"
            type="button"
            onClick={() => {
              apply(
                recommend(pool, trip.scene_count, plan, skip),
                "Updated the stops for your preferences.",
                {},
              );
              setEdit(null);
            }}
          >
            Suggest new stops
          </button>
        </details>
      </div>
      <p className="text-xs text-slate">Drag ⠿ to reorder, or use the arrows under Edit.</p>
      <ol ref={list} className="divide-y divide-board border-y border-board">
        {route.map((p, i) => (
          <li
            key={p.id}
            data-stop={i}
            className={
              "py-2 transition-opacity " +
              (drag?.from === i ? "opacity-40 " : "") +
              (drag && drag.to === i && drag.from !== i ? (drag.to < drag.from ? "shadow-[inset_0_4px_var(--color-tape)]" : "shadow-[inset_0_-4px_var(--color-tape)]") : "")
            }
          >
            {days > 1 && starts.includes(i) && (
              <p className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 rounded bg-ink px-3 py-1.5 text-paper">
                <span className="title text-md">Day {dayIndex(starts, i) + 1}</span>
                <span className="text-xs text-paper/80">
                  {dayStops[dayIndex(starts, i)]!.length} stops · ~{(dayEst[dayIndex(starts, i)]!.metres / 1000).toFixed(1)} km · {dayEst[dayIndex(starts, i)]!.minutes} min
                </span>
              </p>
            )}
            <div className="flex items-center gap-3">
              {/* Pointer drag (mouse and touch). Keyboard and screen-reader users have the move buttons under Edit. */}
              <span
                aria-hidden
                className="-mr-1 flex h-11 w-7 shrink-0 cursor-grab touch-none select-none items-center justify-center text-lg text-slate active:cursor-grabbing"
                title="Drag to reorder"
                onPointerDown={(ev) => {
                  ev.currentTarget.setPointerCapture(ev.pointerId);
                  setDrag({ from: i, to: i });
                }}
                onPointerMove={(ev) => {
                  if (!drag) return;
                  const rows = [...(list.current?.querySelectorAll<HTMLLIElement>("li[data-stop]") ?? [])];
                  const hit = rows.findIndex((r) => {
                    const b = r.getBoundingClientRect();
                    return ev.clientY >= b.top && ev.clientY < b.bottom;
                  });
                  if (hit >= 0 && hit !== drag.to) setDrag({ ...drag, to: hit });
                }}
                onPointerUp={() => {
                  if (drag) relocate(drag.from, drag.to);
                  setDrag(null);
                }}
                onPointerCancel={() => setDrag(null)}
              >
                ⠿
              </span>
              <span className="title flex size-8 shrink-0 items-center justify-center rounded bg-ink text-md text-paper">
                {i + 1}
              </span>
              <span className="flex-1">
                <span className="title block text-md wrap-anywhere">
                  {p.name}
                </span>
                {((i === 0 && ends.start) || (i === last && ends.end)) && (
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate">
                    📌 {i === 0 ? "Start" : "Finish"}
                  </span>
                )}
                {hours[p.id] && (
                  <span className="block text-xs text-slate" title="Opening hours from map data, local time. Check before you go.">
                    🕘 {hours[p.id]!.join(" · ")}
                  </span>
                )}
              </span>
              <button
                type="button"
                className="btn px-2 text-sm underline underline-offset-4"
                aria-expanded={edit === i}
                aria-label={(edit === i ? "Done editing " : "Edit ") + p.name}
                onClick={() => setEdit(edit === i ? null : i)}
              >
                {edit === i ? "Done" : "Edit"}
              </button>
            </div>
            {edit === i && (
              <div className="mt-2 space-y-3 pb-2">
                <p className="text-sm text-slate">{p.address}</p>
                <a
                  href={directionsUrl(p.position[1], p.position[0])}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-sm underline underline-offset-4"
                >
                  Directions to this stop ↗
                </a>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn-secondary px-1"
                    disabled={i === 0}
                    onClick={() => move(i, i - 1)}
                  >
                    ↑ Earlier
                  </button>
                  <button
                    type="button"
                    className="btn-secondary px-1"
                    disabled={i === route.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    ↓ Later
                  </button>
                  {i === 0 && ends.start ? (
                    <button
                      type="button"
                      className="btn-secondary px-1"
                      onClick={() => unpin("start")}
                    >
                      Unpin start
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-secondary px-1"
                      onClick={() => pin(i, "start")}
                    >
                      Start here
                    </button>
                  )}
                  {i === last && ends.end ? (
                    <button
                      type="button"
                      className="btn-secondary px-1"
                      onClick={() => unpin("end")}
                    >
                      Unpin finish
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-secondary px-1"
                      onClick={() => pin(i, "end")}
                    >
                      Finish here
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-secondary w-full"
                  onClick={() => remove(i)}
                >
                  Remove from walk
                </button>
                {others.length ? (
                  <select
                    className="field w-full text-sm"
                    aria-label="Replace stop"
                    value=""
                    onChange={(e) => {
                      const selected = others.find(
                        (o) => o.id === e.target.value,
                      );
                      if (selected) {
                        apply(
                          route.map((q, j) => (j === i ? selected : q)),
                          "Replaced stop " + (i + 1) + ".",
                        );
                        setAdded(null);
                        setEdit(null);
                      }
                    }}
                  >
                    <option value="" disabled>
                      Replace with…
                    </option>
                    {others.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm">
                    Every nearby landmark is already on the walk.
                  </p>
                )}
              </div>
            )}
            {dayEnd(i) && <p className="mt-2 pl-11 text-xs text-slate">🌙 End of day {dayIndex(starts, i) + 1}.</p>}
            {parts[i] && !dayEnd(i) && (
              <p className="mt-2 pl-11 text-xs text-slate">
                ↓ ~
                {parts[i]!.metres < 1000
                  ? Math.round(parts[i]!.metres / 10) * 10 + " m"
                  : (parts[i]!.metres / 1000).toFixed(1) + " km"}{" "}
                · {parts[i]!.minutes} min walk
              </p>
            )}
            {breaks.includes(i) && (
              <p className="notice mt-2 ml-11 text-xs">
                <span className="font-bold">☕ Break here</span> · rest, water, a snack.{" "}
                <a href={`https://www.google.com/maps/search/cafe/@${p.position[1]},${p.position[0]},17z`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                  Cafés near {p.name} ↗
                </a>
              </p>
            )}
          </li>
        ))}
      </ol>
      {added && route.every((p) => p.id !== added.id) && (
        <div
          className="rounded-md border-l-4 border-tape bg-white p-4"
          role="group"
          aria-label={"Where to put " + added.name}
        >
          <p className="text-sm">
            Added <strong>{added.name}</strong>. Which stop should it replace?
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {route.map((p, i) => (
              <button
                key={p.id}
                type="button"
                className="btn-secondary px-3"
                aria-label={"Replace stop " + (i + 1) + ", " + p.name}
                onClick={() => {
                  apply(
                    route.map((q, j) => (j === i ? added : q)),
                    added.name + " is now stop " + (i + 1) + ".",
                  );
                  setAdded(null);
                }}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      )}
      <AddLandmark
        tripId={trip.id}
        onAdded={(next, id) => {
          setPool(next);
          const place = next.find((p) => p.id === id) ?? null;
          const nextSkip = new Set(skip);
          if (place) nextSkip.delete(place.id);
          setSkip(nextSkip);
          setAdded(
            place && !route.some((p) => p.id === place.id) ? place : null,
          );
          if (place && route.some((p) => p.id === place.id))
            setNotice(place.name + " is already on your walk.");
        }}
      />
      <button
        type="button"
        className="btn-secondary w-full"
        disabled={optimizing}
        onClick={async () => {
          // Our own estimate first (it picks the best start when none is pinned), then real walking times on streets.
          const guess = shorterWalk(route, ends);
          const pinned = ends.start || ends.end ? " Your pinned stops stayed put." : "";
          setEdit(null);
          setOptimizing(true);
          setNotice("Checking walking times on real streets…");
          const res = await fetch(`/api/diaries/${trip.id}/scout/optimize`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ids: guess.map((p) => p.id), end: !!ends.end }),
          })
            .then((r) => r.json())
            .catch(() => null);
          setOptimizing(false);
          const byId = new Map(route.map((p) => [p.id, p]));
          const real: Stop[] | null = res?.ok ? (res.ids as string[]).map((i) => byId.get(i)!).filter(Boolean) : null;
          if (real && real.length === route.length) {
            const same = real.every((p, i) => p.id === route[i]!.id);
            const time = res.seconds ? ` About ${Math.max(1, Math.round(res.seconds / 60))} min of walking` : "";
            const km = res.metres ? `${time ? "," : " About"} ${(res.metres / 1000).toFixed(1)} km on real streets.` : time ? "." : "";
            return apply(real, (same ? "This is already the shortest walk." : "Reordered for the shortest walk on real streets.") + time + km + pinned);
          }
          apply(
            guess,
            guess === route
              ? "This is already the shortest estimated order."
              : "Reordered the same stops for a shorter walk (estimated)." + pinned,
          );
        }}
      >
        {optimizing ? "Checking walking times…" : "Suggest a shorter walk"}
      </button>
      <p className="text-sm text-slate" role="status">
        {notice}
      </p>
      <div className="flex flex-wrap items-center gap-3 rounded border border-board bg-white p-3">
        <button
          type="button"
          className="btn-secondary"
          disabled={save.state === "saving"}
          onClick={async () => {
            if (await saveWalk()) setParked(true);
          }}
        >
          Save walk for later
        </button>
        <span className="text-sm text-slate" role="status" data-testid="walk-save">
          {save.state === "saving"
            ? "Saving…"
            : save.state === "saved"
              ? "✓ Walk saved to this trip."
              : save.state === "failed"
                ? "Couldn't save. Your changes stay in this tab."
                : "Changes save to this trip as you go."}
        </span>
        {parked && (
          <p className="w-full text-sm">
            Saved. Pick it up any time from{" "}
            <Link href="/trips" className="font-semibold underline underline-offset-4">
              My trips
            </Link>
            .
          </p>
        )}
      </div>
      <p className="text-sm">
        Writing the script locks these stops in this order. You can still
        rewrite individual unshot scenes.
      </p>
      {problem && (
        <p role="alert" className="alert">
          {problem}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          className="btn-primary"
          onClick={() => write(false, ids, plan)}
        >
          Write my script →
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => write(true, ids, plan)}
        >
          Use a ready-made script
        </button>
      </div>
    </section>
  );
}
