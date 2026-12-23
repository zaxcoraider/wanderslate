import { posterArt } from "@/components/poster-art";
import type { LibraryTrip } from "@/lib/library";

/** A trip's cover picture: its photo, or its film's art when there is none. */
export function TripCover({ trip, className = "", eager = false }: { trip: LibraryTrip; className?: string; eager?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- signed S3 links and inline art, not optimisable
    <img
      src={trip.cover ?? posterArt(trip.style)}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      // A small copy that can't load (older photos have none) falls back to the full photo, then to the style's art.
      onError={(e) => {
        const img = e.currentTarget;
        const next = img.dataset.tried ? posterArt(trip.style) : (trip.coverFull ?? posterArt(trip.style));
        img.dataset.tried = "1";
        if (img.src !== next) img.src = next;
      }}
      className={"object-cover " + className}
    />
  );
}
