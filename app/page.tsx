"use client"

import { useEffect, useState } from "react"
import { useVault } from "@/hooks/use-vault"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { LandingScreen } from "@/components/landing-screen"
import { UnlockScreen } from "@/components/unlock-screen"
import { Vault } from "@/components/vault"
import { ConflictDialog } from "@/components/conflict-dialog"
import { OfflineBanner } from "@/components/offline-banner"
import { NetworkStatus } from "@/components/network-status"
import { getReturning, markReturning } from "@/lib/visited"

type View = "landing" | "auth"
type AuthMode = "login" | "setup"

export default function Page() {
  const vault = useVault()
  const isOnline = useOnlineStatus(vault.triggerSyncCheck)

  // 未解锁时的视图。默认值在挂载时按设备访问标志惰性决定（新设备看落地页 / 回访直达解锁）。
  // 用惰性初始化而非 effect，避免初始化结束后短暂闪错屏；初始化阶段统一渲染"加载中"占位，
  // 故服务端(localStorage 不可用)与客户端首帧输出一致，不会有 hydration 不匹配。
  const [view, setView] = useState<View>(() =>
    getReturning() ? "auth" : "landing"
  )
  const [authMode, setAuthMode] = useState<AuthMode>(() =>
    getReturning() ? "login" : "setup"
  )

  // 解锁/创建成功后标记此设备为回访（仅写外部系统，不触发 setState）
  useEffect(() => {
    if (vault.unlocked) markReturning()
  }, [vault.unlocked])

  return (
    <>
      <OfflineBanner isOnline={isOnline} message={vault.offlineMessage} />

      {vault.initializing ? (
        <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
          加载中...
        </div>
      ) : vault.unlocked ? (
        <Vault vault={vault} />
      ) : view === "landing" ? (
        <LandingScreen
          onGetStarted={() => {
            setAuthMode("setup")
            setView("auth")
          }}
          onSignIn={() => {
            setAuthMode("login")
            setView("auth")
          }}
        />
      ) : (
        <UnlockScreen
          onUnlock={vault.unlock}
          onSetup={vault.setupPassword}
          onBack={() => setView("landing")}
          initialMode={authMode}
        />
      )}

      <ConflictDialog
        conflict={vault.conflict}
        onResolve={vault.resolveConflict}
      />
      <NetworkStatus isOnline={isOnline} />
    </>
  )
}
