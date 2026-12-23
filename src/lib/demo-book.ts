import { ACT_HEADINGS, actStarts, illustrate, type Book, type BookPage, type SceneLayout } from "./book";

// The no-login demo storybook (phases.md, Phase 4): a Kyoto mystery along a real evening walk in Higashiyama.
// Static data: no AI and no database at runtime. The art was made once by the app's own art pipeline
// (dgrid.ai + Nova check) and saved in public/demo/art (rules.md 4.4). The six pictures in public/demo/photos
// are generated too, with a fictional traveller (scripts/make-demo-photos.mts): sample content for this page only.
// Never describe them as real photos.

/** `tall`: picture height (all are 960 wide); two are trimmed so their clue stays in every page design. */
type Stop = { name: string; file: string; tall?: number; at: [number, number]; title: string; caption: string; line: string };

const STOPS: Stop[] = [
  {
    name: "Kiyomizu-dera",
    file: "kiyomizudera",
    at: [135.785, 34.9949],
    title: "The note on the stage",
    caption: "A folded note was waiting on the great wooden stage: follow the lanterns before the last bell.",
    line: "Who left this here?",
  },
  {
    name: "Sannenzaka",
    file: "sannenzaka",
    at: [135.7811, 34.9965],
    title: "Footsteps on the stairs",
    caption: "Down the old stone slope, the same red umbrella turned every corner just ahead of me.",
    line: "Slow down… or speed up?",
  },
  {
    name: "Yasaka Pagoda",
    file: "yasaka-pagoda",
    tall: 1240,
    at: [135.7792, 34.9986],
    title: "The five-storey witness",
    caption: "The pagoda had seen everything. Someone had chalked a tiny fox on its gate.",
    line: "A fox. Of course.",
  },
  {
    name: "Yasaka Shrine",
    file: "yasaka-shrine",
    tall: 1040,
    at: [135.7785, 35.0037],
    title: "A hundred lanterns",
    caption: "At the shrine the lanterns flickered on, and one of them had a brass key tied to its string.",
    line: "Too easy. Far too easy.",
  },
  {
    name: "Gion Shirakawa",
    file: "gion-shirakawa",
    at: [135.7748, 35.0059],
    title: "The willow bridge",
    caption: "Under the willows, the stream had been hiding a small brass box with a keyhole.",
    line: "So that's where you went.",
  },
  {
    name: "Pontocho Alley",
    file: "pontocho-alley",
    at: [135.7708, 35.005],
    title: "The reveal",
    caption: "In the narrowest alley in Kyoto, the key turned. Inside: a photo of me, taken that morning at the temple.",
    line: "It was me all along.",
  },
];

const ART = "/demo/art";
const PHOTOS = "/demo/photos";

export function demoBook(): Book {
  const pages: BookPage[] = [
    {
      kind: "cover",
      title: "The lantern key",
      quote: "Six streets. One folded note. Somebody knew I was coming.",
      place: "Kyoto, Japan",
      photo: null,
    },
    { kind: "map", points: STOPS.map((s) => s.at), names: STOPS.map((s) => s.name) },
  ];
  const acts = actStarts(STOPS.length);
  const rotation: SceneLayout[] = ["framed", "bubble", "full"];
  STOPS.forEach((s, i) => {
    const act = acts.indexOf(i);
    if (act >= 0) pages.push({ kind: "chapter", act: act + 1, heading: ACT_HEADINGS.mystery[act]! });
    pages.push({
      kind: "scene",
      layout: rotation[i % 3]!,
      scene: i + 1,
      landmark: s.name,
      title: s.title,
      caption: s.caption,
      dialogue: s.line,
      photo: { url: `${PHOTOS}/${s.file}.webp`, width: 960, height: s.tall ?? 1440 },
      sticker: `${ART}/${s.file}.webp`,
      geo: [s.at[1], s.at[0]],
    });
  });
  pages.push({ kind: "end", line: "Some cities keep their secrets. Kyoto kept mine.", place: "Kyoto, Japan", scenes: STOPS.length });
  return {
    title: "The lantern key",
    style: "mystery",
    place: "Kyoto, Japan",
    pages: illustrate(pages),
    cast: ["Detective", "Lookout"],
    mapSrc: "/demo/map.webp",
    art: { cover: `${ART}/cover.webp`, page: `${ART}/page.webp` },
    sample: true,
  };
}
