/* Offline support: page, code and data = network first (falls back to the saved copy); Leaflet/fonts = saved copy first. */
const C = "trip-v43";
const CORE = ["./", "./index.html", "./css/style.css", "./js/api.js", "./js/logic.js", "./js/ui.js",
  "./data/trip.json", "./data/places.json", "./data/lists.json", "./data/content.json", "./data/basemap.json",
  "./img/pose_phone.jpg", "./img/shop/u_brow.jpg", "./img/shop/lays.jpg", "./img/shop/poysian.jpg", "./img/shop/dubai.jpg", "./img/shop/roti.jpg", "./img/shop/clorets2.jpg", "./img/shop/guava.jpg", "./img/shop/playmore.jpg", "./img/shop/tawandang.jpg", "./img/shop/ricecake.jpg", "./img/shop/popcorn.jpg", "./img/shop/krseaweed.jpg", "./img/shop/u_rosdee2.jpg", "./img/shop/goodmate.jpg", "./img/shop/mayalens.jpg", "./img/shop/mizumi.jpg", "./img/shop/royal.jpg", "./img/shop/maithong.jpg", "./img/shop/pao.jpg", "./img/shop/paoblue.jpg", "./img/shop/khaotaen.jpg", "./img/shop/sarn.jpg", "./img/shop/gcconc.jpg", "./img/shop/chatramue.jpg", "./img/shop/jele.jpg", "./img/shop/p_smoothie.jpg", "./img/shop/p_vitb.jpg", "./img/shop/u_copenn.jpg", "./img/shop/u_afteryou.jpg", "./img/shop/u_cpwonton.jpg", "./img/shop/u_tawan.jpg", "./img/shop/u_mask.jpg", "./img/shop/u_footpatch.jpg", "./img/shop/p_squid.jpg", "./img/shop/u_pejoy.jpg", "./img/shop/u_jaxx.jpg", "./img/shop/u_toast.jpg", "./img/shop/u_clearnose.jpg", "./img/shop/p_hyapad.jpg", "./img/shop/gcspray.jpg", "./img/shop/u_mines.jpg", "./img/shop/u_psily.jpg", "./img/shop/u_postcard.jpg", "./img/shop/u_dazzle.jpg", "./img/shop/u_onest.jpg", "./img/shop/u_snake.jpg", "./img/shop/u_skynlab.jpg", "./img/shop/u_sabina.jpg", "./img/shop/u_scholl.jpg",
  "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    e.respondWith(
      fetch(r).then(res => {
        if (res.ok) { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); }
        return res;
      }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match("./index.html")))
    );
  } else if (/(^|\.)cdnjs\.cloudflare\.com$|fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
      const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); return res;
    })));
  }
});
