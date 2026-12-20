/** Loading placeholders shaped like what is coming (shot cards, trip cards), instead of a line of text. */
export function CardSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-3xl space-y-5 pt-2"
    >
      <span className="sr-only">{label}</span>
      <div className="space-y-2" aria-hidden>
        <div className="skeleton h-3 w-32" />
        <div className="skeleton h-9 w-3/4" />
      </div>
      {[0, 1].map((i) => (
        <div
          key={i}
          className="overflow-hidden rounded border border-board/60 bg-white"
          aria-hidden
        >
          <div className="flex h-10 items-stretch bg-ink/85">
            <div className="slate-stripes w-6 shrink-0 opacity-60" />
          </div>
          <div className="space-y-3 p-4">
            <div className="skeleton h-5 w-1/2" />
            <div className="skeleton h-3 w-full" />
            <div className="skeleton h-3 w-5/6" />
            <div className="skeleton h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TripListSkeleton() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2" role="status" aria-live="polite">
      <span className="sr-only">Loading your trips…</span>
      {[0, 1, 2, 3].map((i) => (
        <li
          key={i}
          className="space-y-2 rounded border border-board/60 bg-white p-4"
          aria-hidden
        >
          <div className="skeleton h-3 w-2/5" />
          <div className="skeleton h-6 w-3/4" />
          <div className="skeleton h-3 w-1/3" />
        </li>
      ))}
    </ul>
  );
}
