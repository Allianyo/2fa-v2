// 加密 blob 键值存储 API（取代原 Express src/server.js 与 Cloudflare worker.js）。
// 契约与原版严格一致：GET/PUT/DELETE /api/data；服务端只存密文，零业务逻辑（零知识）。

import { getStore } from "@/lib/storage"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  })
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { headers: corsHeaders })
}

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url)
    const key = url.searchParams.get("key")

    if (!key || key.length < 32) {
      return jsonResponse({ error: "Invalid key" }, 400)
    }

    const store = await getStore()
    const value = await store.get(key)

    if (value === null) {
      return jsonResponse({ exists: false, data: null })
    }
    return jsonResponse({ exists: true, data: value })
  } catch (error) {
    console.error("数据库错误:", error)
    return jsonResponse({ error: "Internal error" }, 500)
  }
}

export async function PUT(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as {
      key?: string
      data?: string
      salt?: string
      version?: number
    }
    const { key, data, salt, version } = body

    if (!key || key.length < 32) {
      return jsonResponse({ error: "Invalid key" }, 400)
    }
    if (!data) {
      return jsonResponse({ error: "Missing data" }, 400)
    }

    // 服务端始终用自身 Date.now() 覆盖 updatedAt（与原 server.js/worker.js 一致）
    const stored = JSON.stringify({
      encryptedData: data,
      salt,
      version: version || 1,
      updatedAt: Date.now(),
    })

    const store = await getStore()
    await store.put(key, stored)

    return jsonResponse({ success: true })
  } catch (error) {
    console.error("数据库错误:", error)
    return jsonResponse({ error: "Internal error" }, 500)
  }
}

export async function DELETE(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url)
    const key = url.searchParams.get("key")

    // 与原版一致：DELETE 仅校验 key 是否存在，不校验长度
    if (!key) {
      return jsonResponse({ error: "Missing key" }, 400)
    }

    const store = await getStore()
    await store.delete(key)
    return jsonResponse({ success: true })
  } catch (error) {
    console.error("数据库错误:", error)
    return jsonResponse({ error: "Internal error" }, 500)
  }
}
