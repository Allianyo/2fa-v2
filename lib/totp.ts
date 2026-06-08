// TOTP 生成（HMAC-SHA1，30s 周期，6 位；逐位移植自原 index.html）

import { base32Decode } from "./base32"

export async function generateTOTP(secret: string, time: number = Date.now()): Promise<string> {
  const counter = Math.floor(time / 30000)
  // 8 字节大端 counter
  const counterBytes = new Uint8Array(8)
  let temp = counter
  for (let i = 7; i >= 0; i--) {
    counterBytes[i] = temp & 0xff
    temp = Math.floor(temp / 256)
  }

  const keyData = base32Decode(secret)
  const key = await crypto.subtle.importKey(
    "raw",
    keyData as BufferSource,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  )

  const signature = await crypto.subtle.sign("HMAC", key, counterBytes as BufferSource)
  const hash = new Uint8Array(signature)

  // 动态截断
  const offset = hash[hash.length - 1] & 0x0f
  const binary =
    ((hash[offset] & 0x7f) << 24) |
    ((hash[offset + 1] & 0xff) << 16) |
    ((hash[offset + 2] & 0xff) << 8) |
    (hash[offset + 3] & 0xff)

  return (binary % 1000000).toString().padStart(6, "0")
}
