// One-off: paints the landing-page globe's landmark stickers with the app's own art pipeline
// (dgrid.ai image → Nova safety check → white-background cut-out), saved to public/globe/<slug>.png.
// Never runs in the app. Costs about $0.045 per picture; at most 2 tries per landmark. Skips files that exist.
// Usage: npx tsx --env-file=.env.local --conditions=react-server scripts/make-globe-stickers.mts
import { existsSync, writeFileSync } from "node:fs";
import { checkArt, generateImage } from "@/server/art";
import { stickerCutout, toJpeg } from "@/server/image";
import { stickerPrompt } from "@/server/prompts/art";

const LANDMARKS: [slug: string, landmark: string, place: string][] = [
  ["taj-mahal", "the Taj Mahal", "Agra, India"],
  ["colosseum", "the Colosseum", "Rome, Italy"],
  ["giza", "the Pyramids of Giza", "Giza, Egypt"],
  ["petra", "the Treasury at Petra", "Petra, Jordan"],
  ["great-wall", "the Great Wall of China at Mutianyu", "Beijing, China"],
  ["angkor-wat", "Angkor Wat temple", "Siem Reap, Cambodia"],
  ["machu-picchu", "Machu Picchu", "Cusco, Peru"],
  ["liberty", "the Statue of Liberty", "New York, USA"],
];
const MAX_TRIES = 2;
const COST = 0.045;
let spent = 0;

for (const [slug, landmark, place] of LANDMARKS) {
  const out = `public/globe/${slug}.png`;
  if (existsSync(out)) {
    console.log("skip (exists)", slug);
    continue;
  }
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    try {
      const raw = await generateImage(stickerPrompt("adventure", landmark, place), "1:1", null);
      spent += COST;
      const check = await checkArt(toJpeg(raw, 512, 78).jpeg, "sticker", `${landmark} in ${place}`);
      spent += check.cost;
      if (!check.pass) {
        console.log(`fail check  ${slug} (try ${attempt})`);
        continue;
      }
      writeFileSync(out, stickerCutout(raw, 480));
      console.log(`ok          ${slug} (try ${attempt})`);
      break;
    } catch (err) {
      console.log(`error       ${slug} (try ${attempt}):`, err instanceof Error ? err.message : err);
    }
  }
}
console.log(`estimated spend: $${spent.toFixed(3)}`);
