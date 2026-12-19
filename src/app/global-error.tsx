"use client";

import "./globals.css";

// Last-resort crash screen, used only if the root layout itself fails.
// It replaces the whole page, so it brings its own <html> and <body>.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center p-6 text-center">
        <div className="max-w-sm space-y-4">
          <h1 className="text-2xl font-bold">Cut! Wanderslate hit a problem.</h1>
          <p className="text-sm">Your trips are saved. Try again in a moment.</p>
          <button type="button" onClick={reset} className="btn-primary">
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
