import { Fragment, type CSSProperties, type ReactNode } from "react";
import { coverPlaceSize, sameLine, titleSize, type Book, type BookPage, type PageDesign, type PhotoView } from "@/lib/book";
import { fitMap, MAP_SIZES, spreadPins } from "@/lib/map-fit";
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

/** Cinematic: the countdown frame that runs before a reel starts, with the part's number. */
function FilmLeader({ n }: { n: number }) {
  return (
    <svg className="bk-leader" viewBox="0 0 160 130" aria-hidden>
      <rect width="160" height="130" rx="5" fill="#f1e8d3" />
      <path d="M80 65V0H160V65Z" fill="#d9cba9" />
      <path d="M0 65H160M80 0V130" stroke="#26221f" strokeWidth="1" />
      <circle cx="80" cy="65" r="56" fill="none" stroke="#26221f" strokeWidth="1.6" />
      <circle cx="80" cy="65" r="48" fill="none" stroke="#26221f" strokeWidth="1.6" />
      <text x="80" y="92" textAnchor="middle" fontSize="76" fontWeight="700" fill="#26221f">
        {n}
      </text>
    </svg>
  );
}

/** Comic: a splash page's bursting rays. Drawn shapes, because Safari prints see-through gradients black. */
function ComicRays() {
  const at = (turn: number) => `${(74 + 170 * Math.cos(turn)).toFixed(1)} ${(82 + 170 * Math.sin(turn)).toFixed(1)}`;
  const rays = Array.from({ length: 14 }, (_, i) => `M74 82L${at((i / 7) * Math.PI)}L${at(((i + 0.5) / 7) * Math.PI)}Z`).join("");
  return (
    <svg className="bk-rays" viewBox="0 0 148 210" preserveAspectRatio="none" aria-hidden>
      <rect width="148" height="210" fill="#ffe14d" />
      <path d={rays} fill="#ffc933" />
    </svg>
  );
}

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
              {sample ? "Where it happens" : "Where it was shot"}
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
              {spreadPins(fit.pins, mw, mh, 48).map((p, i) => (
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

    case "chapter": {
      const stops = page.stops ?? [];
      const pictures = stops.length ? stops.filter((x) => x.art).slice(0, 3) : (page.art ?? []).map((a) => ({ name: "", art: a }));
      // Big photos opens each part on a photo, close up; without one it keeps the painted page.
      const photo = design === "photo" ? page.photo : null;
      // No painting yet (or none passed the check): the reader's own photo, as a print, so the page is never bare.
      const print = !photo && pictures.length === 0 ? page.photo : null;
      return (
        <Page style={style} lazy={lazy} art={photo ? null : inside} design={design} extra={`bk-kind-chapter ${photo ? "bk-chapter-full" : ""}`} label={`${w.part} ${page.act}`}>
          {photo && (
            <div className="bk-chapter-photo" aria-hidden>
              <Img photo={photo} alt="" lazy={lazy} />
            </div>
          )}
          {design === "comic" && <ComicRays />}
          <div className="bk-inner bk-center">
            {!print && (
              <span className="bk-chapter-num" data-bare={(!photo && pictures.length === 0) || undefined} aria-hidden>
                {ROMAN[page.act - 1]}
              </span>
            )}
            {design === "cinematic" ? (
              <FilmLeader n={page.act} />
            ) : print ? (
              <div className="bk-chapter-art" data-count={1} aria-hidden>
                <figure className="bk-chapter-print">
                  <Img photo={print} alt="" lazy={lazy} />
                </figure>
              </div>
            ) : (
              !photo &&
              pictures.length > 0 && (
                <div className="bk-chapter-art" data-count={pictures.length} aria-hidden>
                  {pictures.map((x, n) => (
                    <figure key={n}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- landmark painting (places only) */}
                      <img src={x.art!} alt="" loading={lazy ? "lazy" : "eager"} />
                      {design === "polaroid" && x.name && <figcaption>{x.name}</figcaption>}
                    </figure>
                  ))}
                </div>
              )
            )}
            <p className="bk-kicker" style={{ fontSize: "calc(4.4 * var(--u))" }}>
              {w.part} {ROMAN[page.act - 1]}
            </p>
            <div className="bk-rule" aria-hidden />
            <h2 className="bk-title" style={{ fontSize: titleSize(page.heading, style, 15) }}>
              {page.heading}
            </h2>
            {stops.length > 0 && (
              <p className="bk-chapter-stops">
                {stops.map((x, n) => (
                  <Fragment key={n}>
                    <span>{x.name + (n < stops.length - 1 ? "\u00a0·" : "")}</span>{" "}
                  </Fragment>
                ))}
              </p>
            )}
          </div>
        </Page>
      );
    }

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
      const fullPhoto = design === "photo";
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
              {page.dialogue && !repeated && !fullPhoto && <p className="bk-subtitle"><span>{page.dialogue}</span></p>}
            </div>
            )}
            {/* Big photos: the line sits right above the story, clear of faces in the middle of the photo. */}
            {page.dialogue && !repeated && !plate && fullPhoto && <p className="bk-subtitle"><span>{page.dialogue}</span></p>}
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
                <dt>{sample ? "Set in" : "Shot on location in"}</dt>
                <dd>{shortPlace(page.place)}</dd>
              </div>
            </dl>
          </div>
        </Page>
      );
  }
}
