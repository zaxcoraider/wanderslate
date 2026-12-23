import Link from "next/link";
import { BookPeek } from "@/components/book-peek";
import { BookPageView } from "@/components/diary/book-pages";
import { diaryFontVars } from "@/components/diary/fonts";
import { GlobeLogo } from "@/components/globe-logo";
import "@/components/diary/diary.css";
import { FilmPicker } from "@/components/film-picker";
import { ShotCard } from "@/components/shot-card";
import { demoBook } from "@/lib/demo-book";

// Matches the Kyoto mystery demo, so the hero book, the shot card and the storybook page tell one story.
const SAMPLE = {
  scene: 3,
  take: 2,
  location: "Yasaka Pagoda",
  title: "The five-storey witness",
  pose: "Crouch by the gate, one hand near the chalk.",
  angle: "Low, from the slope. Keep all five roofs in.",
  note: "Take 2: step back. The top roof was cut off.",
};

export default function Home() {
  const book = demoBook();
  const scenes = book.pages.flatMap((p) => (p.kind === "scene" ? [p] : []));
  const scenePage = scenes.find((p) => p.landmark === SAMPLE.location) ?? scenes[0]!;

  return (
    <div className="space-y-16">
      <section className="relative isolate grid items-center gap-10 pt-4 sm:grid-cols-[1fr_1fr] sm:pt-10">
        {/* The globe logo, large and a little faded, behind the hero. Decoration only: the text and buttons sit on top. */}
        <div className="hero-globe" aria-hidden>
          <GlobeLogo />
        </div>
        <div className="space-y-5">
          <p className="text-[0.7rem] font-bold tracking-[0.18em] text-slate">AN AI FILM DIRECTOR FOR REAL TRIPS</p>
          <h1 className="title hero-title text-balance leading-[0.95]">
            Your trip is a movie.
            <br />
            {/* A gaffer-tape highlighter under the second line; it follows the words if they wrap. */}
            <span className="hero-mark box-decoration-clone px-[0.06em]">
              We write the script.
            </span>
          </h1>
          <p className="max-w-prose text-pretty text-base leading-relaxed sm:text-lg">
            Pick a place and a story style. Wanderslate writes a story across real landmarks, gives you a shot card for every
            spot, and turns your real photos into a storybook and a short trailer.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/trips/new" className="btn-primary">
              Start a trip
            </Link>
            <Link href="/demo" className="underline underline-offset-4">
              Flip through the demo
            </Link>
          </div>
        </div>
        <BookPeek book={book} />
      </section>

      <FilmPicker />

      {/* The journey, shown with the real pieces of one trip: the script, a shot card, a storybook page. */}
      <section aria-labelledby="how" className="space-y-10">
        <div className="reveal space-y-2">
          <h2 id="how" className="title text-xl">
            How it works
          </h2>
          <p className="max-w-prose text-sm text-slate">One trip from the demo, Kyoto as a mystery, from script to storybook.</p>
        </div>

        <ol className="space-y-14">
          <li className="reveal grid items-center gap-6 sm:grid-cols-[1fr_1fr]">
            <div className="space-y-2">
              <p className="title text-lg">1. The script</p>
              <p className="text-sm">
                Choose adventure, heist, romance, mystery, comedy or sci-fi. The story walks you through real landmarks, in walking
                order, with a part for everyone in your group.
              </p>
            </div>
            <div className="card overflow-hidden" aria-label="A sample script">
              <div className="flex items-stretch bg-slab text-onslab">
                <div className="slate-stripes w-6 shrink-0" aria-hidden />
                <p className="title px-3 py-2 text-lg">{book.title}</p>
              </div>
              <ol className="divide-y divide-board/40 font-script text-sm">
                {scenes.slice(0, 4).map((s) => (
                  <li key={s.scene} className="grid grid-cols-[4rem_1fr] gap-2 px-3 py-2">
                    <span className="whitespace-nowrap pt-0.5 text-xs text-slate">Scene {s.scene}</span>
                    <span>
                      <b>{s.title}</b>
                      <span className="block text-xs text-slate">{s.landmark}</span>
                    </span>
                  </li>
                ))}
                <li className="px-3 py-2 text-xs text-slate">…and {scenes.length - 4} more scenes</li>
              </ol>
            </div>
          </li>

          <li className="reveal grid items-center gap-6 sm:grid-cols-[1fr_1fr]">
            <div className="space-y-2 sm:order-2">
              <p className="title text-lg">2. The shot</p>
              <p className="text-sm">
                At each spot, a shot card tells you where to stand, how to pose and what to say. Take the photo, and the director
                looks at it. If the top of the pagoda is cut off, you&apos;ll hear about it on the yellow tape.
              </p>
            </div>
            <ShotCard card={SAMPLE} className="rotate-1 shadow-[0_18px_30px_-18px_rgba(29,43,58,0.45)] sm:order-1" />
          </li>

          <li className="reveal grid items-center gap-6 sm:grid-cols-[1fr_1fr]">
            <div className="space-y-2">
              <p className="title text-lg">3. The storybook</p>
              <p className="text-sm">
                Your real photos become a storybook styled like the film you chose, and a short trailer with music and a narrator. Share the book with a link or save it as a PDF.
              </p>
              <Link href="/demo" className="inline-block text-sm underline underline-offset-4">
                Open the whole sample storybook
              </Link>
            </div>
            <div className={`mx-auto w-full max-w-[17rem] rotate-2 shadow-[0_22px_40px_-20px_rgba(29,43,58,0.55)] book-slot ${diaryFontVars}`}>
              <BookPageView
                page={scenePage}
                style={book.style}
                mapSrc={book.mapSrc}
                locations={scenes.map((s) => s.landmark)}
                art={book.art}
                sample
              />
            </div>
          </li>
        </ol>

      </section>

      {/* The last shot: a clapperboard with one thing to do. */}
      <section aria-labelledby="action" className="reveal overflow-hidden rounded-xl bg-slab text-onslab">
        <div aria-hidden className="slate-stripes h-5" />
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div className="space-y-3">
            <h2 id="action" className="title text-2xl">
              Your city is the set.
            </h2>
            <p className="max-w-prose text-sm text-onslab/85">
              Free, and no sign-up needed. Your photos stay real: we never edit faces or bodies. Only the pages around them are designed.
            </p>
          </div>
          <Link href="/trips/new" className="btn-primary shrink-0 sm:px-10">
            Start a trip
          </Link>
        </div>
      </section>
    </div>
  );
}
