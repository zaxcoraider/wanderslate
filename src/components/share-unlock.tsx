"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** The password box on a protected share link. A correct password is remembered in this browser. */
export function ShareUnlock({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="card max-w-sm space-y-3 p-4"
      aria-label="Unlock storybook"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const res = await fetch(`/api/share/${token}/unlock`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ password }),
        })
          .then((r) => r.json())
          .catch(() => null);
        if (res?.ok) router.refresh();
        else {
          setError(res?.message ?? "Something went wrong. Check your connection and try again.");
          setBusy(false);
        }
      }}
    >
      <label className="block space-y-1">
        <span className="font-bold">Password</span>
        <input
          type="password"
          autoComplete="off"
          required
          maxLength={64}
          className="w-full rounded border border-board bg-white px-3 py-2"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={busy || !password}>
        {busy ? "Checking…" : "Open the storybook"}
      </button>
    </form>
  );
}
