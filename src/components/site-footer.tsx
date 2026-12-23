import Link from "next/link";
import { MiniGlobe } from "@/components/mini-globe";

// End credits: the footer is dark, like the last frame of a film.
export function SiteFooter() {
  return (
    <footer className="bg-slab text-onslab print:hidden">
      <div className="mx-auto grid w-full max-w-5xl gap-10 px-5 py-12 sm:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          <Link
            href="/"
            aria-label="Wanderslate home"
            className="flex items-center gap-2.5 text-onslab no-underline"
          >
            <MiniGlobe />
            <span className="title brand text-[1.6rem] tracking-wide">
              Wanderslate
            </span>
          </Link>
          <p className="max-w-sm text-sm text-onslab/75">
            Your trip is a movie. Wanderslate writes the script across real
            landmarks, and turns your photos into a storybook and a short trailer.
          </p>
        </div>
        <nav aria-label="Footer" className="text-sm">
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2">
            <li>
              <Link href="/trips/new" className="footer-link">
                Start a trip
              </Link>
            </li>
            <li>
              <Link href="/demo" className="footer-link">
                Demo storybook
              </Link>
            </li>
            <li>
              <Link href="/trips" className="footer-link">
                My trips
              </Link>
            </li>
            <li>
              <Link href="/account" className="footer-link">
                Account
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="footer-link">
                Privacy
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-onslab/15">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap justify-between gap-x-6 gap-y-1 px-5 py-4 text-xs text-onslab/60">
          <p>
            Built on AWS Amplify, Amazon Bedrock and Amazon Location Service.
          </p>
          <p>Your photos stay real. © 2026 Wanderslate</p>
        </div>
      </div>
    </footer>
  );
}
