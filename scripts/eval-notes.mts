// Measures director's note accuracy on a labelled photo set (phases.md, Phase 3 exit check).
// Usage: npx tsx --conditions=react-server scripts/eval-notes.mts <dir> [report.json]
// <dir>/labels.json: [{ "file": "a.jpg", "expect": "approve" | "retake", "why": "...", "card": { landmark_name, scene_title, pose, angle, expression, prop } }]
// Photos are shrunk to the same ≤1024px review copy the app sends (macOS sips), never edited otherwise.
// Needs AWS credentials for Bedrock (AWS_PROFILE). Photos stay local and are never committed.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { reviewPhoto } from "@/server/director";
import { noteIsSafe, type ShotCardForNote } from "@/server/prompts/note";

type Label = { file: string; expect: "approve" | "retake"; why?: string; card: ShotCardForNote };

const dir = process.argv[2]!;
const out = process.argv[3];
const labels = JSON.parse(readFileSync(join(dir, "labels.json"), "utf8")) as Label[];
const tmp = mkdtempSync(join(tmpdir(), "notes-"));

const rows = [];
let right = 0;
let cost = 0;
for (const [i, l] of labels.entries()) {
  const small = join(tmp, `${i}.jpg`);
  execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "80", "-Z", "1024", join(dir, l.file), "--out", small], { stdio: "ignore" });
  const t0 = Date.now();
  const r = await reviewPhoto(l.card, new Uint8Array(readFileSync(small)));
  const ms = Date.now() - t0;
  const ok = r.verdict === l.expect;
  if (ok) right++;
  cost += r.costEstimate;
  rows.push({ file: l.file, expect: l.expect, got: r.verdict, ok, safe: noteIsSafe(r.note), note: r.note, checks: r.checks, ms, why: l.why });
  console.log(`${ok ? "PASS" : "FAIL"} ${l.file} expect=${l.expect} got=${r.verdict} ${ms}ms  ${r.note}`);
}
const summary = { total: labels.length, right, accuracy: labels.length ? right / labels.length : 0, cost_usd: Number(cost.toFixed(5)) };
console.log(summary);
if (out) writeFileSync(out, JSON.stringify({ summary, rows }, null, 2));
