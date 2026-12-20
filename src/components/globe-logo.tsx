"use client";

import { useEffect, useRef } from "react";
import "./globe-logo.css";

// The Wanderslate logo: a painted globe; a plane flies a loop between world landmarks, and each landmark pops up
// as the plane arrives. The same logo on every page. The 3D library (~0.6 MB gzip) loads after the
// page is up, and only with WebGL; until then (and without WebGL) the still poster shows. It is not interactive:
// the header link around it takes a tap.
// Earth texture: painted once from Natural Earth land shapes (public domain); the landmarks are the app's own AI stickers, cut out.

type Stop = { name: string; lat: number; lng: number; img: string };

const STOPS: Stop[] = [
  { name: "Paris", lat: 48.8584, lng: 2.2945, img: "eiffel" },
  { name: "Rome", lat: 41.8902, lng: 12.4922, img: "colosseum" },
  { name: "Giza", lat: 29.9792, lng: 31.1342, img: "giza" },
  { name: "Petra", lat: 30.3285, lng: 35.4444, img: "petra" },
  { name: "Mumbai", lat: 18.922, lng: 72.8347, img: "gateway" },
  { name: "Agra", lat: 27.1751, lng: 78.0421, img: "taj-mahal" },
  { name: "Angkor", lat: 13.4125, lng: 103.867, img: "angkor-wat" },
  { name: "Great Wall", lat: 40.4319, lng: 116.5704, img: "great-wall" },
  { name: "Kyoto", lat: 34.9986, lng: 135.7792, img: "pagoda" },
  { name: "Machu Picchu", lat: -13.1631, lng: -72.545, img: "machu-picchu" },
  { name: "New York", lat: 40.6892, lng: -74.0445, img: "liberty" },
];

const PLANE_SVG =
  '<svg viewBox="-8 -8 16 16" width="40" height="40" aria-hidden="true"><path d="M6 0 L1.2 -1.1 L-1.5 -6 L-3.3 -6 L-1.8 -1.1 L-4.6 -1.1 L-6.2 -3 L-7.2 -3 L-6.2 0 L-7.2 3 L-6.2 3 L-4.6 1.1 L-1.8 1.1 L-3.3 6 L-1.5 6 L1.2 1.1 Z" fill="#F5B700" stroke="#1D2B3A" stroke-width="1.1" stroke-linejoin="round"/></svg>';

const HOLD_MS = 1900;
const MAX_HOP = 0.22;

// ── great-circle maths ──────────────────────────────────────────────────
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
type V3 = [number, number, number];
const toV = (lat: number, lng: number): V3 => [
  Math.cos(rad(lat)) * Math.cos(rad(lng)),
  Math.cos(rad(lat)) * Math.sin(rad(lng)),
  Math.sin(rad(lat)),
];
const arc = (a: Stop, b: Stop) => {
  const A = toV(a.lat, a.lng),
    B = toV(b.lat, b.lng);
  return Math.acos(Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2]));
};
function slerp(a: Stop, b: Stop, t: number) {
  const A = toV(a.lat, a.lng),
    B = toV(b.lat, b.lng),
    w = arc(a, b),
    s = Math.sin(w);
  const k1 = Math.sin((1 - t) * w) / s,
    k2 = Math.sin(t * w) / s;
  const v = [
    k1 * A[0] + k2 * B[0],
    k1 * A[1] + k2 * B[1],
    k1 * A[2] + k2 * B[2],
  ];
  return { lat: deg(Math.asin(v[2]!)), lng: deg(Math.atan2(v[1]!, v[0]!)) };
}
const legPoint = (a: Stop, b: Stop, t: number) => ({
  ...slerp(a, b, t),
  alt:
    0.015 + Math.min(MAX_HOP, 0.04 + arc(a, b) * 0.16) * Math.sin(Math.PI * t),
});
const ease = (f: number) =>
  f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;

function hasWebGL() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

