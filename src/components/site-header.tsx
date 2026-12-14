"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MiniGlobe } from "@/components/mini-globe";
import { announceAuthChange, backend } from "@/lib/backend";
import { useSession } from "@/lib/use-session";

export function SiteHeader() {
  const session = useSession();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  // Close the phone menu on a link tap, Escape, or a tap outside it.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => !menu.current?.contains(e.target as Node) && setOpen(false);
    addEventListener("keydown", onKey);
    addEventListener("pointerdown", onDown);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  async function signOut() {
    setOpen(false);
    await backend().auth.signOut();
    announceAuthChange();
    router.push("/");
  }

  const signedIn = session.status === "signed-in";
  const links: { href: string; label: string }[] = [
    { href: "/demo", label: "Demo" },
    ...(signedIn ? [{ href: "/trips", label: "My trips" }] : []),
  ];
  const here = (href: string) => (path === href || path.startsWith(href + "/") ? "page" : undefined);

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper/90 backdrop-blur-md print:hidden">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-5">
        <Link href="/" aria-label="Wanderslate home" className="flex items-center gap-2.5 no-underline">
          <MiniGlobe />
          <span className="title text-[1.6rem] tracking-wide">Wanderslate</span>
        </Link>

        <nav aria-label="Main" className="flex items-center gap-2 sm:gap-6">
          <ul className="hidden items-center gap-6 text-sm sm:flex">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} aria-current={here(l.href)} className="nav-link">
                  {l.label}
                </Link>
              </li>
            ))}
            {session.status === "signed-out" && (
              <li>
                <Link href="/signin" aria-current={here("/signin")} className="nav-link">
                  Sign in
                </Link>
              </li>
            )}
            {signedIn && (
              <li>
                <button type="button" onClick={signOut} className="nav-link">
                  Sign out
                </button>
              </li>
            )}
          </ul>
          <Link href="/trips/new" className="btn-primary hidden min-h-10 whitespace-nowrap px-4 text-sm sm:inline-flex">
            Start a trip
          </Link>

          <div ref={menu} className="relative sm:hidden">
            <button
              type="button"
              aria-expanded={open}
              aria-controls="phone-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((o) => !o)}
              className="grid size-11 place-items-center rounded-md border-2 border-ink/80"
            >
              <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
                {open ? (
                  <path d="M5 5 15 15M15 5 5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                ) : (
                  <path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                )}
              </svg>
            </button>
            {open && (
              <ul
                id="phone-menu"
                className="absolute right-0 top-[calc(100%+0.5rem)] w-56 overflow-hidden rounded-md border border-ink/15 bg-paper py-1 shadow-[0_18px_30px_-12px_rgba(29,43,58,0.35)]"
              >
                <li className="px-3 pt-2 pb-1">
                  <Link href="/trips/new" className="btn-primary w-full" onClick={() => setOpen(false)}>
                    Start a trip
                  </Link>
                </li>
                {[{ href: "/", label: "Home" }, ...links].map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} aria-current={here(l.href)} className="menu-item" onClick={() => setOpen(false)}>
                      {l.label}
                    </Link>
                  </li>
                ))}
                <li className="mt-1 border-t border-ink/10 pt-1">
                  {signedIn ? (
                    <button type="button" onClick={signOut} className="menu-item w-full text-left">
                      Sign out
                    </button>
                  ) : (
                    <Link href="/signin" className="menu-item" onClick={() => setOpen(false)}>
                      Sign in
                    </Link>
                  )}
                </li>
              </ul>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
