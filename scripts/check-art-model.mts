// Tries the storybook painter on one city the way the app does: cover → matching page → a sticker, each checked by Nova.
// Use it when dgrid changes its models. Costs about $0.05. Saves to the folder given.
// Usage: npx tsx --env-file=.env.local --conditions=react-server scripts/check-art-model.mts <folder>
import { writeFileSync } from "node:fs";
import { artItems, checkArt, generateImage } from "@/server/art";
import { stickerCutout, toJpeg } from "@/server/image";

const dir = process.argv[2] ?? ".";
let total = 0;
async function make(item: ReturnType<typeof artItems>[number], reference: Uint8Array | null) {
  const start = Date.now();
  const { image, cost } = await generateImage(item.prompt, item.aspect, reference);
  const seconds = ((Date.now() - start) / 1000).toFixed(1);
  const check = await checkArt(toJpeg(image, 512, 78).jpeg, item.kind, item.subject);
  total += cost + check.cost;
  const jpeg = toJpeg(image, 900).jpeg;
  writeFileSync(`${dir}/${item.kind}.${item.kind === "sticker" ? "png" : "jpg"}`, item.kind === "sticker" ? stickerCutout(image, 480) : jpeg);
  console.log(item.kind, check.pass ? "passed the check" : "FAILED the check", `${seconds}s`, `$${cost.toFixed(3)}`);
  return jpeg;
}
const [cover, page, sticker] = artItems("romance", "Lisbon, Portugal", ["Belém Tower"]);
const [coverJpeg] = await Promise.all([make(cover!, null), make(sticker!, null)]);
await make(page!, coverJpeg);
console.log(`total about $${total.toFixed(3)}`);