export function GlobeLogo() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || !hasWebGL()) return; // the poster stays
    let stopped = false;
    let cleanup = () => {};

    import("globe.gl").then(({ default: Globe }) => {
      if (stopped) return;
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const legs = STOPS.map(
        (s, i) => [s, STOPS[(i + 1) % STOPS.length]!] as const,
      );
      const paths = legs.map(([a, b]) =>
        Array.from({ length: 80 }, (_, i) => legPoint(a, b, i / 79)),
      );
      const fly = legs.map(([a, b]) => 2300 + deg(arc(a, b)) * 32); // ocean crossings take longer
      const starts = fly.reduce<number[]>(
        (acc, ms, i) => [...acc, acc[i]! + ms + HOLD_MS],
        [0],
      );
      const loop = starts[legs.length]!;

      const marks = STOPS.map((s) => {
        const d = document.createElement("div");
        d.className = "hg-mark";
        d.innerHTML = `<div class="hg-pin"></div><div class="hg-card"><span></span><img alt="" src="/globe/${s.img}.webp" decoding="async"></div>`;
        d.querySelector("span")!.textContent = s.name;
        return { ...s, alt: 0.01, el: d };
      });
      const plane = document.createElement("div");
      plane.className = "hg-plane";
      plane.innerHTML = PLANE_SVG;
      const planeSvg = plane.firstChild as SVGElement;

      const host = document.createElement("div");
      host.className = "hg-host";
      el.appendChild(host);

      type Pt = { lat: number; lng: number; alt: number };
      type Html = Pt & { el: HTMLElement };
      const world = new Globe(host, {
        rendererConfig: { alpha: true, antialias: true },
      })
        .backgroundColor("rgba(0,0,0,0)")
        .globeImageUrl("/globe/earth.webp")
        .showAtmosphere(true)
        .atmosphereColor("#A9CBDA")
        .atmosphereAltitude(0.14)
        .pathPoints((p) => p as Pt[])
        .pathPointLat((p) => (p as Pt).lat)
        .pathPointLng((p) => (p as Pt).lng)
        .pathPointAlt((p) => (p as Pt).alt)
        .pathColor(() => "#C98F00")
        .pathStroke(1.1)
        .pathDashLength(0.012)
        .pathDashGap(0.012)
        .pathDashAnimateTime(0)
        .htmlLat((d) => (d as Html).lat)
        .htmlLng((d) => (d as Html).lng)
        .htmlAltitude((d) => (d as Html).alt)
        .htmlElement((d) => (d as Html).el)
        .htmlElementVisibilityModifier((e, visible) => {
          e.style.opacity = visible ? "1" : "0";
        })
        .ringColor(() => (t: number) => `rgba(201,143,0,${1 - t})`)
        .ringMaxRadius(4)
        .ringPropagationSpeed(4)
        .ringRepeatPeriod(900);
      const mat = world.globeMaterial() as unknown as {
        shininess: number;
        specular: { set(c: string): void };
      };
      mat.shininess = 0;
      mat.specular.set("#000000");
      const controls = world.controls() as unknown as { enabled: boolean };
      controls.enabled = false; // a logo, not a toy: taps go to the link around it

      const fit = () => {
        const w = Math.round(el.getBoundingClientRect().width);
        if (w) world.width(w).height(w);
      };
      fit();
      const sizer = new ResizeObserver(fit);
      sizer.observe(el);

      const show = (i: number, on: boolean) =>
        marks[i]!.el.classList.toggle("hg-show", on);
      const startLeg = (i: number, ms: number) => {
        const [a, b] = legs[i]!;
        const m = slerp(a, b, 0.55);
        world.pathsData([paths[i]!]);
        world.pointOfView(
          {
            lat: m.lat - 4,
            lng: m.lng,
            altitude: Math.min(2.4, 1.85 + deg(arc(a, b)) / 250),
          },
          ms,
        );
      };

      // Ready: fade the poster out once the first frame is drawn.
      requestAnimationFrame(() => el.classList.add("hg-ready"));

      if (reduce) {
        // Still picture: the opening view with Paris's landmark up, no flight.
        world.htmlElementsData(marks);
        startLeg(0, 0);
        world.pathsData([]);
        show(0, true);
        cleanup = () => {
          sizer.disconnect();
          world._destructor();
          host.remove();
        };
        return;
      }

      startLeg(0, 0);
      let leg = 0;
      let raf = 0;
      let visible = true;
      let t0 = performance.now();
      let pausedAt = 0;
      const frame = (now: number) => {
        const T = Math.max(0, now - t0) % loop;
        let i = 0;
        while (T >= starts[i + 1]!) i++;
        if (i !== leg) {
          leg = i;
          startLeg(i, 1300);
        }
        const [a, b] = legs[i]!;
        const f = Math.min(1, (T - starts[i]!) / fly[i]!);
        const e = ease(f);
        const p = legPoint(a, b, e);
        // a new object each frame: the globe only re-places elements whose data changed
        world.htmlElementsData([...marks, { ...p, el: plane }]);
        if (f < 1) {
          const q = legPoint(a, b, Math.min(1, e + 0.01));
          const s1 = world.getScreenCoords(p.lat, p.lng, p.alt),
            s2 = world.getScreenCoords(q.lat, q.lng, q.alt);
          planeSvg.style.transform = `rotate(${Math.atan2(s2.y - s1.y, s2.x - s1.x)}rad) scale(${0.8 + 0.4 * Math.sin(Math.PI * e)})`;
        }
        const to = (i + 1) % STOPS.length;
        marks.forEach((_, k) =>
          show(k, (k === i && f < 0.3) || (k === to && f > 0.72)),
        );
        world.ringsData(f >= 1 ? [{ lat: b.lat, lng: b.lng }] : []);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);

      // Pause everything while the globe is scrolled out of view.
      const seen = new IntersectionObserver(([entry]) => {
        const now = !!entry?.isIntersecting;
        if (now === visible) return;
        visible = now;
        if (now) {
          t0 += performance.now() - pausedAt;
          world.resumeAnimation();
          raf = requestAnimationFrame(frame);
        } else {
          pausedAt = performance.now();
          cancelAnimationFrame(raf);
          world.pauseAnimation();
        }
      });
      seen.observe(el);

      cleanup = () => {
        cancelAnimationFrame(raf);
        seen.disconnect();
        sizer.disconnect();
        world._destructor();
        host.remove();
      };
    });

    return () => {
      stopped = true;
      cleanup();
    };
  }, []);

  return (
    <div ref={box} className="hg-box" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- a plain poster; it fades out when the 3D globe is ready */}
      <img
        className="hg-poster"
        src="/globe/poster.webp"
        alt=""
        width={560}
        height={560}
        fetchPriority="high"
      />
    </div>
  );
}
