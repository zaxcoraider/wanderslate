import type { BookPage, PhotoView } from "@/lib/book";
import { fitMap, MAP_SIZES } from "@/lib/map-fit";
import type { StoryStyle } from "@/lib/schemas";

// The film storybook: a poster, a locations map, title cards, one film frame per scene, and end credits.
// Styles change colours, fonts and words (diary.css); photos are always shown big, straight and unfiltered.

const WORDS: Record<StoryStyle, { genre: string; part: string; end: string }> = {
  heist: { genre: "A heist film", part: "Part", end: "Case closed" },
  romance: { genre: "A love story", part: "Chapter", end: "Fin" },
  mystery: { genre: "A noir mystery", part: "Part", end: "The end" },
};
const ROMAN = ["I", "II", "III", "IV", "V"];

function Img({ photo, alt }: { photo: PhotoView; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- short-lived signed S3 URL or a demo file; never filtered
  return <img src={photo.url} alt={alt} loading="eager" decoding="async" />;
}

export function BookPageView({ page, style, mapSrc, locations }: { page: BookPage; style: StoryStyle; mapSrc: string | null; locations: string[] }) {
  const w = WORDS[style];
  switch (page.kind) {
    case "cover":
      return (
        <section className={`book-page theme-${style}`} aria-label="Cover">
          <div className="bk-cover">{page.photo ? <Img photo={page.photo} alt={`Poster: ${page.title}`} /> : <div className="bk-empty" />}</div>
          <div className="bk-poster">
            <p className="bk-kicker" style={{ color: "#fff", opacity: 0.85 }}>
              Wanderslate presents
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "3cqw" }}>
              <h2 className="bk-title" style={{ fontSize: page.title.length > 24 ? "11cqw" : "14cqw" }}>
                {page.title}
              </h2>
              <p style={{ fontSize: "4.4cqw", maxWidth: "92%" }}>{page.quote}</p>
              <p className="bk-small" style={{ letterSpacing: "0.08em" }}>
                {w.genre} · Shot on location in {page.place}
              </p>
            </div>
          </div>
        </section>
      );

    case "map": {
      const [mw, mh] = MAP_SIZES.page;
      const fit = fitMap(page.points, mw, mh);
      const v = `3-${fit.zoom}-${fit.center[0].toFixed(5)}-${fit.center[1].toFixed(5)}`;
      return (
        <section className={`book-page theme-${style}`} aria-label="Locations" style={{ padding: "8cqw 7cqw", gap: "4cqw" }}>
          <p className="bk-kicker">The locations</p>
          <h2 className="bk-title" style={{ fontSize: "9cqw" }}>
            Where it was shot
          </h2>
          <div className="bk-map" style={{ aspectRatio: `${mw} / ${mh}` }}>
            {mapSrc ? (
              // eslint-disable-next-line @next/next/no-img-element -- server-drawn map PNG from our own API
              <img src={`${mapSrc}?shape=page&v=${v}`} alt={`Map of the ${page.points.length} locations in walking order`} loading="eager" />
            ) : (
              <div className="bk-empty">Map</div>
            )}
            {fit.pins.map((p, i) => (
              <span key={i} className="bk-pin" style={{ left: `${p.left.toFixed(3)}%`, top: `${p.top.toFixed(3)}%` }} aria-hidden>
                {i + 1}
              </span>
            ))}
          </div>
          <ol className="bk-stops" style={page.names.length > 5 ? { gridTemplateColumns: "1fr 1fr", fontSize: "3.6cqw", columnGap: "4cqw" } : undefined}>
            {page.names.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ol>
        </section>
      );
    }

    case "chapter":
      return (
        <section className={`book-page theme-${style}`} aria-label={`${w.part} ${page.act}`}>
          <div className="bk-card">
            <p className="bk-kicker">
              {w.part} {ROMAN[page.act - 1]}
            </p>
            <div className="bk-rule" aria-hidden />
            <h2 className="bk-title" style={{ fontSize: "15cqw" }}>
              {page.heading}
            </h2>
          </div>
        </section>
      );

    case "scene": {
      // Portrait photos get a taller frame; wide photos leave more room for the narration.
      const tall = page.photo ? page.photo.height >= page.photo.width : true;
      return (
        <section className={`book-page theme-${style}`} aria-label={`Scene ${page.scene}`}>
          <div className="bk-frame" style={{ height: tall ? "106cqw" : "92cqw" }}>
            <p className="bk-marker">
              Scene {page.scene} · {page.landmark}
            </p>
            {page.photo ? <Img photo={page.photo} alt={`${page.title} at ${page.landmark}`} /> : <div className="bk-empty">This scene wasn&apos;t shot.</div>}
            {page.dialogue && <p className="bk-subtitle">{page.dialogue}</p>}
          </div>
          <div className="bk-narration">
            <h2 className="bk-title" style={{ fontSize: "7.5cqw" }}>
              {page.title}
            </h2>
            <p>{page.caption}</p>
          </div>
        </section>
      );
    }

    case "end":
      return (
        <section className={`book-page theme-${style}`} aria-label="End credits">
          <div className="bk-card bk-credits">
            <h2 className="bk-title" style={{ fontSize: "14cqw" }}>
              {w.end}
            </h2>
            <p style={{ maxWidth: "86%" }}>{page.line}</p>
            <div className="bk-rule" aria-hidden />
            <dl style={{ display: "grid", gap: "3.5cqw" }}>
              <div>
                <dt>Starring</dt>
                <dd>You</dd>
              </div>
              {locations.length > 0 && (
                <div>
                  <dt>Locations</dt>
                  <dd style={{ fontSize: locations.length > 5 ? "3.4cqw" : "3.8cqw" }}>{locations.join(" · ")}</dd>
                </div>
              )}
              <div>
                <dt>Directed by</dt>
                <dd>Wanderslate</dd>
              </div>
              <div>
                <dt>Shot on location in</dt>
                <dd>{page.place}</dd>
              </div>
            </dl>
          </div>
        </section>
      );
  }
}
