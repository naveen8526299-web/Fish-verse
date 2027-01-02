const CACHE_NAME = "fisso-customer-v2";
const OFFLINE_URL = "/offline.html";
const PRECACHE_URLS = [
  OFFLINE_URL,
  "/icons/customer-logo.png",
  "/icons/customer-icon-192.png",
  "/icons/customer-icon-512.png",
  "/manifest-customer.json",
];

// Never cache private, authenticated, payment, order, or partner/admin paths
const PRIVATE_PREFIXES = [
  "/api/",
  "/admin",
  "/partner",
  "/owner",
  "/account",
  "/orders",
  "/cart",
  "/checkout",
  "/login",
  "/register",
  "/track/",
  "/bill/",
  "/rewards",
  "/wishlist",
  "/subscriptions",
  "/ref/",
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
            .filter(
              (k) =>
                (k.startsWith("fisso-customer-") && k !== CACHE_NAME) ||
                k.startsWith("fishverse-")
            )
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
  if (PRIVATE_PREFIXES.some((p) => url.pathname.startsWith(p))) return;

  // Navigation requests: always network-first, fall back safely to offline.html (no fake offline success)
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => caches.match(OFFLINE_URL))
    );
    return;
  }

  // Public brand icons & static category images only
  if (
    req.destination === "image" ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/images/")
  ) {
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

// Safe Web Push handler (fires only once server-side VAPID keys & consent-gated push dispatch are enabled)
self.addEventListener("push", (event) => {
  let payload = { title: "FissoFish Update", body: "Tap to view your update.", url: "/orders" };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = {
        title: String(parsed.title || payload.title).slice(0, 80),
        body: String(parsed.body || payload.body).slice(0, 180),
        url: typeof parsed.url === "string" && parsed.url.startsWith("/") ? parsed.url : "/orders",
        tag: parsed.tag ? String(parsed.tag).slice(0, 64) : "fisso-update",
      };
    }
  } catch {
    // ignore malformed push payloads
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icons/customer-icon-192.png",
      badge: "/icons/customer-icon-192.png",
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
    : "/";
  const safePath = target.startsWith("/") && !target.startsWith("//") ? target : "/";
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
