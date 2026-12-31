import type { NextConfig } from "next";

// This review branch must fail closed before Vercel bundles shared environment values.
if (process.env.VERCEL_GIT_COMMIT_REF === "codex/pineapple-micro-polish" &&
    (process.env.VERCEL_ENV !== "preview" ||
     process.env.NEXT_PUBLIC_SUPABASE_URL !== "https://ovifustldjxvyslxuxgs.supabase.co" ||
     !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
  throw new Error("Pineapple micro polish requires the isolated Supabase Preview project.");
}

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;

