import Link from "next/link";
import { BookPageView } from "@/components/diary/book-pages";
import { diaryFontVars } from "@/components/diary/fonts";
import "@/components/diary/diary.css";
import { ACT_HEADINGS } from "@/lib/book";
import { STYLE_INFO, type StoryStyle } from "@/lib/schemas";

// "What will my book be like?": a sample three-act storyline in the traveller's own city, and a real
// inside page drawn in that style. Static text and an SVG viewfinder: no AI, no cost.

/** One beat per act; {place} becomes the traveller's city. */
export const STYLE_STORYLINES: Record<StoryStyle, { beats: [string, string, string]; scene: { title: string; caption: string; line: string } }> = {
  adventure: {
    beats: ["An old map of {place} turns up with six marks on it.", "Each landmark hides the next clue on the route.", "The last stop is the treasure: the view, and the story you made."],
    scene: { title: "The first mark", caption: "The map's first mark led here. I checked it twice, then followed the arrow.", line: "This is where it starts." },
  },
  heist: {
    beats: ["The crew arrives in {place} with a plan and a stopwatch.", "Each stop is a step of the job: look out, signal, move.", "The getaway walk ends with the loot: one perfect shot."],
    scene: { title: "Casing the square", caption: "I counted the doors, timed the crowds and picked my spot.", line: "Nobody looks up. Remember that." },
  },
  romance: {
    beats: ["Two people, one city: {place} on a slow afternoon.", "Every stop is a small moment worth keeping.", "The last light, the last stop, and a goodnight."],
    scene: { title: "Where we stopped", caption: "We meant to walk past. We stayed until the light changed.", line: "Let's stay one more minute." },
  },
  mystery: {
    beats: ["A note in {place} says someone knew you were coming.", "Each landmark holds a clue, and a new suspect.", "The final stop reveals who left the note, and why."],
    scene: { title: "The note on the bench", caption: "The handwriting matched the first note. Someone was a step ahead.", line: "Who left this here?" },
  },
  comedy: {
    beats: ["A perfect plan for {place}. What could go wrong?", "Everything. Wrong turns, wrong poses, wrong pigeons.", "A happy ending anyway, and the best photos of the trip."],
    scene: { title: "Plan A (of twelve)", caption: "The plan said 'look heroic'. The wind had other ideas.", line: "This was not in the plan." },
  },
  scifi: {
    beats: ["A traveller from 2190 lands in {place}, here and now.", "The landmarks glitch between past and future.", "The return trip home, with proof the city was real."],
    scene: { title: "First contact", caption: "Logged at the first landmark: old stone, real people, no hover-cars.", line: "Recording. This is all real." },
  },
};

/** A camera viewfinder with a figure on the thirds: where the traveller's own photo will go. */
const VIEWFINDER =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect width="160" height="120" fill="#dfe6ec"/><path d="M0 84 C40 76 70 80 100 74 S150 70 160 72 V120 H0Z" fill="#c4d0da"/><g stroke="#1d2b3a" stroke-width="2.2" fill="none" stroke-linecap="round"><path d="M8 22V8h14M138 8h14v14M152 98v14h-14M22 112H8V98"/><circle cx="106" cy="52" r="6"/><path d="M106 58v20M106 78l-7 20M106 78l7 20M96 66l10-3 10 3"/></g><g stroke="#1d2b3a" stroke-width="0.8" opacity="0.35"><path d="M53 0v120M107 0v120M0 40h160M0 80h160"/></g></svg>`,
  );

export function StylePreview({ style, place }: { style: StoryStyle; place: string }) {
  const s = STYLE_STORYLINES[style];
  const city = place || "your city";
  return (
    <section aria-labelledby="style-preview" className="overflow-hidden rounded-md border-2 border-ink bg-sheet">
      <header className="flex items-stretch bg-slab text-onslab">
        <div className="slate-stripes w-6 shrink-0" aria-hidden />
        <h3 id="style-preview" className="title px-3 py-2 text-lg">
          Your {STYLE_INFO[style].name.toLowerCase()} storybook
        </h3>
      </header>
      <div className="grid gap-4 p-4 sm:grid-cols-[1fr_11rem]">
        <div>
          <p className="text-xs font-bold tracking-widest text-slate">SAMPLE STORYLINE</p>
          <ol className="mt-2 space-y-3">
            {s.beats.map((beat, i) => (
              <li key={i} className="grid grid-cols-[auto_1fr] gap-x-3">
                <span className="title flex h-8 w-8 items-center justify-center rounded-full bg-tape text-sm" aria-hidden>
                  {["I", "II", "III"][i]}
                </span>
                <div>
                  <p className="title text-md">{ACT_HEADINGS[style][i]}</p>
                  <p className="mt-1 text-sm text-slate">{beat.replace("{place}", city)}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-slate">Your real script is written for your stops when you start. This is just the shape of it.</p>
        </div>
        <div className="mx-auto w-44 sm:w-full">
          <p className="mb-1.5 text-xs font-bold tracking-widest text-slate">A PAGE INSIDE</p>
          <div className={`pointer-events-none select-none rotate-1 shadow-[0_14px_24px_-14px_rgba(29,43,58,0.6)] book-slot ${diaryFontVars}`} aria-hidden>
            <BookPageView
              page={{ kind: "scene", layout: "framed", scene: 1, landmark: "Your first stop", title: s.scene.title, caption: s.scene.caption, dialogue: s.scene.line, photo: null, sticker: VIEWFINDER }}
              style={style}
              mapSrc={null}
              locations={[]}
              art={{ cover: null, page: null }}
              sample
            />
          </div>
          <Link href="/demo" target="_blank" rel="noopener" className="mt-3 block text-center text-sm font-bold underline underline-offset-4">
            Open a full sample book ↗
          </Link>
        </div>
      </div>
    </section>
  );
}
