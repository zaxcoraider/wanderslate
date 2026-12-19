"use client";

import { useEffect, useRef, useState } from "react";
import { estimate, recommend, scoutSchema, selectedStops, shorterWalk, type Stop, type Preferences } from "@/lib/planner";
import { fitMap } from "@/lib/map-fit";
import { TripOptions } from "./trip-options";
import type { DiaryRow } from "@/lib/types";

type Props = {
  trip: DiaryRow;
  initial: Preferences;
  write: (readyMade: boolean, order?: string[], preferences?: Preferences) => void;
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
  const request = useRef<Promise<{ ok: boolean; message?: string; places?: unknown }> | null>(null);
  const key = "wanderslate:walk:" + trip.id;

  useEffect(() => {
    let live = true;
    const response = (request.current ??= fetch("/api/diaries/" + trip.id + "/scout", { method: "POST" }).then((res) => res.json()));
    void response
      .then((body) => {
        if (!live) return;
        if (!body.ok) {
          setError(body.message || "Could not load the stops. Try again.");
          return;
        }
        const places = scoutSchema.parse(body.places);
        if (places.length < trip.scene_count) {
          setError("Only " + places.length + " stops nearby. Try a larger area or a ready-made script.");
          return;
        }
        setPool(places);
        let saved = null;
        try {
          const ids = JSON.parse(sessionStorage.getItem(key) ?? "null");
          if (Array.isArray(ids)) saved = selectedStops(places, ids, trip.scene_count);
        } catch {
          /* Private browsing may not have storage. */
        }
        setRoute(saved ?? recommend(places, trip.scene_count, initial));
      })
      .catch(() => {
        if (live) setError("Could not scout the area. Check your connection and try again.");
      });
    return () => {
      live = false;
    };
  }, [trip.id, trip.scene_count, key, attempt, initial]);

  function apply(next: Stop[], msg: string) {
    setRoute(next);
    setNotice(msg);
    try {
      sessionStorage.setItem(key, JSON.stringify(next.map((p) => p.id)));
    } catch {}
  }
  function move(i: number, j: number) {
    const next = [...route];
    [next[i], next[j]] = [next[j]!, next[i]!];
    apply(next, "Moved to stop " + (j + 1) + ".");
    setEdit(j);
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
          <button type="button" className="btn-primary" onClick={() => write(true)}>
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
  const others = pool.filter((p) => !route.includes(p));
  const ids = route.map((p) => p.id);
  return (
    <section className="space-y-4">
      <div className="rounded-md border border-board bg-white p-4">
        <h2 className="title text-xl">Review your walk</h2>
        <div className="my-3" aria-live="polite">
          <p className="title text-lg">
            ~{(e.metres / 1000).toFixed(1)} km · {e.minutes} min
          </p>
          <p className="text-sm text-slate">
            Estimate · {e.walk} min walking + {route.length * 10} min shooting. Check paths and access in Maps.
          </p>
          {over && (
            <p className="mt-2 border-l-4 border-tape pl-3 text-sm">
              Over your {e.metres > plan.km * 1000 ? "walking" : "time"} limit. Swap a stop or change your plan.
            </p>
          )}
        </div>
        <div className="relative rounded bg-board/15" style={{ aspectRatio: "400/150" }}>
          <svg viewBox="0 0 400 150" className="absolute inset-0 w-full" aria-hidden>
            <defs>
              <pattern id="squares" width="18" height="18" patternUnits="userSpaceOnUse">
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
        <p className="mt-2 text-xs text-slate">Stop order · straight lines between landmarks</p>
        <details>
          <summary className="cursor-pointer py-3 text-sm underline underline-offset-4">
            {plan.mode} · {plan.minutes} min · {plan.km} km · Edit plan
          </summary>
          <TripOptions plan={plan} onChange={setPlan} />
          <button
            className="btn-secondary mt-4 w-full"
            type="button"
            onClick={() => {
              apply(recommend(pool, trip.scene_count, plan), "Updated the stops for your preferences.");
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
              <span className="title flex size-8 shrink-0 items-center justify-center rounded bg-ink text-md text-paper">{i + 1}</span>
              <span className="title flex-1 text-md wrap-anywhere">{p.name}</span>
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
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className="btn-secondary px-1" disabled={i === 0} onClick={() => move(i, i - 1)}>
                    ↑ Earlier
                  </button>
                  <button type="button" className="btn-secondary px-1" disabled={i === route.length - 1} onClick={() => move(i, i + 1)}>
                    ↓ Later
                  </button>
                </div>
                {others.length ? (
                  <select
                    className="field w-full text-sm"
                    aria-label="Replace stop"
                    value=""
                    onChange={(e) => {
                      const selected = others.find((o) => o.id === e.target.value);
                      if (selected) {
                        apply(
                          route.map((q, j) => (j === i ? selected : q)),
                          "Replaced stop " + (i + 1) + ".",
                        );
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
                  <p className="text-sm">Every nearby landmark is already on the walk.</p>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="btn-secondary w-full"
        onClick={() => {
          const next = shorterWalk(route);
          apply(next, next === route ? "This is already the shortest estimated order." : "Reordered the same stops for a shorter walk.");
          setEdit(null);
        }}
      >
        Suggest a shorter walk
      </button>
      <p className="text-sm text-slate" role="status">
        {notice}
      </p>
      <p className="text-sm">Writing the script locks these stops in this order. You can still rewrite individual unshot scenes.</p>
      {problem && (
        <p role="alert" className="text-take">
          {problem}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" className="btn-primary" onClick={() => write(false, ids, plan)}>
          Write my script →
        </button>
        <button type="button" className="btn-secondary" onClick={() => write(true, ids, plan)}>
          Use a ready-made script
        </button>
      </div>
    </section>
  );
}
