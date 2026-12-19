"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PlacePicker, type PickedPlace } from "@/components/place-picker";
import { RequireAuth } from "@/components/require-auth";
import { backend, friendlyError } from "@/lib/backend";
import { newDiarySchema, SCENE_MAX, SCENE_MIN, STORY_STYLES, STYLE_INFO, type StoryStyle } from "@/lib/schemas";

export default function NewDiaryPage() {
  return <RequireAuth>{() => <NewDiaryForm />}</RequireAuth>;
}

function NewDiaryForm() {
  const router = useRouter();
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [style, setStyle] = useState<StoryStyle>("adventure");
  const [scenes, setScenes] = useState(6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placeError, setPlaceError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = newDiarySchema.safeParse({
      place_name: place?.name ?? "",
      place_lat: place?.lat ?? null,
      place_lng: place?.lng ?? null,
      style,
      scene_count: scenes,
    });
    if (!parsed.success) {
      // Our own message under the place box (the form skips the browser's "Please fill in this field").
      const issue = parsed.error.issues[0];
      if (issue?.path[0] === "place_name") {
        setPlaceError(issue.message);
        document.getElementById("place")?.focus();
        return;
      }
      return setError(issue?.message ?? "Check the form and try again.");
    }
    setBusy(true);
    setError(null);
    const title = `${STYLE_INFO[style].name} in ${parsed.data.place_name}`.slice(0, 120);
    const { data, error } = await backend()
      .from("diaries")
      .insert({ ...parsed.data, title })
      .select("id")
      .single();
    setBusy(false);
    if (error || !data) return setError(friendlyError(error));
    router.push(`/trips/${(data as { id: string }).id}`);
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto w-full max-w-2xl space-y-8">
      <h1 className="title text-2xl">Start a trip</h1>

      <div className="space-y-2">
        <label htmlFor="place" className="title block text-lg">
          Where are you going?
        </label>
        <PlacePicker
          id="place"
          value={place}
          onChange={(p) => {
            setPlace(p);
            if (p) setPlaceError(null);
          }}
        />
        {placeError && (
          <p role="alert" className="border-l-4 border-take pl-3 text-sm text-take">
            {placeError}
          </p>
        )}
      </div>

      <fieldset className="space-y-3">
        <legend className="title text-lg">Pick a story style</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {STORY_STYLES.map((s) => (
            <label
              key={s}
              className={`block cursor-pointer rounded border-2 p-4 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink ${style === s ? "border-ink bg-white shadow-md" : "border-board/70"}`}
            >
              <input type="radio" name="style" value={s} checked={style === s} onChange={() => setStyle(s)} className="sr-only" />
              <span className="title block text-lg">{STYLE_INFO[s].name}</span>
              <span className="text-sm">{STYLE_INFO[s].tagline}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="title text-lg">How many scenes?</legend>
        <div className="flex items-center gap-4">
          <button type="button" className="btn-secondary w-11 px-0" aria-label="Fewer scenes" disabled={scenes <= SCENE_MIN} onClick={() => setScenes((n) => n - 1)}>
            −
          </button>
          <output className="title w-10 text-center text-2xl" aria-live="polite">
            {scenes}
          </output>
          <button type="button" className="btn-secondary w-11 px-0" aria-label="More scenes" disabled={scenes >= SCENE_MAX} onClick={() => setScenes((n) => n + 1)}>
            +
          </button>
          <span className="text-sm text-slate">About {scenes * 15} minutes of shooting.</span>
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="border-l-4 border-take pl-3 text-take">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy}>
        {busy ? "Saving…" : "Create trip"}
      </button>
    </form>
  );
}
