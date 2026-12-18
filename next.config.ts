import type { NextConfig } from "next"

const runtimeFiles = [
  "./registry.json",
  "./lib/props.json",
  "./components/demos/**/*",
  "./registry/**/*",
  "./assets/og/**/*",
  "./CHANGELOG.md",
  "./LICENSE",
  "./package.json",
  "./.nvmrc",
  "./.github/workflows/ci.yml",
]

const nextConfig: NextConfig = {
  // Lets several dev servers run side by side (NEXT_DIST_DIR=.next-a npx next dev -p 3101).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  output: "standalone",
  outputFileTracingIncludes: {
    "/": runtimeFiles,
    "/**": runtimeFiles,
  },
  async rewrites() {
    return [
      {
        source: "/components/:name.md",
        destination: "/api/components/:name",
      },
    ]
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ]
  },
}

export default nextConfig
