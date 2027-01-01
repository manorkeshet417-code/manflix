// MANFLIX service worker – makes the site installable and keeps the app shell available offline.
// Network first (so updates show up right away); the cache is only a fallback.
const CACHE = "manflix-v14";
const SHELL = ["./", "index.html", "styles.css", "app.js", "config.js", "i18n.js", "install.html", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/favicon-32.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // only this site's own files; Supabase, YouTube, fonts etc. go straight to the network
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.includes("/kit/") || url.pathname.includes("/films/")) return; // films stream straight from the network
  e.respondWith(
    fetch(req, { cache: "no-cache" })
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })
        .then((hit) => hit || (req.mode === "navigate" ? caches.match("index.html") : Response.error())))
  );
});
