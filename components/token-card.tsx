"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Copy, KeyRound, Link2, Pencil, Trash2, User } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import type { TokenKey } from "@/lib/types"

const PERIOD_SECONDS = 30

function formatCode(code: string): string {
  return code.slice(0, 3) + " " + code.slice(3)
}

/** otpauth:// 迁移链接，可直接导入 Google Authenticator / Aegis / 1Password */
function buildOtpAuthUrl(name: string, secret: string): string {
  const params = new URLSearchParams({
    secret,
    algorithm: "SHA1",
    digits: "6",
    period: String(PERIOD_SECONDS),
  })
  return `otpauth://totp/${encodeURIComponent(name)}?${params.toString()}`
}

interface MenuItem {
  label: string
  icon: LucideIcon
  onSelect: () => void
  separatorBefore?: boolean
  destructive?: boolean
}

/** 自绘右键菜单：portal 到 body，避开卡片与列表容器的 overflow 裁剪 */
function CardContextMenu({
  x,
  y,
  items,
  onClose,
}: {
  x: number
  y: number
  items: MenuItem[]
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x, y })

  // 贴边修正：按原始坐标渲染一次，量出尺寸后夹到视口内
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const nx = Math.min(x, window.innerWidth - rect.width - 8)
    const ny = Math.min(y, window.innerHeight - rect.height - 8)
    setPos({ x: Math.max(8, nx), y: Math.max(8, ny) })
  }, [x, y])

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      // 菜单内部的 mousedown 不关闭，否则 click 会丢失
      if (ref.current && e.target instanceof Node && ref.current.contains(e.target)) return
      onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("mousedown", onDown)
    window.addEventListener("scroll", onClose, true)
    window.addEventListener("resize", onClose)
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("mousedown", onDown)
      window.removeEventListener("scroll", onClose, true)
      window.removeEventListener("resize", onClose)
      window.removeEventListener("keydown", onKey)
    }
  }, [onClose])

  return createPortal(
    <div
      ref={ref}
      role="menu"
      style={{ left: pos.x, top: pos.y }}
      className="bg-popover text-popover-foreground fixed z-50 min-w-52 rounded-xl p-1 shadow-lg ring-1 ring-foreground/10 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-100"
    >
      {items.map((item) => (
        <div key={item.label}>
          {item.separatorBefore && <div className="bg-border my-1 h-px" />}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose()
              item.onSelect()
            }}
            className={cn(
              "hover:bg-accent focus-visible:bg-accent flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors outline-none",
              item.destructive && "text-destructive",
            )}
          >
            <item.icon className="size-4 shrink-0 opacity-60" />
            <span className="truncate">{item.label}</span>
          </button>
        </div>
      ))}
    </div>,
    document.body,
  )
}

export function TokenCard({
  tokenKey,
  code,
  nextCode,
  remaining,
  period,
  onCopy,
  onEdit,
  onDelete,
}: {
  tokenKey: TokenKey
  code: string | undefined
  nextCode: string | undefined
  remaining: number
  period: number
  onCopy: (text: string, label?: string) => void
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}) {
  const warning = remaining <= 10
  const expiring = remaining <= 5
  // 周期切换时取样一次已流逝时间（含亚秒），用负 delay 把引线动画对齐到周期起点
  const elapsed = useMemo(() => (Date.now() / 1000) % PERIOD_SECONDS, [period])
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)

  const menuItems: MenuItem[] = [
    {
      label: "复制验证码",
      icon: Copy,
      onSelect: () => code && onCopy(code.replace(/\s/g, ""), "验证码"),
    },
    {
      label: "复制密钥",
      icon: KeyRound,
      onSelect: () => onCopy(tokenKey.secret, "密钥"),
    },
    {
      label: "复制 otpauth URL",
      icon: Link2,
      onSelect: () => onCopy(buildOtpAuthUrl(tokenKey.name, tokenKey.secret), "otpauth URL"),
    },
    {
      label: "复制名称",
      icon: User,
      onSelect: () => onCopy(tokenKey.name, "名称"),
    },
    {
      label: "编辑",
      icon: Pencil,
      onSelect: () => onEdit(tokenKey.id),
      separatorBefore: true,
    },
    {
      label: "删除",
      icon: Trash2,
      onSelect: () => onDelete(tokenKey.id),
      destructive: true,
    },
  ]

  return (
    <div
      onClick={() => code && onCopy(code.replace(/\s/g, ""), "验证码")}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation()
        setMenu({ x: e.clientX, y: e.clientY })
      }}
      className="bg-card hover:bg-accent/40 relative flex cursor-pointer flex-col gap-3 rounded-xl border p-4 transition-colors active:scale-[0.99]"
    >
      {/* flex-1 吸收等高拉伸的多余空间，让引线和操作行始终贴底，行内卡片对齐 */}
      <div className="min-w-0 flex-1">
        <div className="text-muted-foreground truncate text-sm font-medium">{tokenKey.name}</div>

        {/* 当前验证码 + 右侧「下一个」小字 */}
        <div className="flex items-baseline justify-between gap-2">
          <div
            key={code ?? "pending"}
            className={cn(
              "text-foreground shrink-0 font-mono text-2xl font-semibold tracking-wider tabular-nums",
              "transition-colors duration-500",
              "[animation:code-in_0.35s_ease-out] motion-reduce:animate-none",
              expiring && "text-foreground/55",
            )}
          >
            {code ? formatCode(code) : "··· ···"}
          </div>
                    {/* 下一个验证码：可点击复制，stopPropagation 阻止冒泡触发卡片的「复制当前验证码」 */}
          <button
            type="button"
            disabled={!nextCode}
            onClick={(e) => {
              e.stopPropagation()
              if (nextCode) onCopy(nextCode.replace(/\s/g, ""), "下一个验证码")
            }}
            title={nextCode ? "点击复制下一个验证码" : undefined}
            aria-label="复制下一个验证码"
            className={cn(
              "flex shrink-0 flex-col items-end rounded-md px-1.5 py-0.5 leading-tight transition-colors",
              "hover:bg-accent/60 focus-visible:bg-accent focus-visible:ring-ring/50 focus-visible:ring-2 focus-visible:outline-none",
              "active:scale-[0.97] disabled:cursor-default disabled:hover:bg-transparent",
            )}
          >
            <span className="text-muted-foreground/50 text-[10px]">下一个</span>
            <span className="text-muted-foreground/70 font-mono text-[11px] tracking-wider tabular-nums">
              {nextCode ? formatCode(nextCode) : "··· ···"}
            </span>
          </button>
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

      {menu && (
        <CardContextMenu
          x={menu.x}
          y={menu.y}
          items={menuItems}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  )
}
