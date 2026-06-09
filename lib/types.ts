// 共享领域类型

/** 单个 2FA 条目（解密后明文，仅存在于内存） */
export interface TokenKey {
  id: string
  name: string
  secret: string
  /** 可选备注：记录该密钥绑定的账号/邮箱/用途等。旧数据可能缺失，故为可选 */
  remark?: string
}

/** 云端读取结果 */
export interface CloudData {
  exists: boolean
  data: string | null // encryptedData
  salt: string | null
  updatedAt?: number
}

/** IndexedDB 离线缓存记录（形状与原版严格一致） */
export interface OfflineCacheRecord {
  keyHash: string
  encryptedData: string
  salt: string
  version: number
  updatedAt: number
  cachedAt: number
  locallyModified: boolean
}
