"use client"

import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { LayoutGrid, LogOut, Plus, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TokenCard } from "@/components/token-card"
import { AddKeyDialog } from "@/components/add-key-dialog"
import { EditKeyDialog } from "@/components/edit-key-dialog"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { useTotpTick } from "@/hooks/use-totp-tick"
import { copyText } from "@/lib/clipboard"
import type { VaultApi } from "@/hooks/use-vault"

type Cols = 2 | 3 | 4

const COL_STORAGE_KEY = "2fa_columns"
const COL_ORDER: Cols[] = [2, 3, 4]

/** 列数 → 网格类名。窄屏自动降级，避免 3/4 列在手机上挤成一团 */
const GRID_COLS: Record<Cols, string> = {
  2: "grid-cols-2",
  3: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
}

/** 列数 → 容器最大宽度。4 列必须放宽，否则单卡撑不下「验证码 + 下一个」 */
const CONTAINER_WIDTH: Record<Cols, string> = {
  2: "max-w-3xl",
  3: "max-w-5xl",
  4: "max-w-7xl",
}

export function Vault({ vault }: { vault: VaultApi }) {
  const { keys, logout, addKey, deleteKey, updateKey, importKeys, exportKeys } = vault
  const [search, setSearch] = useState("")
  const [addOpen, setAddOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [cols, setCols] = useState<Cols>(2)
  const [stuck, setStuck] = useState(false)
  const { codes, nextCodes, remaining, period } = useTotpTick(keys)

  // 读回上次选的列数。放在 effect 里，避免 SSR 与客户端首帧不一致导致 hydration 报错
  useEffect(() => {
    const saved = Number(localStorage.getItem(COL_STORAGE_KEY))
    if (saved === 2 || saved === 3 || saved === 4) setCols(saved)
  }, [])

  // 滚动后才给顶栏加背景；未滚动时保持原样，斜纹底照常透出
  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 8)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  const cycleCols = () => {
    const next = COL_ORDER[(COL_ORDER.indexOf(cols) + 1) % COL_ORDER.length]
    setCols(next)
    localStorage.setItem(COL_STORAGE_KEY, String(next))
  }

  const filtered = useMemo(() => {
    const f = search.toLowerCase().trim()
    if (!f) return keys
    return keys.filter(
      (k) => k.name.toLowerCase().includes(f) || k.remark?.toLowerCase().includes(f),
    )
  }, [keys, search])

  const editingKey = keys.find((k) => k.id === editId)
  const deletingKey = keys.find((k) => k.id === deleteId)

  const handleCopy = async (text: string, label = "内容") => {
    const ok = await copyText(text)
    toast(ok ? `已复制${label}` : "复制失败")
  }

  return (
    <div className={cn("mx-auto px-4", CONTAINER_WIDTH[cols])}>
      {/* 顶部区域：标题 + 搜索。sticky 置顶，滚动后补半透明底，避免卡片文字从底下透出 */}
      <div
        className={cn(
          "sticky top-0 z-30 -mx-4 px-4 pt-6 pb-5",
          "transition-[background-color,box-shadow] duration-200",
          stuck && "bg-background/85 shadow-[0_1px_0_0_var(--border)] backdrop-blur-md",
        )}
      >
        {/* 1fr auto 1fr 保证标题绝对居中，不被右侧多出的按钮挤偏 */}
        <div className="mb-6 grid grid-cols-[1fr_auto_1fr] items-center">
          <Button
            variant="ghost"
            size="icon"
            onClick={logout}
            title="退出"
            aria-label="退出"
            className="justify-self-start"
          >
            <LogOut className="size-5" />
          </Button>

          <h1 className="text-xl font-semibold tracking-tight">2FA Authenticator</h1>

          <div className="flex items-center gap-1 justify-self-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={cycleCols}
              title={`切换每行数量（当前 ${cols} 张）`}
              aria-label={`切换每行数量，当前 ${cols} 张`}
            >
              <LayoutGrid className="size-4" />
              <span className="font-mono text-xs tabular-nums">{cols}</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setAddOpen(true)}
              title="添加密钥"
              aria-label="添加密钥"
            >
              <Plus className="size-5" />
            </Button>
          </div>
        </div>

        {/* 搜索 */}
        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            placeholder="搜索密钥..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pr-9 pl-9"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2 p-1"
              aria-label="清除搜索"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* 列表 */}
      {keys.length === 0 ? (
        <div className="text-muted-foreground py-16 text-center">
          <p className="text-foreground/80 mb-1 text-lg font-medium">还没有添加密钥</p>
          <p className="text-sm">点击 + 添加你的第一个 2FA 密钥</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-muted-foreground py-16 text-center">没有找到匹配的密钥</div>
      ) : (
        <div className={cn("grid gap-3", GRID_COLS[cols])}>
          {filtered.map((k) => (
            <TokenCard
              key={k.id}
              tokenKey={k}
              code={codes.get(k.id)}
              nextCode={nextCodes.get(k.id)}
              remaining={remaining}
              period={period}
              onCopy={handleCopy}
              onEdit={(id) => setEditId(id)}
              onDelete={(id) => setDeleteId(id)}
            />
          ))}
        </div>
      )}

      {/* 底部导入导出 */}
      <div className="mt-8 flex justify-center gap-3 pb-6">
        <Button variant="secondary" onClick={importKeys}>
          导入
        </Button>
        <Button variant="secondary" onClick={exportKeys}>
          导出
        </Button>
      </div>

      <AddKeyDialog open={addOpen} onOpenChange={setAddOpen} onAdd={addKey} />
      <EditKeyDialog
        open={!!editingKey}
        initialName={editingKey?.name ?? ""}
        initialRemark={editingKey?.remark ?? ""}
        onOpenChange={(o) => !o && setEditId(null)}
        onSubmit={(newName, remark) => updateKey(editId as string, newName, remark)}
      />

      <ConfirmDialog
        open={!!deleteId}
        title="删除密钥"
        description={
          deletingKey
            ? `确定删除「${deletingKey.name}」吗？删除后无法恢复，未导出备份将永久丢失。`
            : undefined
        }
        confirmText="删除"
        destructive
        onConfirm={async () => {
          if (deleteId) await deleteKey(deleteId)
          setDeleteId(null)
        }}
        onOpenChange={(o) => !o && setDeleteId(null)}
      />
    </div>
  )
}
