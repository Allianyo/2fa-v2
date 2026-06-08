// Base32 解码（逐位移植自原 index.html，保持比特级一致）

const BASE32_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"

export function base32Decode(str: string): Uint8Array {
  str = str.toUpperCase().replace(/[^A-Z2-7]/g, "")
  const bits: number[] = []
  for (const char of str) {
    const val = BASE32_CHARS.indexOf(char)
    if (val === -1) continue
    bits.push(...val.toString(2).padStart(5, "0").split("").map(Number))
  }
  const bytes: number[] = []
  // 仅取完整 8 位组，尾部不足 8 位的丢弃（与原版一致）
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8).join(""), 2))
  }
  return new Uint8Array(bytes)
}
