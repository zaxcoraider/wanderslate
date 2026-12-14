import Link from "next/link";
import { BookPageView } from "@/components/diary/book-pages";
import "@/components/diary/diary.css";
import { HeroGlobe } from "@/components/hero-globe";
import { ShotCard } from "@/components/shot-card";
import { demoBook } from "@/lib/demo-book";

// Matches the Kyoto mystery demo, so the hero card and the cover tell one story.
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
  const cover = book.pages[0]!;
  return (
    <div className="space-y-14 pt-6">
      <section className="grid items-center gap-10 sm:grid-cols-[1fr_1fr]">
        <div className="space-y-5">
          <h1 className="title text-3xl sm:text-[3.8rem]">
            Your trip is a movie.
            <br />
            We write the script.
          </h1>
          <p className="max-w-prose">
            Pick a place and a story style. Wanderslate writes a story across real landmarks, gives you a
            shot card for every spot, and turns your real photos into a storybook.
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
        <HeroGlobe />
      </section>

      <section aria-labelledby="how" className="space-y-5">
        <h2 id="how" className="title text-xl">
          How it works
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {[
            ["Script", "Choose adventure, heist, romance, mystery, comedy or sci-fi. The story walks you through real landmarks in route order."],
            ["Shoot", "At each spot, the shot card tells you the pose, the angle and the line. A director checks every take."],
            ["Storybook", "Your real photos become a styled storybook. Share it with a link or save it as a PDF."],
          ].map(([title, body], i) => (
            <li key={title} className="border-t-2 border-ink pt-3">
              <p className="title text-lg">
                {i + 1}. {title}
              </p>
              <p className="text-sm">{body}</p>
            </li>
          ))}
        </ol>
        <div className="grid items-center gap-8 pt-4 sm:grid-cols-[1fr_1fr]">
          <div className="space-y-3">
            <p className="title text-lg">On location, you get a card like this.</p>
            <p className="text-sm">
              It tells you where to stand, how to pose and what to say. Take the photo, and the director looks at it. If the
              top of the pagoda is cut off, you&apos;ll hear about it on the yellow tape.
            </p>
          </div>
          <ShotCard card={SAMPLE} className="rotate-1 shadow-[0_18px_30px_-18px_rgba(29,43,58,0.45)]" />
        </div>
        <div className="grid items-center gap-8 pt-4 sm:grid-cols-[1fr_1fr]">
          <div className="space-y-3 sm:order-2">
            <p className="title text-lg">At the end, you get a storybook like this.</p>
            <p className="text-sm">
              Your real photos, laid out as a picture book in your story&apos;s style, with the route you walked. Tap the cover
              to flip through a finished one.
            </p>
          </div>
          <Link
            href="/demo"
            aria-label="Open the sample storybook: The lantern key, a mystery in Kyoto"
            className="mx-auto block w-full max-w-[19rem] -rotate-2 shadow-[0_22px_40px_-20px_rgba(29,43,58,0.55)] transition-transform hover:-rotate-1 focus-visible:-rotate-1 motion-reduce:transition-none"
          >
            <BookPageView page={cover} style={book.style} mapSrc={null} locations={[]} art={book.art} sample />
          </Link>
        </div>
        <p className="text-sm text-slate">Your photos stay real. We never edit faces or bodies. Only the pages around them are designed.</p>
      </section>
    </div>
  );
}
