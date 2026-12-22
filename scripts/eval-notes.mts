// Measures director's note accuracy on a labelled photo set (phases.md, Phase 3 exit check).
// Usage: npx tsx --conditions=react-server scripts/eval-notes.mts <dir> [report.json]
// Simple mode: <dir>/card.json (one shot card; a file named like "Taj Mahal 2.jpg" uses "Taj Mahal" as its place) + photos in <dir>/good/ (expect approve) and <dir>/retake/ (expect retake).
// Full mode: <dir>/labels.json: [{ "file": "a.jpg", "expect": "approve" | "retake", "why": "...", "card": { landmark_name, scene_title, pose, angle, expression, prop } }]
// Photos are shrunk to the same ≤1024px review copy the app sends (macOS sips), never edited otherwise.
// Needs AWS credentials for Bedrock (AWS_PROFILE). Photos stay local and are never committed.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { reviewPhoto } from "@/server/director";
import { noteIsSafe, type ShotCardForNote } from "@/server/prompts/note";

type Label = { file: string; expect: "approve" | "retake"; why?: string; card: ShotCardForNote };

const dir = process.argv[2]!;
const out = process.argv[3];
const PHOTO = /\.(jpe?g|png|heic|webp)$/i;
function folderLabels(): Label[] {
  const card = JSON.parse(readFileSync(join(dir, "card.json"), "utf8")) as ShotCardForNote;
  return (["good", "retake"] as const).flatMap((sub) =>
    existsSync(join(dir, sub))
      ? readdirSync(join(dir, sub))
          .filter((f) => PHOTO.test(f))
          .map((f) => {
            const place = f.replace(PHOTO, "").replace(/[\s_-]*\d+$/, "").trim();
            const named = place && !/^(img|dsc|photo|image|pxl|screenshot)/i.test(place);
            return { file: join(sub, f), expect: sub === "good" ? ("approve" as const) : ("retake" as const), card: named ? { ...card, landmark_name: place } : card };
          })
      : [],
  );
}
const labels = existsSync(join(dir, "labels.json")) ? (JSON.parse(readFileSync(join(dir, "labels.json"), "utf8")) as Label[]) : folderLabels();
const tmp = mkdtempSync(join(tmpdir(), "notes-"));

const rows = [];
let right = 0;
let cost = 0;
let started = 0;
const PACE_MS = 3300; // the account allows 20 model requests a minute
for (const [i, l] of labels.entries()) {
  if (i) await new Promise((done) => setTimeout(done, Math.max(0, PACE_MS - (Date.now() - started))));
  started = Date.now();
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
