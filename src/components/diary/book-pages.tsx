import type { CSSProperties, ReactNode } from "react";
import { coverPlaceSize, sameLine, titleSize, type Book, type BookPage, type PageDesign, type PhotoView } from "@/lib/book";
import { fitMap, MAP_SIZES } from "@/lib/map-fit";
import type { StoryStyle } from "@/lib/schemas";

// The framed storybook: every page sits inside the style's watercolor frame (diary.css).
// Cover = the trip name big in the middle; then the locations, title cards, one page per scene, and credits.
// Photos are always big, straight and unfiltered.

const WORDS: Record<StoryStyle, { genre: string; part: string; end: string }> =
  {
    adventure: { genre: "An adventure", part: "Part", end: "Quest complete" },
    heist: { genre: "A heist film", part: "Part", end: "Case closed" },
    romance: { genre: "A love story", part: "Chapter", end: "Fin" },
    mystery: { genre: "A mystery", part: "Part", end: "The end" },
    comedy: { genre: "A comedy", part: "Part", end: "That's a wrap" },
    scifi: {
      genre: "A sci-fi story",
      part: "Part",
      end: "End of transmission",
    },
  };
const ROMAN = ["I", "II", "III", "IV", "V"];

function Img({ photo, alt, lazy = false }: { photo: PhotoView; alt: string; lazy?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element -- short-lived signed S3 URL or a demo file; never filtered
  return <img src={photo.url} alt={alt} loading={lazy ? "lazy" : "eager"} decoding="async" />;
}

function Page({
  style,
  art,
  label,
  design = "classic",
  extra = "",
  lazy = false,
  children,
}: {
  style: StoryStyle;
  art: string | null;
  label: string;
  /** The inside-page design (never set on the cover). */
  design?: PageDesign;
  extra?: string;
  lazy?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={`book-page theme-${style} design-${design} ${extra} ${art ? "bk-art" : "bk-noart"}`}
      aria-label={label}
    >
      {/* A real picture, not a CSS background: Safari leaves backgrounds out when it prints pages not opened yet. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- frame art from our own S3 */}
      {art && <img className="bk-frame" src={art} alt="" aria-hidden loading={lazy ? "lazy" : "eager"} />}
      {children}
    </section>
  );
}

/** Map links: open the place (or the whole walk) in the phone's map app. */
const googlePlace = ([lat, lng]: [number, number]) =>
  `https://www.google.com/maps/search/?api=1&query=${lat}%2C${lng}`;
const applePlace = ([lat, lng]: [number, number], name: string) =>
  `https://maps.apple.com/?q=${encodeURIComponent(name)}&ll=${lat},${lng}`;
function googleRoute(points: [number, number][]) {
  const p = points.map(([lng, lat]) => `${lat},${lng}`);
  const mid = p.slice(1, -1).join("|");
  return `https://www.google.com/maps/dir/?api=1&travelmode=walking&origin=${p[0]}&destination=${p[p.length - 1]}${mid ? `&waypoints=${encodeURIComponent(mid)}` : ""}`;
}

/** "Paris, Île-de-France, France" → "Paris" */
const shortPlace = (place: string) => place.split(",")[0]!.trim();

export function BookPageView({
  page,
  style,
  mapSrc,
  locations,
  art,
  sample = false,
  design = "classic",
  lazy = false,
}: {
  /** Far-off pages in the reader wait to load their pictures until they're near (exports and print never pass it). */
  lazy?: boolean;
  page: BookPage;
  style: StoryStyle;
  mapSrc: string | null;
  locations: string[];
  art: Book["art"];
  sample?: boolean;
  design?: PageDesign;
}) {
  const w = WORDS[style];
  const inside = art.page;
  switch (page.kind) {
    case "cover": {
      const name = shortPlace(page.place);
      const size = coverPlaceSize(name, style);
      return (
        <Page
          style={style}
          lazy={lazy}
          art={page.design === "photo" || page.design === "minimal" ? null : art.cover}
          label="Cover"
          extra={page.design ? `bk-cover-${page.design}` : ""}
        >
          {page.design === "photo" && page.photo && (
            <div className="bk-cover-bleed" aria-hidden>
              <Img photo={page.photo} alt="" lazy={lazy} />
            </div>
          )}
          <div className={`bk-cover-inner ${art.cover && !page.design ? "bk-cover-art" : ""}`}>
            <p className="bk-kicker">{w.genre}</p>
            <h2
              className="bk-place"
              style={
                { fontSize: size, "--bk-place-size": size } as CSSProperties
              }
            >
              {name}
            </h2>
            <div className="bk-rule" aria-hidden />
            <p
              className="bk-title"
              style={{ fontSize: page.title.length > 26 ? "calc(5.2 * var(--u))" : "calc(6.4 * var(--u))" }}
            >
              {page.title}
            </p>
            {page.photo && page.design !== "photo" && (
              <div className="bk-polaroid">
                <Img photo={page.photo} alt={`Cover photo: ${page.title}`} lazy={lazy} />
              </div>
            )}
            <p className="bk-small" style={{ maxWidth: art.cover ? "84%" : "95%" }}>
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
        <Page style={style} lazy={lazy} art={inside} design={design} label="Locations">
          <div className="bk-inner">
            <p className="bk-kicker">The locations</p>
            <h2 className="bk-title" style={{ fontSize: "calc(8 * var(--u))" }}>
              Where it was shot
            </h2>
            <div className="bk-map" style={{ aspectRatio: `${mw} / ${mh}` }}>
              {mapSrc ? (
                // eslint-disable-next-line @next/next/no-img-element -- server-drawn map PNG from our own API
                <img
                  src={`${mapSrc}?shape=page&v=${v}`}
                  alt={`Map of the ${page.points.length} locations in walking order`}
                  loading={lazy ? "lazy" : "eager"}
                />
              ) : (
                <div className="bk-empty">Map</div>
              )}
              {fit.pins.map((p, i) => (
                <span
                  key={i}
                  className="bk-pin"
                  style={{
                    left: `${p.left.toFixed(3)}%`,
                    top: `${p.top.toFixed(3)}%`,
                  }}
                  aria-hidden
                >
                  {i + 1}
                </span>
              ))}
            </div>
            {page.points.length >= 2 && (
              <p className="bk-maplinks">
                <a
                  href={googleRoute(page.points)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Walk the whole route in Google Maps
                </a>
              </p>
            )}
            <ol
              className="bk-stops"
              data-two={page.names.length > 5 || undefined}
              data-art={page.stickers?.some(Boolean) || undefined}
            >
              {page.names.map((n, i) => (
                <li key={i}>
                  <b aria-hidden>{i + 1}</b>
                  {page.stickers?.[i] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- landmark painting (places only)
                    <img src={page.stickers[i]!} alt="" loading={lazy ? "lazy" : "eager"} aria-hidden />
                  ) : (
                    <i aria-hidden />
                  )}
                  <span>{n}</span>
                </li>
              ))}
            </ol>
          </div>
        </Page>
      );
    }

    case "dedication":
      return (
        <Page style={style} lazy={lazy} art={inside} design={design} label="Dedication">
          <div className="bk-inner bk-center">
            <div className="bk-rule" aria-hidden />
            <p className="bk-dedication">{page.text}</p>
            <div className="bk-rule" aria-hidden />
          </div>
        </Page>
      );

    case "chapter":
      return (
        <Page style={style} lazy={lazy} art={inside} design={design} label={`${w.part} ${page.act}`}>
          <div className="bk-inner bk-center">
            {page.art && page.art.length > 0 && (
              <div className="bk-chapter-art" data-count={page.art.length} aria-hidden>
                {page.art.map((src, n) => (
                  // eslint-disable-next-line @next/next/no-img-element -- landmark painting (places only)
                  <img key={n} src={src} alt="" loading={lazy ? "lazy" : "eager"} />
                ))}
              </div>
            )}
            <p className="bk-kicker" style={{ fontSize: "calc(4.4 * var(--u))" }}>
              {w.part} {ROMAN[page.act - 1]}
            </p>
            <div className="bk-rule" aria-hidden />
            <h2 className="bk-title" style={{ fontSize: titleSize(page.heading, style, 12) }}>
              {page.heading}
            </h2>
          </div>
        </Page>
      );

    case "scene": {
      // In the demo, the landmark painting stands in for the visitor's own photo.
      const painting =
        sample && !page.photo && page.sticker ? page.sticker : null;
      // A stop without a photo gets a printed plate: the landmark's painting, or the scene's line in big type.
      const plate = !page.photo && !painting;
      // Captions sometimes repeat the spoken line: print it once.
      const repeated = sameLine(page.caption, page.dialogue);
      // A wide photo keeps its own shape instead of being cropped to a tall frame.
      const ratio = page.photo ? page.photo.width / page.photo.height : 0;
      const wide = ratio > 1.1;
      return (
        <Page style={style} lazy={lazy} art={inside} design={design} extra={`${plate ? "bk-kind-plate" : "bk-kind-scene"} ${wide ? "bk-wide" : ""} ${page.extras?.length && page.memory ? "bk-crowded" : ""} ${page.scene % 2 ? "" : "bk-alt"}`} label={`Scene ${page.scene}`}>
          <div className="bk-inner">
            <header className="bk-scene-head">
              <div>
                <p className="bk-kicker">
                  Scene {page.scene} · {page.landmark}
                </p>
                <h2 className="bk-title" style={{ fontSize: titleSize(page.title, style, 7) }}>
                  {page.title}
                </h2>
              </div>
              {page.sticker && !painting && !plate && (
                // eslint-disable-next-line @next/next/no-img-element -- AI sticker from our own S3 (places only, checked by Nova)
                <img
                  className="bk-sticker"
                  src={page.sticker}
                  alt={`Sticker of ${page.landmark}`}
                  loading={lazy ? "lazy" : "eager"}
                />
              )}
            </header>
            {plate ? (
              <div className={`bk-plate ${page.sticker ? "" : "bk-plate-type"} ${(page.dialogue || page.landmark).length > 28 ? "bk-plate-long" : ""}`}>
                {page.sticker && (
                  // eslint-disable-next-line @next/next/no-img-element -- landmark painting (places only)
                  <img src={page.sticker} alt={`Painting of ${page.landmark}`} loading={lazy ? "lazy" : "eager"} />
                )}
                <p>{page.dialogue || page.landmark}</p>
              </div>
            ) : (
            <div className="bk-photo" style={wide ? ({ "--bk-ratio": Math.min(ratio, 1.6).toFixed(3) } as CSSProperties) : undefined}>
              {page.photo ? (
                <Img
                  photo={page.photo}
                  alt={`${page.title} at ${page.landmark}`} lazy={lazy} />
              ) : painting ? (
                <div className="bk-painting">
                  {/* eslint-disable-next-line @next/next/no-img-element -- static demo art */}
                  <img
                    src={painting}
                    alt={`Painting of ${page.landmark}`}
                    loading={lazy ? "lazy" : "eager"}
                  />
                  <span>Your photo goes here</span>
                </div>
              ) : null}
              {page.dialogue && !repeated && <p className="bk-subtitle"><span>{page.dialogue}</span></p>}
            </div>
            )}
            {page.extras && page.extras.length > 0 && (
              <ul className="bk-extras" aria-label="Extra shots">
                {page.extras.map((x, n) => (
                  <li key={x.url} className="bk-extra">
                    <Img
                      photo={x}
                      alt={`Extra shot ${n + 1} at ${page.landmark}`} lazy={lazy} />
                  </li>
                ))}
              </ul>
            )}
            {!(plate && repeated) && <p className="bk-caption">{page.caption}</p>}
            {/* Scrapbook design only: a passport-style stamp for the stop (hidden in the other designs). */}
            <span className="bk-stamp" aria-hidden>
              <span>Visited</span>
              <strong>{page.landmark}</strong>
              <span>Scene {page.scene}</span>
            </span>
            {page.memory && (
              <p className="bk-memory">
                <span className="sr-only">Our memory: </span>
                {page.memory}
              </p>
            )}
            {page.geo && (
              <p className="bk-maplinks">
                <a
                  href={googlePlace(page.geo)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open in Google Maps
                </a>
                <span aria-hidden> · </span>
                <a
                  href={applePlace(page.geo, page.landmark)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Apple Maps
                </a>
              </p>
            )}
          </div>
        </Page>
      );
    }

    case "end":
      return (
        <Page style={style} lazy={lazy} art={inside} design={design} label="End credits">
          <div
            className="bk-inner bk-center bk-credits"
            style={{ gap: "calc(3.4 * var(--u))" }}
          >
            <h2 className="bk-title" style={{ fontSize: titleSize(w.end, style, 11) }}>
              {w.end}
            </h2>
            <p style={{ maxWidth: "92%" }}>{page.line}</p>
            {page.message && <p className="bk-memory bk-ending">{page.message}</p>}
            <div className="bk-rule" aria-hidden />
            <dl style={{ display: "grid", gap: "calc(2.8 * var(--u))" }}>
              <div>
                <dt>Starring</dt>
                <dd>{page.starring || "You"}</dd>
              </div>
              {locations.length > 0 && (
                <div>
                  <dt>Locations</dt>
                  <dd
                    style={{
                      fontSize: locations.length > 5 ? "calc(3.1 * var(--u))" : "calc(3.5 * var(--u))",
                    }}
                  >
                    {locations.join(" · ")}
                  </dd>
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
