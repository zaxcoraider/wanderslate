"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useCurrentTrip } from "@/lib/current-trip";

/** Screens that need the whole phone: shooting, reading a storybook, a shared book. */
export function fullScreen(path: string) {
  return (
    /^\/trips\/[^/]+\/(shoot|view)(\/|$)/.test(path) || path.startsWith("/d/")
  );
}

const icon = (d: ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    width="22"
    height="22"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {d}
  </svg>
);
const ICONS = {
  home: icon(
    <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  ),
  demo: icon(
    <>
      <path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5C9.5 18 6.5 18 4 19z" />
      <path d="M12 6v13.5" />
    </>,
  ),
  trips: icon(
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M4 9h16M9 4v5M15 4v5" />
    </>,
  ),
  trip: icon(
    <>
      <path d="M4 7h16v12H4z" />
      <path d="M4 7l3-4h10l3 4M9 3l-2 4M15 3l-2 4" />
    </>,
  ),
};

/** Phones only: the main places in thumb reach, with Start in the middle and your current trip on the right. */
export function BottomNav() {
  const path = usePathname();
  const current = useCurrentTrip();
  const hidden = fullScreen(path);

  // Tell the page (and the offline strip) how much room the bar takes.
  useEffect(() => {
    document.documentElement.classList.toggle("has-bottom-nav", !hidden);
    return () => document.documentElement.classList.remove("has-bottom-nav");
  }, [hidden]);
  if (hidden) return null;

  const tripHref = current ? `/trips/${current.id}` : null;
  const items: {
    href: string;
    label: string;
    icon: ReactNode;
    active: boolean;
  }[] = [
    { href: "/", label: "Home", icon: ICONS.home, active: path === "/" },
    {
      href: "/demo",
      label: "Demo",
      icon: ICONS.demo,
      active: path === "/demo",
    },
    {
      href: "/trips",
      label: "My trips",
      icon: ICONS.trips,
      active: path === "/trips",
    },
  ];
  if (tripHref)
    items.push({
      href: tripHref,
      label: "This trip",
      icon: ICONS.trip,
      active: path === tripHref || path.startsWith(tripHref + "/"),
    });

  const link = (it: (typeof items)[number]) => (
    <li key={it.href} className="flex-1">
      <Link
        href={it.href}
        aria-current={it.active ? "page" : undefined}
        title={it.label === "This trip" ? current?.title : undefined}
        className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.7rem] no-underline text-slate aria-[current=page]:font-bold aria-[current=page]:text-ink"
      >
        {it.icon}
        {it.label}
      </Link>
    </li>
  );

  return (
    <nav
      aria-label="Quick"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/15 bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden print:hidden"
    >
      <ul className="mx-auto flex max-w-md items-end px-2">
        {items.slice(0, 2).map(link)}
        <li className="flex-1">
          <Link
            href="/trips/new"
            aria-current={path === "/trips/new" ? "page" : undefined}
            className="mx-auto -mt-5 mb-1 flex size-14 flex-col items-center justify-center rounded-full border-2 border-ink bg-tape text-[0.7rem] font-bold text-ink no-underline shadow-[0_8px_16px_-8px_rgba(29,43,58,0.6)]"
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
              <path
                d="M12 5v14M5 12h14"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
            Start
          </Link>
        </li>
        {items.slice(2).map(link)}
      </ul>
    </nav>
  );
}
