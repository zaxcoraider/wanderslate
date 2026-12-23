// One-off: makes the six pictures of the Kyoto demo storybook with GPT Image 2.5 Flare (dgrid.ai).
// A fictional traveller, the same in every scene (scene 1 is the reference for the others). Never runs in the app:
// visitors' own photos are never generated or edited (rules.md 1). A ledger stops it at $0.54.
// Usage: npx tsx --env-file=.env.local --conditions=react-server scripts/make-demo-photos.mts 1 [2 3 ...]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { toJpeg } from "@/server/image";

const DIR = "../work/demo-photos";
const LEDGER = `${DIR}/spent-usd.txt`;
const MAX_USD = 0.54;
/** Guess for one picture, used when a reply does not say. */
const WORST = 0.08;
const MODEL = "openai/gpt-image-2.5-flare";

const LOOK =
  "Candid travel photo taken by a friend on a recent phone, vertical. Natural available light, true-to-life colours, slight phone-camera grain, everything fairly sharp, " +
  "ordinary skin texture, imperfect framing, not a fashion shoot, not a painting, no heavy blur, no text, no captions, no watermark, no border. " +
  "The traveller is a fictional adult in their early thirties with a short dark wavy bob, round thin glasses, a tan trench coat over a dark green jumper, dark trousers, white trainers and a small brown leather shoulder bag. " +
  "Real Kyoto, architecture accurate, any signs small and out of focus. Hands natural with five fingers. ";

const SCENES: Record<string, string> = {
  "1": "Scene: golden hour at Kiyomizu-dera temple, Kyoto. The traveller stands at the wooden railing of the famous high wooden stage, seen from the side at mid distance, looking down with curiosity at a small folded paper note held in both hands. The big cypress-bark roof of the main hall and autumn trees behind, Kyoto city far below. A few other visitors far away with their backs turned.",
  "2": "Scene: just after sunset on Sannenzaka, the old stone stairs in Kyoto lined with traditional wooden shops. The traveller is halfway up the stone steps, turning to look over their shoulder. Further down the lane, small in the distance, one person walks away holding a bright red paper umbrella, seen only from behind. Shop lamps beginning to glow.",
  "3": "Scene: blue dusk near Yasaka Pagoda (Hokan-ji), Kyoto. The traveller crouches beside an old dark wooden gate post in the foreground and points, amused, at a tiny simple fox drawn in white chalk on the wood. The complete five-storey pagoda, all five roofs and the spire, rises behind at the end of the sloping stone street.",
  "4": "Scene: early night at Yasaka Shrine in Gion, Kyoto, at the dance stage hung with rows of many glowing white paper lanterns. The traveller reaches up and touches a small old brass key that hangs on a string from one low lantern, face lit warmly by the lanterns, half smile. Lantern lettering soft and unreadable.",
  "5": "Scene: night on the Shirakawa canal in Gion, Kyoto. The traveller kneels on the low stone edge beside the shallow stream under hanging willow branches, holding a small old brass box with a keyhole, looking at it. A small stone bridge and wooden teahouses with warm lit windows reflected in the water behind.",
  "6": "Scene: late evening in Pontocho, the very narrow lantern-lit alley in Kyoto with wooden restaurant fronts. The traveller stands in the middle of the alley looking at the camera with a surprised laugh, holding an open small brass box in one hand and in the other a small instant photo that shows a tiny figure in a tan coat on a temple's wooden stage. Warm lantern light, a few people far behind.",
};

// OpenAI's list price: $30 per million picture tokens, $8 per million reference-picture tokens, $5 per million words.
type Reply = { data?: { b64_json?: string; url?: string }[]; usage?: { output_tokens?: number; input_tokens_details?: { image_tokens?: number; text_tokens?: number } } };
let spent = existsSync(LEDGER) ? Number(readFileSync(LEDGER, "utf8")) : 0;
let running = 0;
const refFile = `${DIR}/scene-1.jpg`;

async function make(prompt: string, ref: Uint8Array<ArrayBuffer> | null) {
  const auth = { authorization: `Bearer ${process.env.DGRID_API_KEY}` };
  const settings = { model: MODEL, prompt, size: "1024x1536", quality: "medium" };
  let res: Response;
  if (ref) {
    const form = new FormData();
    for (const [k, v] of Object.entries(settings)) form.set(k, v);
    form.set("image", new Blob([ref], { type: "image/jpeg" }), "traveller.jpg");
    res = await fetch("https://api.dgrid.ai/v1/images/edits", { method: "POST", headers: auth, body: form });
  } else {
    res = await fetch("https://api.dgrid.ai/v1/images/generations", { method: "POST", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify(settings) });
  }
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
  const json = (await res.json()) as Reply;
  const u = json.usage;
  const cost = u?.output_tokens ? (u.output_tokens * 30 + (u.input_tokens_details?.image_tokens ?? 0) * 8 + (u.input_tokens_details?.text_tokens ?? 0) * 5) / 1e6 : WORST;
  const d = json.data?.[0];
  if (!d?.b64_json && !d?.url) throw new Error("no picture in the reply");
  const raw = d.b64_json ? new Uint8Array(Buffer.from(d.b64_json, "base64")) : new Uint8Array(await (await fetch(d.url!)).arrayBuffer());
  return { raw, cost, usage: u };
}

await Promise.all(
  process.argv.slice(2).map(async (n) => {
    if (spent + (running + 1) * WORST > MAX_USD) return console.log("stop: the budget is used", n);
    running++;
    const ref = n !== "1" && existsSync(refFile) ? new Uint8Array(readFileSync(refFile)) : null;
    const same = ref ? "Use the attached photo only for the traveller's identity: the same person, hair, glasses, coat and bag. New place, new pose, new framing. " : "";
    try {
      const { raw, cost, usage } = await make(same + LOOK + SCENES[n], ref);
      spent += cost;
      writeFileSync(LEDGER, String(spent));
      const out = `${DIR}/scene-${n}.jpg`;
      if (existsSync(out)) writeFileSync(`${DIR}/scene-${n}-old-${Date.now()}.jpg`, readFileSync(out));
      writeFileSync(out, toJpeg(raw, 1600, 90).jpeg);
      console.log("ok", n, `$${cost.toFixed(3)}`, JSON.stringify(usage));
    } catch (err) {
      console.log("error", n, err instanceof Error ? err.message : err);
    } finally {
      running--;
    }
  }),
);
console.log(`spent so far: about $${spent.toFixed(3)}`);
