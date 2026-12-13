"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { RequireAuth } from "@/components/require-auth";

export default function DiaryViewerPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireAuth>
      {() => (
        <div className="space-y-4 pt-10">
          <h1 className="title text-2xl">The storybook</h1>
          <p>Your finished diary will open here as a flipbook: a cover, chapter pages, and your photos styled to the story.</p>
          <Link href={`/diaries/${id}`} className="btn-secondary">
            Back to the storyboard
          </Link>
        </div>
      )}
    </RequireAuth>
  );
}
