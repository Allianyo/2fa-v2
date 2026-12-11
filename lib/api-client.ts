// API 客户端（契约与原版严格一致：GET/PUT/DELETE /api/data）

import { CURRENT_VERSION } from "./crypto"
import type { CloudData } from "./types"

interface ApiGetResponse {
  exists: boolean
  data: string | null
}

/** 403 = 服务端白名单拒绝写入（实例未开放注册），用独立错误码与网络故障区分 */
export const ERR_FORBIDDEN = "FORBIDDEN"

export async function apiGet(keyHash: string): Promise<ApiGetResponse> {
  const response = await fetch(`/api/data?key=${encodeURIComponent(keyHash)}`)
  if (!response.ok) throw new Error("API Error")
  return response.json() as Promise<ApiGetResponse>
}

export async function apiSave(
  keyHash: string,
  encryptedData: string,
  salt: string,
  version: number = CURRENT_VERSION,
): Promise<{ success: boolean }> {
  const response = await fetch("/api/data", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key: keyHash, data: encryptedData, salt, version }),
  })
  if (response.status === 403) throw new Error(ERR_FORBIDDEN)
  if (!response.ok) throw new Error("API Error")
  return response.json() as Promise<{ success: boolean }>
}

export async function apiDelete(keyHash: string): Promise<{ success: boolean }> {
  const response = await fetch(`/api/data?key=${encodeURIComponent(keyHash)}`, {
    method: "DELETE",
  })
  if (response.status === 403) throw new Error(ERR_FORBIDDEN)
  if (!response.ok) throw new Error("API Error")
  return response.json() as Promise<{ success: boolean }>
}

/**
 * 读取并解析云端记录为统一形状。
 * 服务端 value 为 JSON `{encryptedData, salt, version, updatedAt}`。
 */
export async function loadKeysFromCloud(keyHash: string): Promise<CloudData> {
  const result = await apiGet(keyHash)
  if (!result.exists) {
    return { exists: false, data: null, salt: null }
  }

  let stored: { encryptedData?: unknown; salt?: unknown; updatedAt?: number }
  try {
    stored = JSON.parse(result.data as string)
  } catch (e) {
    console.error("服务器响应格式错误:", e)
    throw new Error("服务器响应格式错误")
  }

  if (!stored || typeof stored.encryptedData !== "string" || typeof stored.salt !== "string") {
    console.error("服务器响应数据不完整")
    throw new Error("服务器响应数据不完整")
  }

  return {
    exists: true,
    data: stored.encryptedData,
    salt: stored.salt,
    updatedAt: stored.updatedAt,
  }
}
