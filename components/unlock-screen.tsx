"use client"

import { useState } from "react"
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

type Mode = "login" | "setup"

// 带显示/隐藏切换的密码输入框
function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  onEnter,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  placeholder: string
  autoComplete: string
  onEnter?: () => void
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          className="h-11 pr-11"
          placeholder={placeholder}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "隐藏密码" : "显示密码"}
          className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </div>
  )
}

// 密码要求实时校验提示（与 use-vault.validatePassword 对齐）
function PasswordRequirements({ password }: { password: string }) {
  const rules = [
    { ok: password.length >= 8, label: "至少 8 个字符" },
    { ok: /[a-zA-Z]/.test(password), label: "包含字母" },
    { ok: /[0-9]/.test(password), label: "包含数字" },
  ]
  return (
    <ul className="space-y-1">
      {rules.map((r) => (
        <li
          key={r.label}
          className={cn(
            "flex items-center gap-1.5 text-xs transition-colors",
            r.ok ? "text-foreground" : "text-muted-foreground"
          )}
        >
          <Check
            className={cn("size-3.5", r.ok ? "opacity-100" : "opacity-30")}
            strokeWidth={2.5}
          />
          {r.label}
        </li>
      ))}
    </ul>
  )
}

// 表单错误提示（role=alert + aria-live 供屏幕阅读器播报）
function ErrorText({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" aria-live="polite" className="text-sm text-destructive">
      {message}
    </p>
  )
}

export function UnlockScreen({
  onUnlock,
  onSetup,
  onBack,
  initialMode = "login",
}: {
  onUnlock: (password: string) => Promise<string | null>
  onSetup: (password: string, confirm: string) => Promise<string | null>
  onBack?: () => void
  initialMode?: Mode
}) {
  const [mode, setMode] = useState<Mode>(initialMode)
  const [password, setPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // 安全上下文检测：WebCrypto(crypto.subtle) 仅在 https 或 http://localhost 下可用。
  // 通过裸 IP 的 http 访问时不可用，需明确提示，避免登录时出现误导性的"网络错误"。
  const [secure] = useState(
    () =>
      typeof window === "undefined" ||
      (window.isSecureContext && !!window.crypto?.subtle)
  )

  const handleLogin = async () => {
    if (busy || !secure) return
    setError(null)
    setBusy(true)
    const err = await onUnlock(password)
    setBusy(false)
    if (err) setError(err)
  }

  const handleSetup = async () => {
    if (busy || !secure) return
    setError(null)
    setBusy(true)
    const err = await onSetup(newPassword, confirmPassword)
    setBusy(false)
    if (err) setError(err)
  }

  const switchMode = (m: string) => {
    setMode(m as Mode)
    setError(null)
  }

  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden p-6">
      {/* 背景装饰光晕（灰阶，极克制） */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 size-[28rem] -translate-x-1/2 rounded-full bg-foreground/[0.04] blur-3xl"
      />

      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="absolute top-5 left-5 flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ArrowLeft className="size-4" />
          了解产品
        </button>
      )}

      <div className="relative w-full max-w-md motion-safe:animate-in motion-safe:duration-500 motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-3">
        {/* 品牌区 */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-card ring-1 ring-foreground/10">
            <ShieldCheck
              className="size-7 text-foreground"
              strokeWidth={1.75}
            />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            2FA Authenticator
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            端到端加密 · 离线优先 · 跨设备同步
          </p>
        </div>

        {!secure && (
          <div className="mb-5 flex flex-col gap-2 rounded-xl bg-muted/40 p-4 text-center ring-1 ring-foreground/10">
            <Lock
              className="mx-auto size-5 text-muted-foreground"
              strokeWidth={1.75}
            />
            <p className="text-sm leading-relaxed text-muted-foreground">
              当前通过非安全连接访问，浏览器已禁用 Web 加密（WebCrypto）。请改用{" "}
              <span className="font-medium text-foreground">https://</span>{" "}
              或在本机用{" "}
              <span className="font-medium text-foreground">
                http://localhost
              </span>{" "}
              访问后再登录。
            </p>
          </div>
        )}

        <Tabs value={mode} onValueChange={switchMode}>
          <TabsList className="h-10 w-full">
            <TabsTrigger value="login">解锁</TabsTrigger>
            <TabsTrigger value="setup">创建账户</TabsTrigger>
          </TabsList>

          {/* 解锁 */}
          <TabsContent value="login" className="mt-5 space-y-4">
            <PasswordField
              id="password"
              label="主密码"
              placeholder="输入密码"
              autoComplete="current-password"
              value={password}
              onChange={setPassword}
              onEnter={handleLogin}
            />
            <ErrorText message={error} />
            <Button
              className="h-11 w-full text-base"
              disabled={busy || !secure}
              onClick={handleLogin}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              解锁
            </Button>
          </TabsContent>

          {/* 创建账户 */}
          <TabsContent value="setup" className="mt-5 space-y-4">
            <PasswordField
              id="new-password"
              label="设置主密码"
              placeholder="输入密码"
              autoComplete="new-password"
              value={newPassword}
              onChange={setNewPassword}
            />
            <PasswordField
              id="confirm-password"
              label="确认密码"
              placeholder="再次输入密码"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              onEnter={handleSetup}
            />
            <PasswordRequirements password={newPassword} />
            <ErrorText message={error} />
            <Button
              className="h-11 w-full text-base"
              disabled={busy || !secure}
              onClick={handleSetup}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              创建账户
            </Button>
          </TabsContent>
        </Tabs>

        {/* 安全提示条 */}
        <div className="mt-6 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" strokeWidth={2} />
          端到端加密，我们无法看到你的密码
        </div>
      </div>
    </div>
  )
}
