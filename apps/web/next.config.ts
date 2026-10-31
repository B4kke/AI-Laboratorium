import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Dev clients may be opened through localhost, loopback, or this workspace's
  // LAN hostname. Next blocks dev-only resources from other origins by default.
  allowedDevOrigins: ["localhost", "127.0.0.1", "10.0.0.14"],
  output: "standalone",
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: [
    "@ai-lab/agents",
    "@ai-lab/arena",
    "@ai-lab/benchmark",
    "@ai-lab/db",
    "@ai-lab/domain",
    "@ai-lab/evaluation",
    "@ai-lab/events",
    "@ai-lab/evolution",
    "@ai-lab/providers",
    "@ai-lab/reports",
  ],
  async headers() {
    return [
      {
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
        source: "/(.*)",
      },
    ];
  },
};

export default nextConfig;
