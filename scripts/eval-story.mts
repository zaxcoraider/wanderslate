// Runs the real story pipeline on saved landmark lists and checks the output.
// Usage: npx tsx --conditions=react-server scripts/eval-story.mts <dir with *.json from geo-places search-nearby>
// Needs AWS credentials for Bedrock (AWS_PROFILE) and, for the cache, AMPLIFY_BACKEND_URL of a local stack.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { STORY_STYLES } from "@/lib/schemas";
import type { Place } from "@/server/location";
import { writeStory } from "@/server/story";

type Raw = { ResultItems: { PlaceId: string; Title: string; Position: [number, number]; Categories?: { Id: string }[] }[] };

const dir = process.argv[2]!;
const count = Number(process.argv[3] ?? 6);
const report: unknown[] = [];
let pass = 0;
let total = 0;

for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const raw = JSON.parse(readFileSync(join(dir, file), "utf8")) as Raw;
  const seen = new Set<string>();
  const candidates: Place[] = raw.ResultItems.filter((r) => !seen.has(r.Title.toLowerCase()) && seen.add(r.Title.toLowerCase())).map((r) => ({
    id: r.PlaceId,
    name: r.Title,
    address: r.Title,
    position: r.Position,
    category: r.Categories?.[0]?.Id,
  }));
  const placeName = file.replace(".json", "");
  for (const style of STORY_STYLES) {
    total++;
    const t0 = Date.now();
    let firstScene = 0;
    const res = await writeStory({ style, count, placeName, center: null }, (e) => {
      if (e.type === "scene" && !firstScene) firstScene = Date.now() - t0;
    }, { canUseAi: true, candidates });
    const ms = Date.now() - t0;
    const names = new Set(candidates.map((c) => c.name));
    const realPlaces = res.scenes.every((s) => names.has(s.landmark_name));
    const distinct = new Set(res.scenes.map((s) => s.landmark_name)).size === res.scenes.length;
    const complete = res.scenes.length === count && res.scenes.every((s) => s.pose && s.angle && s.dialogue);
    const ok = res.source !== "template" && realPlaces && distinct && complete && ms < 60_000;
    if (ok) pass++;
    console.log(`${ok ? "PASS" : "FAIL"} ${placeName}/${style}: ${res.source}, ${ms} ms (first card ${firstScene} ms), real=${realPlaces} distinct=${distinct} complete=${complete}, $${res.costEstimate.toFixed(4)} — "${res.title}"`);
    report.push({ placeName, style, ok, ms, firstScene, source: res.source, cost: res.costEstimate, title: res.title, logline: res.logline, scenes: res.scenes.map((s) => ({ at: s.landmark_name, title: s.scene_title, pose: s.pose, angle: s.angle, dialogue: s.dialogue })) });
  }
}
writeFileSync(join(dir, "eval-report.json"), JSON.stringify(report, null, 2));
console.log(`\n${pass}/${total} passed. Report: ${join(dir, "eval-report.json")}`);
process.exitCode = pass === total ? 0 : 1;
