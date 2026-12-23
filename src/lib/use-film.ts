"use client";

import { useLayoutEffect } from "react";
import { diaryFontVars } from "@/components/diary/fonts";
import type { StoryStyle } from "./schemas";

/**
 * Turns the whole app into a film: every screen of a trip takes the colours, lettering and backdrop of its story
 * style (app/films.css). Leaving the trip puts the house lights back on. `tripId` remembers the style for this
 * browser tab, so the next screen of the same trip starts in its world instead of flashing white while it loads.
 */
export function useFilm(style: StoryStyle | null | undefined, tripId?: string) {
  useLayoutEffect(() => {
    const html = document.documentElement;
    let film: string | null = style ?? null;
    try {
      if (tripId && style) sessionStorage.setItem(`film:${tripId}`, style);
      else if (tripId) film = sessionStorage.getItem(`film:${tripId}`);
    } catch {
      // Private mode without storage: the film starts when the trip has loaded.
    }
    if (!film) return;
    html.classList.add(...diaryFontVars.split(" "));
    html.dataset.film = film;
    paintBar();
    // From now on a change of film fades; the first one is simply there.
    const t = setTimeout(() => html.classList.add("film-ready"), 50);
    return () => {
      clearTimeout(t);
      delete html.dataset.film;
      paintBar();
    };
  }, [style, tripId]);
}

/** The phone browser's own bar follows the page colour. */
function paintBar() {
  const film = document.documentElement.dataset.film as StoryStyle | undefined;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", film ? FILM_PAPER[film] : "#f6f8f7");
}

/** Page colour per film: the same values as films.css (checked in tests/films.test.ts). */
export const FILM_PAPER: Record<StoryStyle, string> = {
  heist: "#0d2340",
  mystery: "#1b2326",
  scifi: "#130f2b",
  romance: "#fbeee6",
  comedy: "#fff1c9",
  adventure: "#efe3c8",
};
