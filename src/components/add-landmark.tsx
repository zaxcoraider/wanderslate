"use client";

import { useState } from "react";
import { scoutSchema, type Stop } from "@/lib/planner";

type Result = { id: string; name: string; address: string; added: boolean };

/**
 * Search for a specific landmark near the trip. The server finds real places with Amazon Location,
 * checks the chosen one by searching again and adds it to the trip's landmarks, so the browser never invents a place.
 */
export function AddLandmark({
  tripId,
  onAdded,
}: {
  tripId: string;
  onAdded: (pool: Stop[], added: string) => void;
}) {
  const [q, setQ] = useState("");
  const [searched, setSearched] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function post(payload: { q: string; placeId?: string }) {
    setBusy(true);
    try {
      const res = await fetch("/api/diaries/" + tripId + "/scout/add", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!body.ok)
        setMessage(body.message || "Landmark search didn't answer. Try again.");
      return body.ok ? body : null;
    } catch {
      setMessage(
        "You seem to be offline. Check your connection and try again.",
      );
      return null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="rounded-md border border-board bg-white p-4">
      <summary className="title cursor-pointer text-md">
        Add a landmark you want to visit
      </summary>
      <form
        className="mt-3 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (q.trim().length < 2)
            return setMessage("Type at least two letters.");
          setMessage("");
          const body = await post({ q });
          if (!body) return;
          setSearched(q);
          setResults(body.places);
          if (!body.places.length)
            setMessage(
              "No places with that name near this trip. Try another spelling.",
            );
        }}
      >
        <label className="sr-only" htmlFor="landmark-search">
          Landmark name
        </label>
        <input
          id="landmark-search"
          className="field min-w-0 flex-1"
          value={q}
          maxLength={120}
          placeholder="e.g. Clock Tower"
          onChange={(e) => setQ(e.target.value)}
        />
        <button
          type="submit"
          className="btn-secondary shrink-0"
          disabled={busy}
        >
          {busy && !results ? "Searching…" : "Search"}
        </button>
      </form>
      {results && results.length > 0 && (
        <ul className="mt-3 divide-y divide-board">
          {results.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="title block text-md wrap-anywhere">
                  {r.name}
                </span>
                <span className="block text-xs text-slate wrap-anywhere">
                  {r.address}
                </span>
              </span>
              <button
                type="button"
                className="btn-secondary shrink-0 px-3"
                disabled={busy}
                aria-label={(r.added ? "Use " : "Add ") + r.name}
                onClick={async () => {
                  const body = await post({ q: searched, placeId: r.id });
                  if (!body) return;
                  const pool = scoutSchema.safeParse(body.places);
                  if (!pool.success)
                    return setMessage(
                      "Something went wrong. Reload the page and try again.",
                    );
                  setResults(
                    (list) =>
                      list?.map((x) =>
                        x.id === r.id ? { ...x, added: true } : x,
                      ) ?? null,
                  );
                  setMessage("");
                  onAdded(pool.data, body.added);
                }}
              >
                {r.added ? "Use" : "Add"}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-sm" role="status">
        {message}
      </p>
    </details>
  );
}
