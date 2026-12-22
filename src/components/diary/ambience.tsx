"use client";

import { useEffect, useRef, useState } from "react";
import type { StoryStyle } from "@/lib/schemas";

// Optional reading ambience, made in the browser with the Web Audio API: a soft chord per style and a little
// filtered "air". Original sound, nothing downloaded, off until the reader turns it on.

const CHORDS: Record<StoryStyle, number[]> = {
  adventure: [196, 247, 294, 392], // G major, open
  heist: [110, 131, 165, 208], // A minor with a raised seventh: tension
  romance: [175, 220, 262, 330], // F major seventh
  mystery: [147, 175, 208, 262], // D diminished colour
  comedy: [262, 330, 392, 523], // C major, bright
  scifi: [123, 185, 233, 349], // B, open fifths and a tritone shimmer
};

export function Ambience({ style }: { style: StoryStyle }) {
  const [on, setOn] = useState(false);
  const audio = useRef<{ ctx: AudioContext; master: GainNode } | null>(null);

  useEffect(() => () => void audio.current?.ctx.close().catch(() => {}), []);

  function start() {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 2.5);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    filter.connect(master).connect(ctx.destination);
    // Slow swell on the filter, like breathing.
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 0.07;
    depth.gain.value = 350;
    lfo.connect(depth).connect(filter.frequency);
    lfo.start();
    for (const [i, f] of CHORDS[style].entries())
      for (const detune of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = i === 0 ? "sine" : "triangle";
        o.frequency.value = f;
        o.detune.value = detune;
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.5 : 0.22;
        o.connect(g).connect(filter);
        o.start();
      }
    // A little air: quiet noise through a narrow band.
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1200;
    band.Q.value = 0.6;
    const air = ctx.createGain();
    air.gain.value = 0.08;
    src.connect(band).connect(air).connect(master);
    src.start();
    audio.current = { ctx, master };
  }

  function toggle() {
    if (!on) {
      if (audio.current) {
        void audio.current.ctx.resume();
        audio.current.master.gain.linearRampToValueAtTime(0.05, audio.current.ctx.currentTime + 1);
      } else start();
    } else if (audio.current) {
      const { ctx, master } = audio.current;
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
      setTimeout(() => void ctx.suspend(), 700);
    }
    setOn(!on);
  }

  return (
    <button type="button" className="min-h-11 text-sm font-bold underline underline-offset-4" aria-pressed={on} onClick={toggle}>
      {on ? "🔊 Ambience on · mute" : "🔈 Ambience"}
    </button>
  );
}
