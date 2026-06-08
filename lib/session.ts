// 会话存储（sessionStorage，键名 '2fa_session' 与原版一致）

const SESSION_KEY = "2fa_session"

export interface SessionData {
  keyStr: string
  keyHash: string
  salt: string
}

export function saveSession(keyStr: string, keyHash: string, salt: string): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ keyStr, keyHash, salt }))
}

export function loadSession(): SessionData | null {
  const data = sessionStorage.getItem(SESSION_KEY)
  return data ? (JSON.parse(data) as SessionData) : null
}

export function clearSession(): void {
  sessionStorage.removeItem(SESSION_KEY)
}
