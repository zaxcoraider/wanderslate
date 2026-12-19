"use client";

import { TripOptions } from "@/components/trip-options";
import { DEFAULT_PLAN, preferenceSchema } from "@/lib/planner";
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
  const [custom, setCustom] = useState(false);
  const [plan, setPlan] = useState(DEFAULT_PLAN);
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
    const preferences = custom ? preferenceSchema.safeParse(plan) : null;
    if (preferences && !preferences.success) return setError("Please check your cast and walking preferences.");
    if (custom && parsed.data.place_lat == null) {
      document.getElementById("place")?.focus();
      return setPlaceError("Pick a place from the suggestions for a custom walk, or choose Quick trip.");
    }
    setBusy(true);
    setError(null);
    const title = `${STYLE_INFO[style].name} in ${parsed.data.place_name}`.slice(0, 120);
    const { data, error } = await backend()
      .from("diaries")
      .insert({ ...parsed.data, title, preferences: preferences?.data ?? null })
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

      <section className="space-y-4">
        <div className="grid grid-cols-2 rounded-md border border-board bg-white p-1">
          {["Quick trip", "Plan my walk"].map((name, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={custom === !!i}
              className="btn px-2 text-sm aria-pressed:bg-ink aria-pressed:text-paper"
              onClick={() => {
                setCustom(!!i);
                setPlaceError(null);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {custom ? (
          <TripOptions plan={plan} onChange={setPlan} />
        ) : (
          <p className="text-sm text-slate">We’ll choose the stops. Pick “Plan my walk” to add people, set a time limit or choose landmarks.</p>
        )}
      </section>
      {custom ? (
        <label className="block space-y-2">
          <span className="title block text-lg">Story style</span>
          <select className="field w-full text-sm" value={style} onChange={(e) => setStyle(e.target.value as StoryStyle)}>
            {STORY_STYLES.map((s) => (
              <option value={s} key={s}>
                {STYLE_INFO[s].name}
              </option>
            ))}
          </select>
          <span className="block text-sm text-slate">{STYLE_INFO[style].tagline}</span>
        </label>
      ) : (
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
      )}

      <fieldset className="space-y-3">
        <legend className="title text-lg">How many scenes?</legend>
        <div className="flex items-center gap-4">
          <button
            type="button"
            className="btn-secondary w-11 px-0"
            aria-label="Fewer scenes"
            disabled={scenes <= SCENE_MIN}
            onClick={() => setScenes((n) => n - 1)}
          >
            −
          </button>
          <output className="title w-10 text-center text-2xl" aria-live="polite">
            {scenes}
          </output>
          <button
            type="button"
            className="btn-secondary w-11 px-0"
            aria-label="More scenes"
            disabled={scenes >= SCENE_MAX}
            onClick={() => setScenes((n) => n + 1)}
          >
            +
          </button>
          <span className="text-sm text-slate">
            {custom && plan.minutes <= scenes * 10 ? "Allow more time for walking." : "About " + scenes * 10 + " min for photos, plus walking."}
          </span>
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="border-l-4 border-take pl-3 text-take">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy}>
        {busy ? "Saving…" : custom ? "Review my walk →" : "Create trip"}
      </button>
    </form>
  );
}
