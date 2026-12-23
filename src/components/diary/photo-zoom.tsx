"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A photo from the book, full screen: pinch (or wheel) to zoom, drag to look around, double-tap to zoom in or out.
 * Photos are shown as they are: zooming changes the view, never the picture.
 */
export function PhotoZoom({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const [moving, setMoving] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; scale: number } | null>(null);
  const lastTap = useRef(0);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [onClose]);

  const clamp = (scale: number) => Math.min(5, Math.max(1, scale));
  const set = (scale: number, x: number, y: number) => setView(scale <= 1.01 ? { scale: 1, x: 0, y: 0 } : { scale, x, y });

  return (
    <div role="dialog" aria-modal="true" aria-label={`Photo: ${alt}`} className="fixed inset-0 z-[70] flex flex-col bg-black/95 print:hidden" data-noswipe>
      <div className="flex items-center justify-between gap-3 p-3 text-sm text-onslab">
        <span className="text-onslab/70">Pinch or double-tap to zoom</span>
        <button ref={close} type="button" onClick={onClose} className="btn min-h-10 whitespace-nowrap border-2 border-onslab/60 px-3 text-onslab">
          ✕ Close
        </button>
      </div>
      <div
        className="relative min-h-0 flex-1 touch-none select-none overflow-hidden"
        onWheel={(e) => set(clamp(view.scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15)), view.x, view.y)}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          setMoving(true);
          if (pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()];
            pinch.current = { dist: Math.hypot(a!.x - b!.x, a!.y - b!.y), scale: view.scale };
          } else {
            const now = Date.now();
            if (now - lastTap.current < 300) set(view.scale > 1 ? 1 : 2.5, 0, 0);
            lastTap.current = now;
          }
        }}
        onPointerMove={(e) => {
          const before = pointers.current.get(e.pointerId);
          if (!before) return;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointers.current.size === 2 && pinch.current) {
            const [a, b] = [...pointers.current.values()];
            set(clamp((pinch.current.scale * Math.hypot(a!.x - b!.x, a!.y - b!.y)) / pinch.current.dist), view.x, view.y);
          } else if (pointers.current.size === 1 && view.scale > 1) {
            set(view.scale, view.x + e.clientX - before.x, view.y + e.clientY - before.y);
          }
        }}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          if (pointers.current.size < 2) pinch.current = null;
          if (!pointers.current.size) setMoving(false);
        }}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          pinch.current = null;
          setMoving(false);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the book's own photo, shown unchanged */}
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="absolute inset-0 m-auto max-h-full max-w-full object-contain"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`, transition: moving ? "none" : "transform 120ms ease-out" }}
        />
      </div>
    </div>
  );
}
