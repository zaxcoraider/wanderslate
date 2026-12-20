"use client";

import { useRouter } from "next/navigation";
import { forgetTrip } from "@/lib/current-trip";
import { removeOfflineTrip } from "@/lib/offline-trip";
import { listPending, removePending } from "@/lib/offline-queue";
import { useState } from "react";

/** "Delete this trip", with an in-page confirm step (no browser dialog). Deletes photos too. */
export function DeleteTrip({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"idle" | "confirm" | "busy">("idle");
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setStep("busy");
    setError(null);
    const res = await fetch(`/api/diaries/${id}`, { method: "DELETE" }).catch(
      () => null,
    );
    const body = (await res?.json().catch(() => null)) as {
      ok: boolean;
      message?: string;
    } | null;
    if (!res?.ok || !body?.ok) {
      setError(
        body?.message ??
          "We couldn't delete the trip. Check your connection and try again.",
      );
      setStep("confirm");
      return;
    }
    forgetTrip(id);
    // Nothing of a deleted trip stays on the phone: its offline copy and any photos still waiting for signal.
    await removeOfflineTrip(id).catch(() => {});
    for (const p of await listPending(id).catch(() => [])) await removePending(p.id).catch(() => {});
    router.push("/trips");
  }

  return (
    <section
      aria-label="Delete this trip"
      className="space-y-3 border-t border-ink/10 pt-6"
    >
      {step === "idle" ? (
        <button
          type="button"
          onClick={() => setStep("confirm")}
          className="text-sm text-take underline underline-offset-4"
        >
          Delete this trip
        </button>
      ) : (
        <div
          role="group"
          aria-labelledby="delete-q"
          className="space-y-3 rounded-md border-2 border-take/60 bg-white p-4"
        >
          <p id="delete-q" className="text-sm">
            Delete &ldquo;{title}&rdquo; for good? Its script, photos and
            storybook are removed, and any share link stops working. This
            can&apos;t be undone.
          </p>
          {error && (
            <p role="alert" className="text-sm text-take">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={remove}
              disabled={step === "busy"}
              className="btn bg-take text-white"
            >
              {step === "busy" ? "Deleting…" : "Delete for good"}
            </button>
            <button
              type="button"
              onClick={() => setStep("idle")}
              disabled={step === "busy"}
              className="btn-secondary"
            >
              Keep it
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
