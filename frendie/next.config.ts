import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Deploy the traced runtime with public/ and .next/static in the web image.
  output: "standalone",
  poweredByHeader: false,
  // Basic hardening that does not depend on the reverse proxy in front of the app.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
      ],
    }];
  },
  cacheComponents: true,
  // Dev-server ook bereikbaar via het lokale netwerk (bv. testen op je telefoon via 192.168.x.x).
  // Zonder dit blokkeert Next de JavaScript-bestanden en werken formulieren niet.
  allowedDevOrigins: ["localhost", "127.0.0.1", "192.168.*.*", "10.*.*.*", "172.16.*.*", "*.local"],
  partialPrefetching: true,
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
