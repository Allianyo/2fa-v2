import { getStore } from "@/lib/storage"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// 允许访问的 vault key，逗号分隔。留空 = 不限制（首次创建账户时用）
const ALLOWED_KEYS = (process.env.ALLOWED_KEYS ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean)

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

function isAllowed(key: string): boolean {
  if (ALLOWED_KEYS.length === 0) return true
  return ALLOWED_KEYS.includes(key.toLowerCase())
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

    // 关键：非白名单 key 返回「不存在」，不返回 403。
    // 登录流程会用 50000 次迭代的旧 key 探测一次，403 会让整个登录直接失败。
    if (!isAllowed(key)) {
      return jsonResponse({ exists: false, data: null })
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
    // 写入必须白名单，这里是真正的门
    if (!isAllowed(key)) {
      return jsonResponse({ error: "Forbidden" }, 403)
    }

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

    if (!key) {
      return jsonResponse({ error: "Missing key" }, 400)
    }
    if (!isAllowed(key)) {
      return jsonResponse({ error: "Forbidden" }, 403)
    }

    const store = await getStore()
    await store.delete(key)

    return jsonResponse({ success: true })
  } catch (error) {
    console.error("数据库错误:", error)
    return jsonResponse({ error: "Internal error" }, 500)
  }
}
