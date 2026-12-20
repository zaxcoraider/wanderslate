"use client";

import { useEffect, useRef, useState } from "react";
import {
  estimate,
  legs,
  recommend,
  scoutSchema,
  selectedStops,
  shorterWalk,
  withoutStop,
  type Ends,
  type Stop,
  type Preferences,
} from "@/lib/planner";
import { fitMap } from "@/lib/map-fit";
import { directionsUrl, routeUrl } from "@/lib/maps";
import { TripOptions } from "./trip-options";
import { AddLandmark } from "./add-landmark";
import { SunHint } from "./sun-hint";
import type { DiaryRow } from "@/lib/types";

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
        // Never hide so many places that a full walk can't be made.
        if (places.filter((p) => !removed.has(p.id)).length < trip.scene_count)
          removed = new Set();
        setSkip(removed);
        setRoute(
          saved ?? recommend(places, trip.scene_count, initial, removed),
        );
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
  const e = estimate(route);
  const { pins } = fitMap(
    route.map((p) => p.position),
    400,
    150,
  );
  const over = e.metres > plan.km * 1000 || e.minutes > plan.minutes;
  const others = pool.filter((p) => !route.includes(p) && !skip.has(p.id));
  const ids = route.map((p) => p.id);
  const parts = legs(route);
  const whole = routeUrl(route);
  const last = route.length - 1;
  return (
    <section className="space-y-4">
      <div className="rounded-md border border-board bg-white p-4">
        <h2 className="title text-xl">Review your walk</h2>
        <div className="my-3" aria-live="polite">
          <p className="title text-lg">
            ~{(e.metres / 1000).toFixed(1)} km · {e.minutes} min
          </p>
          <p className="text-sm text-slate">
            Estimate · {e.walk} min walking + {route.length * 10} min shooting.
            Check paths and access in Maps.
          </p>
          {over && (
            <p className="mt-2 border-l-4 border-tape pl-3 text-sm">
              Over your {e.metres > plan.km * 1000 ? "walking" : "time"} limit.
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
            <polyline
              points={pins.map((p) => p.left * 4 + "," + p.top * 1.5).join(" ")}
              fill="none"
              strokeWidth="2"
              strokeDasharray="5 4"
              className="stroke-ink"
            />
          </svg>
          {pins.map((pin, i) => (
            <span
              key={i}
              aria-hidden="true"
              style={{ left: pin.left + "%", top: pin.top + "%" }}
              className={
                "title absolute grid size-6 -translate-x-1/2 -translate-y-1/2 place-content-center rounded-full border-2 border-ink " +
                (edit === i ? "z-10 bg-ink text-paper" : "bg-tape text-ink")
              }
            >
              {i + 1}
            </span>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate">
          Stop order · straight lines between landmarks
        </p>
        {whole && (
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
        <details>
          <summary className="cursor-pointer py-3 text-sm underline underline-offset-4">
            {plan.mode} · {plan.minutes} min · {plan.km} km · Edit plan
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
      <ol className="divide-y divide-board border-y border-board">
        {route.map((p, i) => (
          <li key={p.id} className="py-2">
            <div className="flex items-center gap-3">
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
            {parts[i] && (
              <p className="mt-2 pl-11 text-xs text-slate">
                ↓ ~
                {parts[i]!.metres < 1000
                  ? Math.round(parts[i]!.metres / 10) * 10 + " m"
                  : (parts[i]!.metres / 1000).toFixed(1) + " km"}{" "}
                · {parts[i]!.minutes} min walk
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
        onClick={() => {
          const next = shorterWalk(route, ends);
          apply(
            next,
            next === route
              ? "This is already the shortest estimated order."
              : "Reordered the same stops for a shorter walk." +
                  (ends.start || ends.end
                    ? " Your pinned stops stayed put."
                    : ""),
          );
          setEdit(null);
        }}
      >
        Suggest a shorter walk
      </button>
      <p className="text-sm text-slate" role="status">
        {notice}
      </p>
      <p className="text-sm">
        Writing the script locks these stops in this order. You can still
        rewrite individual unshot scenes.
      </p>
      {problem && (
        <p role="alert" className="text-take">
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
