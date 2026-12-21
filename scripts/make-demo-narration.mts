// Makes the demo trailer's narration once (Amazon Polly, neural) and saves it in public/demo/voice/, so the
// no-sign-in demo can play a narrated trailer without calling AWS. Re-run after changing the demo book.
//   AWS_PROFILE=wanderslate npx tsx scripts/make-demo-narration.mts
import { mkdirSync, writeFileSync } from "node:fs";
import { PollyClient, SynthesizeSpeechCommand } from "@aws-sdk/client-polly";
import { demoBook } from "../src/lib/demo-book";
import { NARRATOR, narrationLines, planTrailer, TRAILER_LENGTHS } from "../src/lib/trailer";

const book = demoBook();
const { voice, lang } = NARRATOR[book.style];
const polly = new PollyClient({ region: "ap-south-1" });
const out = "public/demo/voice";
mkdirSync(out, { recursive: true });
const captions = Object.fromEntries(book.pages.flatMap((p) => (p.kind === "scene" ? [[p.scene, p.caption]] : [])));
const said = new Map<string, string>();
let chars = 0;
for (const len of TRAILER_LENGTHS) {
  const clips = [];
  for (const l of narrationLines(planTrailer(book, len), captions)) {
    let file = said.get(l.text);
    if (!file) {
      const res = await polly.send(new SynthesizeSpeechCommand({ Engine: "neural", VoiceId: voice as never, LanguageCode: lang as never, OutputFormat: "mp3", SampleRate: "24000", Text: l.text }));
      file = `line-${said.size + 1}.mp3`;
      writeFileSync(`${out}/${file}`, await res.AudioStream!.transformToByteArray());
      chars += res.RequestCharacters ?? 0;
      said.set(l.text, file);
    }
    clips.push({ start: l.start, text: l.text, src: `/demo/voice/${file}` });
  }
  writeFileSync(`${out}/${len}.json`, JSON.stringify({ voice, clips }, null, 1) + "\n");
  console.log(len, "s:", clips.map((c) => c.text).join(" | "));
}
console.log(`${said.size} lines, ${chars} characters (≈ $${(chars * 16e-6).toFixed(4)})`);
