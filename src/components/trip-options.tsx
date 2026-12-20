"use client";

import { useState } from "react";
import {
  DISTANCES,
  DURATIONS,
  INTERESTS,
  MODES,
  ROLES,
  makeCast,
  partySize,
  type Preferences,
} from "@/lib/planner";

const direction = {
  Solo: "Use a timer and let the city frame you.",
  Couple: "A shared story with a part for each of you.",
  Friends: "Take turns playing the lead and getting the shot.",
  Family: "Simple scenes everyone can join in.",
  Creator: "Mix wide shots, close details and a final reveal.",
};

export function TripOptions({
  plan,
  onChange,
}: {
  plan: Preferences;
  onChange: (plan: Preferences) => void;
}) {
  const [members, setMembers] = useState(plan.cast);
  const change = (patch: Partial<Preferences>) =>
    onChange({ ...plan, ...patch });
  const group = plan.mode === "Friends" || plan.mode === "Family";
  function resize(n: number, mode = plan.mode) {
    const cast = makeCast(n, members);
    setMembers([...cast, ...members.slice(n)]);
    change({ mode, cast });
  }
  function edit(i: number, patch: Partial<Preferences["cast"][number]>) {
    const cast = plan.cast.map((person, j) =>
      i === j ? { ...person, ...patch } : person,
    );
    setMembers([...cast, ...members.slice(cast.length)]);
    change({ cast });
  }
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="title text-lg mb-2">Who’s travelling?</legend>
        <div className="flex flex-wrap gap-2">
          {MODES.map((mode) => (
            <button
              type="button"
              key={mode}
              aria-pressed={plan.mode === mode}
              className="btn min-w-20 flex-1 border border-board bg-white px-3 text-sm aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper aria-pressed:shadow-[inset_0_-3px_var(--color-tape)]"
              onClick={() =>
                resize(
                  partySize(
                    mode,
                    group ? plan.cast.length : Math.max(3, members.length),
                  ),
                  mode,
                )
              }
            >
              {mode}
            </button>
          ))}
        </div>
        <p
          className="mt-3 border-l-4 border-tape pl-3 text-sm"
          aria-live="polite"
        >
          {direction[plan.mode]}
        </p>
      </fieldset>
      <details className="rounded border border-board bg-white px-3">
        <summary className="cursor-pointer py-3 font-bold text-sm">
          Names &amp; roles ({plan.cast.length})
        </summary>
        <p className="text-xs text-slate">
          Optional nicknames show only on your own shot cards. The script writer
          sees roles, never names.
        </p>
        {plan.cast.map((p, i) => (
          <div key={i} className="my-3 grid grid-cols-2 gap-2">
            <input
              aria-label={"Traveller " + (i + 1)}
              placeholder={"Traveller " + (i + 1)}
              className="field min-w-0 w-full px-2 text-sm"
              maxLength={24}
              autoComplete="off"
              value={p.name}
              onChange={(e) => edit(i, { name: e.target.value })}
            />
            <select
              className="field min-w-0 w-full px-2 text-sm"
              aria-label={"Role " + (i + 1)}
              value={p.role}
              onChange={(e) =>
                edit(i, { role: e.target.value as typeof p.role })
              }
            >
              {ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </div>
        ))}
        {group && (
          <div className="flex flex-wrap justify-between gap-2 pb-3">
            <button
              className="btn-secondary px-2 text-sm"
              type="button"
              disabled={plan.cast.length <= 2}
              onClick={() => resize(plan.cast.length - 1)}
            >
              − Remove last
            </button>
            <button
              className="btn-secondary px-2 text-sm"
              type="button"
              disabled={plan.cast.length >= 6}
              onClick={() => resize(plan.cast.length + 1)}
            >
              + Add person
            </button>
          </div>
        )}
      </details>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className="title text-md">Time available</span>
          <select
            className="field mt-1 w-full px-2 text-sm"
            value={plan.minutes}
            onChange={(e) =>
              change({
                minutes: Number(e.target.value) as Preferences["minutes"],
              })
            }
          >
            {DURATIONS.map((n) => (
              <option key={n} value={n}>
                {n} min
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="title text-md">Walking limit</span>
          <select
            className="field mt-1 w-full px-2 text-sm"
            value={plan.km}
            onChange={(e) =>
              change({ km: Number(e.target.value) as Preferences["km"] })
            }
          >
            {DISTANCES.map((n) => (
              <option key={n} value={n}>
                {n} km
              </option>
            ))}
          </select>
        </label>
        <label className="col-span-2">
          <span className="title text-md">Favourite stops</span>
          <select
            className="field mt-1 w-full text-sm"
            value={plan.interest}
            onChange={(e) =>
              change({ interest: e.target.value as Preferences["interest"] })
            }
          >
            {INTERESTS.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

export function CastLine({
  plan,
  index,
}: {
  plan: Preferences | null;
  index: number;
}) {
  if (!plan) return null;
  const person = plan.cast[index % plan.cast.length]!;
  return (
    <p className="border-l-4 border-tape pl-3 text-sm wrap-anywhere">
      <b>Lead</b>{" "}
      {person.name || "Traveller " + ((index % plan.cast.length) + 1)} ·{" "}
      {person.role}
    </p>
  );
}
