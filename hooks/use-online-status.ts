"use client"

import { useEffect, useRef, useSyncExternalStore } from "react"
import { offlineManager } from "@/lib/offline-manager"

function subscribe(callback: () => void): () => void {
  window.addEventListener("online", callback)
  window.addEventListener("offline", callback)
  return () => {
    window.removeEventListener("online", callback)
    window.removeEventListener("offline", callback)
  }
}

/**
 * 跟踪在线/离线状态（useSyncExternalStore，避免水合不匹配与 effect 内 setState），
 * 同步到 offlineManager.isOnline，并在重新联网时触发 onReconnect 回调。
 */
export function useOnlineStatus(onReconnect?: () => void): boolean {
  const isOnline = useSyncExternalStore(
    subscribe,
    () => navigator.onLine, // 客户端快照
    () => true, // 服务端快照（默认在线）
  )

  const onReconnectRef = useRef(onReconnect)
  useEffect(() => {
    onReconnectRef.current = onReconnect
  }, [onReconnect])

  // 同步外部系统（offlineManager）并在 离线→在线 时触发回调；effect 内无 setState
  const prevOnlineRef = useRef(isOnline)
  useEffect(() => {
    offlineManager.isOnline = isOnline
    if (isOnline && !prevOnlineRef.current) {
      onReconnectRef.current?.()
    }
    prevOnlineRef.current = isOnline
  }, [isOnline])

  return isOnline
}
