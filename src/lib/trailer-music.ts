import type { StoryStyle } from "./schemas";
import { GENRE_EDIT } from "./trailer";

// Original trailer music, synthesised in the browser with the Web Audio API: a pad chord, a genre rhythm,
// a build into the credits and a final hit. Nothing is downloaded and nothing is licensed from anyone.

const SCALE: Record<StoryStyle, { root: number; chords: number[][] }> = {
  // Semitones above the root for each bar's chord.
  adventure: { root: 98, chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]] }, // G: I IV V I
  heist: { root: 110, chords: [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-5, -1, 2]] }, // A minor, tense turnaround
  romance: { root: 87.3, chords: [[0, 4, 7, 11], [9, 12, 16], [5, 9, 12, 16], [7, 11, 14]] }, // F: Imaj7 vi IV V
  mystery: { root: 73.4, chords: [[0, 3, 6], [0, 3, 7], [-1, 3, 6], [0, 3, 6]] }, // D diminished colour
  comedy: { root: 130.8, chords: [[0, 4, 7], [5, 9, 12], [0, 4, 7], [7, 11, 14]] }, // C bright
  scifi: { root: 61.7, chords: [[0, 7, 14], [3, 10, 15], [-2, 5, 12], [0, 6, 13]] }, // B open fifths, tritone
};

const hz = (root: number, semis: number) => root * 2 ** (semis / 12);

/** Schedules the whole score from `at` for `seconds` into `out`. Returns a stop function. */
export function playScore(ctx: AudioContext, out: AudioNode, style: StoryStyle, seconds: number, at = ctx.currentTime, level = 0.5): () => void {
  const { bpm } = GENRE_EDIT[style];
  const { root, chords } = SCALE[style];
  const beat = 60 / bpm;
  const bar = beat * 4;
  const end = at + seconds;
  const nodes: AudioScheduledSourceNode[] = [];

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, at);
  master.gain.exponentialRampToValueAtTime(level, at + 1.2);
  master.gain.setValueAtTime(level, end - 1.6);
  master.gain.linearRampToValueAtTime(0, end);
  master.connect(out);

  const tone = (type: OscillatorType, freq: number, t: number, dur: number, vol: number, dest: AudioNode = master, attack = 0.01) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
    nodes.push(o);
  };
  const noise = (() => {
    const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  })();
  const hit = (t: number, dur: number, vol: number, freq: number, type: BiquadFilterType = "highpass") => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t);
    s.stop(t + dur + 0.05);
    nodes.push(s);
  };
  const drum = (t: number, from: number, vol: number) => {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.4);
    nodes.push(o);
  };

  // Pad: soft and filtered, one chord per bar.
  const pad = ctx.createBiquadFilter();
  pad.type = "lowpass";
  pad.frequency.value = style === "scifi" ? 1400 : 1000;
  pad.connect(master);
  const credits = end - Math.min(7, seconds * 0.2);
  for (let t = at, n = 0; t < end - 0.2; t += bar, n++) {
    const chord = chords[n % chords.length]!;
    for (const s of chord) tone(style === "scifi" ? "sawtooth" : "triangle", hz(root * 2, s), t, bar * 1.05, 0.05, pad, bar * 0.3);
    tone("sine", hz(root, chord[0]!), t, bar, 0.16, master, 0.05); // bass
  }

  // Rhythm per genre; it thickens over the film and drops out for the last two beats before the credits.
  for (let t = at + bar, i = 0; t < end - beat; t += beat / 2, i++) {
    if (t > credits - beat * 2 && t < credits) continue;
    const onBeat = i % 2 === 0;
    const build = Math.min(1, (t - at) / seconds + 0.3);
    const chord = chords[Math.floor((t - at) / bar) % chords.length]!;
    switch (style) {
      case "heist":
        hit(t, 0.04, 0.12 * build, 7000); // ticking hats
        if (i % 4 === 0) tone("sine", hz(root, chord[0]!) / 2, t, beat * 0.6, 0.3);
        if (i % 8 === 6) tone("square", hz(root * 4, chord[1]!), t, 0.12, 0.03);
        break;
      case "adventure":
        if (onBeat) drum(t, i % 4 === 0 ? 160 : 110, 0.5 * build);
        if (i % 8 === 7) hit(t, 0.12, 0.1, 3000);
        break;
      case "romance":
        // Gentle arpeggio, no drums.
        tone("triangle", hz(root * 4, chord[i % chord.length]!), t, beat * 1.6, 0.07, master, 0.02);
        break;
      case "mystery":
        if (i % 6 === 0) tone("sine", hz(root * 4, chord[(i / 6) % chord.length]!), t, beat * 2, 0.07);
        if (i % 8 === 0) drum(t, 70, 0.25);
        break;
      case "comedy":
        tone("square", hz(root, chord[onBeat ? 0 : 2]!), t, 0.12, 0.05); // bouncy bass
        if (i % 4 === 2) hit(t, 0.05, 0.12, 5000);
        if (i % 8 === 4) tone("triangle", hz(root * 4, chord[2]!), t, 0.15, 0.06);
        break;
      case "scifi":
        tone("sawtooth", hz(root * 4, chord[i % chord.length]! + (i % 8 >= 4 ? 12 : 0)), t, beat * 0.4, 0.035);
        if (i % 4 === 0) drum(t, 90, 0.35 * build);
        break;
    }
  }
  // The title hit at the credits, like a trailer's final card.
  if (seconds >= 15) {
    drum(credits, 120, 0.7);
    hit(credits, 1.4, 0.18, 400, "lowpass");
    for (const s of chords[0]!) tone("triangle", hz(root * 2, s), credits, 3, 0.08, master, 0.02);
  }

  return () => {
    for (const n of nodes)
      try {
        n.stop();
      } catch {
        // already stopped
      }
    master.disconnect();
  };
}

