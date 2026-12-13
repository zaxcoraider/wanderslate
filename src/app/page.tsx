import Link from "next/link";
import { ShotCard } from "@/components/shot-card";

const SAMPLE = {
  scene: 3,
  take: 2,
  location: "Gateway of India",
  title: "The handoff",
  beat: "Your contact said noon, under the central arch. You're early. Look casual.",
  pose: "Lean on the railing, glance back over your shoulder.",
  angle: "Low, from the left. Keep the arch behind you.",
  prop: "A folded newspaper.",
  dialogue: "Tell him the boats leave at six.",
  note: "Take 2: step left. Keep the arch behind you.",
};

export default function Home() {
  return (
    <div className="space-y-14 pt-6">
      <section className="grid items-center gap-10 sm:grid-cols-[1.1fr_1fr]">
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
        <ShotCard card={SAMPLE} className="rotate-1 shadow-[0_18px_30px_-18px_rgba(29,43,58,0.45)]" />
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
        <p className="text-sm text-slate">Your photos stay real. We never edit faces or bodies. Only the pages around them are designed.</p>
      </section>
    </div>
  );
}
