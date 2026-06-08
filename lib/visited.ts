// 设备访问标志（localStorage，纯 UX 用途，不涉及任何密钥或敏感数据）
// 用于区分"新设备首次访问"与"回访"，决定默认展示落地页还是解锁页

const RETURNING_KEY = "2fa_returning"

// 此设备是否曾成功创建或登录过账户
export function getReturning(): boolean {
  if (typeof window === "undefined") return false
  try {
    return localStorage.getItem(RETURNING_KEY) === "1"
  } catch {
    return false
  }
}

// 标记此设备已完成过一次创建/登录
export function markReturning(): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(RETURNING_KEY, "1")
  } catch {
    // localStorage 不可用时静默忽略（隐私模式等）
  }
}
