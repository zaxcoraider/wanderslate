"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { Book } from "@/lib/book";
import type { NarrationSource } from "./trailer-studio";

// The studio's code (drawing, music, recording) loads only when someone opens the panel.
const TrailerStudio = dynamic(() => import("./trailer-studio").then((m) => m.TrailerStudio), {
  ssr: false,
  loading: () => <p className="p-4 text-sm text-slate">Loading the trailer studio…</p>,
});

export function TrailerPanel({ book, canSave, narration }: { book: Book; canSave: boolean; narration?: NarrationSource }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="mx-auto mt-4 max-w-3xl rounded border-2 border-board/60 bg-white print:hidden" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer px-4 py-3 font-bold">🎬 Trailer: your trip as a short film</summary>
      {open && <TrailerStudio book={book} canSave={canSave} narration={narration} />}
    </details>
  );
}
