// 唯一 ID 生成（逐位移植自原 index.html generateId）

export function generateId(): string {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`
}
