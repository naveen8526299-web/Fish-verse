const CACHE_NAME = "fisso-partner-v2";
const OFFLINE_URL = "/offline.html";
const PRECACHE_URLS = [
  OFFLINE_URL,
  "/icons/partner-logo.png",
  "/icons/partner-icon-192.png",
  "/icons/partner-icon-512.png",
  "/manifest-partner.json",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("fisso-partner-") && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never cache partner APIs, orders, payments, or authenticated data
  if (url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => caches.match(OFFLINE_URL))
    );
    return;
  }

  if (req.destination === "image" && url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res.ok && res.type === "basic") {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            }
            return res;
          })
      )
    );
  }
});

// Safe Partner Web Push handler (new orders, alerts, low stock — requires server VAPID dispatch)
self.addEventListener("push", (event) => {
  let payload = { title: "FissoFish Partner Alert", body: "Open dashboard to view update.", url: "/partner" };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = {
        title: String(parsed.title || payload.title).slice(0, 80),
        body: String(parsed.body || payload.body).slice(0, 180),
        url: typeof parsed.url === "string" && parsed.url.startsWith("/partner") ? parsed.url : "/partner",
        tag: parsed.tag ? String(parsed.tag).slice(0, 64) : "fisso-partner",
      };
    }
  } catch {
    // ignore malformed payloads
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/partner-icon-192.png",
      badge: "/icons/partner-icon-192.png",
      tag: payload.tag,
      renotify: false,
      data: { url: payload.url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data && typeof event.notification.data.url === "string"
    ? event.notification.data.url
    : "/partner";
  const safePath = target.startsWith("/partner") ? target : "/partner";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client && client.url.includes(self.location.origin)) {
          client.navigate(safePath);
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(safePath);
    })
  );
});
