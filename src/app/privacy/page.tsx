import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Your photos and your privacy" };

// Plain words on what Wanderslate keeps, who can see it, and what sharing does. Keep it true to the code:
// change this page whenever storage, sharing or AI calls change.
export default function PrivacyPage() {
  return (
    <article className="mx-auto w-full max-w-2xl space-y-8 pt-4 pb-10">
      <header className="space-y-2">
        <p className="text-xs tracking-[0.2em] text-slate">PRIVACY, IN PLAIN WORDS</p>
        <h1 className="title text-4xl">Your photos and your privacy</h1>
        <p>Your trips are private unless you share them. Here is exactly what we keep, who can see it, and how to remove it.</p>
      </header>

      <section className="space-y-2" aria-labelledby="kept">
        <h2 id="kept" className="title text-2xl">What we keep</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>Your trips:</b> the place, your choices (travel mode, time, interests, cast roles and any nicknames you typed), the script, your
            edits and your storybook pages.
          </li>
          <li>
            <b>Your photos:</b> the photo you took and a smaller copy for thumbnails, in private storage. Before a photo leaves your phone we
            remove its hidden details (EXIF), including the GPS position and the camera model.
          </li>
          <li>
            <b>Your email address,</b> only if you add one. We use it to send sign-in codes and nothing else.
          </li>
          <li>
            <b>If you continue with Google:</b> Google gives us your name, email and profile picture. We only use the email, to know which trips
            are yours. We never see your password, contacts or Google Photos.
          </li>
          <li>
            <b>Usage counts:</b> how many scripts, searches and director&rsquo;s notes you asked for, so one person can&rsquo;t use up the shared
            free budget.
          </li>
          <li>
            <b>A scrambled, daily code of your internet address</b> when you start as a guest or type a share password. It limits abuse and
            can&rsquo;t be turned back into your address. We never store the address itself.
          </li>
        </ul>
        <p>You can use all of Wanderslate without giving us a name, email or phone number, and there are no ads or trackers.</p>
      </section>

      <section className="space-y-2" aria-labelledby="phone">
        <h2 id="phone" className="title text-2xl">What stays on your phone</h2>
        <p>
          You can use Wanderslate as a guest: your browser keeps the guest key that opens your trips. An offline copy of your current trip and
          photos still waiting for signal are kept on the phone too. Clearing this site&rsquo;s data in your browser removes them, and with
          the guest key gone a guest&rsquo;s trips can no longer be opened. <Link href="/account" className="underline underline-offset-4">Save them to an account</Link>{" "}
          to avoid that. Signing out of an account clears this phone&rsquo;s copies.
        </p>
      </section>

      <section className="space-y-2" aria-labelledby="see">
        <h2 id="see" className="title text-2xl">Who can see your trips</h2>
        <p>
          Only you: from the browser you made them in as a guest, or wherever you sign in once you save them to an account. Each trip and photo is locked
          to you in the database itself.
        </p>
        <p>
          To make your script and director&rsquo;s notes, we send the place, your choices and nicknames, and the small copy of a photo to
          Amazon Bedrock (AI on Amazon Web Services). Amazon doesn&rsquo;t keep them or use them to train its models. Place searches go to
          Amazon Location Service. The weather hint sends a rounded position (about 10 km) to Open-Meteo.
        </p>
      </section>

      <section className="space-y-2" aria-labelledby="share">
        <h2 id="share" className="title text-2xl">What sharing does</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>A share link shows one storybook: its pages, photos, captions, credits and trailer. Nothing else of yours.</li>
          <li>Readers can&rsquo;t edit anything, and the link is hidden from search engines.</li>
          <li>You choose how long it works (a day, a week, a month, or until you turn it off) and can add a password.</li>
          <li>Turning a link off, or making a new one, ends the old link for good.</li>
          <li>Names in the end credits appear only if you tick that everyone named agreed.</li>
        </ul>
      </section>

      <section className="space-y-2" aria-labelledby="delete">
        <h2 id="delete" className="title text-2xl">Deleting</h2>
        <p>
          <b>Delete this trip</b> (on the trip page) removes its photos (both copies) from storage first, then the trip, script, notes and
          storybook. If any photo can&rsquo;t be removed, the trip stays and you&rsquo;re told, so nothing is left behind without you knowing.
          Removing an extra shot works the same way.
        </p>
        <p>
          <b>Delete everything</b> (on the <Link href="/account" className="underline underline-offset-4">Account page</Link>) does this for all your
          trips and removes your account or guest too. You can download your trips and photos there first.
        </p>
      </section>

      <p className="text-sm text-slate">
        Questions? Open an issue on{" "}
        <a className="underline underline-offset-4" href="https://github.com/zaxcoraider/wanderslate" target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        . <Link href="/" className="underline underline-offset-4">Back home</Link>
      </p>
    </article>
  );
}
