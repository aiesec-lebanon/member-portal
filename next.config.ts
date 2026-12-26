import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Next.js and the theme script need inline scripts and styles (no nonces, to keep pages cacheable)
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  // The apply page shows the application form from AIESEC Forms.
  "frame-src https://forms.aieseclb.org",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig: NextConfig = {
  // The e2e stack builds into its own folder so it can run beside `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // Photos and screenshots stay sharp; every image uses this one quality.
  images: { qualities: [85] },
  // Bug reports carry a screenshot of up to 2 MB, plus the form around it.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // Badge posts are drawn in Lato, read from disk at run time.
  outputFileTracingIncludes: { "/app/profile/badges/\\[key\\]/image": ["./assets/fonts/*.ttf"] },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
