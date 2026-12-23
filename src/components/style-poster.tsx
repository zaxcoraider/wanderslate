import { BookPageView } from "@/components/diary/book-pages";
import { diaryFontVars } from "@/components/diary/fonts";
import "@/components/diary/diary.css";
import type { StoryStyle } from "@/lib/schemas";
import { posterArt } from "./poster-art";

/** A sample film per style, so each poster reads like the book you would get. */
export const STYLE_SAMPLES: Record<
  StoryStyle,
  { title: string; quote: string }
> = {
  adventure: {
    title: "The lost compass",
    quote: "One map, six landmarks, and a treasure at the end of the walk.",
  },
  heist: {
    title: "The midnight ledger",
    quote: "Case the city. Find the vault. Leave no trace.",
  },
  romance: {
    title: "Letters from the bridge",
    quote: "Every stop is a page in a letter you never sent.",
  },
  mystery: {
    title: "The lantern key",
    quote: "Someone left a clue at every corner. Follow it.",
  },
  comedy: {
    title: "Everything went wrong",
    quote: "A perfect plan, a terrible map and a very long day.",
  },
  scifi: {
    title: "Arrival: day one",
    quote: "A traveller from 2190 sees the city for the first time.",
  },
};

/**
 * A style shown as its real storybook cover (the same theme the finished book uses), with the traveller's
 * own place on it, framed by hand-drawn poster art (poster-art.ts). No AI art: it costs nothing per trip.
 */
export function StylePoster({
  style,
  place,
  title,
  quote,
}: {
  style: StoryStyle;
  place: string;
  /** A real trip's own title and line; without them, the style's sample film. */
  title?: string;
  quote?: string;
}) {
  const sample = STYLE_SAMPLES[style];
  return (
    <div
      className={`book-slot pointer-events-none select-none ${diaryFontVars}`}
      aria-hidden
    >
      <BookPageView
        page={{
          kind: "cover",
          title: title || sample.title,
          quote: quote ?? sample.quote,
          place: place || "Your city",
          photo: null,
        }}
        style={style}
        mapSrc={null}
        locations={[]}
        art={{ cover: posterArt(style), page: null }}
        sample
      />
    </div>
  );
}
