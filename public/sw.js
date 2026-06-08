// Service Worker（离线缓存）。移植自源 public/service-worker.js，
// 并适配 Next.js：precache 仅缓存 '/'（不再有手写 /index.html），导航回退到缓存的 '/'。
// _next/static/* 带内容 hash，走 cache-first 天然安全（hash 变即新 URL）。

const CACHE_VERSION = "v1.0.0"
const STATIC_CACHE = `2fa-static-${CACHE_VERSION}`
const RUNTIME_CACHE = `2fa-runtime-${CACHE_VERSION}`

const PRECACHE_URLS = ["/"]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
      .catch((error) => {
        console.error("[SW] 预缓存失败:", error)
        return self.skipWaiting()
      })
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== STATIC_CACHE && cacheName !== RUNTIME_CACHE) {
              return caches.delete(cacheName)
            }
          })
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener("fetch", (event) => {
  const { request } = event
  const url = new URL(request.url)

  // 只接管 http/https 请求；扩展(chrome-extension:)、data:、blob: 等一律放行给浏览器，
  // 否则 cache.put 会因 scheme 不受支持而抛错（如来自浏览器扩展的请求）
  if (url.protocol !== "http:" && url.protocol !== "https:") return

  // API 请求：仅网络，离线返回 503
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            JSON.stringify({ error: "Network unavailable", offline: true }),
            {
              status: 503,
              statusText: "Service Unavailable",
              headers: { "Content-Type": "application/json" },
            }
          )
      )
    )
    return
  }

  // 仅缓存 GET 请求（POST 等无法被 Cache API 存储），其余放行给浏览器
  if (request.method !== "GET") return

  // 跨域资源（CDN）：cache-first + 网络兜底
  if (url.origin !== location.origin) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse
        return fetch(request)
          .then((response) => {
            if (response.status === 200) {
              const responseToCache = response.clone()
              caches
                .open(RUNTIME_CACHE)
                .then((cache) => cache.put(request, responseToCache))
            }
            return response
          })
          .catch(() => cachedResponse)
      })
    )
    return
  }

  // 本地静态资源（已确保为 GET）：cache-first + 网络兜底
  event.respondWith(
    caches
      .match(request)
      .then((cachedResponse) => {
        if (cachedResponse) return cachedResponse
        return fetch(request).then((response) => {
          if (response.status === 200) {
            const responseToCache = response.clone()
            caches
              .open(RUNTIME_CACHE)
              .then((cache) => cache.put(request, responseToCache))
          }
          return response
        })
      })
      .catch(() => {
        if (request.mode === "navigate") {
          return caches.match("/").then(
            (response) =>
              response ||
              new Response("Offline", {
                status: 503,
                statusText: "Service Unavailable",
                headers: { "Content-Type": "text/plain; charset=utf-8" },
              })
          )
        }
        return new Response("", {
          status: 503,
          statusText: "Service Unavailable",
        })
      })
  )
})

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "CLEAR_CACHE") {
    event.waitUntil(
      caches
        .keys()
        .then((cacheNames) =>
          Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)))
        )
    )
  }
})
