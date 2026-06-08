"use client"

import { useVault } from "@/hooks/use-vault"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { UnlockScreen } from "@/components/unlock-screen"
import { Vault } from "@/components/vault"
import { ConflictDialog } from "@/components/conflict-dialog"
import { OfflineBanner } from "@/components/offline-banner"
import { NetworkStatus } from "@/components/network-status"

export default function Page() {
  const vault = useVault()
  const isOnline = useOnlineStatus(vault.triggerSyncCheck)

  return (
    <>
      <OfflineBanner isOnline={isOnline} message={vault.offlineMessage} />

      {vault.initializing ? (
        <div className="text-muted-foreground flex min-h-svh items-center justify-center text-sm">
          加载中...
        </div>
      ) : vault.unlocked ? (
        <Vault vault={vault} />
      ) : (
        <UnlockScreen onUnlock={vault.unlock} onSetup={vault.setupPassword} />
      )}

      <ConflictDialog conflict={vault.conflict} onResolve={vault.resolveConflict} />
      <NetworkStatus isOnline={isOnline} />
    </>
  )
}
