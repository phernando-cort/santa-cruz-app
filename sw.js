// Santa Cruz App — Service worker PWA (funciona sin internet).
// Este archivo va en la RAÍZ del repo (al lado de index.html), NO dentro de src/.
// En cada nueva versión publicada, subir V a sc-v6, sc-v7...
const V = "sc-v-mobile-fix";
const CACHE = "santacruz-" + V;
const CORE = [
  "./",
  "index.html",
  "src/styles.css",
  "src/pwa/manifest.webmanifest",
  "src/pwa/icon-192.png",
  "src/pwa/icon-512.png",
  "src/gcal-seed.json",
  "src/app.js",
  "src/i18n.js",
  "src/i18n-content.js",
  "src/content.js",
  "src/content-ui.js",
  "src/sync.js",
  "src/sync-cloud.js",
  "src/cloud-config.js",
  "src/gcal.js",
  "src/saints.js",
  "src/lectionary/litcal.js",
  "src/daily-citations.js",
  "src/daily-extra.js",
  "src/i18n-parish.js",
  "src/vendor/lectionary-daily.js",
  "src/vendor/saints-data.js",
  "src/vendor/saints-es.js",
  "src/vendor/saints-extra.js",
  "src/usccb.js",
  "src/usccb-prayers.js",
  "src/missal.js",
  "src/confesion.js",
  "src/pastoral.js",
  "src/pastoral-pub.js",
  "src/visitas.js",
  "src/estudio.html",
  "src/parish-schedule.js",
  "src/data.js",
  "src/calendario-extra.js"
];
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then((c) =>
      Promise.allSettled(
        CORE.map((u) =>
          fetch(u, { cache: "no-cache" }).then((r) => { if (r && r.ok) return c.put(u, r); }).catch(() => {})
        )
      )
    )
  );
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE && (k.indexOf("santacruz-") === 0 || k.indexOf("sc-") === 0)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .catch(() => {})
  );
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  // Noticias en vivo: las APIs externas van directo a la red, sin caché.
  const host = url.hostname || "";
  if (host === "api.rss2json.com" || host === "api.allorigins.win") {
    e.respondWith(fetch(e.request));
    return;
  }
  if (url.origin !== self.location.origin) return; // Supabase/Google: siempre por red
  // Network-First para la carcasa de la app: los feligreses ven las mejoras al instante.
  const key = url.pathname;
  const fresh = key === "/" || key.endsWith("/index.html") || key.endsWith("src/app.js") || key.endsWith("src/styles.css");
  if (fresh) {
    e.respondWith(
      fetch(e.request, { cache: "no-store" }).then((r) => {
        if (r && r.ok) {
          const copy = r.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return r;
      }).catch(() => {
        return caches.match(e.request).then((hit) => {
          if (hit) return hit;
          if (e.request.mode === "navigate") return caches.match("index.html");
          throw new Error("offline");
        });
      })
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).then((r) => {
        if (r && r.ok) {
          const copy = r.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return r;
      }).catch(() => {
        if (e.request.mode === "navigate") return caches.match("index.html");
        throw new Error("offline");
      });
    })
  );
});
