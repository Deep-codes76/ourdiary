import type { NextConfig } from "next";

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  /* config options here */
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  experimental: {
    // Set by `next upgrade --agent=security` (16.4.0 -> 16.4.2). The dev
    // server and build stop on a version with a known advisory; 16.4.6 has none.
    agentUpgrade: 'security',
    optimizePackageImports: ['lucide-react', 'date-fns'],
    // The frame in the root layout (AppFrame) holds every page back until the
    // diary has loaded in the browser, so the server never renders a page's
    // content. The default dev check would then report each page as "dropped"
    // and unvalidated. Check only the pages that opt in with `instant`.
    instantInsights: {
      validationLevel: 'manual-warning',
    },
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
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
