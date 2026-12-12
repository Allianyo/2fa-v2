"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"

/** 启动占位：超过 8 秒仍未就绪时给出重试入口，避免永久停在「加载中...」 */
export function BootScreen() {
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 8000)
    return () => clearTimeout(t)
  }, [])

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 text-sm text-muted-foreground">
      <span>加载中...</span>
      {slow && (
        <>
          <span className="text-xs">加载时间过长，可能是网络或云端服务异常</span>
          <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>
            重新加载
          </Button>
        </>
      )}
    </div>
  )
}
