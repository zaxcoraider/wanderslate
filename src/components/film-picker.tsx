"use client";

import Link from "next/link";
import { STORY_STYLES, STYLE_INFO } from "@/lib/schemas";
import { pickFilm, usePickedFilm } from "@/lib/use-film";
import { StylePoster } from "./style-poster";

/** Home: tap a poster and the whole site becomes that film, and stays that way on every page. Tap it again for the house lights. */
export function FilmPicker() {
  const film = usePickedFilm();
  return (
    <section aria-labelledby="films" className="space-y-5">
      <div className="space-y-2">
        <h2 id="films" className="title text-xl">
          Pick a film. The app becomes it.
        </h2>
        <p className="max-w-prose text-sm text-slate">
          Script, shot cards, camera screen: a heist trip looks like a heist from the first tap. Try one here.
        </p>
      </div>
      <div className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-3 pt-2 sm:mx-0 sm:grid sm:grid-cols-6 sm:overflow-visible sm:px-0" role="group" aria-label="Films to try">
        {STORY_STYLES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={film === s}
            onClick={() => pickFilm(film === s ? null : s)}
            className="w-32 shrink-0 cursor-pointer snap-start rounded-md border-2 border-transparent bg-sheet p-1.5 text-left transition-transform hover:border-board aria-pressed:-translate-y-1 aria-pressed:border-tape motion-reduce:transition-none sm:w-auto"
          >
            <StylePoster style={s} place="" />
            <span className="title block px-1 pb-0.5 pt-2 text-md">{STYLE_INFO[s].name}</span>
          </button>
        ))}
      </div>
      <p aria-live="polite" className="min-h-11 text-sm">
        {film ? (
          <>
            <span className="font-bold">Now showing: {STYLE_INFO[film].name}.</span> {STYLE_INFO[film].tagline}{" "}
            <Link href="/trips/new" className="font-bold underline underline-offset-4">
              Start a trip in this film
            </Link>
          </>
        ) : (
          <span className="text-slate">Tap a poster to try it on. Tap it again to take it off.</span>
        )}
      </p>
    </section>
  );
}
