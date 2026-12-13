import type { BookPage, PhotoView } from "@/lib/book";
import { fitMap, MAP_SIZES } from "@/lib/map-fit";
import type { StoryStyle } from "@/lib/schemas";

// One component per page kind. Each theme changes the look through CSS (diary.css),
// plus a few words and ornaments that differ per style.

const WORDS: Record<StoryStyle, { scene: string; act: string; end: string; stamp: string; map: string }> = {
  heist: { scene: "Exhibit", act: "Phase", end: "Case closed", stamp: "Case file", map: "The route" },
  romance: { scene: "Letter", act: "Chapter", end: "Fin", stamp: "With love", map: "Where we wandered" },
  mystery: { scene: "Panel", act: "Part", end: "The end", stamp: "Top secret", map: "The trail" },
};
const ROMAN = ["I", "II", "III", "IV", "V"];

function Photo({ photo, alt, eager }: { photo: PhotoView | null; alt: string; eager: boolean }) {
  return (
    <div className="bk-photo-wrap">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed S3 URL or a demo file; never filtered
        <img src={photo.url} alt={alt} className="bk-photo" loading={eager ? "eager" : "lazy"} decoding="async" />
      ) : (
        <div className="bk-empty">This scene wasn&apos;t shot.</div>
      )}
    </div>
  );
}

export function BookPageView({ page, style, mapSrc, eager }: { page: BookPage; style: StoryStyle; mapSrc: string | null; eager: boolean }) {
  const w = WORDS[style];
  switch (page.kind) {
    case "cover":
      return (
        <section className={`book-page theme-${style}`} aria-label="Cover">
          <p className="bk-meta">
            {style === "heist" ? <span className="bk-stamp">{w.stamp}</span> : <span className="bk-label">A {style} in {page.place}</span>}
          </p>
          <h2 className="bk-title" style={{ fontSize: page.title.length > 28 ? "10cqw" : "13cqw" }}>
            {page.title}
          </h2>
          <Photo photo={page.photo} alt={`Cover photo: ${page.title}`} eager />
          <p className={style === "romance" ? "bk-hand" : "bk-caption"}>{page.quote}</p>
          {style === "heist" && (
            <p className="bk-meta" aria-hidden>
              Location: {page.place} · Agent: <span className="bk-redact" style={{ width: "22cqw" }} />
            </p>
          )}
        </section>
      );

    case "map": {
      const [mw, mh] = MAP_SIZES.page;
      const fit = fitMap(page.points, mw, mh);
      const v = `3-${fit.zoom}-${fit.center[0].toFixed(5)}-${fit.center[1].toFixed(5)}`;
      return (
        <section className={`book-page theme-${style}`} aria-label="Route map">
          <h2 className="bk-title" style={{ fontSize: "10cqw" }}>
            {w.map}
          </h2>
          <div className="bk-map" style={{ aspectRatio: `${mw} / ${mh}` }}>
            {mapSrc ? (
              // eslint-disable-next-line @next/next/no-img-element -- server-drawn map PNG from our own API
              <img src={`${mapSrc}?shape=page&v=${v}`} alt={`Map of the ${page.points.length} stops in walking order`} loading={eager ? "eager" : "lazy"} />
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
        <section className={`book-page theme-${style}`} aria-label={`${w.act} ${page.act}`} style={{ justifyContent: "center", alignItems: style === "romance" ? "center" : "flex-start", textAlign: style === "romance" ? "center" : "left" }}>
          {style === "romance" && <div className="bk-seal">{ROMAN[page.act - 1]}</div>}
          <p className="bk-label" style={{ fontSize: "5cqw" }}>
            {w.act} {ROMAN[page.act - 1]}
          </p>
          <h2 className="bk-title" style={{ fontSize: "16cqw" }}>
            {page.heading}
          </h2>
        </section>
      );

    case "scene": {
      const alt = `${page.title} at ${page.landmark}`;
      const header = (
        <header>
          <p className="bk-label">
            {w.scene} {page.scene} · {page.landmark}
          </p>
          <h2 className="bk-title" style={{ fontSize: "8cqw" }}>
            {page.title}
          </h2>
        </header>
      );
      if (page.layout === "bubble") {
        return (
          <section className={`book-page theme-${style}`} aria-label={`${w.scene} ${page.scene}`}>
            {header}
            <div className="bk-photo-wrap">
              {page.dialogue && <p className="bk-bubble">{page.dialogue}</p>}
              {page.photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed S3 URL or a demo file; never filtered
                <img src={page.photo.url} alt={alt} className="bk-photo" loading={eager ? "eager" : "lazy"} decoding="async" />
              ) : (
                <div className="bk-empty">This scene wasn&apos;t shot.</div>
              )}
            </div>
            <p className="bk-caption">{page.caption}</p>
          </section>
        );
      }
      if (page.layout === "full") {
        return (
          <section className={`book-page theme-${style}`} aria-label={`${w.scene} ${page.scene}`} style={{ padding: 0, gap: 0 }}>
            <Photo photo={page.photo} alt={alt} eager={eager} />
            <div style={{ padding: "5cqw 7cqw 7cqw", display: "flex", flexDirection: "column", gap: "2.5cqw" }}>
              {header}
              <p className="bk-caption">{page.caption}</p>
            </div>
          </section>
        );
      }
      return (
        <section className={`book-page theme-${style}`} aria-label={`${w.scene} ${page.scene}`}>
          {header}
          <Photo photo={page.photo} alt={alt} eager={eager} />
          <p className="bk-caption">{page.caption}</p>
          {page.dialogue && style !== "romance" && <p className="bk-meta">&ldquo;{page.dialogue}&rdquo;</p>}
        </section>
      );
    }

    case "end":
      return (
        <section className={`book-page theme-${style}`} aria-label="The end" style={{ justifyContent: "center", alignItems: "center", textAlign: "center" }}>
          <h2 className="bk-title" style={{ fontSize: "18cqw" }}>
            {w.end}
          </h2>
          <p className={style === "romance" ? "bk-hand" : ""} style={{ maxWidth: "80%" }}>
            {page.line}
          </p>
          <p className="bk-meta">
            {page.scenes} scenes · {page.place} · made with Wanderslate
          </p>
        </section>
      );
  }
}
