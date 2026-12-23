"use client";

import { fetchRetry } from "@/lib/retry";

import { useEffect, useRef, useState } from "react";
import type { BookEdits } from "@/lib/book-edits";
import { COVER_DESIGNS, PAGE_DESIGNS, type EditableScene } from "@/lib/book";

type SceneEdit = NonNullable<BookEdits["scenes"]>[string];

/**
 * Make the storybook yours: title, cover photo, dedication, ending, and for each scene your caption, dialogue,
 * a memory from the day, or leave it out. Empty boxes keep the generated text. Saved apart from the book, so
 * "Make it again" keeps every change.
 */
export function BookEditor({
  tripId,
  title,
  scenes,
  onSaved,
  onClose,
}: {
  tripId: string;
  title: string;
  scenes: EditableScene[];
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const [edits, setEdits] = useState<BookEdits | null>(null);
  const [state, setState] = useState<{ busy?: boolean; message?: string; error?: string }>({});
  const box = useRef<HTMLElement>(null);
  const loaded = edits !== null;
  // It opens under the book: bring it into view once it has loaded.
  useEffect(() => {
    if (loaded) box.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [loaded]);

  useEffect(() => {
    let alive = true;
    fetchRetry(`/api/diaries/${tripId}/book-edits`)
      .then((r) => r.json())
      .then((json) => alive && setEdits(json?.ok ? json.edits : {}))
      .catch(() => alive && setState({ error: "We couldn't load your changes. Check your connection and try again." }));
    return () => {
      alive = false;
    };
  }, [tripId]);

  if (!edits) return <p className="text-sm text-slate">{state.error ?? "Opening the editor…"}</p>;

  const hidden = new Set(edits.hidden ?? []);
  const set = (change: Partial<BookEdits>) => setEdits({ ...edits, ...change });
  const setScene = (n: number, change: Partial<SceneEdit>) =>
    set({ scenes: { ...edits.scenes, [String(n)]: { ...edits.scenes?.[String(n)], ...change } } });
  const toggleHidden = (n: number) => {
    const next = new Set(hidden);
    if (!next.delete(n)) next.add(n);
    set({ hidden: [...next] });
  };
  const withPhotos = scenes.filter((s) => s.photo);

  async function save() {
    setState({ busy: true });
    const res = await fetchRetry(`/api/diaries/${tripId}/book-edits`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ edits }),
    })
      .then((r) => r.json())
      .catch(() => null);
    if (!res?.ok) return setState({ error: res?.message ?? "We couldn't save your changes. Check your connection and try again." });
    setEdits(res.edits);
    await onSaved();
    setState({ message: "Saved. Your storybook shows your changes." });
  }

  const field = "w-full rounded border border-board bg-sheet px-3 py-2 text-sm";
  return (
    <section ref={box} aria-label="Edit your storybook" className="scroll-mt-20 min-w-0 space-y-5 rounded border-2 border-ink bg-paper p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="title text-lg">Edit your storybook</h2>
        <button type="button" className="text-sm underline underline-offset-4" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="text-xs text-slate">Leave a box empty to keep the words Wanderslate wrote (shown in grey). &ldquo;Make it again&rdquo; keeps your changes.</p>

      <label className="block space-y-1 text-sm">
        <span className="font-bold">Title</span>
        <input className={field} maxLength={80} placeholder={title} value={edits.title ?? ""} onChange={(e) => set({ title: e.target.value })} />
      </label>

      {withPhotos.length > 1 && (
        <fieldset className="min-w-0 space-y-2 text-sm">
          <legend className="font-bold">Cover photo</legend>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {withPhotos.map((s) => {
              const on = (edits.coverScene ?? withPhotos[0]!.scene) === s.scene;
              return (
                <button
                  type="button"
                  key={s.scene}
                  aria-pressed={on}
                  aria-label={`Cover photo: scene ${s.scene}, ${s.landmark}`}
                  onClick={() => set({ coverScene: s.scene })}
                  className={`shrink-0 rounded border-2 p-0.5 ${on ? "border-ink shadow-[0_0_0_3px_var(--color-tape)]" : "border-board/50"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- signed owner-only photo */}
                  <img src={s.photo!.url} alt="" className="size-16 rounded-sm object-cover" />
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <fieldset className="min-w-0 space-y-2 text-sm">
        <legend className="font-bold">Cover design</legend>
        <div role="radiogroup" aria-label="Cover design" className="flex flex-wrap gap-2">
          {COVER_DESIGNS.map((d) => {
            const on = (edits.cover ?? "art") === d.id;
            const needsPhoto = d.id !== "art" && withPhotos.length === 0;
            return (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={needsPhoto}
                title={needsPhoto ? "Needs at least one photo" : d.hint}
                onClick={() => set({ cover: d.id })}
                className={`rounded-full border-2 px-4 py-1.5 font-bold disabled:opacity-40 ${on ? "border-ink bg-tape" : "border-board/60 bg-sheet"}`}
              >
                {d.name}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="min-w-0 space-y-2 text-sm">
        <legend className="font-bold">Page design</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PAGE_DESIGNS.map((d) => {
            const on = (edits.design ?? "classic") === d.id;
            return (
              <label
                key={d.id}
                className={`cursor-pointer rounded border-2 bg-sheet p-2 ${on ? "border-ink shadow-[0_0_0_3px_var(--color-tape)]" : "border-board/50"}`}
              >
                <input type="radio" name="page-design" className="sr-only" checked={on} onChange={() => set({ design: d.id })} />
                <span className={`design-swatch design-swatch-${d.id}`} aria-hidden />
                <span className="mt-1 block font-bold">{d.name}</span>
                <span className="block text-xs text-slate">{d.hint}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <label className="block space-y-1 text-sm">
        <span className="font-bold">Dedication</span> <span className="text-slate">(a page after the cover)</span>
        <textarea
          className={field}
          rows={2}
          maxLength={300}
          placeholder="For Mum, who taught us to wander."
          value={edits.dedication ?? ""}
          onChange={(e) => set({ dedication: e.target.value })}
        />
      </label>

      <fieldset className="min-w-0 space-y-3">
        <legend className="text-sm font-bold">Scenes</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-5" checked={!!edits.hideEmpty} onChange={(e) => set({ hideEmpty: e.target.checked })} />
          Leave out scenes without a photo
        </label>
        {scenes.map((s) => {
          const e = edits.scenes?.[String(s.scene)] ?? {};
          const out = hidden.has(s.scene) || (!!edits.hideEmpty && !s.photo);
          return (
            <details key={s.scene} className={`rounded border border-board bg-sheet ${out ? "opacity-60" : ""}`}>
              <summary className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                {s.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- signed owner-only photo
                  <img src={s.photo.url} alt="" className="size-10 shrink-0 rounded-sm object-cover" />
                ) : (
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-sm border border-dashed border-board text-xs text-slate">
                    {s.scene}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-bold">Scene {s.scene}</span> · {s.landmark}
                </span>
                {out && <span className="text-xs text-slate">Left out</span>}
              </summary>
              <div className="space-y-3 border-t border-board/50 p-3">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-5" checked={!hidden.has(s.scene)} onChange={() => toggleHidden(s.scene)} />
                  Show this scene in the book
                </label>
                {s.photo && (s.extras?.length ?? 0) > 0 && (
                  <fieldset className="min-w-0 space-y-1 text-sm">
                    <legend className="font-bold">Main photo</legend>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {[s.photo, ...(s.extras ?? [])].map((ph, n) => {
                        const on = (e.main ?? 0) === n;
                        return (
                          <button
                            type="button"
                            key={ph.url}
                            aria-pressed={on}
                            aria-label={n ? `Use extra shot ${n} as the main photo` : "Use your kept take as the main photo"}
                            onClick={() => setScene(s.scene, { main: n })}
                            className={`shrink-0 rounded border-2 p-0.5 ${on ? "border-ink shadow-[0_0_0_3px_var(--color-tape)]" : "border-board/50"}`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element -- signed owner-only photo */}
                            <img src={ph.url} alt="" className="size-16 rounded-sm object-cover" />
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-slate">The others stay in the small strip under it.</p>
                  </fieldset>
                )}
                <label className="block space-y-1 text-sm">
                  <span className="font-bold">Caption</span>
                  <textarea
                    className={field}
                    rows={3}
                    maxLength={400}
                    placeholder={s.caption}
                    value={e.caption ?? ""}
                    onChange={(ev) => setScene(s.scene, { caption: ev.target.value })}
                  />
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="font-bold">Dialogue</span>
                  <input
                    className={field}
                    maxLength={160}
                    placeholder={s.dialogue ?? "A line someone said here"}
                    value={e.dialogue ?? ""}
                    onChange={(ev) => setScene(s.scene, { dialogue: ev.target.value })}
                  />
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="font-bold">Your memory</span> <span className="text-slate">(a handwritten note on the page)</span>
                  <textarea
                    className={field}
                    rows={2}
                    maxLength={400}
                    placeholder="What really happened here? The rain, the gelato, the wrong turn…"
                    value={e.memory ?? ""}
                    onChange={(ev) => setScene(s.scene, { memory: ev.target.value })}
                  />
                </label>
              </div>
            </details>
          );
        })}
      </fieldset>

      <label className="block space-y-1 text-sm">
        <span className="font-bold">Ending message</span> <span className="text-slate">(on the last page)</span>
        <textarea
          className={field}
          rows={2}
          maxLength={300}
          placeholder="Same time next year?"
          value={edits.ending ?? ""}
          onChange={(e) => set({ ending: e.target.value })}
        />
      </label>

      <fieldset className="min-w-0 space-y-2 text-sm">
        <legend className="font-bold">Credits</legend>
        <label className="block space-y-1">
          <span>Starring</span> <span className="text-slate">(leave empty for &ldquo;You&rdquo;)</span>
          <input
            className={field}
            maxLength={120}
            placeholder="Mia, Arjun and Grandpa Joe"
            value={edits.starring ?? ""}
            onChange={(e) => set({ starring: e.target.value, ...(e.target.value ? {} : { starringConsent: false }) })}
          />
        </label>
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-0.5 size-5 shrink-0"
            checked={!!edits.starringConsent}
            disabled={!edits.starring}
            onChange={(e) => set({ starringConsent: e.target.checked })}
          />
          <span>Everyone named here has agreed to appear in the credits. Anyone you share the book with will see these names.</span>
        </label>
        {edits.starring && !edits.starringConsent && <p className="notice text-xs">Names show only after you tick the box.</p>}
      </fieldset>

      <div aria-live="polite" className="min-h-5 text-sm">
        {state.error && (
          <p role="alert" className="alert">
            {state.error}
          </p>
        )}
        {state.message && <p>{state.message}</p>}
      </div>
      <div className="sticky bottom-[var(--bottom-nav,0px)] flex gap-3 bg-paper/95 py-2">
        <button type="button" className="btn-primary flex-1" disabled={state.busy} onClick={save}>
          {state.busy ? "Saving…" : "Save changes"}
        </button>
        <button type="button" className="btn-secondary" disabled={state.busy} onClick={onClose}>
          Close
        </button>
      </div>
    </section>
  );
}
