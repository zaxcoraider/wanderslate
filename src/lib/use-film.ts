"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { diaryFontVars } from "@/components/diary/fonts";
import { PICKED_KEY } from "./film-script";
import { STORY_STYLES, type StoryStyle } from "./schemas";

/*
 * Two things can dress the app: the film a visitor picked on the home page (stays on until they turn it off or close
 * the tab), and the film of the page itself (a trip, the demo, a shared book), which always wins while it is open.
 */
let picked: StoryStyle | null | undefined; // undefined: storage not read yet
let page: string | null = null;
const listeners = new Set<() => void>();

function readPicked() {
  if (picked === undefined) {
    picked = null;
    try {
      picked = STORY_STYLES.find((s) => s === sessionStorage.getItem(PICKED_KEY)) ?? null;
    } catch {
      // Storage blocked: the pick lasts until a reload.
    }
  }
  return picked;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

function apply() {
  const html = document.documentElement;
  const film = page ?? readPicked();
  if (film) {
    html.classList.add(...diaryFontVars.split(" "));
    html.dataset.film = film;
  } else delete html.dataset.film;
  paintBar();
  for (const fn of listeners) fn();
}

/** Keep a film on for every page that has none of its own; null puts the house lights back on. */
export function pickFilm(film: StoryStyle | null) {
  picked = film;
  try {
    if (film) sessionStorage.setItem(PICKED_KEY, film);
    else sessionStorage.removeItem(PICKED_KEY);
  } catch {
    // Storage blocked: see readPicked.
  }
  apply();
}

/** The film the visitor picked, or null. */
export const usePickedFilm = () => useSyncExternalStore(subscribe, readPicked, () => null);

/** Whether the open page has a film of its own, so the visitor's pick is waiting behind it. */
export const usePageHasFilm = () => useSyncExternalStore(subscribe, () => page !== null, () => false);

/** Once, in the header: puts the picked film on when the app starts. */
export function usePickedFilmOnStart() {
  useLayoutEffect(() => {
    apply();
    // From now on a change of film fades; the first one is simply there.
    const t = setTimeout(() => document.documentElement.classList.add("film-ready"), 50);
    return () => clearTimeout(t);
  }, []);
}

/**
 * Gives a page its own film: every screen of a trip takes the colours, lettering and backdrop of its story style
 * (app/films.css). Leaving it brings back the picked film, or the house lights. `tripId` remembers the style for this
 * browser tab, so the next screen of the same trip starts in its world instead of flashing while it loads.
 */
export function useFilm(style: StoryStyle | null | undefined, tripId?: string) {
  useLayoutEffect(() => {
    let film: string | null = style ?? null;
    try {
      if (tripId && style) sessionStorage.setItem(`film:${tripId}`, style);
      else if (tripId) film = sessionStorage.getItem(`film:${tripId}`);
    } catch {
      // Private mode without storage: the film starts when the trip has loaded.
    }
    if (!film) return;
    page = film;
    apply();
    return () => {
      page = null;
      apply();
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
