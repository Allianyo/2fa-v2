"use client"

import {
  ArrowRight,
  CloudOff,
  KeyRound,
  Lock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from "lucide-react"
import { Button } from "@/components/ui/button"

// 落地页：向新访客介绍产品价值，引导进入创建账户 / 登录
// 设计基调：极简灰阶、light/dark 双模式、克制动效（尊重 prefers-reduced-motion）

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "端到端加密",
    desc: "主密码即加密密钥，所有数据在你的设备上加解密。服务器只存密文，零知识。",
  },
  {
    icon: CloudOff,
    title: "离线优先",
    desc: "断网也能生成验证码。可安装为桌面 / 手机 App，随开随用。",
  },
  {
    icon: RefreshCw,
    title: "跨设备同步",
    desc: "一处添加，处处可用。多设备改动自动检测并合并冲突。",
  },
] as const

const STEPS = [
  {
    icon: KeyRound,
    title: "设置主密码",
    desc: "仅你知道，用于加密整个密钥库。",
  },
  {
    icon: QrCode,
    title: "添加密钥",
    desc: "扫码或手动录入你的 2FA 密钥。",
  },
  {
    icon: Smartphone,
    title: "随处使用",
    desc: "在任意设备解锁，获取实时验证码。",
  },
] as const

const TRUST = ["端到端加密", "离线可用", "跨设备同步"] as const

export function LandingScreen({
  onGetStarted,
  onSignIn,
}: {
  onGetStarted: () => void
  onSignIn: () => void
}) {
  return (
    <div className="relative flex min-h-svh flex-col overflow-hidden">
      {/* 背景装饰光晕（灰阶，极克制） */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-foreground/[0.04] blur-3xl"
      />

      <main className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col gap-20 px-5 py-12 sm:px-8 sm:py-20">
        {/* ===== Hero ===== */}
        <section className="flex flex-col items-center text-center motion-safe:animate-in motion-safe:duration-700 motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-3">
          <div className="relative mb-7">
            <div
              aria-hidden
              className="absolute inset-0 -z-10 rounded-3xl bg-foreground/5 blur-xl"
            />
            <div className="flex size-16 items-center justify-center rounded-3xl bg-card ring-1 ring-foreground/10">
              <ShieldCheck
                className="size-8 text-foreground"
                strokeWidth={1.75}
              />
            </div>
          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
            两步验证，掌握在自己手中
          </h1>
          <p className="mt-4 max-w-xl text-base text-pretty text-muted-foreground sm:text-lg">
            端到端加密的 2FA 验证器。主密码即密钥，连我们也无法读取你的数据 ——
            断网可用，多设备自动同步。
          </p>

          <div className="mt-8 flex w-full max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
            <Button
              onClick={onGetStarted}
              className="h-12 px-6 text-base [&_svg:not([class*='size-'])]:size-4.5"
            >
              免费开始
              <ArrowRight />
            </Button>
            <Button
              variant="outline"
              onClick={onSignIn}
              className="h-12 px-6 text-base"
            >
              我已有账户
            </Button>
          </div>

          {/* 信任条 */}
          <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {TRUST.map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <ShieldCheck className="size-3.5" strokeWidth={2} />
                {t}
              </li>
            ))}
          </ul>
        </section>

        {/* ===== 功能亮点 ===== */}
        <section className="grid gap-4 motion-safe:animate-in motion-safe:duration-700 motion-safe:fade-in-0 motion-safe:[animation-delay:120ms] motion-safe:[animation-fill-mode:both] motion-safe:slide-in-from-bottom-4 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="flex flex-col gap-3 rounded-xl bg-card p-5 ring-1 ring-foreground/10 transition-shadow hover:shadow-sm"
            >
              <div className="flex size-10 items-center justify-center rounded-lg bg-muted">
                <Icon className="size-5 text-foreground" strokeWidth={1.75} />
              </div>
              <h3 className="font-medium">{title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {desc}
              </p>
            </div>
          ))}
        </section>

        {/* ===== 工作原理 ===== */}
        <section className="flex flex-col gap-8">
          <h2 className="text-center text-xl font-semibold tracking-tight sm:text-2xl">
            三步开始使用
          </h2>
          <ol className="grid gap-6 sm:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, desc }, i) => (
              <li
                key={title}
                className="flex flex-col items-center gap-3 text-center"
              >
                <div className="relative">
                  <div className="flex size-12 items-center justify-center rounded-full bg-card ring-1 ring-foreground/10">
                    <Icon
                      className="size-5 text-foreground"
                      strokeWidth={1.75}
                    />
                  </div>
                  <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background tabular-nums">
                    {i + 1}
                  </span>
                </div>
                <h3 className="font-medium">{title}</h3>
                <p className="max-w-[16rem] text-sm leading-relaxed text-muted-foreground">
                  {desc}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* ===== 安全说明 ===== */}
        <section className="flex flex-col items-center gap-3 rounded-xl bg-muted/40 px-6 py-8 text-center ring-1 ring-foreground/10">
          <Lock className="size-5 text-muted-foreground" strokeWidth={1.75} />
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            采用 <span className="font-medium text-foreground">PBKDF2</span>
            （600,000 次迭代）派生密钥，
            <span className="font-medium text-foreground"> AES-GCM</span>{" "}
            加密，全部在浏览器本地完成。 你的主密码永不离开设备。
          </p>
        </section>

        {/* ===== 末尾 CTA ===== */}
        <section className="flex flex-col items-center gap-5 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-balance">
            现在就掌控你的两步验证
          </h2>
          <Button
            onClick={onGetStarted}
            className="h-12 px-7 text-base [&_svg:not([class*='size-'])]:size-4.5"
          >
            免费开始
            <ArrowRight />
          </Button>
        </section>
      </main>

      <footer className="relative mx-auto w-full max-w-5xl px-5 pb-8 text-center text-xs text-muted-foreground sm:px-8">
        2FA Authenticator · 端到端加密的两步验证器
      </footer>
    </div>
  )
}
