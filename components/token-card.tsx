"use client"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import type { TokenKey } from "@/lib/types"

function formatCode(code: string): string {
  return code.slice(0, 3) + " " + code.slice(3)
}

export function TokenCard({
  tokenKey,
  code,
  remaining,
  onCopy,
  onEdit,
  onDelete,
}: {
  tokenKey: TokenKey
  code: string | undefined
  remaining: number
  onCopy: (code: string) => void
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}) {
  const progress = (remaining / 30) * 100
  const circumference = 2 * Math.PI * 15
  const offset = circumference * (1 - progress / 100)
  const ringColor =
    remaining <= 5 ? "stroke-destructive" : remaining <= 10 ? "stroke-amber-500" : "stroke-primary"
  const textColor =
    remaining <= 5
      ? "fill-destructive"
      : remaining <= 10
        ? "fill-amber-500"
        : "fill-muted-foreground"

  return (
    <div
      onClick={() => code && onCopy(code)}
      className="bg-card hover:bg-accent/40 relative flex cursor-pointer flex-col gap-3 rounded-xl border p-4 transition-colors active:scale-[0.99]"
    >
      <div className="min-w-0">
        <div className="text-muted-foreground truncate text-sm font-medium">{tokenKey.name}</div>
        <div className="text-foreground font-mono text-2xl font-semibold tracking-wider tabular-nums">
          {code ? formatCode(code) : "··· ···"}
        </div>
        {tokenKey.remark && (
          <div className="text-muted-foreground/70 mt-1 truncate text-xs">{tokenKey.remark}</div>
        )}
      </div>
      <div className="flex items-center justify-between gap-3">
        <svg viewBox="0 0 36 36" className="size-11 shrink-0" aria-hidden>
          <circle className="stroke-muted fill-none" cx="18" cy="18" r="15" strokeWidth="3" />
          <circle
            className={cn(
              "fill-none transition-[stroke-dashoffset] duration-1000 ease-linear",
              ringColor,
            )}
            cx="18"
            cy="18"
            r="15"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            transform="rotate(-90 18 18)"
          />
          <text
            x="18"
            y="18"
            textAnchor="middle"
            dominantBaseline="central"
            className={cn("font-mono text-[10px] font-medium", textColor)}
          >
            {remaining}
          </text>
        </svg>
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
