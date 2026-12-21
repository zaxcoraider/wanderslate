"use client";

import { useState } from "react";

export type ShareInfo = { token: string; expiresAt: string | null; locked: boolean };
export type ShareChoice = { days?: 1 | 7 | 30; password?: string };

const LASTS = [
  { label: "Until I turn it off", days: undefined },
  { label: "1 day", days: 1 },
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
] as const;

/** Before a link is made: how long it lasts and an optional password. */
export function ShareSetup({ busy, onMake, onCancel }: { busy: boolean; onMake: (c: ShareChoice) => void; onCancel: () => void }) {
  const [days, setDays] = useState<1 | 7 | 30 | undefined>(undefined);
  const [password, setPassword] = useState("");
  const short = password.length > 0 && password.trim().length < 4;
  return (
    <form
      className="card space-y-3 p-3 text-sm"
      aria-label="Share link options"
      onSubmit={(e) => {
        e.preventDefault();
        if (!short) onMake({ days, ...(password.trim() ? { password: password.trim() } : {}) });
      }}
    >
      <fieldset className="space-y-1">
        <legend className="font-bold">The link works</legend>
        <div role="radiogroup" aria-label="How long the link works" className="flex flex-wrap gap-2">
          {LASTS.map((l) => (
            <button
              key={l.label}
              type="button"
              role="radio"
              aria-checked={days === l.days}
              onClick={() => setDays(l.days)}
              className={`rounded-full border-2 px-3 py-1 font-bold ${days === l.days ? "border-ink bg-tape" : "border-board/60 bg-white"}`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block space-y-1">
        <span className="font-bold">Password</span> <span className="text-slate">(optional, 4 or more characters)</span>
        <input
          type="text"
          autoComplete="off"
          maxLength={64}
          className="w-full rounded border border-board bg-white px-3 py-2"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Leave empty for no password"
        />
      </label>
      {short && <p className="alert">A password needs at least 4 characters.</p>}
      <p className="text-xs text-slate">Readers see your book, photos and captions. They can&rsquo;t edit anything, and they never see your other trips.</p>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary flex-1" disabled={busy || short}>
          Make the link
        </button>
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** "Anyone with the link… until 4 Jan · needs the password". */
export function shareSummary(s: ShareInfo, now = new Date()): string {
  const parts = ["Anyone with the link can view this storybook"];
  if (s.expiresAt) {
    const end = new Date(s.expiresAt);
    parts[0] += end > now ? ` until ${end.toLocaleDateString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}` : ", but it has ended";
  }
  if (s.locked) parts.push("they need the password you chose");
  return parts.join("; ") + ".";
}
