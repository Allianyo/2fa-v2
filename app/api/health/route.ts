// 健康检查（对齐原 src/server.js 的 /health，供 Docker HEALTHCHECK）

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(): Promise<Response> {
  return Response.json({ status: "ok", timestamp: Date.now() })
}
