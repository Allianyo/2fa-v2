import type { NextConfig } from "next"

// 仅在 Docker 构建时启用 standalone 输出（next build 前设 BUILD_TARGET=docker）；
// Cloudflare 走 @opennextjs/cloudflare 自有构建，不能带 standalone，故条件化以避免冲突。
const isDockerBuild = process.env.BUILD_TARGET === "docker"

const nextConfig: NextConfig = {
  // Docker 部署需要 standalone 最小化产物；CF 构建时保持默认（undefined）
  output: isDockerBuild ? "standalone" : undefined,

  // 【MUST-A 隔离】better-sqlite3 仅在 Docker 构建声明为外部包并 trace 进 standalone；
  // CF 构建不声明——否则 OpenNext 会把整个包（含原生 .node）拷进 worker 产物。
  // CF 端靠 sqlite-store 的 turbopackIgnore 动态 import 隔离，运行时永不触达（走 KV 分支）。
  ...(isDockerBuild
    ? {
        serverExternalPackages: ["better-sqlite3"],
        outputFileTracingIncludes: {
          "/api/data": ["./node_modules/better-sqlite3/**/*"],
        },
      }
    : {}),

  async headers() {
    return [
      {
        // Service Worker 自身禁止缓存，保证每次发版拿到最新 sw.js
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ]
  },
}

export default nextConfig

// 本地 `next dev` 时注入 Cloudflare 绑定（仅开发环境，动态 import 避免影响 Docker 生产构建）
if (process.env.NODE_ENV === "development") {
  void import("@opennextjs/cloudflare").then(({ initOpenNextCloudflareForDev }) =>
    initOpenNextCloudflareForDev(),
  )
}
