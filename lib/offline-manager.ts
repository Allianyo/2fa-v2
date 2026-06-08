// 离线管理器：IndexedDB 加密缓存 + 冲突检测（逐位移植自原 index.html offlineManager）
// 库名 / store / keyPath / localStorage 键 / 7 天过期 均与原版严格一致，保证离线缓存兼容。
// 注意：原 setupOnlineListener 的 UI 联动（toast/banner/同步）已上移到 React hook，
// 本模块只负责存储与冲突判定。

import type { OfflineCacheRecord } from "./types"

export const OFFLINE_CONFIG = {
  DB_NAME: "2fa-offline-db",
  DB_VERSION: 1,
  STORE_NAME: "encrypted-data",
  METADATA_KEY: "2fa_offline_metadata",
  CACHE_EXPIRY_DAYS: 7,
} as const

interface MetadataEntry {
  cachedAt: number
  expiresAt: number
}

export const offlineManager = {
  db: null as IDBDatabase | null,
  // SSR 守卫：服务端无 navigator，默认在线
  isOnline: typeof navigator !== "undefined" ? navigator.onLine : true,

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(OFFLINE_CONFIG.DB_NAME, OFFLINE_CONFIG.DB_VERSION)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        this.db = request.result
        resolve()
      }
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result
        if (!db.objectStoreNames.contains(OFFLINE_CONFIG.STORE_NAME)) {
          db.createObjectStore(OFFLINE_CONFIG.STORE_NAME, { keyPath: "keyHash" })
        }
      }
    })
  },

  async saveOfflineCache(
    keyHash: string,
    encryptedData: string,
    salt: string,
    version?: number,
    cloudUpdatedAt: number | null = null,
  ): Promise<void> {
    if (!this.db) {
      try {
        await this.init()
      } catch {
        return
      }
    }
    if (!this.db) return
    const now = Date.now()
    const cacheData: OfflineCacheRecord = {
      keyHash,
      encryptedData,
      salt,
      version: version || 2,
      updatedAt: cloudUpdatedAt || now,
      cachedAt: now,
      locallyModified: !cloudUpdatedAt,
    }
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction([OFFLINE_CONFIG.STORE_NAME], "readwrite")
      const store = tx.objectStore(OFFLINE_CONFIG.STORE_NAME)
      const request = store.put(cacheData)
      request.onsuccess = () => {
        this.updateMetadata(keyHash, Date.now())
        resolve()
      }
      request.onerror = () => reject(request.error)
    })
  },

  async getOfflineCache(keyHash: string): Promise<OfflineCacheRecord | null> {
    if (!this.db) {
      try {
        await this.init()
      } catch {
        return null
      }
    }
    if (!this.db) return null
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction([OFFLINE_CONFIG.STORE_NAME], "readonly")
      const store = tx.objectStore(OFFLINE_CONFIG.STORE_NAME)
      const request = store.get(keyHash)
      request.onsuccess = () => {
        const data = request.result as OfflineCacheRecord | undefined
        if (!data) {
          resolve(null)
          return
        }
        const age = Date.now() - data.cachedAt
        const maxAge = OFFLINE_CONFIG.CACHE_EXPIRY_DAYS * 24 * 60 * 60 * 1000
        if (age > maxAge) {
          void this.deleteOfflineCache(keyHash)
          resolve(null)
        } else {
          resolve(data)
        }
      }
      request.onerror = () => reject(request.error)
    })
  },

  async deleteOfflineCache(keyHash: string): Promise<void> {
    if (!this.db) {
      try {
        await this.init()
      } catch {
        return
      }
    }
    if (!this.db) return
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction([OFFLINE_CONFIG.STORE_NAME], "readwrite")
      const store = tx.objectStore(OFFLINE_CONFIG.STORE_NAME)
      const request = store.delete(keyHash)
      request.onsuccess = () => {
        this.deleteMetadata(keyHash)
        resolve()
      }
      request.onerror = () => reject(request.error)
    })
  },

  updateMetadata(keyHash: string, timestamp: number): void {
    const metadata = this.getAllMetadata()
    metadata[keyHash] = {
      cachedAt: timestamp,
      expiresAt: timestamp + OFFLINE_CONFIG.CACHE_EXPIRY_DAYS * 24 * 60 * 60 * 1000,
    }
    localStorage.setItem(OFFLINE_CONFIG.METADATA_KEY, JSON.stringify(metadata))
  },

  getAllMetadata(): Record<string, MetadataEntry> {
    const data = localStorage.getItem(OFFLINE_CONFIG.METADATA_KEY)
    return data ? (JSON.parse(data) as Record<string, MetadataEntry>) : {}
  },

  deleteMetadata(keyHash: string): void {
    const metadata = this.getAllMetadata()
    delete metadata[keyHash]
    localStorage.setItem(OFFLINE_CONFIG.METADATA_KEY, JSON.stringify(metadata))
  },

  /** 仅当本地数据离线修改过且与云端时间差 >5s 才视为冲突 */
  detectConflict(localData: OfflineCacheRecord | null, cloudUpdatedAt: number): boolean {
    if (!localData) return false
    if (!localData.locallyModified) return false
    const localTime = localData.updatedAt || 0
    return Math.abs(localTime - cloudUpdatedAt) > 5000
  },
}
