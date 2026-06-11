"use client"

import { useMemo } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import type { TokenKey } from "@/lib/types"

const PERIOD_SECONDS = 30

function formatCode(code: string): string {
  return code.slice(0, 3) + " " + code.slice(3)
}

export function TokenCard({
  tokenKey,
  code,
  remaining,
  period,
  onCopy,
  onEdit,
  onDelete,
}: {
  tokenKey: TokenKey
  code: string | undefined
  remaining: number
  period: number
  onCopy: (code: string) => void
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}) {
  const warning = remaining <= 10
  const expiring = remaining <= 5
  // 周期切换时取样一次已流逝时间（含亚秒），用负 delay 把引线动画对齐到周期起点
  const elapsed = useMemo(() => (Date.now() / 1000) % PERIOD_SECONDS, [period])

  return (
    <div
      onClick={() => code && onCopy(code)}
      className="bg-card hover:bg-accent/40 relative flex cursor-pointer flex-col gap-3 rounded-xl border p-4 transition-colors active:scale-[0.99]"
    >
      {/* flex-1 吸收等高拉伸的多余空间，让引线和操作行始终贴底，行内卡片对齐 */}
      <div className="min-w-0 flex-1">
        <div className="text-muted-foreground truncate text-sm font-medium">{tokenKey.name}</div>
        <div
          key={code ?? "pending"}
          className={cn(
            "text-foreground font-mono text-2xl font-semibold tracking-wider tabular-nums",
            "transition-colors duration-500",
            "[animation:code-in_0.35s_ease-out] motion-reduce:animate-none",
            expiring && "text-foreground/55",
          )}
        >
          {code ? formatCode(code) : "··· ···"}
        </div>
        {tokenKey.remark && (
          <div className="text-muted-foreground/70 mt-1 truncate text-xs">{tokenKey.remark}</div>
        )}
      </div>

      {/* 倒计时引线：剩余长度即剩余时间，兼作信息区与操作区的分隔线 */}
      <div className="bg-muted h-0.5 overflow-hidden rounded-full">
        <div
          key={period}
          className={cn(
            "h-full w-full origin-left rounded-full transition-colors duration-500",
            "[animation:countdown-burn_30s_linear_forwards] motion-reduce:animate-none",
            expiring ? "bg-destructive" : warning ? "bg-amber-500" : "bg-primary",
          )}
          style={{
            animationDelay: `${-elapsed}s`,
            // 动画生效时被 keyframes 覆盖；reduced-motion 下作为逐秒离散回退
            transform: `scaleX(${remaining / PERIOD_SECONDS})`,
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <span
          className={cn(
            "font-mono text-xs font-medium tabular-nums transition-colors duration-500",
            expiring
              ? "text-destructive motion-safe:animate-pulse"
              : warning
                ? "text-amber-500"
                : "text-muted-foreground",
          )}
        >
          {remaining}s
        </span>
        <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
          <Button variant="secondary" size="sm" onClick={() => onEdit(tokenKey.id)}>
            编辑
          </Button>
          <Button variant="destructive" size="sm" onClick={() => onDelete(tokenKey.id)}>
            删除
          </Button>
        </div>
      </div>
    </div>
  )
}
