"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AccountButton } from "@/components/account-button";
import { FilmOff } from "@/components/film-off";
import { fullScreen } from "@/components/bottom-nav";
import { MiniGlobe } from "@/components/mini-globe";
import { useCurrentTrip } from "@/lib/current-trip";

export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  // Close the phone menu on a link tap, Escape, or a tap outside it.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) =>
      !menu.current?.contains(e.target as Node) && setOpen(false);
    addEventListener("keydown", onKey);
    addEventListener("pointerdown", onDown);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const current = useCurrentTrip();
  const links = [
    { href: "/demo", label: "Demo" },
    { href: "/trips", label: "My trips" },
    ...(current ? [{ href: `/trips/${current.id}`, label: "This trip" }] : []),
  ];
  // On phones the bottom bar carries the links; the menu button only shows where that bar is hidden.
  const phoneMenu = fullScreen(path);
  const under = (href: string) => path === href || (path !== "/trips/new" && path.startsWith(href + "/"));
  // Only the closest link is "here": on the current trip that is This trip, not My trips as well.
  const here = (href: string) => (under(href) && !links.some((l) => l.href.length > href.length && under(l.href)) ? "page" : undefined);

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper/90 backdrop-blur-md print:hidden">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-5">
        <Link
          href="/"
          aria-label="Wanderslate home"
          className="flex items-center gap-2.5 no-underline"
        >
          <MiniGlobe />
          <span className="title brand text-[1.6rem] tracking-wide">Wanderslate</span>
        </Link>

        <nav aria-label="Main" className="flex items-center gap-2 sm:gap-6">
          <ul className="hidden items-center gap-6 text-sm sm:flex">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={here(l.href)}
                  className="nav-link"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/trips/new"
            className="btn-primary hidden min-h-10 whitespace-nowrap px-4 text-sm sm:inline-flex"
          >
            Start a trip
          </Link>
          <FilmOff />
          {/* Phones: top right, except on full-screen pages, where the menu has it. */}
          <AccountButton current={path === "/account"} className={phoneMenu ? "hidden sm:inline-flex" : "inline-flex"} />

          <div
            ref={menu}
            className={`relative sm:hidden ${phoneMenu ? "" : "hidden"}`}
          >
            <button
              type="button"
              aria-expanded={open}
              aria-controls="phone-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((o) => !o)}
              className="grid size-11 place-items-center rounded-md border-2 border-ink/80"
            >
              <svg
                viewBox="0 0 20 20"
                width="20"
                height="20"
                aria-hidden="true"
              >
                {open ? (
                  <path
                    d="M5 5 15 15M15 5 5 15"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                ) : (
                  <path
                    d="M3 6h14M3 10h14M3 14h14"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                )}
              </svg>
            </button>
            {open && (
              <ul
                id="phone-menu"
                className="absolute right-0 top-[calc(100%+0.5rem)] w-56 overflow-hidden rounded-md border border-ink/15 bg-paper py-1 shadow-[0_18px_30px_-12px_rgba(29,43,58,0.35)]"
              >
                <li className="px-3 pt-2 pb-1">
                  <Link
                    href="/trips/new"
                    className="btn-primary w-full"
                    onClick={() => setOpen(false)}
                  >
                    Start a trip
                  </Link>
                </li>
                {[{ href: "/", label: "Home" }, ...links, { href: "/account", label: "Account" }].map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      aria-current={here(l.href)}
                      className="menu-item"
                      onClick={() => setOpen(false)}
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
