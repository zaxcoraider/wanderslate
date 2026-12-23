import type { Metadata } from "next";
import Link from "next/link";
import { Flipbook } from "@/components/diary/flipbook";
import { loadBook } from "@/server/book";
import { FilmTheme } from "@/components/film-theme";
import { ShareUnlock } from "@/components/share-unlock";
import { shareState } from "@/server/share";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "A shared storybook", robots: { index: false, follow: false } };

// GET /d/:token → a read-only shared diary. Anyone with the link, only while sharing is on and the link
// hasn't ended; after the password, if the owner set one.
export default async function SharedDiaryPage({ params }: PageProps<"/d/[token]">) {
  const { token } = await params;
  const state = await shareState(token);
  const book = state.kind === "open" ? await loadBook(state.id, `/api/share/${token}/map`) : null;

  if (state.kind === "locked") {
    return (
      <div className="w-full max-w-3xl space-y-4 pt-4">
        <h1 className="title text-2xl">This storybook needs a password</h1>
        <p>Its owner chose a password. Ask them for it.</p>
        <ShareUnlock token={token} />
      </div>
    );
  }

  if (!book) {
    return (
      <div className="w-full max-w-3xl space-y-4 pt-4">
        <h1 className="title text-2xl">{state.kind === "expired" ? "This share link has ended" : "This storybook isn't shared"}</h1>
        <p>
          {state.kind === "expired"
            ? "Its owner set the link to work for a limited time. Ask them for a new one."
            : "The link may have been turned off by its owner. Ask them for a new one."}
        </p>
        <Link href="/demo" className="btn-secondary">
          Flip through a sample storybook
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-3xl space-y-4 lg:max-w-6xl print:max-w-none print:p-0">
      <FilmTheme style={book.style} />
      <h1 className="title text-2xl print:hidden">{book.title}</h1>
      <Flipbook placeKey={`share-${token}`}
        book={book}
        trailer="play"
        toolbar={
          <p className="text-sm">
            Made with Wanderslate.{" "}
            <Link href="/" className="underline underline-offset-4">
              Make your own trip storybook
            </Link>
          </p>
        }
      />
    </div>
  );
}
