const CACHE_NAME = "easypod-companion-v7";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=2.3.0",
  "./extras.css?v=2.3.0",
  "./auth.css?v=2.3.0",
  "./firebase-service.js?v=2.3.0",
  "./app.js?v=2.3.0",
  "./extras.js?v=2.3.0",
  "./auth.js?v=2.3.0",
  "./icon.png",
  "./manifest.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.url.endsWith(".apk") || req.url.includes("firebase") || req.url.includes("googleapis")) return;
  event.respondWith(
    fetch(req, { cache: "no-store" }).then((res) => {
      if (res.ok && res.type === "basic") {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
      }
      return res;
    }).catch(() => caches.match(req).then((cached) => cached || caches.match("./index.html")))
  );
});
