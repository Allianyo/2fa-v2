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
import { markReturning } from "@/lib/visited"

type View = "landing" | "auth"
type AuthMode = "login" | "setup"

export default function Page() {
  const vault = useVault()
  const isOnline = useOnlineStatus(vault.triggerSyncCheck)

  // 未解锁时的视图：默认直达登录/注册页，落地页可通过"了解产品"按钮访问
  const [view, setView] = useState<View>("auth")
  const [authMode, setAuthMode] = useState<AuthMode>("login")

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
