"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function UnlockScreen({
  onUnlock,
  onSetup,
}: {
  onUnlock: (password: string) => Promise<string | null>
  onSetup: (password: string, confirm: string) => Promise<string | null>
}) {
  const [mode, setMode] = useState<"login" | "setup">("login")
  const [password, setPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleLogin = async () => {
    setError(null)
    setBusy(true)
    const err = await onUnlock(password)
    setBusy(false)
    if (err) setError(err)
  }

  const handleSetup = async () => {
    setError(null)
    setBusy(true)
    const err = await onSetup(newPassword, confirmPassword)
    setBusy(false)
    if (err) setError(err)
  }

  return (
    <div className="mx-auto flex min-h-svh max-w-md flex-col justify-center p-6">
      <h1 className="mb-8 text-center text-2xl font-semibold tracking-tight">2FA Authenticator</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-center text-lg">
            {mode === "setup" ? "创建账户" : "解锁"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {mode === "setup" ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="new-password">设置主密码</Label>
                <Input
                  id="new-password"
                  type="password"
                  placeholder="输入密码"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">确认密码</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  placeholder="再次输入密码"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSetup()}
                />
              </div>
              {error && <p className="text-destructive text-sm">{error}</p>}
              <Button className="w-full" disabled={busy} onClick={handleSetup}>
                设置密码
              </Button>
              <p className="text-center text-sm">
                <button
                  type="button"
                  className="text-primary font-medium hover:underline"
                  onClick={() => {
                    setMode("login")
                    setError(null)
                  }}
                >
                  已有账户? 直接登录
                </button>
              </p>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="password">主密码</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="输入密码"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                />
              </div>
              {error && <p className="text-destructive text-sm">{error}</p>}
              <Button className="w-full" disabled={busy} onClick={handleLogin}>
                解锁
              </Button>
              <p className="text-center text-sm">
                <button
                  type="button"
                  className="text-primary font-medium hover:underline"
                  onClick={() => {
                    setMode("setup")
                    setError(null)
                  }}
                >
                  首次使用? 创建账户
                </button>
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
