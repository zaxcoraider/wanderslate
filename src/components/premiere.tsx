"use client";

import { useEffect } from "react";
import { STYLE_INFO, type StoryStyle } from "@/lib/schemas";
import { StylePoster } from "./style-poster";
import "./premiere.css";

/** Played once, the moment a trip's script is written: the clapperboard, then the film's own title on its cover. */
export function Premiere({ title, quote, style, place, onDone }: { title: string; quote: string; style: StoryStyle; place: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3400);
    const onKey = () => onDone();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [onDone]);
  const city = place.split(",")[0]!.trim();
  return (
    <div className="premiere print:hidden" onClick={onDone}>
      <p role="status" className="sr-only">
        Your script is ready: {title}
      </p>
      <div className="premiere-clap" aria-hidden>
        <div className="premiere-stick" />
        <div className="premiere-base" />
        <div className="premiere-board">
          <p className="text-xs opacity-80">
            {STYLE_INFO[style].name} · {city}
          </p>
          <p className="title mt-1 text-2xl wrap-anywhere">Scene 1, take 1</p>
        </div>
      </div>
      <div className="premiere-cover" aria-hidden>
        <StylePoster style={style} place={city} title={title} quote={quote} />
      </div>
      <button type="button" className="btn self-end border-2 border-onslab/60 text-sm" onClick={onDone}>
        Skip
      </button>
    </div>
  );
}
