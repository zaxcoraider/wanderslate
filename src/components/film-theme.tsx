"use client";

import type { StoryStyle } from "@/lib/schemas";
import { useFilm } from "@/lib/use-film";

/** For server pages (a shared storybook): puts the app in this film's world while it is on screen. */
export function FilmTheme({ style }: { style: StoryStyle }) {
  useFilm(style);
  return null;
}
