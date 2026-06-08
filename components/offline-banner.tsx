"use client"

import { WifiOff } from "lucide-react"

/** 顶部离线状态横幅：离线或有自定义离线提示时显示 */
export function OfflineBanner({
  isOnline,
  message,
}: {
  isOnline: boolean
  message: string | null
}) {
  const show = !isOnline || !!message
  if (!show) return null
  return (
    <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-2 text-sm font-medium text-white shadow">
      <WifiOff className="size-4 shrink-0" />
      <span>{message || "离线模式"}</span>
    </div>
  )
}
