"use client";

import { useState } from "react";
import {
  DAYS,
  DISTANCES,
  DURATIONS,
  INTERESTS,
  MODES,
  ROLES,
  makeCast,
  partySize,
  type Preferences,
} from "@/lib/planner";
import { PartyIcon } from "./party-icon";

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
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {MODES.map((mode) => (
            <button
              type="button"
              key={mode}
              aria-pressed={plan.mode === mode}
              className="flex flex-col items-center rounded-lg border-2 border-board/60 bg-white px-1 pb-2 pt-1 text-sm font-bold text-ink hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper aria-pressed:shadow-[inset_0_-4px_var(--color-tape)]"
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
              <PartyIcon mode={mode} />
              {mode}
            </button>
          ))}
        </div>
        <p
          className="notice mt-3"
          aria-live="polite"
        >
          {direction[plan.mode]}
        </p>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="title text-lg">The cast</legend>
        <p className="text-xs text-slate">
          Optional nicknames show only on your own shot cards. The script writer
          sees roles, never names.
        </p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {plan.cast.map((p, i) => (
            <li key={i} className="overflow-hidden rounded-lg border-2 border-ink bg-white">
              <div className="flex items-center justify-between bg-ink px-3 py-1 text-[0.65rem] tracking-[0.2em] text-paper">
                <span>CAST · {String(i + 1).padStart(2, "0")}</span>
                <span className="text-tape">{i === 0 ? "LEAD" : "CO-STAR"}</span>
              </div>
              <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1.5 p-2">
                <span className="row-span-2 flex h-12 w-12 items-center justify-center rounded-full border-2 border-ink bg-paper title text-lg" aria-hidden>
                  {(p.name.trim()[0] ?? p.role[0]).toUpperCase()}
                </span>
                <input
                  aria-label={"Nickname, traveller " + (i + 1)}
                  placeholder={"Nickname (optional)"}
                  className="field min-h-9 min-w-0 w-full px-2 py-1 text-sm"
                  maxLength={24}
                  autoComplete="off"
                  value={p.name}
                  onChange={(e) => edit(i, { name: e.target.value })}
                />
                <select
                  className="field min-h-9 min-w-0 w-full px-2 py-1 text-sm font-bold"
                  aria-label={"Role, traveller " + (i + 1)}
                  value={p.role}
                  onChange={(e) =>
                    edit(i, { role: e.target.value as typeof p.role })
                  }
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>The {r}</option>
                  ))}
                </select>
              </div>
            </li>
          ))}
        </ul>
        {group && (
          <div className="flex flex-wrap justify-between gap-2">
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
      </fieldset>
      <Chips
        label="Days"
        options={DAYS.map((n) => ({ value: n, text: n === 1 ? "1 day" : `${n} days` }))}
        value={plan.days ?? 1}
        onPick={(days) => change({ days })}
      />
      <Chips
        label={(plan.days ?? 1) > 1 ? "Time available each day" : "Time available"}
        options={DURATIONS.map((n) => ({ value: n, text: n < 120 ? `${n} min` : `${n / 60} h` }))}
        value={plan.minutes}
        onPick={(minutes) => change({ minutes })}
      />
      <Chips
        label={(plan.days ?? 1) > 1 ? "Walking limit each day" : "Walking limit"}
        options={DISTANCES.map((n) => ({ value: n, text: `${n} km` }))}
        value={plan.km}
        onPick={(km) => change({ km })}
      />
      <Chips
        label="Favourite stops"
        options={INTERESTS.map((n) => ({ value: n, text: n }))}
        value={plan.interest}
        onPick={(interest) => change({ interest })}
      />
    </div>
  );
}


/** A row of tap-to-pick choices (one chosen), instead of a dropdown. */
function Chips<T extends string | number>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: { value: T; text: string }[];
  value: T;
  onPick: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="title text-md mb-1.5">{label}</legend>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onPick(o.value)}
            className={`min-h-11 rounded-full border-2 px-4 pt-[0.14em] text-sm font-bold ${value === o.value ? "border-ink bg-tape text-ink" : "border-board/60 bg-white text-ink hover:border-ink"}`}
          >
            {o.text}
          </button>
        ))}
      </div>
    </fieldset>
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
