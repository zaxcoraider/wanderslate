"use client";

import { useFilm } from "@/lib/use-film";
import { fetchRetry } from "@/lib/retry";

import Link from "next/link";
import { BookEditor } from "@/components/diary/book-editor";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Flipbook } from "@/components/diary/flipbook";
import { RequireAuth } from "@/components/require-auth";
import { ShareSetup, shareSummary, type ShareChoice, type ShareInfo } from "@/components/share-options";
import { isGuestEmail } from "@/lib/account-rules";
import type { Book } from "@/lib/book";
import { useTripArt } from "@/lib/use-trip-art";

export default function DiaryViewerPage() {
  return <RequireAuth>{(user) => <Viewer guest={isGuestEmail(user.email)} />}</RequireAuth>;
}

type State = { kind: "loading" } | { kind: "ready"; book: Book | null; stale: boolean; share: ShareInfo | null } | { kind: "error"; message: string };

function Viewer({ guest }: { guest: boolean }) {
  const { id } = useParams<{ id: string }>();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [setup, setSetup] = useState(false);

  const load = useCallback(async () => setState(await fetchBook(id)), [id]);
  // Finish any art still being painted, and show each new picture as it lands.
  const art = useTripArt(id, state.kind === "ready" && !!state.book, load);
  const painting = art && !art.done && art.ready < art.total ? `Still painting your pictures: ${art.ready} of ${art.total} ready.` : null;

  useEffect(() => {
    let live = true;
    void fetchBook(id).then((next) => live && setState(next));
    return () => {
      live = false;
    };
  }, [id]);

  async function assemble(label = "Making your storybook…") {
    setBusy(label);
    setNotice(null);
    const res = await post(`/api/diaries/${id}/assemble`, {});
    if (!res.ok) setNotice(res.message);
    else if (res.notice) setNotice(res.notice);
    await load();
    setBusy(null);
  }

  // New photos since the book was made: update it on open, once. Captions are cached, so this rarely
  // costs AI. If it fails, the "Update storybook" banner stays as the way to retry.
  const autoUpdated = useRef(false);
  const stale = state.kind === "ready" && state.stale;
  useEffect(() => {
    if (!stale || autoUpdated.current) return;
    autoUpdated.current = true;
    void assemble("Updating your storybook with your new photos…");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once when the book turns out to be stale
  }, [stale]);

  async function setSharing(on: boolean, choice: ShareChoice = {}) {
    setBusy(on ? "Making a share link…" : "Turning off the link…");
    const res = await post(`/api/diaries/${id}/share`, { public: on, ...choice });
    if (!res.ok) setNotice(res.message);
    else {
      setState((s) => (s.kind === "ready" ? { ...s, share: res.share } : s));
      setSetup(false);
    }
    setCopied(false);
    setBusy(null);
  }

  async function copyLink(token: string) {
    const url = `${window.location.origin}/d/${token}`;
    try {
      if (navigator.share) await navigator.share({ title: state.kind === "ready" ? state.book?.title : "My storybook", url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      // The person closed the share sheet; nothing to do.
    }
  }

  useFilm(state.kind === "ready" ? state.book?.style : null, id);

  if (state.kind === "loading") return <p className="w-full max-w-3xl pt-4 text-slate">Opening your storybook…</p>;
  if (state.kind === "error")
    return (
      <div className="w-full max-w-3xl space-y-4 pt-4">
        <p role="alert">{state.message}</p>
        <Link href={`/trips/${id}`} className="btn-secondary">
          Back to the storyboard
        </Link>
      </div>
    );

  const status = (
    <div aria-live="polite" className="min-h-6 text-sm print:hidden">
      {busy && <p className="text-slate">{busy}</p>}
      {!busy && notice && <p className="notice">{notice}</p>}
      {!busy && painting && <p className="notice">{painting} Keep this page open; they appear by themselves.</p>}
    </div>
  );

  if (!state.book) {
    return (
      <div className="w-full max-w-2xl space-y-5">
        <Link href={`/trips/${id}`} className="text-sm underline underline-offset-4">
          ← Storyboard
        </Link>
        <h1 className="title text-2xl">Make your storybook</h1>
        <p className="max-w-prose">
          Wanderslate turns your script and your kept takes into a storybook: a cover, chapters, your real photos with captions, the route map and an
          ending. Scenes you haven&apos;t shot get an empty frame, and you can make it again any time.
        </p>
        {status}
        <button type="button" className="btn-primary w-full sm:w-auto" onClick={() => assemble()} disabled={!!busy}>
          Make the storybook
        </button>
      </div>
    );
  }

  const { book, share } = state;
  return (
    <div className="w-full max-w-3xl space-y-4 lg:max-w-6xl print:max-w-none print:space-y-0 print:p-0">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href={`/trips/${id}`} className="text-sm underline underline-offset-4">
          ← Storyboard
        </Link>
        <h1 className="title truncate text-lg">{book.title}</h1>
      </div>
      {status}
      {stale && !busy && (
        <div role="status" className="flex flex-col gap-3 rounded border-2 border-tape bg-sheet p-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
          <p className="text-sm">
            <span className="font-bold">You&apos;ve shot new photos since this storybook was made.</span> Update it to put them in.
          </p>
          <button type="button" className="btn-primary shrink-0" onClick={() => assemble()}>
            Update storybook
          </button>
        </div>
      )}
      <Flipbook placeKey={`trip-${id}`}
        book={book}
        downloads
        painting={painting}
        trailer="save"
        narration={{ kind: "trip", id }}
        toolbar={
          <div className="space-y-3">
            <button type="button" className="btn-primary w-full" onClick={() => setEditing(true)} disabled={!!busy || editing || !book.editable}>
              ✎ Edit book: title, captions, memories
            </button>
            <div className="grid gap-3 sm:grid-cols-2">
              {share ? (
                <button type="button" className="btn-primary" onClick={() => copyLink(share.token)} disabled={!!busy}>
                  {copied ? "Link copied" : "Share storybook"}
                </button>
              ) : (
                <button type="button" className="btn-primary" onClick={() => setSetup(true)} disabled={!!busy || setup}>
                  Make a share link
                </button>
              )}
              <button type="button" className="btn-secondary" onClick={() => assemble()} disabled={!!busy}>
                Make it again
              </button>
            </div>
            {setup && !share && <ShareSetup busy={!!busy} onMake={(c) => setSharing(true, c)} onCancel={() => setSetup(false)} />}
            {share && (
              <p className="text-xs text-slate">
                {shareSummary(share)}{" "}
                <button type="button" className="underline underline-offset-4" onClick={() => setSharing(false)} disabled={!!busy}>
                  Turn off the link
                </button>
              </p>
            )}
          </div>
        }
      />
      {guest && (
        <p className="notice print:hidden">
          Keep this storybook safe: it opens only in this browser. <Link href="/account" className="font-semibold underline underline-offset-4">Save it to an account</Link>
        </p>
      )}
      {editing && book.editable && (
        <div className="print:hidden">
          <BookEditor tripId={id} title={book.title} scenes={book.editable} onSaved={load} onClose={() => setEditing(false)} />
        </div>
      )}
    </div>
  );
}

async function fetchBook(id: string): Promise<State> {
  const res = await fetchRetry(`/api/diaries/${id}/book`).then((r) => r.json()).catch(() => null);
  if (!res?.ok) return { kind: "error", message: res?.message ?? "We couldn't load your storybook. Check your connection and try again." };
  return { kind: "ready", book: res.book, stale: !!res.stale, share: res.share };
}

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const json = await res?.json().catch(() => null);
  return json ?? { ok: false, message: "Something went wrong. Check your connection and try again." };
}
