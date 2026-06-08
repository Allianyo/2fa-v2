// otpauth:// URI 解析（逐位移植自原 index.html，保持行为一致）

export interface ParsedOtpauth {
  name: string
  secret: string
}

export function parseOtpauthUri(uri: string): ParsedOtpauth | null {
  if (!uri || !uri.startsWith("otpauth://totp/")) {
    return null
  }
  try {
    const url = new URL(uri)
    const secret = url.searchParams.get("secret")
    if (!secret) return null

    // new URL() 解析 otpauth://totp/<label>：host 为 "totp"，pathname 为 "/<label>"，
    // 故仅需去掉开头的 "/"（slice(1)）。slice(6) 会误删 label 前 5 个字符。
    const label = decodeURIComponent(url.pathname.slice(1))
    const issuer = url.searchParams.get("issuer")
    const name = issuer || (label.includes(":") ? label.split(":")[0] : label) || "未命名"

    return { name: name.trim(), secret: secret.replace(/\s+/g, "").toUpperCase() }
  } catch {
    return null
  }
}
