"use client";

import { useEffect, useRef } from "react";
import { createTinyGlobe } from "@/lib/tiny-globe";

export type GlobePlace = { id: string; name: string; lat: number; lng: number };

function hasWebGL() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

/**
 * The traveller's own map: a pin on the globe for every place they've made a trip in. It turns from place to place
 * (or holds still for reduced motion); `focus` turns it to one place. Without WebGL the list beside it is the map.
 */
export function TravelGlobe({ places, focus }: { places: GlobePlace[]; focus?: string | null }) {
  const box = useRef<HTMLDivElement>(null);
  const turnTo = useRef<(id: string) => void>(() => {});
  const key = places.map((p) => `${p.id}:${p.lat.toFixed(2)},${p.lng.toFixed(2)}`).join("|");

  useEffect(() => {
    const el = box.current;
    if (!el || !places.length || !hasWebGL()) return;
    let stopped = false;
    let cleanup = () => {};
    const host = el.appendChild(Object.assign(document.createElement("div"), { className: "absolute inset-0" }));
    void createTinyGlobe(host, "/globe/earth.webp").then((world) => {
      if (stopped || !world) {
        world?.destroy();
        host.remove();
        return;
      }
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const pins = places.map((p) => {
        const d = document.createElement("div");
        d.className = "pointer-events-none absolute left-0 top-0";
        d.innerHTML =
          '<span class="absolute -left-[5px] -top-[5px] block size-[10px] rounded-full border-2 border-ink bg-tape"></span><span class="absolute left-2 -top-3 whitespace-nowrap rounded bg-slab/85 px-1.5 py-0.5 text-[11px] font-semibold text-onslab"></span>';
        d.querySelector("span:last-child")!.textContent = p.name;
        host.appendChild(d);
        return { ...p, el: d };
      });
      const fit = () => {
        const w = Math.round(el.getBoundingClientRect().width);
        if (w) world.setSize(w);
      };
      fit();
      const sizer = new ResizeObserver(fit);
      sizer.observe(el);
      let at = 0;
      const look = (i: number, ms: number) => {
        const p = places[i]!;
        world.setView({ lat: p.lat - 6, lng: p.lng, altitude: places.length > 1 ? 2.1 : 1.8 }, ms);
        world.setRing({ lat: p.lat, lng: p.lng });
      };
      turnTo.current = (id) => {
        const i = places.findIndex((p) => p.id === id);
        if (i >= 0) {
          at = i;
          last = performance.now();
          look(i, 1200);
        }
      };
      look(0, 0);
      let last = performance.now();
      let raf = 0;
      let visible = true;
      const frame = (now: number) => {
        if (!reduce && places.length > 1 && now - last > 4200) {
          at = (at + 1) % places.length;
          last = now;
          look(at, 1600);
        }
        world.render(now);
        for (const p of pins) {
          const s = world.project({ lat: p.lat, lng: p.lng, alt: 0.01 });
          p.el.style.transform = `translate(${s.x}px, ${s.y}px)`;
          p.el.style.opacity = s.visible ? "1" : "0";
          // Right half of the globe: the name goes left of its dot, so a phone's edge never cuts it.
          const name = p.el.lastElementChild as HTMLElement;
          const left = s.x > el.clientWidth / 2;
          name.style.left = left ? "auto" : "";
          name.style.right = left ? "8px" : "";
        }
        raf = visible ? requestAnimationFrame(frame) : 0;
      };
      raf = requestAnimationFrame(frame);
      const seen = new IntersectionObserver(([e]) => {
        visible = !!e?.isIntersecting;
        if (visible && !raf) raf = requestAnimationFrame(frame);
      });
      seen.observe(el);
      el.dataset.ready = "1";
      cleanup = () => {
        cancelAnimationFrame(raf);
        seen.disconnect();
        sizer.disconnect();
        world.destroy();
        host.remove();
      };
    });
    return () => {
      stopped = true;
      cleanup();
      turnTo.current = () => {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key stands for places
  }, [key]);

  useEffect(() => {
    if (focus) turnTo.current(focus);
  }, [focus]);

  return (
    <div
      ref={box}
      data-testid="travel-globe"
      className="relative mx-auto aspect-square w-full max-w-[22rem] overflow-visible rounded-full bg-[radial-gradient(circle_at_40%_35%,#2b4a68,#0f1b29)]"
      role="img"
      aria-label={`Globe with ${places.length} ${places.length === 1 ? "place" : "places"} you've made a trip in`}
    />
  );
}
