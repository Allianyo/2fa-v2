"use client"

import { useEffect, useState } from "react"
import { generateTOTP } from "@/lib/totp"
import type { TokenKey } from "@/lib/types"

export interface TotpTick {
  /** id → 当前周期的 6 位验证码 */
  codes: Map<string, string>
  /** id → 下一个周期的 6 位验证码 */
  nextCodes: Map<string, string>
  /** 当前 30s 周期剩余秒数 */
  remaining: number
  /** 当前 30s 周期序号，周期切换时 +1，用于重启倒计时动画 */
  period: number
}

/**
 * 每秒推进一次；周期边界（30s）或 keys 变化时重算所有验证码。
 * 当前与下一周期在同一次 Promise.all 里算完，避免两次渲染抖动。
 */
export function useTotpTick(keys: TokenKey[]): TotpTick {
  const [now, setNow] = useState<number>(() => Date.now())
  const [codes, setCodes] = useState<Map<string, string>>(new Map())
  const [nextCodes, setNextCodes] = useState<Map<string, string>>(new Map())

  useEffect(() => {
    // 对齐整秒边界调度，避免 setInterval 漂移导致数字翻转与动画错位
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
      keys.map(async (k) => {
        const current = await generateTOTP(k.secret, time)
        const next = await generateTOTP(k.secret, time + 30000)
        return [k.id, current, next] as const
      }),
    ).then((entries) => {
      if (cancelled) return
      setCodes(new Map(entries.map(([id, cur]) => [id, cur])))
      setNextCodes(new Map(entries.map(([id, , nxt]) => [id, nxt])))
    })
    return () => {
      cancelled = true
    }
  }, [period, keys])

  const remaining = 30 - Math.floor((now / 1000) % 30)
  return { codes, nextCodes, remaining, period }
}
