"use client"

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import type { ConflictState } from "@/hooks/use-vault"

/** 数据冲突解决弹窗：本地 vs 云端二选一 */
export function ConflictDialog({
  conflict,
  onResolve,
}: {
  conflict: ConflictState | null
  onResolve: (choice: "local" | "cloud") => void
}) {
  return (
    <Dialog open={!!conflict}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>检测到数据冲突</DialogTitle>
        </DialogHeader>
        <p className="text-muted-foreground text-center text-sm">
          本地缓存和云端数据不一致，请选择保留哪份数据：
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="bg-muted/50 rounded-lg border p-4">
            <strong className="text-foreground mb-2 block text-sm">本地数据</strong>
            <div className="text-muted-foreground mt-1 text-sm">
              最后更新：
              <span className="text-foreground font-medium">{conflict?.localTime}</span>
            </div>
            <div className="text-muted-foreground mt-1 text-sm">
              密钥数量：<span className="text-foreground font-medium">{conflict?.localCount}</span>
            </div>
          </div>
          <div className="bg-muted/50 rounded-lg border p-4">
            <strong className="text-foreground mb-2 block text-sm">云端数据</strong>
            <div className="text-muted-foreground mt-1 text-sm">
              最后更新：
              <span className="text-foreground font-medium">{conflict?.cloudTime}</span>
            </div>
            <div className="text-muted-foreground mt-1 text-sm">
              密钥数量：<span className="text-foreground font-medium">{conflict?.cloudCount}</span>
            </div>
          </div>
        </div>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => onResolve("local")}>
            使用本地
          </Button>
          <Button className="flex-1" onClick={() => onResolve("cloud")}>
            使用云端
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
