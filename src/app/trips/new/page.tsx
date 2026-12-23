"use client";

import { StylePoster } from "@/components/style-poster";
import { StylePreview } from "@/components/style-preview";
import { TripOptions } from "@/components/trip-options";
import { DEFAULT_PLAN, preferenceSchema } from "@/lib/planner";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PlacePicker, type PickedPlace } from "@/components/place-picker";
import { DestinationTicket } from "@/components/destination-ticket";
import { RequireAuth } from "@/components/require-auth";
import { backend, friendlyError } from "@/lib/backend";
import { CONCEPTS, INTENSITIES, OCCASIONS, TONES, conceptFor, storyLabel, withStory, type StoryOptions } from "@/lib/story-options";
import { useFilm, usePickedFilm } from "@/lib/use-film";
import { newDiarySchema, SCENE_MAX, SCENE_MIN, STORY_STYLES, STYLE_INFO, type StoryStyle } from "@/lib/schemas";

export default function NewDiaryPage() {
  return <RequireAuth>{() => <NewDiaryForm />}</RequireAuth>;
}

function NewDiaryForm() {
  const router = useRouter();
  const [place, setPlace] = useState<PickedPlace | null>(null);
  // The film picked on the home page is already chosen here.
  const picked = usePickedFilm();
  const [chosen, setStyle] = useState<StoryStyle | null>(null);
  const style = chosen ?? picked ?? "adventure";
  const [scenes, setScenes] = useState(6);
  const [custom, setCustom] = useState(false);
  const [plan, setPlan] = useState(DEFAULT_PLAN);
  const [story, setStory] = useState<StoryOptions>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  // From the style step on, the page itself becomes the chosen film.
  useFilm(step >= 2 ? style : null);
  const placeName = place?.name.split(",")[0]?.trim() ?? "";

  /** Step 1 must have a place before moving on. Our own message, not the browser's. */
  function placeProblem() {
    if (!place?.name.trim() || place.name.trim().length < 2) return "Type where you're going: a city, area or landmark.";
    if (custom && place.lat == null) return "Pick a place from the suggestions for a custom walk, or choose Quick trip.";
    return null;
  }
  function go(to: number) {
    if (to > 0 && step === 0) {
      const problem = placeProblem();
      if (problem) {
        setPlaceError(problem);
        document.getElementById("place")?.focus();
        return;
      }
    }
    setError(null);
    setStep(to);
    requestAnimationFrame(() => document.getElementById("step-heading")?.focus());
  }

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
        setStep(0);
        return;
      }
      return setError(issue?.message ?? "Check the form and try again.");
    }
    const preferences = custom ? preferenceSchema.safeParse(plan) : null;
    if (preferences && !preferences.success) return setError("Please check your cast and walking preferences.");
    if (custom && parsed.data.place_lat == null) {
      setStep(0);
      return setPlaceError("Pick a place from the suggestions for a custom walk, or choose Quick trip.");
    }
    setBusy(true);
    setError(null);
    const title = `${STYLE_INFO[style].name} in ${parsed.data.place_name}`.slice(0, 120);
    const { data, error } = await backend()
      .from("diaries")
      .insert({ ...parsed.data, title, preferences: withStory(preferences?.data ?? null, story) })
      .select("id")
      .single();
    setBusy(false);
    if (error || !data) return setError(friendlyError(error));
    router.push(`/trips/${(data as { id: string }).id}`);
  }

  const steps = ["Where", "Who", "Style", "Ready"];
  const castNames = plan.cast.map((c) => c.name.trim()).filter(Boolean);
  const minutes = custom ? plan.minutes : scenes * 10 + 30;

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,42rem)_minmax(0,1fr)] lg:gap-12">
    <form
      onSubmit={(e) => {
        if (step < 3) {
          e.preventDefault();
          return go(step + 1);
        }
        return submit(e);
      }}
      noValidate
      className="w-full max-w-2xl space-y-7"
    >
      <div className="space-y-3">
        <h1 className="title text-2xl">Start a trip</h1>
        {/* Progress as a strip of slate tabs. Done steps can be reopened; later ones open with Next. */}
        <ol className="grid grid-cols-4 gap-1.5" aria-label="Steps">
          {steps.map((name, i) => (
            <li key={name}>
              <button
                type="button"
                disabled={i > step}
                aria-current={i === step ? "step" : undefined}
                onClick={() => go(i)}
                className={`w-full border-t-4 pt-1.5 text-left text-xs disabled:cursor-default ${i < step ? "border-ink" : i === step ? "border-tape font-bold" : "border-board/50 text-slate"}`}
              >
                {i + 1}. {name}
              </button>
            </li>
          ))}
        </ol>
      </div>

      {step === 0 && (
        <div className="space-y-2">
          <div className="pb-3">
            <DestinationTicket place={place} />
          </div>
          <label htmlFor="place" id="step-heading" tabIndex={-1} className="title block text-xl outline-none">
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
            <p role="alert" className="alert">
              {placeError}
            </p>
          )}
        </div>
      )}

      {step === 1 && (
        <section className="space-y-6" aria-labelledby="step-heading">
          <h2 id="step-heading" tabIndex={-1} className="title text-xl outline-none">
            Who&apos;s in the film?
          </h2>
          <div className="space-y-4">
            <div className="grid grid-cols-2 rounded-md border border-board bg-sheet p-1">
              {["Quick trip", "Plan my walk"].map((name, i) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={custom === !!i}
                  className="btn px-2 text-sm aria-pressed:bg-slab aria-pressed:text-onslab"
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
              <p className="text-sm text-slate">We&apos;ll choose the stops. Pick &ldquo;Plan my walk&rdquo; to add people, set a time limit or choose landmarks.</p>
            )}
          </div>

          <fieldset className="space-y-3">
            <legend className="title text-lg">How many scenes?</legend>
            <div className="flex items-center gap-4">
              <button
                type="button"
                className="btn-secondary w-11 shrink-0 px-0"
                aria-label="Fewer scenes"
                disabled={scenes <= SCENE_MIN}
                onClick={() => setScenes((n) => n - 1)}
              >
                −
              </button>
              <output className="title w-10 shrink-0 text-center text-2xl" aria-live="polite">
                {scenes}
              </output>
              <button
                type="button"
                className="btn-secondary w-11 shrink-0 px-0"
                aria-label="More scenes"
                disabled={scenes >= SCENE_MAX}
                onClick={() => setScenes((n) => n + 1)}
              >
                +
              </button>
              <span className="text-sm text-slate">
                {sceneHint(custom ? (plan.days ?? 1) : 1, scenes, custom ? plan.minutes : null)}
              </span>
            </div>
          </fieldset>
        </section>
      )}

      {step === 2 && (
        <fieldset className="space-y-3">
          <legend id="step-heading" tabIndex={-1} className="title text-xl outline-none">
            Pick a story style
          </legend>
          <p className="text-sm text-slate">Each poster is the cover your storybook will have.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {STORY_STYLES.map((s) => (
              <label
                key={s}
                className={`group block cursor-pointer rounded-md border-2 bg-sheet p-1.5 transition-transform has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink motion-reduce:transition-none ${style === s ? "-translate-y-1 border-ink shadow-[0_14px_24px_-14px_rgba(29,43,58,0.6)]" : "border-transparent hover:border-board"}`}
              >
                <input
                  type="radio"
                  name="style"
                  value={s}
                  checked={style === s}
                  onChange={() => {
                    setStyle(s);
                    setStory((o) => ({ ...o, concept: undefined }));
                  }}
                  className="sr-only"
                />
                <span className="relative block">
                  <StylePoster style={s} place={placeName} />
                  {style === s && (
                    <span className="tape absolute -right-1 top-3 rotate-6 px-2.5 py-0.5 text-xs font-bold text-ink">✓ Chosen</span>
                  )}
                </span>
                <span className="title mt-2 block px-1 text-lg">{STYLE_INFO[s].name}</span>
                <span className="block px-1 pb-1 text-xs pt-1 leading-snug text-slate">{STYLE_INFO[s].tagline}</span>
              </label>
            ))}
          </div>
          <StylePreview style={style} place={placeName} />
          <StoryChoices style={style} story={story} onChange={setStory} />
        </fieldset>
      )}

      {step === 3 && (
        <section className="space-y-4" aria-labelledby="step-heading">
          <h2 id="step-heading" tabIndex={-1} className="title text-xl outline-none">
            Ready to roll
          </h2>
          {/* The summary as a production slate: everything decided, on one card. */}
          <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
            <div className="mx-auto w-40 -rotate-2 shadow-[0_18px_30px_-18px_rgba(29,43,58,0.55)] sm:mx-0">
              <StylePoster style={style} place={placeName} />
            </div>
            <article className="card overflow-hidden">
              <header className="flex items-stretch bg-slab text-onslab">
                <div className="slate-stripes w-6 shrink-0" aria-hidden />
                <p className="title px-3 py-2 text-lg">{STYLE_INFO[style].name} in {placeName}</p>
              </header>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 p-4 text-sm">
                <dt className="text-slate">Place</dt>
                <dd>{place?.address || place?.name}</dd>
                <dt className="text-slate">Cast</dt>
                <dd>
                  {custom ? plan.mode : "Solo"}
                  {custom && castNames.length > 0 && ": " + castNames.join(", ")}
                </dd>
                <dt className="text-slate">Story</dt>
                <dd>{storyLabel(style, story)}</dd>
                <dt className="text-slate">Scenes</dt>
                <dd>{scenes} stops</dd>
                <dt className="text-slate">Time</dt>
                <dd>
                  {custom
                    ? (plan.days ?? 1) > 1
                      ? `${plan.days} days, up to ${minutes} min and ${plan.km} km each day`
                      : `Up to ${minutes} min, ${plan.km} km`
                    : `About ${minutes} min with walking`}
                </dd>
                <dt className="text-slate">Stops</dt>
                <dd>{custom ? "You review and reorder them next." : "We pick real landmarks in walking order."}</dd>
              </dl>
            </article>
          </div>
        </section>
      )}

      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        {step > 0 && (
          <button type="button" className="btn-secondary" onClick={() => go(step - 1)}>
            ← Back
          </button>
        )}
        {step < 3 ? (
          <button type="submit" className="btn-primary flex-1 sm:flex-none">
            Next →
          </button>
        ) : (
          <button type="submit" className="btn-primary flex-1 sm:flex-none" disabled={busy}>
            {busy ? "Saving…" : custom ? "Review my walk →" : "Create trip"}
          </button>
        )}
      </div>
    </form>
    {/* Computers have room beside the form: the cover fills in as you choose. The last step has it on the slate. */}
    {step < 3 && (
      <aside className="hidden lg:block" aria-hidden>
        <div className="sticky top-24 mx-auto max-w-72 space-y-4">
          <div className="rotate-2 shadow-[0_24px_44px_-20px_rgb(0_0_0/0.5)]">
            <StylePoster style={style} place={placeName} />
          </div>
          <p className="text-center text-sm text-slate">{placeName ? `Your cover, so far: ${placeName}` : "Your cover fills in as you choose"}</p>
        </div>
      </aside>
    )}
    </div>
  );
}

