import { describe, expect, it } from "vitest"
import { createHmac, pbkdf2Sync } from "node:crypto"
import { base32Decode } from "../base32"
import { generateTOTP } from "../totp"
import {
  PBKDF2_ITERATIONS,
  decodeSalt,
  decrypt,
  deriveKey,
  deriveKeyHash,
  encrypt,
  generateSalt,
} from "../crypto"
import { parseOtpauthUri } from "../otpauth"

// 独立 TOTP 参考实现（node:crypto），交叉验证 WebCrypto 版本
function refTOTP(secret: string, time: number): string {
  const counter = Math.floor(time / 30000)
  const buf = Buffer.alloc(8)
  let t = counter
  for (let i = 7; i >= 0; i--) {
    buf[i] = t & 0xff
    t = Math.floor(t / 256)
  }
  const key = Buffer.from(base32Decode(secret))
  const hmac = createHmac("sha1", key).update(buf).digest()
  const offset = hmac[hmac.length - 1] & 0x0f
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff)
  return (binary % 1000000).toString().padStart(6, "0")
}

describe("base32Decode", () => {
  it("RFC4648: 'MZXW6' → 'foo'", () => {
    expect(Buffer.from(base32Decode("MZXW6")).toString()).toBe("foo")
  })
  it("忽略大小写与非法字符", () => {
    expect(Buffer.from(base32Decode("mz xw6")).toString()).toBe("foo")
  })
})

describe("generateTOTP（AC-8）", () => {
  it.each([0, 59000, 1111111109000, 1234567890000])("与独立 HMAC 参考一致 time=%i", async (t) => {
    const secret = "JBSWY3DPEHPK3PXP"
    expect(await generateTOTP(secret, t)).toBe(refTOTP(secret, t))
  })

  it("RFC6238 标准向量 (SHA1, T=59s) → 287082", async () => {
    // RFC6238 测试种子 ASCII "12345678901234567890" 的 base32
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
    expect(await generateTOTP(secret, 59 * 1000)).toBe("287082")
  })
})

describe("deriveKeyHash 比特级兼容（AC-14/15：与标准 PBKDF2 一致）", () => {
  it("V2 600000 次与 node pbkdf2 一致", async () => {
    const pw = "Passw0rd"
    const ref = pbkdf2Sync(pw, "2fa-sync-v1-key-hash", PBKDF2_ITERATIONS.V2, 32, "sha256").toString(
      "hex",
    )
    expect(await deriveKeyHash(pw)).toBe(ref)
  })
  it("V1 50000 次与 node pbkdf2 一致", async () => {
    const pw = "Passw0rd"
    const ref = pbkdf2Sync(
      pw,
      "2fa-sync-v1-key-hash",
      PBKDF2_ITERATIONS.V1_KEY_HASH,
      32,
      "sha256",
    ).toString("hex")
    expect(await deriveKeyHash(pw, PBKDF2_ITERATIONS.V1_KEY_HASH)).toBe(ref)
  })
})

describe("encrypt/decrypt 往返（AC-14：同密码同 salt 跨实例可解）", () => {
  it("AES-256-GCM 自洽往返", async () => {
    const salt = generateSalt()
    const key = await deriveKey("Passw0rd", decodeSalt(salt), PBKDF2_ITERATIONS.V2)
    const data = [{ id: "1", name: "GitHub", secret: "JBSWY3DPEHPK3PXP" }]
    expect(await decrypt(await encrypt(data, key), key)).toEqual(data)
  })

  it("不同 CryptoKey 实例（模拟老数据：同密码同 salt 重新派生）可解密", async () => {
    const password = "Passw0rd"
    const salt = generateSalt()
    const k1 = await deriveKey(password, decodeSalt(salt), PBKDF2_ITERATIONS.V2)
    const data = [{ id: "x", name: "A", secret: "JBSWY3DPEHPK3PXP" }]
    const cipher = await encrypt(data, k1)
    const k2 = await deriveKey(password, decodeSalt(salt), PBKDF2_ITERATIONS.V2)
    expect(await decrypt(cipher, k2)).toEqual(data)
  })
})

describe("parseOtpauthUri", () => {
  it("解析 issuer 与 secret", () => {
    const r = parseOtpauthUri(
      "otpauth://totp/Example:alice@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Example",
    )
    expect(r?.secret).toBe("JBSWY3DPEHPK3PXP")
    expect(r?.name).toBe("Example")
  })
  it("无 issuer 参数时从 label 取名（回归：pathname 不应被多截字符）", () => {
    // 无 issuer query：name 应来自 label 前缀，而非被 slice 误删字符
    const withColon = parseOtpauthUri("otpauth://totp/GitHub:user@example.com?secret=JBSWY3DPEHPK3PXP")
    expect(withColon?.name).toBe("GitHub")
    expect(withColon?.secret).toBe("JBSWY3DPEHPK3PXP")

    const plain = parseOtpauthUri("otpauth://totp/MyLabel?secret=JBSWY3DPEHPK3PXP")
    expect(plain?.name).toBe("MyLabel")
  })
  it("拒绝非 otpauth/totp", () => {
    expect(parseOtpauthUri("https://example.com")).toBeNull()
  })
})