/**
 * The trailer's mixer. Music goes to `music`, the narrator to `voice`. While a line is spoken the music dips and
 * loses most of its bass, so the voice sits on top instead of fighting the drums and drones; between lines the
 * music plays at full level. The voice is cleaned up (rumble cut, a little clarity, levelled), and a gentle limiter
 * on the whole mix keeps it loud enough on phone speakers without distorting.
 */
export function mixBus(ctx: AudioContext, out: AudioNode, lines: { start: number; end: number }[]): { music: AudioNode; voice: AudioNode } {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 6;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.2;
  const makeup = ctx.createGain();
  makeup.gain.value = 1.2;
  limiter.connect(makeup).connect(out);

  const music = ctx.createGain();
  const bass = ctx.createBiquadFilter();
  bass.type = "lowshelf";
  bass.frequency.value = 220;
  bass.gain.value = 0;
  const duck = ctx.createGain();
  music.connect(bass).connect(duck).connect(limiter);
  for (const l of lines) {
    const down = Math.max(ctx.currentTime, l.start - 0.25);
    duck.gain.setTargetAtTime(0.32, down, 0.06);
    bass.gain.setTargetAtTime(-14, down, 0.06);
    duck.gain.setTargetAtTime(1, l.end + 0.15, 0.25);
    bass.gain.setTargetAtTime(0, l.end + 0.15, 0.25);
  }

  const voice = ctx.createGain();
  const rumble = ctx.createBiquadFilter();
  rumble.type = "highpass";
  rumble.frequency.value = 120;
  const mud = ctx.createBiquadFilter();
  mud.type = "peaking";
  mud.frequency.value = 300;
  mud.Q.value = 1;
  mud.gain.value = -3;
  const clarity = ctx.createBiquadFilter();
  clarity.type = "peaking";
  clarity.frequency.value = 3200;
  clarity.Q.value = 0.9;
  clarity.gain.value = 3;
  const level = ctx.createDynamicsCompressor();
  level.threshold.value = -22;
  level.ratio.value = 3;
  level.attack.value = 0.005;
  level.release.value = 0.15;
  voice.gain.value = 1.2;
  voice.connect(rumble).connect(mud).connect(clarity).connect(level).connect(limiter);
  return { music, voice };
}
