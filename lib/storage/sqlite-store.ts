// Node/Docker SQLite 存储适配（better-sqlite3）。
// 表结构 data_store(key,value,updated_at) 与原 src/server.js 严格一致，复用同一 SQLite 卷。
//
// 【MUST-A 关键隔离】better-sqlite3 用「变量 specifier + webpackIgnore/turbopackIgnore 注释」动态加载，
// 使其对打包器完全不可见 → 不会被 OpenNext 二次打包拉进 Cloudflare 产物；运行时由 Node 解析。
// 本文件只允许被 getStore() 内的动态 import 触达。

import type { DataStore } from "./index"

let cached: DataStore | null = null

export async function getSqliteStore(): Promise<DataStore> {
  if (cached) return cached

  const sqliteSpecifier = "better-sqlite3"
  // better-sqlite3 为 CJS（export =）；Node ESM interop 下构造器在 .default 上，
  // 而 `typeof import(...)` 类型本身即构造器，故显式包一层 { default }。
  const mod = (await import(
    /* webpackIgnore: true */
    /* turbopackIgnore: true */
    sqliteSpecifier
  )) as unknown as { default: typeof import("better-sqlite3") }
  const Database = mod.default

  const fs = await import("node:fs")
  const path = await import("node:path")

  const DB_PATH = process.env.DB_PATH || "./data/2fa.db"
  const dataDir = path.dirname(DB_PATH)
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true })
  }

  const db = new Database(DB_PATH)
  db.pragma("journal_mode = WAL")
  db.exec(`
    CREATE TABLE IF NOT EXISTS data_store (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `)

  cached = {
    async get(key: string) {
      const row = db.prepare("SELECT value FROM data_store WHERE key = ?").get(key) as
        | { value: string }
        | undefined
      return row ? row.value : null
    },
    async put(key: string, value: string) {
      db.prepare(
        `INSERT INTO data_store (key, value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      ).run(key, value, Date.now())
    },
    async delete(key: string) {
      db.prepare("DELETE FROM data_store WHERE key = ?").run(key)
    },
  }
  return cached
}
