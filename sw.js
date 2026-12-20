/**
 * 楊梅高中 3D 最新消息校園導覽 — PWA Service Worker
 * 策略：
 * - data/news_30days.json 採用「網路優先、快取備援（Network-First）」，確保有網路時讀到最新 30 天公告，離線時仍可完整檢視。
 * - 核心程式碼、樣式與圖示採用「快取優先、背景更新（Stale-While-Revalidate）」。
 */

const CACHE_NAME = "ymhs-3d-news-v1";
const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./styles/main.css",
  "./js/app.js",
  "./js/scene3d.js",
  "./js/news-service.js",
  "./js/audio.js",
  "./data/news_30days.json",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // 最新消息 JSON 資料檔：優先讀取網路最新版本，離線時退回快取
  if (url.pathname.endsWith("/news_30days.json")) {
    event.respondWith(
      fetch(request)
        .then((resp) => {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put("./data/news_30days.json", copy));
          return resp;
        })
        .catch(() => caches.match("./data/news_30days.json"))
    );
    return;
  }

  // 同源靜態資源與 CDN 模組：Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((resp) => {
          if (resp && resp.status === 200 && (url.origin === self.location.origin || url.hostname.includes("jsdelivr.net"))) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, copy));
          }
          return resp;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
