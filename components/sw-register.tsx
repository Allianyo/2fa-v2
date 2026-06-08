"use client"

import { useEffect } from "react"
import { toast } from "sonner"

/** 注册 Service Worker（离线缓存）。对应原 index.html 的 SW 注册逻辑。 */
export function SwRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((registration) => {
        console.log("[SW] 已注册:", registration.scope)
        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing
          if (!newWorker) return
          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              toast("发现新版本，请刷新页面")
            }
          })
        })
      })
      .catch((error) => {
        console.error("[SW] 注册失败:", error)
      })
  }, [])

  return null
}
