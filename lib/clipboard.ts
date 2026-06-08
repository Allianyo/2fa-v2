// 复制到剪贴板（含 execCommand 降级，逐位移植自原 copyCode）

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch (err) {
    console.error("Clipboard API 失败:", err)
    const textarea = document.createElement("textarea")
    textarea.value = text
    textarea.style.position = "fixed"
    textarea.style.opacity = "0"
    textarea.style.pointerEvents = "none"
    document.body.appendChild(textarea)
    textarea.select()
    try {
      const ok = document.execCommand("copy")
      document.body.removeChild(textarea)
      return ok
    } catch {
      document.body.removeChild(textarea)
      return false
    }
  }
}
