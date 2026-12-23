"use client";

import { STYLE_INFO } from "@/lib/schemas";
import { pickFilm, usePageHasFilm, usePickedFilm, usePickedFilmOnStart } from "@/lib/use-film";

/** Header: shows the film picked on the home page and turns it off. Hidden where the page has a film of its own. */
export function FilmOff() {
  usePickedFilmOnStart();
  const film = usePickedFilm();
  const own = usePageHasFilm();
  if (!film || own) return null;
  const name = STYLE_INFO[film].name;
  return (
    <button
      type="button"
      onClick={() => pickFilm(null)}
      aria-label={`Turn off the ${name} look`}
      title="Back to the normal look"
      className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-1 text-sm font-semibold md:border md:border-board md:px-3"
    >
      <span aria-hidden className="size-3 shrink-0 rounded-full bg-tape" />
      <span className="hidden md:inline">{name}</span>
      <span aria-hidden>✕</span>
    </button>
  );
}
