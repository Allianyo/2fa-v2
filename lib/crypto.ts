// 加密 / 密钥派生（WebCrypto；逐位移植自原 index.html，比特级兼容线上数据）
//
// 关键不变量（任何改动都会导致老用户数据无法解密）：
// - deriveKeyHash 使用固定 salt 字符串 '2fa-sync-v1-key-hash'，默认 V2=600000 次迭代
// - deriveKey 使用每账户随机 16 字节 salt
// - encrypt 为 AES-256-GCM，12 字节随机 IV 前置后整体 base64
// - encrypt 非确定性（随机 IV），兼容性测试断言方向为 decrypt 成功 + deriveKeyHash 确定性

export const PBKDF2_ITERATIONS = {
  V1_KEY_HASH: 50000,
  V1_DERIVE_KEY: 100000,
  V2: 600000,
} as const

export const CURRENT_VERSION = 2

/** Uint8Array → base64（分块拼接，避免大缓冲区 String.fromCharCode(...) 触发栈溢出） */
function bytesToBase64(bytes: Uint8Array): string {
  let binary = ""
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(binary)
}

/** base64 → Uint8Array */
function base64ToBytes(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

/** 由密码派生账户主键（云端/缓存 key）；固定 salt，输出小写 hex */
export async function deriveKeyHash(
  password: string,
  iterations: number = PBKDF2_ITERATIONS.V2,
): Promise<string> {
  const enc = new TextEncoder()
  const fixedSalt = enc.encode("2fa-sync-v1-key-hash")

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password) as BufferSource,
    "PBKDF2",
    false,
    ["deriveBits"],
  )

  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: fixedSalt as BufferSource, iterations, hash: "SHA-256" },
    keyMaterial,
    256,
  )

  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

/** 由密码 + salt 派生 AES-256-GCM 主密钥 */
export async function deriveKey(
  password: string,
  salt: Uint8Array,
  iterations: number = PBKDF2_ITERATIONS.V2,
): Promise<CryptoKey> {
  const enc = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password) as BufferSource,
    "PBKDF2",
    false,
    ["deriveKey"],
  )
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  )
}

/** AES-256-GCM 加密：12 字节随机 IV 前置 + 整体 base64 */
export async function encrypt(data: unknown, key: CryptoKey): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const enc = new TextEncoder()
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    enc.encode(JSON.stringify(data)) as BufferSource,
  )
  const combined = new Uint8Array(iv.length + encrypted.byteLength)
  combined.set(iv)
  combined.set(new Uint8Array(encrypted), iv.length)
  return bytesToBase64(combined)
}

/** AES-256-GCM 解密 */
export async function decrypt<T = unknown>(encryptedData: string, key: CryptoKey): Promise<T> {
  const combined = base64ToBytes(encryptedData)
  const iv = combined.slice(0, 12)
  const data = combined.slice(12)
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    data as BufferSource,
  )
  return JSON.parse(new TextDecoder().decode(decrypted)) as T
}

/** 生成随机 16 字节 salt（base64） */
export function generateSalt(): string {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return bytesToBase64(salt)
}

/** base64 salt → 字节 */
export function decodeSalt(saltStr: string): Uint8Array {
  return base64ToBytes(saltStr)
}

/** 导出 AES key 为 base64（会话存储用） */
export async function exportKey(key: CryptoKey): Promise<string> {
  const exported = await crypto.subtle.exportKey("raw", key)
  return bytesToBase64(new Uint8Array(exported))
}

/** 从 base64 导入 AES key */
export async function importKey(keyStr: string): Promise<CryptoKey> {
  const keyData = base64ToBytes(keyStr)
  return crypto.subtle.importKey(
    "raw",
    keyData as BufferSource,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  )
}
