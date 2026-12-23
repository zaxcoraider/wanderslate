import type { PickedPlace } from "./place-picker";

// The Where step's header: a boarding-pass ticket that fills in as you pick a place. Drawn with CSS, no map call, no cost.

const coord = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(2)}° ${v >= 0 ? pos : neg}`;

export function DestinationTicket({ place }: { place: PickedPlace | null }) {
  const [city, ...rest] = (place?.name ?? "").split(",").map((s) => s.trim());
  // The rest of the name, or else the address without the city repeated ("Istanbul, Turkiye" → "Turkiye").
  const fromAddress = (place?.address ?? "").split(",").map((s) => s.trim()).filter((s) => s && s !== city);
  const where = (rest.filter(Boolean).length ? rest.filter(Boolean) : fromAddress).join(", ");
  const has = !!city;
  return (
    <div className="relative flex overflow-hidden rounded-lg bg-slab text-onslab shadow-[0_6px_20px_rgb(29_43_58/0.25)]" aria-hidden>
      <div className="min-w-0 flex-1 space-y-1 p-4 pr-3">
        <p className="text-[0.65rem] tracking-[0.25em] text-tape">BOARDING PASS · YOUR FILM</p>
        <p className={`title truncate text-3xl leading-tight sm:text-4xl ${has ? "" : "text-onslab/40"}`}>{has ? city : "Destination"}</p>
        <p className="truncate text-xs text-onslab/70">{has ? where || "Real landmarks nearby" : "Type a city, area or landmark below"}</p>
        <dl className="flex gap-5 pt-2 text-[0.65rem] tracking-wider">
          <div>
            <dt className="text-onslab/50">SCENE</dt>
            <dd className="font-bold">01</dd>
          </div>
          <div>
            <dt className="text-onslab/50">TAKE</dt>
            <dd className="font-bold">1</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-onslab/50">LOCATION</dt>
            <dd className="truncate font-bold">{place?.lat != null && place.lng != null ? `${coord(place.lat, "N", "S")} · ${coord(place.lng, "E", "W")}` : "— · —"}</dd>
          </div>
        </dl>
      </div>
      {/* Tear-off stub: perforation, then clapperboard stripes. */}
      <div className="relative flex w-20 shrink-0 flex-col justify-between border-l-2 border-dashed border-onslab/40 p-3 sm:w-24">
        <span className="absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full bg-paper" />
        <span className="absolute -bottom-2.5 -left-2.5 h-5 w-5 rounded-full bg-paper" />
        <div className="h-5 rounded-sm bg-[repeating-linear-gradient(135deg,var(--color-tape)_0_8px,transparent_8px_16px)]" />
        <p className="title text-center text-2xl text-tape">{has ? "GO" : "?"}</p>
        <div className="h-5 rounded-sm bg-[repeating-linear-gradient(135deg,var(--color-onslab)_0_8px,transparent_8px_16px)] opacity-60" />
      </div>
    </div>
  );
}
