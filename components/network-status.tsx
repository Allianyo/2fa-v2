"use client"

import { cn } from "@/lib/utils"

/** 右下角在线/离线状态指示器 */
export function NetworkStatus({ isOnline }: { isOnline: boolean }) {
  return (
    <div
      className={cn(
        "fixed right-4 bottom-4 z-50 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium shadow-md backdrop-blur",
        "bg-background/80",
      )}
    >
      <span
        className={cn(
          "size-2 rounded-full",
          isOnline ? "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.6)]" : "bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.6)]",
        )}
      />
      <span className={isOnline ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}>
        {isOnline ? "在线" : "离线"}
      </span>
    </div>
  )
}
