"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function EditKeyDialog({
  open,
  initialName,
  initialRemark,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  initialName: string
  initialRemark: string
  onOpenChange: (open: boolean) => void
  onSubmit: (newName: string, remark: string) => Promise<string | null>
}) {
  const [name, setName] = useState(initialName)
  const [remark, setRemark] = useState(initialRemark)
  const [error, setError] = useState<string | null>(null)
  // 打开时把外部 initialName/initialRemark 同步进本地 state（渲染期调整模式，避免 effect 内 setState）
  const [prevOpen, setPrevOpen] = useState(false)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) {
      setName(initialName)
      setRemark(initialRemark)
      setError(null)
    }
  }

  const handleSubmit = async () => {
    setError(null)
    const err = await onSubmit(name, remark)
    if (err) {
      setError(err)
      return
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>编辑</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-name">名称</Label>
            <Input
              id="edit-name"
              placeholder="输入新名称"
              value={name}
              autoFocus
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-remark">备注（可选）</Label>
            <Input
              id="edit-remark"
              placeholder="例如: 绑定的邮箱或用途"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            />
          </div>
          {error && <p className="text-destructive text-sm">{error}</p>}
        </div>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button className="flex-1" onClick={handleSubmit}>
            确认
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
