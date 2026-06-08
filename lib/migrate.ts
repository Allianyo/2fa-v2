// v1 → v2 迁移（逐位移植自原 index.html migrateFromV1）。
// 返回派生出的新状态，由调用方（use-vault）应用到 React 状态/ref。

import {
  CURRENT_VERSION,
  PBKDF2_ITERATIONS,
  decodeSalt,
  decrypt,
  deriveKey,
  deriveKeyHash,
  encrypt,
  generateSalt,
} from "./crypto"
import { apiDelete, apiSave } from "./api-client"
import type { CloudData, TokenKey } from "./types"

export interface MigrateResult {
  success: boolean
  error?: string
  keys?: TokenKey[]
  keyHash?: string
  salt?: string
  masterKey?: CryptoKey
}

export async function migrateFromV1(
  password: string,
  oldKeyHash: string,
  oldCloudData: CloudData,
): Promise<MigrateResult> {
  try {
    const oldKey = await deriveKey(
      password,
      decodeSalt(oldCloudData.salt as string),
      PBKDF2_ITERATIONS.V1_DERIVE_KEY,
    )
    let keys: TokenKey[]
    try {
      keys = await decrypt<TokenKey[]>(oldCloudData.data as string, oldKey)
    } catch {
      return { success: false, error: "密码错误" }
    }

    const keyHash = await deriveKeyHash(password, PBKDF2_ITERATIONS.V2)
    const salt = generateSalt()
    const masterKey = await deriveKey(password, decodeSalt(salt), PBKDF2_ITERATIONS.V2)

    const encrypted = await encrypt(keys, masterKey)
    await apiSave(keyHash, encrypted, salt, CURRENT_VERSION)
    await apiDelete(oldKeyHash)

    return { success: true, keys, keyHash, salt, masterKey }
  } catch {
    return { success: false, error: "迁移失败，请重试" }
  }
}
