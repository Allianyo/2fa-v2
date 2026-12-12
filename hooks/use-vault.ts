"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import {
  CURRENT_VERSION,
  PBKDF2_ITERATIONS,
  decodeSalt,
  decrypt,
  deriveKey,
  deriveKeyHash,
  encrypt,
  exportKey,
  generateSalt,
  importKey,
} from "@/lib/crypto"
import { generateTOTP } from "@/lib/totp"
import { generateId } from "@/lib/id"
import { ERR_FORBIDDEN, apiSave, loadKeysFromCloud } from "@/lib/api-client"
import { clearSession, loadSession, saveSession } from "@/lib/session"
import { offlineManager } from "@/lib/offline-manager"
import { migrateFromV1 } from "@/lib/migrate"
import type { CloudData, OfflineCacheRecord, TokenKey } from "@/lib/types"

export interface ConflictState {
  local: OfflineCacheRecord
  cloud: CloudData
  localCount: number | string
  cloudCount: number | string
  localTime: string
  cloudTime: string
}

/** useVault 返回值类型，供组件 props 使用 */
export type VaultApi = ReturnType<typeof useVault>

/** 服务端拒绝写入时的统一提示 */
const MSG_FORBIDDEN = "此实例未开放注册，仅限本人使用"

function validatePassword(password: string): { valid: boolean; error?: string } {
  if (password.length < 8) return { valid: false, error: "密码至少需要8个字符" }
  if (!/[a-zA-Z]/.test(password)) return { valid: false, error: "密码需要包含至少一个字母" }
  if (!/[0-9]/.test(password)) return { valid: false, error: "密码需要包含至少一个数字" }
  return { valid: true }
}

function isForbidden(error: unknown): boolean {
  return error instanceof Error && error.message === ERR_FORBIDDEN
}

