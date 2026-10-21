import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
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
