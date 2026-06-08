"use client"

import { useEffect, useState } from "react"
import { generateTOTP } from "@/lib/totp"
import type { TokenKey } from "@/lib/types"

export interface TotpTick {
  /** id → 6 位验证码 */
  codes: Map<string, string>
  /** 当前 30s 周期剩余秒数 */
  remaining: number
}

/**
 * 每秒推进一次；周期边界（30s）或 keys 变化时重算所有验证码。
 * 对应原 index.html 的 updateDisplay/renderKeys 性能策略。
 */
export function useTotpTick(keys: TokenKey[]): TotpTick {
  const [now, setNow] = useState<number>(() => Date.now())
  const [codes, setCodes] = useState<Map<string, string>>(new Map())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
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
  return { codes, remaining }
}
