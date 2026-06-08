// Cloudflare KV 存储适配。
// 经 @opennextjs/cloudflare 的 getCloudflareContext 取得 DATA_KV 绑定。
// Node runtime / Route Handler 须用 async 模式（核验自 OpenNext context 要求）。
// 在非 Cloudflare 运行时（如 Docker），import 或取绑定会失败 → 返回 null，让 getStore() 回退 SQLite。

import type { DataStore } from "./index"

interface KVLike {
  get(key: string): Promise<string | null>
  put(key: string, value: string): Promise<void>
  delete(key: string): Promise<void>
}

export async function getKvStore(): Promise<DataStore | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare")
    const { env } = await getCloudflareContext({ async: true })
    const kv = (env as Record<string, unknown>).DATA_KV as KVLike | undefined
    if (!kv) return null
    return {
      async get(key: string) {
        return (await kv.get(key)) ?? null
      },
      async put(key: string, value: string) {
        await kv.put(key, value)
      },
      async delete(key: string) {
        await kv.delete(key)
      },
    }
  } catch {
    return null
  }
}
