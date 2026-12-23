"use client";

import { useEffect, useId, useRef, useState } from "react";

export type PickedPlace = {
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
};

type Suggestion = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  broad?: boolean;
};

/** For someone with no place in mind: walkable old towns full of landmarks. One tap fills the box, no search needed. */
const IDEAS: Suggestion[] = [
  { id: "kyoto", name: "Kyoto", address: "Kyoto, Japan", lat: 35.0037, lng: 135.7752 },
  { id: "rome", name: "Rome", address: "Rome, Italy", lat: 41.8986, lng: 12.4769 },
  { id: "paris", name: "Paris", address: "Paris, France", lat: 48.8566, lng: 2.3522 },
  { id: "mumbai", name: "Mumbai", address: "Mumbai, India", lat: 18.9256, lng: 72.8318 },
  { id: "new-york", name: "New York", address: "New York, NY, United States", lat: 40.7069, lng: -74.009 },
];

/** A text box with real place suggestions from Amazon Location. Free text still works if search is down. */
export function PlacePicker({
  id,
  value,
  onChange,
}: {
  id?: string;
  value: PickedPlace | null;
  onChange: (p: PickedPlace | null) => void;
}) {
  const [text, setText] = useState(value?.address ?? "");
  const [results, setResults] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [hint, setHint] = useState<string | null>(null);
  const listId = useId();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastQuery = useRef("");

  useEffect(() => () => clearTimeout(timer.current), []);

  function search(q: string) {
    clearTimeout(timer.current);
    lastQuery.current = q;
    setActive(-1);
    setResults([]);
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/places/search?q=${encodeURIComponent(q)}`,
        );
        const json = await res.json();
        if (lastQuery.current !== q) return; // a newer search is on its way
        if (!res.ok || !json.ok) {
          setHint(
            json?.message ??
              "Place search didn't answer. You can still type the place and continue.",
          );
          setResults([]);
          return;
        }
        setHint(null);
        setResults(json.places);
        setOpen(true);
        setActive(-1);
      } catch {
        if (lastQuery.current !== q) return;
        setHint(
          "You seem to be offline. You can still type the place and continue.",
        );
      }
    }, 350);
  }

  function choose(s: Suggestion) {
    clearTimeout(timer.current);
    lastQuery.current = "";
    setText(s.address);
    setOpen(false);
    setResults([]);
    onChange({ name: s.name, address: s.address, lat: s.lat, lng: s.lng });
    // A whole country or region is too big for a walk: say where the trip will start.
    setHint(
      s.broad
        ? `${s.name} is a big area, so your walk starts near its main city. For somewhere else, type a neighbourhood or landmark instead.`
        : null,
    );
  }

  return (
    <div className="relative">
      <input
        id={id}
        name="place"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        required
        minLength={2}
        maxLength={200}
        placeholder="City, area or landmark"
        autoComplete="off"
        className="field"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(
            e.target.value.trim().length >= 2
              ? {
                  name: e.target.value.trim(),
                  address: e.target.value.trim(),
                  lat: null,
                  lng: null,
                }
              : null,
          );
          search(e.target.value);
        }}
        onKeyDown={(e) => {
          if (!open || results.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(results.length - 1, a + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            choose(results[active]!);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onFocus={() => results.length > 0 && setOpen(true)}
      />
      {open && results.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 w-full overflow-hidden rounded-md border-2 border-ink bg-sheet shadow-lg"
        >
          {results.map((s, i) => (
            <li
              key={s.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`min-h-11 cursor-pointer px-3 py-2 ${i === active ? "bg-tape" : "hover:bg-paper"}`}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(s);
              }}
            >
              <span className="block font-bold">{s.name}</span>
              <span className="block text-xs text-slate">{s.address}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 text-xs text-slate" aria-live="polite">
        {hint ??
          (value?.lat != null
            ? "Real landmarks around this place will be used."
            : "Pick a suggestion so we can find real landmarks nearby.")}
      </p>
      {!text && (
        <div role="group" aria-label="Places to try" className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate">Just looking? Try</span>
          {IDEAS.map((s) => (
            <button key={s.id} type="button" onClick={() => choose(s)} className="min-h-11 rounded-full border-2 border-board/70 bg-sheet px-3 text-sm font-bold hover:border-ink">
              {s.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
