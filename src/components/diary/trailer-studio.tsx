"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Book } from "@/lib/book";
import { slug } from "@/lib/export-formats";
import { pickVideoType, planTrailer, TRAILER_LENGTHS, TRAILER_SHAPES, type TrailerLength, type TrailerShape } from "@/lib/trailer";
import { drawFrame, photoKey, type Assets, type Fonts } from "@/lib/trailer-draw";
import { mixBus, playScore } from "@/lib/trailer-music";

// The trailer studio: pick a length and a shape, watch it, save it as a video. Everything happens in this
// browser (no upload, no AI call, no cost): photos and pages it already has, music synthesised on the spot.

type Status = { kind: "idle" | "loading" | "playing" | "recording" } | { kind: "done"; url: string; name: string; type: string } | { kind: "error"; text: string };

async function bitmap(url: string): Promise<ImageBitmap | null> {
  try {
    const cross = !url.startsWith("/") && !url.startsWith(location.origin) && !url.startsWith("data:");
    // A fresh request for other sites, so the browser never reuses a copy cached without permission to read it.
    const res = await fetch(url, cross ? { cache: "no-store", mode: "cors" } : {});
    if (!res.ok) return null;
    return await createImageBitmap(await res.blob());
  } catch {
    return null;
  }
}

function readFonts(): Fonts {
  const page = document.querySelector(".book-reader .book-page") ?? document.body;
  const css = getComputedStyle(page);
  const pick = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return { title: pick("--bk-title", "Georgia, serif"), label: pick("--bk-label", "Georgia, serif"), body: pick("--bk-body", "Georgia, serif") };
}

/** Where the narrator's lines come from: the owner's trip (made on demand) or the demo's ready-made files. */
export type NarrationSource = { kind: "trip"; id: string } | { kind: "demo" };
type Clip = { start: number; text: string; bytes: ArrayBuffer };

async function loadNarration(source: NarrationSource, length: TrailerLength): Promise<Clip[] | string> {
  if (source.kind === "demo") {
    const res = await fetch(`/demo/voice/${length}.json`).catch(() => null);
    if (!res?.ok) return "The narrator isn't available right now.";
    const { clips } = (await res.json()) as { clips: { start: number; text: string; src: string }[] };
    return Promise.all(clips.map(async (c) => ({ start: c.start, text: c.text, bytes: await (await fetch(c.src)).arrayBuffer() })));
  }
  const res = await fetch(`/api/diaries/${source.id}/narration`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ length }),
  })
    .then((r) => r.json())
    .catch(() => null);
  if (!res?.ok) return res?.message ?? "The narrator didn't answer. The trailer still has music and subtitles.";
  return (res.clips as { start: number; text: string; audio: string }[]).map((c) => ({
    start: c.start,
    text: c.text,
    bytes: Uint8Array.from(atob(c.audio), (ch) => ch.charCodeAt(0)).buffer,
  }));
}

