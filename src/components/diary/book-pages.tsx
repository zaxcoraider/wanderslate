import type { CSSProperties, ReactNode } from "react";
import type { BookPage, PhotoView } from "@/lib/book";
import { frameArt } from "@/lib/frames";
import { fitMap, MAP_SIZES } from "@/lib/map-fit";
import type { StoryStyle } from "@/lib/schemas";

// The framed storybook: every page sits inside the style's watercolor frame (diary.css).
// Cover = the trip name big in the middle; then the locations, title cards, one page per scene, and credits.
// Photos are always big, straight and unfiltered.

const WORDS: Record<StoryStyle, { genre: string; part: string; end: string }> = {
  adventure: { genre: "An adventure", part: "Part", end: "Quest complete" },
  heist: { genre: "A heist film", part: "Part", end: "Case closed" },
  romance: { genre: "A love story", part: "Chapter", end: "Fin" },
  mystery: { genre: "A mystery", part: "Part", end: "The end" },
  comedy: { genre: "A comedy", part: "Part", end: "That's a wrap" },
  scifi: { genre: "A sci-fi story", part: "Part", end: "End of transmission" },
};
const ROMAN = ["I", "II", "III", "IV", "V"];

function Img({ photo, alt }: { photo: PhotoView; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- short-lived signed S3 URL or a demo file; never filtered
  return <img src={photo.url} alt={alt} loading="eager" decoding="async" />;
}

function Page({ style, kind, label, children }: { style: StoryStyle; kind: "cover" | "page"; label: string; children: ReactNode }) {
  const art = frameArt(style, kind);
  return (
    <section className={`book-page theme-${style} ${art ? "" : "bk-noart"}`} style={art ? ({ "--bk-art": `url(${art})` } as CSSProperties) : undefined} aria-label={label}>
      {children}
    </section>
  );
}

/** "Paris, Île-de-France, France" → "Paris" */
const shortPlace = (place: string) => place.split(",")[0]!.trim();

export function BookPageView({ page, style, mapSrc, locations }: { page: BookPage; style: StoryStyle; mapSrc: string | null; locations: string[] }) {
  const w = WORDS[style];
  switch (page.kind) {
    case "cover": {
      const name = shortPlace(page.place);
      const size = name.length <= 6 ? "17cqw" : name.length <= 10 ? "13cqw" : name.length <= 16 ? "9.5cqw" : "7.5cqw";
      return (
        <Page style={style} kind="cover" label="Cover">
          <div className="bk-cover-inner">
            <p className="bk-kicker">{w.genre}</p>
            <h2 className="bk-place" style={{ fontSize: size }}>
              {name}
            </h2>
            <div className="bk-rule" aria-hidden />
            <p className="bk-title" style={{ fontSize: page.title.length > 26 ? "5.2cqw" : "6.4cqw" }}>
              {page.title}
            </p>
            {page.photo && (
              <div className="bk-polaroid">
                <Img photo={page.photo} alt={`Cover photo: ${page.title}`} />
              </div>
            )}
            <p className="bk-small" style={{ maxWidth: "95%" }}>
              {page.quote}
            </p>
          </div>
        </Page>
      );
    }

    case "map": {
      const [mw, mh] = MAP_SIZES.page;
      const fit = fitMap(page.points, mw, mh);
      const v = `3-${fit.zoom}-${fit.center[0].toFixed(5)}-${fit.center[1].toFixed(5)}`;
      return (
        <Page style={style} kind="page" label="Locations">
          <div className="bk-inner">
            <p className="bk-kicker">The locations</p>
            <h2 className="bk-title" style={{ fontSize: "8cqw" }}>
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
            <ol className="bk-stops" style={page.names.length > 5 ? { gridTemplateColumns: "1fr 1fr", fontSize: "3.3cqw", columnGap: "3cqw" } : undefined}>
              {page.names.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ol>
          </div>
        </Page>
      );
    }

    case "chapter":
      return (
        <Page style={style} kind="page" label={`${w.part} ${page.act}`}>
          <div className="bk-inner bk-center">
            <p className="bk-kicker" style={{ fontSize: "4.4cqw" }}>
              {w.part} {ROMAN[page.act - 1]}
            </p>
            <div className="bk-rule" aria-hidden />
            <h2 className="bk-title" style={{ fontSize: "12cqw" }}>
              {page.heading}
            </h2>
          </div>
        </Page>
      );

    case "scene":
      return (
        <Page style={style} kind="page" label={`Scene ${page.scene}`}>
          <div className="bk-inner">
            <header>
              <p className="bk-kicker">
                Scene {page.scene} · {page.landmark}
              </p>
              <h2 className="bk-title" style={{ fontSize: "7cqw" }}>
                {page.title}
              </h2>
            </header>
            <div className="bk-photo">
              {page.photo ? <Img photo={page.photo} alt={`${page.title} at ${page.landmark}`} /> : <div className="bk-empty">This scene wasn&apos;t shot.</div>}
              {page.dialogue && <p className="bk-subtitle">{page.dialogue}</p>}
            </div>
            <p className="bk-caption">{page.caption}</p>
          </div>
        </Page>
      );

    case "end":
      return (
        <Page style={style} kind="page" label="End credits">
          <div className="bk-inner bk-center bk-credits" style={{ gap: "3.4cqw" }}>
            <h2 className="bk-title" style={{ fontSize: "11cqw" }}>
              {w.end}
            </h2>
            <p style={{ maxWidth: "92%" }}>{page.line}</p>
            <div className="bk-rule" aria-hidden />
            <dl style={{ display: "grid", gap: "2.8cqw" }}>
              <div>
                <dt>Starring</dt>
                <dd>You</dd>
              </div>
              {locations.length > 0 && (
                <div>
                  <dt>Locations</dt>
                  <dd style={{ fontSize: locations.length > 5 ? "3.1cqw" : "3.5cqw" }}>{locations.join(" · ")}</dd>
                </div>
              )}
              <div>
                <dt>Directed by</dt>
                <dd>Wanderslate</dd>
              </div>
              <div>
                <dt>Shot on location in</dt>
                <dd>{shortPlace(page.place)}</dd>
              </div>
            </dl>
          </div>
        </Page>
      );
  }
}
