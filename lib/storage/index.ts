// 双运行时存储适配层。
// 【MUST-A 关键隔离】getStore() 对两个后端都用动态 import()，禁止任何静态 import sqlite-store，
// 否则 OpenNext 对 worker 的二次打包会把 better-sqlite3（原生模块）静态拉进 .open-next/worker.js。
// 运行时选择：先试 Cloudflare KV，取不到再回退 Node SQLite。

/** 后端无关的极简键值存储接口（value 为加密 blob 的 JSON 字符串） */
export interface DataStore {
  get(key: string): Promise<string | null>
  put(key: string, value: string): Promise<void>
  delete(key: string): Promise<void>
}

export async function getStore(): Promise<DataStore> {
  // 先试 Cloudflare：能取到 DATA_KV 绑定即用 KV 分支
  try {
    const { getKvStore } = await import("./kv-store")
    const kv = await getKvStore()
    if (kv) return kv
  } catch {
    // 非 Cloudflare 运行时（如 Docker/Node），落到 SQLite
  }
  // 仅此处动态可达 sqlite-store；其内部对 better-sqlite3 的引用对打包器不可见
  const { getSqliteStore } = await import("./sqlite-store")
  return getSqliteStore()
}