export function TrailerStudio({ book, canSave, narration }: { book: Book; canSave: boolean; narration?: NarrationSource }) {
  const [length, setLength] = useState<TrailerLength>(30);
  const [shape, setShape] = useState<TrailerShape>("vertical");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [progress, setProgress] = useState(0);
  const [narrate, setNarrate] = useState(!!narration);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const voices = useRef(new Map<string, Clip[]>());
  const canvas = useRef<HTMLCanvasElement>(null);
  const assets = useRef<Promise<Assets> | null>(null);
  const stopRef = useRef<() => void>(() => {});
  const shots = useMemo(() => planTrailer(book, length), [book, length]);
  const video = useMemo(() => (typeof MediaRecorder === "undefined" ? null : pickVideoType((t) => MediaRecorder.isTypeSupported(t))), []);
  const { w, h } = TRAILER_SHAPES[shape];
  const scenes = shots.filter((s) => s.kind === "scene").length;
  const busy = status.kind === "loading" || status.kind === "playing" || status.kind === "recording";

  useEffect(() => () => stopRef.current(), []);
  useEffect(() => () => void (status.kind === "done" && URL.revokeObjectURL(status.url)), [status]);

  function load(): Promise<Assets> {
    assets.current ??= (async () => {
      const urls = new Set<string>();
      for (const p of book.pages) {
        if (p.kind === "scene") {
          const photo = p.photo ?? (book.sample ? p.sticker : null);
          if (photo) urls.add(photoKey(photo));
        }
      }
      const photos = new Map<string, ImageBitmap>();
      await Promise.all(
        [...urls].map(async (u) => {
          const b = await bitmap(u);
          if (b) photos.set(u, b);
        }),
      );
      const coverPage = book.pages.find((p) => p.kind === "cover");
      const coverSrc = book.art.cover ?? (coverPage?.kind === "cover" && coverPage.photo ? coverPage.photo.url : null);
      const [cover, map] = await Promise.all([coverSrc ? bitmap(coverSrc) : null, book.mapSrc ? bitmap(`${book.mapSrc}?shape=page`) : null]);
      return { photos, cover, map };
    })();
    return assets.current;
  }

  async function run(record: boolean) {
    stopRef.current();
    setStatus({ kind: "loading" });
    setProgress(0);
    const el = canvas.current!;
    const ctx = el.getContext("2d")!;
    const fonts = readFonts();
    try {
      await Promise.all([fonts.title, fonts.label, fonts.body].map((f) => document.fonts.load(`700 40px ${f}`).catch(() => [])));
    } catch {
      // fonts are a nicety
    }
    const loaded = await load();
    // The narrator's lines for this length (kept for the session, so replays don't ask again).
    let clips: Clip[] = [];
    setVoiceNote(null);
    if (narrate && narration) {
      const key = `${narration.kind}:${length}`;
      const got = voices.current.get(key) ?? (await loadNarration(narration, length));
      if (typeof got === "string") setVoiceNote(got);
      else {
        voices.current.set(key, got);
        clips = got;
      }
    }
    const stage = { ctx, w, h, style: book.style, shots, assets: loaded, fonts };
    drawFrame(stage, 0);

    const audio = new AudioContext();
    const out = audio.createGain();
    out.connect(audio.destination);
    let recorder: MediaRecorder | null = null;
    const chunks: Blob[] = [];
    if (record && video) {
      const dest = audio.createMediaStreamDestination();
      out.connect(dest);
      const stream = new MediaStream([...el.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
      recorder = new MediaRecorder(stream, { mimeType: video.mime, videoBitsPerSecond: 4_000_000, audioBitsPerSecond: 128_000 });
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.start(500);
    }
    // Decode the narrator's lines first, so they start exactly on their shots.
    const said = await Promise.all(clips.map(async (c) => ({ start: c.start, buffer: await audio.decodeAudioData(c.bytes.slice(0)) }))).catch(
      () => [] as { start: number; buffer: AudioBuffer }[],
    );
    const t0 = audio.currentTime + 0.2;
    const { music, voice } = mixBus(audio, out, said.map((c) => ({ start: t0 + c.start, end: t0 + c.start + c.buffer.duration })));
    const stopMusic = playScore(audio, music, book.style, length, t0);
    const sayers = said.map((c) => {
      const src = audio.createBufferSource();
      src.buffer = c.buffer;
      src.connect(voice);
      src.start(t0 + c.start);
      return src;
    });
    let frame = 0;
    let finished = false;
    const finish = (saved: boolean, error?: string) => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", hidden);
      stopMusic();
      for (const s of sayers)
        try {
          s.stop();
        } catch {
          // already done
        }
      const close = () => void audio.close().catch(() => {});
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = () => {
          close();
          if (!saved || !video) return;
          const blob = new Blob(chunks, { type: video.mime.split(";")[0] });
          const name = `${slug(book.title)}-trailer-${length}s-${shape}.${video.ext}`;
          setStatus({ kind: "done", url: URL.createObjectURL(blob), name, type: blob.type });
        };
        recorder.stop();
      } else close();
      if (error) setStatus({ kind: "error", text: error });
      else if (!recorder || !saved) setStatus({ kind: "idle" });
    };
    // A hidden tab stops drawing, which would freeze the video: stop cleanly and say why.
    const hidden = () => document.hidden && recorder && finish(false, "Recording stopped because the tab was hidden. Keep this page open while it records.");
    document.addEventListener("visibilitychange", hidden);
    stopRef.current = () => finish(false);
    setStatus({ kind: record ? "recording" : "playing" });
    const tick = () => {
      const t = audio.currentTime - t0;
      drawFrame(stage, Math.max(0, Math.min(length - 0.001, t)));
      setProgress(Math.max(0, Math.min(1, t / length)));
      if (t >= length + 0.15) return finish(true);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  async function share() {
    if (status.kind !== "done") return;
    const file = new File([await (await fetch(status.url)).blob()], status.name, { type: status.type });
    try {
      await navigator.share({ files: [file], title: book.title });
    } catch {
      // closed the share sheet
    }
  }

  const canShare = status.kind === "done" && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [new File([], status.name, { type: status.type })] });

  return (
    <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex justify-center">
        <canvas
          ref={canvas}
          width={w}
          height={h}
          aria-label={`Trailer preview, ${length} seconds, ${shape}`}
          className="max-h-[70vh] w-auto max-w-full rounded bg-black"
          style={{ aspectRatio: `${w} / ${h}` }}
        />
      </div>
      <div className="space-y-4 text-sm">
        <p>
          A {length}-second film from your storybook: title, cast, route, {scenes} {scenes === 1 ? "scene" : "scenes"} with subtitles, and end credits. The
          music is original and made in your browser{narration ? "; the narrator is an AI voice" : ""}.
        </p>
        <fieldset className="space-y-1" disabled={busy}>
          <legend className="font-bold">Length</legend>
          <div role="radiogroup" aria-label="Trailer length" className="flex gap-2">
            {TRAILER_LENGTHS.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={length === n}
                onClick={() => setLength(n)}
                className={`rounded-full border-2 px-4 py-1.5 font-bold ${length === n ? "border-ink bg-tape" : "border-board/60 bg-sheet"}`}
              >
                {n} s
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="space-y-1" disabled={busy}>
          <legend className="font-bold">Shape</legend>
          <div role="radiogroup" aria-label="Trailer shape" className="flex flex-wrap gap-2">
            {(Object.keys(TRAILER_SHAPES) as TrailerShape[]).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={shape === k}
                onClick={() => setShape(k)}
                className={`rounded-full border-2 px-4 py-1.5 font-bold ${shape === k ? "border-ink bg-tape" : "border-board/60 bg-sheet"}`}
              >
                {TRAILER_SHAPES[k].name}
              </button>
            ))}
          </div>
        </fieldset>
        {narration && (
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-5" checked={narrate} disabled={busy} onChange={(e) => setNarrate(e.target.checked)} />
            <span>
              🎙 Narrator <span className="text-slate">(AI voice by Amazon Polly)</span>
            </span>
          </label>
        )}
        {voiceNote && <p className="notice text-xs">{voiceNote}</p>}
        <div className="flex flex-wrap gap-2">
          {busy ? (
            <button type="button" className="btn-secondary" onClick={() => stopRef.current()}>
              ■ Stop
            </button>
          ) : (
            <>
              <button type="button" className="btn-primary" onClick={() => run(false)}>
                ▶ Play trailer
              </button>
              {canSave && video && (
                <button type="button" className="btn-secondary" onClick={() => run(true)}>
                  ⬇ Save as video
                </button>
              )}
            </>
          )}
        </div>
        {busy && (
          <div className="space-y-1" aria-live="polite">
            <div className="h-2 overflow-hidden rounded bg-board/40">
              <div className="h-full bg-tape" style={{ width: `${progress * 100}%` }} />
            </div>
            <p className="text-slate">
              {status.kind === "loading"
                ? "Getting your photos ready…"
                : status.kind === "recording"
                  ? `Recording in real time (${length} seconds). Keep this page open.`
                  : "Playing."}
            </p>
          </div>
        )}
        {status.kind === "done" && (
          <div className="notice space-y-2" aria-live="polite">
            <p>Your trailer is ready ({status.name.endsWith(".mp4") ? "MP4" : "WebM"} video).</p>
            <div className="flex flex-wrap gap-2">
              <a className="btn-primary" href={status.url} download={status.name}>
                Download video
              </a>
              {canShare && (
                <button type="button" className="btn-secondary" onClick={share}>
                  Share…
                </button>
              )}
            </div>
          </div>
        )}
        {status.kind === "error" && (
          <p role="alert" className="alert">
            {status.text}
          </p>
        )}
        {canSave && !video && <p className="text-slate">This browser can play the trailer but can&rsquo;t save it as a video. Chrome, Edge or Safari can.</p>}
      </div>
    </div>
  );
}