/** Story idea, tone, intensity and occasion. Everything is optional; the defaults are the style's classic story. */
function StoryChoices({ style, story, onChange }: { style: StoryStyle; story: StoryOptions; onChange: (s: StoryOptions) => void }) {
  const concept = conceptFor(style, story.concept);
  return (
    <div className="space-y-4 pt-2">
      <fieldset>
        <legend className="title text-lg">Story idea</legend>
        <div className="mt-2 space-y-2">
          {CONCEPTS[style].map((c) => (
            <label
              key={c.id}
              className="block cursor-pointer rounded-md border-2 border-board/50 bg-sheet p-3 has-[input:checked]:border-ink has-[input:checked]:bg-tape/15 has-[input:checked]:shadow-[inset_4px_0_var(--color-tape)] has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-ink"
            >
              <input
                type="radio"
                name="concept"
                className="sr-only"
                checked={concept.id === c.id}
                onChange={() => onChange({ ...story, concept: c.id })}
              />
              <span className="title block text-md">
                {c.name}
                {concept.id === c.id && <span className="ml-2 text-sm font-bold text-ink">✓</span>}
              </span>
              <span className="mt-1 block text-sm text-slate">{c.premise}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <details className="card p-3">
        <summary className="cursor-pointer text-sm font-bold">
          Tone, intensity and occasion <span className="font-normal text-slate">(optional)</span>
        </summary>
        <div className="mt-3 space-y-4">
          <Choice label="Tone" options={TONES} value={story.tone} set={(tone) => onChange({ ...story, tone })} />
          <Choice label="Intensity" options={INTENSITIES} value={story.intensity} set={(intensity) => onChange({ ...story, intensity })} />
          <p className="-mt-2 text-xs text-slate">Light: easy poses for busy places. Full: bigger acting and a real plot twist.</p>
          <Choice label="Special occasion" options={OCCASIONS} value={story.occasion} set={(occasion) => onChange({ ...story, occasion })} />
        </div>
      </details>
    </div>
  );
}

const CHIP = "btn min-h-10 flex-1 border border-board bg-sheet px-2 text-sm aria-pressed:border-ink aria-pressed:bg-slab aria-pressed:text-onslab";
/** A row of toggle chips; tapping the chosen one again clears it. */
function Choice<T extends string>({ label, options, value, set }: { label: string; options: readonly T[]; value?: T; set: (v?: T) => void }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1 text-sm font-bold">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={value === o} className={CHIP} onClick={() => set(value === o ? undefined : o)}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The line beside the scene count: photo time, per day on multi-day trips. */
function sceneHint(days: number, scenes: number, minutesPerDay: number | null) {
  days = Math.min(days, scenes);
  const perDay = Math.ceil(scenes / days);
  if (minutesPerDay != null && minutesPerDay <= perDay * 10) return "Allow more time for walking.";
  if (days === 1) return "About " + scenes * 10 + " min for photos, plus walking.";
  const low = Math.floor(scenes / days);
  const spread = low === perDay ? `${perDay}` : `${low}–${perDay}`;
  return `${spread} scenes a day: about ${perDay * 10} min of photos a day, plus walking.` + (perDay < 3 && scenes < SCENE_MAX ? " Add scenes for fuller days." : "");
}
