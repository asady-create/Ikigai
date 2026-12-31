import { spawnSync } from "node:child_process";
import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const revision =
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout.trim() ||
  crypto.randomUUID();

const OFFLINE_ROUTES = [
  "/",
  "/daily",
  "/growth",
  "/map",
  "/skills",
  "/insights",
  "/reflect",
  "/timeline",
  "/notes",
  "/canvas",
  "/reflections",
  "/offline",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-192-maskable.png",
  "/icons/icon-512-maskable.png",
  "/icons/apple-touch-icon.png",
] as const;

// Webpack plugin — used by `next build` / `next start`. Disabled during
// `next dev --turbopack` so local HMR is not wrapped by a service worker.
const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  cacheOnNavigation: true,
  reloadOnOnline: false,
  additionalPrecacheEntries: OFFLINE_ROUTES.map((url) => ({ url, revision })),
});

const nextConfig: NextConfig = {};

export default withSerwist(nextConfig);
