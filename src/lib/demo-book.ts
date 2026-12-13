import { ACT_HEADINGS, actStarts, type Book, type BookPage, type SceneLayout } from "./book";
import { templateScenes } from "./template-script";

// The no-login demo diary (phases.md, Phase 4). Static data: no AI and no database at runtime.
// Placeholder until the builder's real trip diary replaces it (Phase 5): the same pages, real photos.

const STOPS: { name: string; at: [number, number] }[] = [
  { name: "Gateway of India", at: [72.8347, 18.922] },
  { name: "Colaba Causeway", at: [72.8316, 18.9155] },
  { name: "Chhatrapati Shivaji Maharaj Vastu Sangrahalaya", at: [72.8326, 18.9269] },
  { name: "Kala Ghoda", at: [72.8317, 18.9288] },
  { name: "Flora Fountain", at: [72.8317, 18.9322] },
  { name: "Marine Drive", at: [72.8236, 18.9432] },
];

/** Demo art lives in public/demo (made once, never regenerated at runtime: rules.md 4.4). */
const DEMO_ART: Book["art"] = { cover: null, page: null };

export function demoBook(): Book {
  const scenes = templateScenes("heist", STOPS.length, STOPS.map((s) => s.name));
  const pages: BookPage[] = [
    { kind: "cover", title: "The Colaba job", quote: "Six stops. One city. Nobody looked twice.", place: "Mumbai", photo: null },
    { kind: "map", points: STOPS.map((s) => s.at), names: STOPS.map((s) => s.name) },
  ];
  const acts = actStarts(scenes.length);
  const rotation: SceneLayout[] = ["framed", "bubble", "full"];
  scenes.forEach((s, i) => {
    const act = acts.indexOf(i);
    if (act >= 0) pages.push({ kind: "chapter", act: act + 1, heading: ACT_HEADINGS.heist[act]! });
    pages.push({
      kind: "scene",
      layout: rotation[i % 3]!,
      scene: i + 1,
      landmark: s.landmark_name,
      title: s.scene_title,
      caption: s.story_beat.replace(/^You /, "I ").replace(/ you /g, " I "),
      dialogue: s.dialogue,
      photo: null,
    });
  });
  pages.push({ kind: "end", line: "The city never noticed. That was the point.", place: "Mumbai", scenes: scenes.length });
  return { title: "The Colaba job", style: "heist", place: "Mumbai", pages, mapSrc: "/demo/map.png", art: DEMO_ART };
}
