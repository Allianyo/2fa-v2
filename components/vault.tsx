"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { LogOut, Plus, Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TokenCard } from "@/components/token-card"
import { AddKeyDialog } from "@/components/add-key-dialog"
import { EditKeyDialog } from "@/components/edit-key-dialog"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { useTotpTick } from "@/hooks/use-totp-tick"
import { copyText } from "@/lib/clipboard"
import type { VaultApi } from "@/hooks/use-vault"

export function Vault({ vault }: { vault: VaultApi }) {
  const { keys, logout, addKey, deleteKey, updateKey, importKeys, exportKeys } = vault
  const [search, setSearch] = useState("")
  const [addOpen, setAddOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const { codes, nextCodes, remaining, period } = useTotpTick(keys)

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
    <div className="mx-auto max-w-3xl px-4 py-6">
      {/* 顶部操作栏 */}
      <div className="mb-6 flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={logout} title="退出" aria-label="退出">
          <LogOut className="size-5" />
        </Button>
        <h1 className="text-xl font-semibold tracking-tight">2FA Authenticator</h1>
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

      {/* 搜索 */}
      <div className="relative mb-5">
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

      {/* 列表 */}
      {keys.length === 0 ? (
        <div className="text-muted-foreground py-16 text-center">
          <p className="text-foreground/80 mb-1 text-lg font-medium">还没有添加密钥</p>
          <p className="text-sm">点击 + 添加你的第一个 2FA 密钥</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-muted-foreground py-16 text-center">没有找到匹配的密钥</div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
      <div className="mt-8 flex justify-center gap-3">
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
