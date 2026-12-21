import type { Metadata } from "next";
import Link from "next/link";
import { Flipbook } from "@/components/diary/flipbook";
import { loadBook } from "@/server/book";
import { sharedDiaryId } from "@/server/share";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "A shared storybook", robots: { index: false, follow: false } };

// GET /d/:token → a read-only shared diary. Anyone with the link, only while sharing is on.
export default async function SharedDiaryPage({ params }: PageProps<"/d/[token]">) {
  const { token } = await params;
  const diaryId = await sharedDiaryId(token);
  const book = diaryId ? await loadBook(diaryId, `/api/share/${token}/map`) : null;

  if (!book) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 pt-4">
        <h1 className="title text-2xl">This storybook isn&apos;t shared</h1>
        <p>The link may have been turned off by its owner. Ask them for a new one.</p>
        <Link href="/demo" className="btn-secondary">
          Flip through a sample storybook
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 lg:max-w-6xl print:max-w-none print:p-0">
      <h1 className="title text-lg print:hidden">{book.title}</h1>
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
