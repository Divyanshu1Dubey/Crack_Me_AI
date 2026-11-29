import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// The repository root when the whole repository is checked out (local, CI, Vercel). A host that copies only
// frontend/ (a Railway service whose Root Directory is /frontend) has no parent checkout: the frontend is the root.
const parent = path.resolve(process.cwd(), "..");
const workspaceRoot = existsSync(path.join(parent, "frontend", "package.json")) ? parent : process.cwd();

const onVercel = Boolean(process.env.VERCEL);
const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://www.cracklabs.app");

type HeaderRule = { source: string; headers: { key: string; value: string }[] };

/**
 * The security headers of vercel.json (CSP, framing, HSTS ...). Vercel applies that file itself; on any other
 * host (Railway runs `next start`) Next.js sends the same headers, so vercel.json stays the one place they are
 * kept. A missing or unreadable file fails the build rather than shipping a site without them.
 */
export function securityHeaders(vercel = onVercel, file = path.join(process.cwd(), "vercel.json")): HeaderRule[] {
  if (vercel) return [];
  const config = JSON.parse(readFileSync(file, "utf8")) as { headers?: HeaderRule[] };
  return config.headers ?? [];
}

/** The bare domain to the canonical www host (Vercel does this in its domain settings; elsewhere Next.js does). */
export function canonicalHostRedirects(vercel = onVercel, site = siteUrl) {
  if (vercel || !site.hostname.startsWith("www.")) return [];
  return [{
    source: "/:path*",
    has: [{ type: "host" as const, value: site.hostname.slice("www.".length) }],
    destination: `${site.origin}/:path*`,
    permanent: true,
  }];
}

/**
 * The Android app (a Trusted Web Activity, android/README.md) proves it may open this site full screen through
 * /.well-known/assetlinks.json, served from the ANDROID_* environment variables by app/api/assetlinks/route.ts.
 */
export function wellKnownRewrites() {
  return [{ source: "/.well-known/assetlinks.json", destination: "/api/assetlinks" }];
}

const nextConfig: NextConfig = {
  // No "X-Powered-By: Next.js" response header (it tells scanners which framework to probe).
  poweredByHeader: false,
  outputFileTracingRoot: workspaceRoot,
  turbopack: {
    root: workspaceRoot,
  },
  async headers() {
    return securityHeaders();
  },
  async redirects() {
    return canonicalHostRedirects();
  },
  async rewrites() {
    return wellKnownRewrites();
  },
};

export default nextConfig;
