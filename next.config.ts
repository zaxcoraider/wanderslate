import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The backend URL and publishable key are safe for browser code (RLS protects the data).
  // Amplify sets both at build time and for `aws amplifygen3 local run`.
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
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