export function useVault() {
  const [keys, setKeys] = useState<TokenKey[]>([])
  const [unlocked, setUnlocked] = useState(false)
  const [initializing, setInitializing] = useState(true)
  const [offlineMessage, setOfflineMessage] = useState<string | null>(null)
  const [conflict, setConflict] = useState<ConflictState | null>(null)

  // 非渲染态（不触发重渲染）
  const masterKeyRef = useRef<CryptoKey | null>(null)
  const keyHashRef = useRef<string | null>(null)
  const saltRef = useRef<string | null>(null)

  const applyAuth = (masterKey: CryptoKey, keyHash: string, salt: string) => {
    masterKeyRef.current = masterKey
    keyHashRef.current = keyHash
    saltRef.current = salt
  }

  const resetAuth = () => {
    masterKeyRef.current = null
    keyHashRef.current = null
    saltRef.current = null
  }

  // 应用解锁成功后的会话落地（认证 ref + sessionStorage + React 状态），消除多处重复
  const applySession = useCallback(
    async (
      masterKey: CryptoKey,
      keyHash: string,
      salt: string,
      nextKeys: TokenKey[],
      message: string | null,
    ) => {
      applyAuth(masterKey, keyHash, salt)
      setKeys(nextKeys)
      saveSession(await exportKey(masterKey), keyHash, salt)
      setOfflineMessage(message)
      setUnlocked(true)
    },
    [],
  )

  // 用离线缓存解锁：成功落地会话返回 "ok"；无缓存返回 "no-cache"；解密失败返回 "bad-password"
  const unlockFromCache = useCallback(
    async (
      password: string,
      keyHash: string,
      message: string,
    ): Promise<"ok" | "no-cache" | "bad-password"> => {
      const offlineData = await offlineManager.getOfflineCache(keyHash)
      if (!offlineData) return "no-cache"
      const masterKey = await deriveKey(password, decodeSalt(offlineData.salt), PBKDF2_ITERATIONS.V2)
      let decrypted: TokenKey[]
      try {
        decrypted = await decrypt<TokenKey[]>(offlineData.encryptedData, masterKey)
      } catch {
        return "bad-password"
      }
      await applySession(masterKey, keyHash, offlineData.salt, decrypted, message)
      return "ok"
    },
    [applySession],
  )

  // ============ 保存（云端 + 离线缓存） ============
  // opts.throwOnForbidden：创建账户时用，把 403 抛给调用方换成可读提示
  const saveKeys = useCallback(
    async (nextKeys: TokenKey[], opts?: { throwOnForbidden?: boolean }) => {
      const mk = masterKeyRef.current
      const kh = keyHashRef.current
      const salt = saltRef.current
      if (!mk || !kh || !salt) return
      const encrypted = await encrypt(nextKeys, mk)

      if (offlineManager.isOnline) {
        try {
          await apiSave(kh, encrypted, salt)
          // 云端保存成功：标记缓存为已同步（locallyModified=false），否则下次登录会误判冲突
          await offlineManager.saveOfflineCache(kh, encrypted, salt, CURRENT_VERSION, Date.now())
        } catch (error) {
          if (opts?.throwOnForbidden && isForbidden(error)) throw error
          console.error("云端保存失败:", error)
          await offlineManager.saveOfflineCache(kh, encrypted, salt, CURRENT_VERSION)
          toast("已保存到本地（云端同步失败）")
        }
      } else {
        await offlineManager.saveOfflineCache(kh, encrypted, salt, CURRENT_VERSION)
        toast("已保存到本地（离线模式）")
      }
    },
    [],
  )

  // ============ 冲突处理（声明在 unlock 之前，供其调用） ============
  const openConflict = useCallback(
    async (local: OfflineCacheRecord, cloud: CloudData, masterKey: CryptoKey) => {
      let localCount: number | string
      let cloudCount: number | string
      try {
        const localKeys = await decrypt<TokenKey[]>(local.encryptedData, masterKey)
        const cloudKeys = await decrypt<TokenKey[]>(cloud.data as string, masterKey)
        localCount = localKeys.length
        cloudCount = cloudKeys.length
      } catch {
        localCount = "无法解密"
        cloudCount = "无法解密"
      }
      const localTime = new Date(local.updatedAt).toLocaleString("zh-CN")
      const cloudTime = new Date(cloud.updatedAt || Date.now()).toLocaleString("zh-CN")
      setConflict({ local, cloud, localCount, cloudCount, localTime, cloudTime })
    },
    [],
  )

  // ============ 设置密码（创建账户） ============
  const setupPassword = useCallback(
    async (password: string, confirm: string): Promise<string | null> => {
      const validation = validatePassword(password)
      if (!validation.valid) return validation.error ?? "密码无效"
      if (password !== confirm) return "两次密码不一致"

      try {
        const oldKeyHash = await deriveKeyHash(password, PBKDF2_ITERATIONS.V1_KEY_HASH)
        const oldCloudData = await loadKeysFromCloud(oldKeyHash)
        if (oldCloudData.exists) return "此密码已被使用，请直接登录"

        const keyHash = await deriveKeyHash(password, PBKDF2_ITERATIONS.V2)
        const cloudData = await loadKeysFromCloud(keyHash)
        if (cloudData.exists) return "此密码已被使用，请换一个密码或直接登录"

        const salt = generateSalt()
        const masterKey = await deriveKey(password, decodeSalt(salt), PBKDF2_ITERATIONS.V2)
        applyAuth(masterKey, keyHash, salt)
        setKeys([])
        // 首次写入即创建云端记录：被白名单拒绝时把 403 抛上来，避免"假成功"
                // 首次写入即创建云端记录：直接看 PUT 状态码，403 说明实例未开放注册
        const encrypted = await encrypt([], masterKey)
        const res = await fetch("/api/data", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: keyHash, data: encrypted, salt, version: CURRENT_VERSION }),
        })
        if (res.status === 403) {
          resetAuth()
          setKeys([])
          return "此实例未开放注册，仅限本人使用"
        }
        if (!res.ok) {
          resetAuth()
          setKeys([])
          return "网络错误，请重试"
        }
        await offlineManager.saveOfflineCache(keyHash, encrypted, salt, CURRENT_VERSION, Date.now())

        saveSession(await exportKey(masterKey), keyHash, salt)
        setOfflineMessage(null)
        setUnlocked(true)
        return null
      } catch (error) {
        if (isForbidden(error)) {
          // 回滚：清掉刚建立的内存态，避免界面上出现一个云端并不存在的账户
          resetAuth()
          setKeys([])
          return MSG_FORBIDDEN
        }
        console.error("创建账户失败:", error)
        return "网络错误，请重试"
      }
    },
    [saveKeys],
  )

  // ============ 登录解锁（在线/离线/网络错误三路径 + v1 迁移） ============
  const unlock = useCallback(
    async (password: string): Promise<string | null> => {
      if (!password) return "请输入密码"

      try {
        if (offlineManager.isOnline) {
          // 在线：先探测 v1 旧账户（50000 次），再走 v2（600000 次）——双探测不可省
          const oldKeyHash = await deriveKeyHash(password, PBKDF2_ITERATIONS.V1_KEY_HASH)
          const oldCloudData = await loadKeysFromCloud(oldKeyHash)

          if (oldCloudData.exists) {
            const result = await migrateFromV1(password, oldKeyHash, oldCloudData)
            if (!result.success) return result.error ?? "迁移失败"
            applyAuth(result.masterKey!, result.keyHash!, result.salt!)
            setKeys(result.keys!)
            // 迁移已 apiSave 到云端，缓存同样标记为已同步，避免迁移后首次登录误报冲突
            await offlineManager.saveOfflineCache(
              result.keyHash!,
              await encrypt(result.keys!, result.masterKey!),
              result.salt!,
              CURRENT_VERSION,
              Date.now(),
            )
            saveSession(await exportKey(result.masterKey!), result.keyHash!, result.salt!)
            setOfflineMessage(null)
            setUnlocked(true)
            return null
          }

          const keyHash = await deriveKeyHash(password, PBKDF2_ITERATIONS.V2)
          const cloudData = await loadKeysFromCloud(keyHash)

          if (!cloudData.exists) {
            // 云端无数据，尝试离线缓存
            const r = await unlockFromCache(password, keyHash, "使用离线缓存（云端无数据）")
            if (r === "ok") return null
            if (r === "bad-password") return "密码错误"
            return "密码错误或账户不存在"
          }

          const salt = cloudData.salt as string
          const masterKey = await deriveKey(password, decodeSalt(salt), PBKDF2_ITERATIONS.V2)

          let decrypted: TokenKey[]
          try {
            decrypted = await decrypt<TokenKey[]>(cloudData.data as string, masterKey)
          } catch {
            resetAuth()
            return "密码错误"
          }

          // 冲突检测
          const offlineData = await offlineManager.getOfflineCache(keyHash)
          if (
            offlineData &&
            offlineManager.detectConflict(offlineData, cloudData.updatedAt || Date.now())
          ) {
            applyAuth(masterKey, keyHash, salt)
            await openConflict(offlineData, cloudData, masterKey)
            return null
          }

          await offlineManager.saveOfflineCache(
            keyHash,
            cloudData.data as string,
            salt,
            CURRENT_VERSION,
            cloudData.updatedAt,
          )

          await applySession(masterKey, keyHash, salt, decrypted, null)
          return null
        } else {
          // 离线模式
          const keyHash = await deriveKeyHash(password, PBKDF2_ITERATIONS.V2)
          const r = await unlockFromCache(password, keyHash, "离线模式")
          if (r === "ok") return null
          if (r === "bad-password") return "密码错误"
          return "离线模式需要先在线登录过一次"
        }
      } catch (error) {
        if (isForbidden(error)) return MSG_FORBIDDEN
        console.error("解锁错误:", error)
        // 网络错误，尝试离线缓存
        const keyHash = await deriveKeyHash(password, PBKDF2_ITERATIONS.V2)
        const r = await unlockFromCache(password, keyHash, "网络错误，使用离线缓存")
        if (r === "ok") return null
        if (r === "bad-password") return "密码错误"
        return "网络错误，请重试"
      }
    },
    [openConflict, applySession, unlockFromCache],
  )

  // ============ 退出 ============
  const logout = useCallback(() => {
    clearSession()
    resetAuth()
    setKeys([])
    setConflict(null)
    setOfflineMessage(null)
    setUnlocked(false)
  }, [])

  const resolveConflict = useCallback(
    async (choice: "local" | "cloud") => {
      const current = conflict
      setConflict(null)
      if (!current) return
      const mk = masterKeyRef.current
      const kh = keyHashRef.current
      const salt = saltRef.current
      if (!mk || !kh || !salt) return

      try {
        let decrypted: TokenKey[]
        if (choice === "local") {
          decrypted = await decrypt<TokenKey[]>(current.local.encryptedData, mk)
          await apiSave(kh, current.local.encryptedData, salt, CURRENT_VERSION)
          toast("已使用本地数据并同步到云端")
        } else {
          decrypted = await decrypt<TokenKey[]>(current.cloud.data as string, mk)
          await offlineManager.saveOfflineCache(
            kh,
            current.cloud.data as string,
            salt,
            CURRENT_VERSION,
            current.cloud.updatedAt,
          )
          toast("已使用云端数据并更新本地缓存")
        }
        setKeys(decrypted)
        saveSession(await exportKey(mk), kh, salt)
        setOfflineMessage(null)
        setUnlocked(true)
      } catch (error) {
        console.error("冲突解决错误:", error)
        toast.error(isForbidden(error) ? MSG_FORBIDDEN : "数据解密失败，请重新登录")
        if (!isForbidden(error)) logout()
      }
    },
    [conflict, logout],
  )

  // ============ 同步检查（重新联网触发） ============
  const triggerSyncCheck = useCallback(async () => {
    const mk = masterKeyRef.current
    const kh = keyHashRef.current
    const salt = saltRef.current
    if (!mk || !kh || !salt || !offlineManager.isOnline) return
    try {
      const cloudData = await loadKeysFromCloud(kh)
      const offlineData = await offlineManager.getOfflineCache(kh)
      if (
        cloudData.exists &&
        offlineData &&
        offlineManager.detectConflict(offlineData, cloudData.updatedAt || Date.now())
      ) {
        await openConflict(offlineData, cloudData, mk)
      } else if (cloudData.exists) {
        await offlineManager.saveOfflineCache(
          kh,
          cloudData.data as string,
          salt,
          CURRENT_VERSION,
          cloudData.updatedAt,
        )
        const decrypted = await decrypt<TokenKey[]>(cloudData.data as string, mk)
        setKeys(decrypted)
      }
      setOfflineMessage(null)
    } catch (error) {
      console.error("同步检查错误:", error)
    }
  }, [openConflict])

  // ============ 密钥增删改 ============
  const addKey = useCallback(
    async (name: string, secret: string, remark?: string): Promise<string | null> => {
      name = name.trim()
      secret = secret.trim()
      remark = remark?.trim()
      if (!name) return "请输入名称"
      if (!secret) return "请输入密钥"
      if (keys.some((k) => k.name === name)) return "该名称已存在"
      try {
        await generateTOTP(secret)
      } catch {
        return "密钥格式无效"
      }
      const entry: TokenKey = { id: generateId(), name, secret }
      if (remark) entry.remark = remark
      const next = [...keys, entry]
      setKeys(next)
      await saveKeys(next)
      return null
    },
    [keys, saveKeys],
  )

    // 确认交互由 UI 层（ConfirmDialog）负责，这里只做删除
  const deleteKey = useCallback(
    async (id: string) => {
      const next = keys.filter((k) => String(k.id) !== String(id))
      setKeys(next)
      await saveKeys(next)
    },
    [keys, saveKeys],
  )

  const updateKey = useCallback(
    async (id: string, newName: string, remark: string): Promise<string | null> => {
      newName = newName.trim()
      remark = remark.trim()
      if (!newName) return "名称不能为空"
      const key = keys.find((k) => String(k.id) === String(id))
      if (!key) return null
      if (keys.some((k) => k !== key && k.name === newName)) return "该名称已存在"
      // 备注为空则删除该字段，保持数据干净
      const next = keys.map((k) =>
        k === key ? { ...k, name: newName, ...(remark ? { remark } : { remark: undefined }) } : k,
      )
      setKeys(next)
      await saveKeys(next)
      toast("已保存")
      return null
    },
    [keys, saveKeys],
  )

  // ============ 导入导出 ============
  const exportKeys = useCallback(() => {
        if (keys.length === 0) {
      toast("没有可导出的密钥")
      return
    }
    const now = new Date()
    const pad = (n: number) => n.toString().padStart(2, "0")
    const exportedAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
    const exportData = {
      version: 1,
      exported_at: exportedAt,
      keys: keys.map((k) => ({
        name: k.name,
        secret: k.secret,
        ...(k.remark ? { remark: k.remark } : {}),
      })),
    }
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `2fa-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [keys])

    const importKeys = useCallback(() => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".json"
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]
      if (!file) return
      if (file.size > 1024 * 1024) {
        toast.error("文件过大，请选择小于 1MB 的备份文件")
        return
      }
      try {
        const text = await file.text()
        const data = JSON.parse(text) as {
          keys?: Array<{ name?: string; secret?: string; remark?: string }>
        }
        if (!data.keys || !Array.isArray(data.keys)) {
          toast.error("无效的备份文件格式")
          return
        }
        // 去重键: name + secret 组合, 仅当两者都相同才视为重复并跳过
        // 用 \u0000 作分隔符避免 name/secret 拼接产生歧义
        const makeDedupKey = (name: string, secret: string) => `${name}\u0000${secret}`
        const existingKeys = new Set(keys.map((k) => makeDedupKey(k.name, k.secret)))
        const next = [...keys]
        let imported = 0
        let skipped = 0
        for (const item of data.keys) {
          if (!item.name || !item.secret) continue
          const dedupKey = makeDedupKey(item.name, item.secret)
          if (existingKeys.has(dedupKey)) {
            skipped++
            continue
          }
          try {
            await generateTOTP(item.secret)
            const entry: TokenKey = { id: generateId(), name: item.name, secret: item.secret }
            const remark = item.remark?.trim()
            if (remark) entry.remark = remark
            next.push(entry)
            existingKeys.add(dedupKey)
            imported++
          } catch {
            skipped++
          }
        }
        if (imported > 0) {
          setKeys(next)
          await saveKeys(next)
        }
        toast(`导入完成：${imported} 个成功，${skipped} 个跳过`)
      } catch {
        toast.error("导入失败：文件格式错误")
      }
    }
    input.click()
  }, [keys, saveKeys])

    // ============ 初始化（会话恢复） ============
  useEffect(() => {
    let cancelled = false

    // IndexedDB 被其他标签页占用、/api/data 无响应都会让 await 永不 resolve，
    // 这里给每个外部调用加超时，保证 initializing 一定会落到 false
    const withTimeout = <T,>(p: Promise<T>, ms: number, fallback: T): Promise<T> =>
      Promise.race([p, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))])

    const boot = async () => {
      try {
        await withTimeout(offlineManager.init(), 3000, undefined as void)
      } catch (error) {
        console.error("离线管理器初始化失败:", error)
        offlineManager.db = null
      }

      const session = loadSession()
      if (!session) {
        if (!cancelled) setUnlocked(false)
        return
      }

      try {
        const masterKey = await importKey(session.keyStr)
        applyAuth(masterKey, session.keyHash, session.salt)

        if (offlineManager.isOnline) {
          const cloudData = await withTimeout(
            loadKeysFromCloud(session.keyHash),
            8000,
            null,
          ).catch((error) => {
            console.error("云端加载失败，尝试离线:", error)
            return null
          })

          if (cloudData?.exists) {
            const decrypted = await decrypt<TokenKey[]>(cloudData.data as string, masterKey)
            await offlineManager.saveOfflineCache(
              session.keyHash,
              cloudData.data as string,
              session.salt,
              CURRENT_VERSION,
              cloudData.updatedAt,
            )
            if (!cancelled) {
              setKeys(decrypted)
              setUnlocked(true)
            }
            return
          }
        }

        const offlineData = await withTimeout(
          offlineManager.getOfflineCache(session.keyHash),
          3000,
          null,
        )

        if (offlineData) {
          const decrypted = await decrypt<TokenKey[]>(offlineData.encryptedData, masterKey)
          if (!cancelled) {
            setKeys(decrypted)
            setUnlocked(true)
            if (!offlineManager.isOnline) setOfflineMessage("离线模式")
          }
          return
        }
      } catch {
        clearSession()
        resetAuth()
      }
    }

    boot()
      .catch((error) => console.error("初始化异常:", error))
      .finally(() => {
        // 唯一出口：无论成功、失败、超时，这里一定执行
        if (!cancelled) setInitializing(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  return {
    keys,
    unlocked,
    initializing,
    offlineMessage,
    conflict,
    setupPassword,
    unlock,
    logout,
    addKey,
    deleteKey,
    updateKey,
    importKeys,
    exportKeys,
    resolveConflict,
    triggerSyncCheck,
  }
}
