/* 离线缓存（仅在 http/https 下生效）。接口请求（外部域名）一律不缓存。version.json 不进缓存。 */
var CACHE = "sx-otome-v4";
var CORE = ["./", "index.html", "styles.css", "manifest.webmanifest", "privacy.html",
  "js/story.js", "js/endless.js", "js/emotion.js", "js/lines.js", "js/dialogues.js", "js/chat.js", "js/llm.js",
  "js/bgm.js", "js/expressions.js", "js/update.js", "js/main.js",
  "assets/bg/bg-training.jpg", "assets/bg/bg-night.jpg", "assets/icon-192.png", "assets/icon-512.png", "assets/icon-180.png",
  "assets/sfx/logo-sting.ogg", "assets/sfx/logo-sting.mp3",
  "assets/chars/sx-angry_glare.webp",
  "assets/chars/sx-angry_shout.webp",
  "assets/chars/sx-annoyed.jpg",
  "assets/chars/sx-arms_crossed_annoyed.webp",
  "assets/chars/sx-blush_flustered.webp",
  "assets/chars/sx-blush_look_away.webp",
  "assets/chars/sx-chin_rest_bored.webp",
  "assets/chars/sx-cold_indifferent.webp",
  "assets/chars/sx-default.jpg",
  "assets/chars/sx-determined.webp",
  "assets/chars/sx-embarrassed_cover_face.webp",
  "assets/chars/sx-embarrassed_scratch_head.webp",
  "assets/chars/sx-head_down_hidden_eyes.webp",
  "assets/chars/sx-jealous_side_eye.webp",
  "assets/chars/sx-listening_curious.webp",
  "assets/chars/sx-lonely_window.webp",
  "assets/chars/sx-looking_back_over_shoulder.webp",
  "assets/chars/sx-nervous_sweat.webp",
  "assets/chars/sx-neutral_calm.webp",
  "assets/chars/sx-night_hoodie_up.webp",
  "assets/chars/sx-pout_sulky.webp",
  "assets/chars/sx-proud_chin_up.webp",
  "assets/chars/sx-rain_wet_hair.webp",
  "assets/chars/sx-reaching_hand.webp",
  "assets/chars/sx-sad_down.webp",
  "assets/chars/sx-serious_focus.webp",
  "assets/chars/sx-serious_gaming.webp",
  "assets/chars/sx-shocked.webp",
  "assets/chars/sx-sleepy.webp",
  "assets/chars/sx-smile.jpg",
  "assets/chars/sx-smirk.jpg",
  "assets/chars/sx-smirk_tease.webp",
  "assets/chars/sx-snicker_cover_mouth.webp",
  "assets/chars/sx-soft.jpg",
  "assets/chars/sx-soft_gentle.webp",
  "assets/chars/sx-startled_close.webp",
  "assets/chars/sx-surprised.jpg",
  "assets/chars/sx-tender_smile.webp",
  "assets/chars/sx-thinking_hand_chin.webp",
  "assets/chars/sx-tired_yawn.webp",
  "assets/chars/sx-uniform_confident.webp",
  "assets/chars/sx-uniform_defeated.webp",
  "assets/chars/sx-uniform_serious.webp",
  "assets/chars/sx-uniform_victory.webp",
  "assets/chars/sx-warm_laugh.webp",
  "assets/chars/sx-wink_wave.webp",
  "assets/chars/sx-wronged_teary.webp"];
self.addEventListener("install", function (e) {
  var urls = CORE.map(function (p) { return new URL(p, self.location).href; });
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(urls); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("message", function (e) {
  if (e.data === "skipWaiting" || (e.data && e.data.type === "SKIP_WAITING")) self.skipWaiting();
});
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (/\/version\.json$/i.test(u.pathname)) {
    e.respondWith(fetch(e.request, { cache: "no-store" }));
    return;
  }
  e.respondWith(caches.match(e.request).then(function (r) {
    return r || fetch(e.request).then(function (resp) {
      var copy = resp.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); return resp;
    });
  }));
});
