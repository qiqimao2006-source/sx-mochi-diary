/* 离线缓存（仅在 http/https 下生效）。接口请求（外部域名）一律不缓存。 */
var CACHE = "sx-otome-v1";
var CORE = ["./", "index.html", "styles.css", "manifest.webmanifest",
  "js/story.js", "js/endless.js", "js/emotion.js", "js/lines.js", "js/chat.js", "js/llm.js", "js/main.js",
  "assets/chars/sx-default.jpg", "assets/chars/sx-smirk.jpg", "assets/chars/sx-annoyed.jpg",
  "assets/chars/sx-surprised.jpg", "assets/chars/sx-soft.jpg", "assets/chars/sx-smile.jpg",
  "assets/bg/bg-training.jpg", "assets/bg/bg-night.jpg", "assets/icon-192.png", "assets/icon-512.png", "assets/icon-180.png"];
self.addEventListener("install", function (e) {
  var urls = CORE.map(function (p) { return new URL(p, self.location).href; });
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(urls); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request).then(function (r) {
    return r || fetch(e.request).then(function (resp) {
      var copy = resp.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); return resp;
    });
  }));
});
