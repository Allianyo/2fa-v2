"use client"

import { useEffect, useState } from "react"
import { generateTOTP } from "@/lib/totp"
import type { TokenKey } from "@/lib/types"

export interface TotpTick {
  /** id → 6 位验证码 */
  codes: Map<string, string>
  /** 当前 30s 周期剩余秒数 */
  remaining: number
  /** 当前 30s 周期序号，周期切换时 +1，用于重启圆环动画 */
  period: number
}

/**
 * 每秒推进一次；周期边界（30s）或 keys 变化时重算所有验证码。
 * 对应原 index.html 的 updateDisplay/renderKeys 性能策略。
 */
export function useTotpTick(keys: TokenKey[]): TotpTick {
  const [now, setNow] = useState<number>(() => Date.now())
  const [codes, setCodes] = useState<Map<string, string>>(new Map())

  useEffect(() => {
    // 对齐整秒边界调度，避免 setInterval 漂移导致数字翻转与圆环动画错位
    let timer: ReturnType<typeof setTimeout>
    const tick = () => {
      setNow(Date.now())
      timer = setTimeout(tick, 1000 - (Date.now() % 1000))
    }
    timer = setTimeout(tick, 1000 - (Date.now() % 1000))
    return () => clearTimeout(timer)
  }, [])

  const period = Math.floor(now / 30000)

  useEffect(() => {
    let cancelled = false
    const time = period * 30000
    Promise.all(
      keys.map(async (k) => [k.id, await generateTOTP(k.secret, time)] as const),
    ).then((entries) => {
      if (!cancelled) setCodes(new Map(entries))
    })
    return () => {
      cancelled = true
    }
  }, [period, keys])

  const remaining = 30 - Math.floor((now / 1000) % 30)
  return { codes, remaining, period }
}
