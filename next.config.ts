import type { NextConfig } from "next";

// Security headers (Amplify Gen 3 has no headers setting, so they live here).
// The browser talks to only two outside places: the Amplify backend (sign-in) and the S3 photo bucket
// (presigned uploads/views and AI art). Map links are plain navigation, so they need no entry.
const backendOrigin = (() => {
  try {
    return new URL(process.env.AMPLIFY_BACKEND_URL ?? "").origin;
  } catch {
    return "";
  }
})();
const s3 = "https://*.s3.ap-south-1.amazonaws.com https://s3.ap-south-1.amazonaws.com";
const dev = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'",
  // Next.js inlines its boot scripts; nonces would make every page dynamic. Dev also needs eval (React refresh).
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${s3}`,
  "font-src 'self'",
  `connect-src 'self' ${backendOrigin} ${s3}${dev ? " ws:" : ""}`.trim(),
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");
const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "X-Content-Type-Options", value: "nosniff" },
];

const nextConfig: NextConfig = {
  // The backend URL and publishable key are safe for browser code (RLS protects the data).
  // Amplify sets both at build time and for `aws amplifygen3 local run`.
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The offline helper must update as soon as a new version ships.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
  // Old /diaries links (shared before the rename to trips) keep working.
  async redirects() {
    return [
      { source: "/diaries", destination: "/trips", permanent: true },
      { source: "/diaries/:path*", destination: "/trips/:path*", permanent: true },
      // Sign-in was removed (guest passes); old links land on My trips.
      { source: "/signin", destination: "/trips", permanent: false },
    ];
  },
  // Amplify's Next.js adapter (1.1.1) answers every request for a static page with its HTML, even when the router only
  // asks for the page's data (the "rsc" header). The router then reloads the whole page on every tap. These rules run
  // before the static files and send just those requests to the server. Normal visits still get the static page.
  async rewrites() {
    const pages = ["/", "/demo", "/account", "/privacy", "/trips", "/trips/new"];
    return {
      beforeFiles: pages.map((page) => ({ source: page, has: [{ type: "header" as const, key: "rsc", value: "1" }], destination: page })),
      afterFiles: [],
      fallback: [],
    };
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
