/* 背景音乐（无语音）。曲目均为可合法使用的 CC BY 4.0 / CC0 作品，详见 SXBgm.credits。 */
(function (root) {
  "use strict";
  var BY = "https://creativecommons.org/licenses/by/4.0/";
  var CC0 = "https://creativecommons.org/publicdomain/zero/1.0/";
  var INC = "https://incompetech.com/music/royalty-free/index.html?keywords=";
  var TRACKS = {
    "beauty-flow": { file: "assets/bgm/beauty-flow.mp3", title: "Beauty Flow", author: "Kevin MacLeod", license: "CC BY 4.0", licenseUrl: BY, url: INC + "Beauty+Flow", site: "incompetech.com" },
    "almost-bliss": { file: "assets/bgm/almost-bliss.mp3", title: "Almost Bliss", author: "Kevin MacLeod", license: "CC BY 4.0", licenseUrl: BY, url: INC + "Almost+Bliss", site: "incompetech.com" },
    "bit-quest": { file: "assets/bgm/bit-quest.mp3", title: "Bit Quest", author: "Kevin MacLeod", license: "CC BY 4.0", licenseUrl: BY, url: INC + "Bit+Quest", site: "incompetech.com" },
    "sad-trio": { file: "assets/bgm/sad-trio.mp3", title: "Sad Trio", author: "Kevin MacLeod", license: "CC BY 4.0", licenseUrl: BY, url: INC + "Sad+Trio", site: "incompetech.com" },
    "water-prelude-rain": { file: "assets/bgm/water-prelude-rain.mp3", title: "Water Prelude（混入雨声）", author: "Kevin MacLeod（钢琴）· Ylmir（雨声）", license: "CC BY 4.0 + CC0", licenseUrl: BY, url: INC + "Water+Prelude", url2: "https://opengameart.org/content/rain-loopable", site: "incompetech.com / OpenGameArt" },
    "healing": { file: "assets/bgm/healing.mp3", title: "Healing", author: "Kevin MacLeod", license: "CC BY 4.0", licenseUrl: BY, url: INC + "Healing", site: "incompetech.com" },
    "bittersweet": { file: "assets/bgm/bittersweet.mp3", title: "Bittersweet", author: "Kevin MacLeod", license: "CC BY 4.0", licenseUrl: BY, url: INC + "Bittersweet", site: "incompetech.com" },
    "lasting-hope": { file: "assets/bgm/lasting-hope.mp3", title: "Lasting Hope", author: "Kevin MacLeod", license: "CC BY 4.0", licenseUrl: BY, url: INC + "Lasting+Hope", site: "incompetech.com" }
  };
  var CUE = {
    title: "beauty-flow", hub: "beauty-flow",
    meet: "almost-bliss", replay: "bit-quest", defeat: "sad-trio",
    rain: "water-prelude-rain", private: "healing", chat: "healing",
    "end-distant": "sad-trio", "end-tentative": "bittersweet",
    "end-warm": "healing", "end-best": "lasting-hope",
    "end-away": "bittersweet", "end-partners": "almost-bliss"
  };
  var FADE = 1.0;
  var ctx = null, unlocked = false, slots = null, currentId = null, currentSlot = null, pending = null, fadeTimer = null, held = false;

  function saveObj() {
    try { if (root.__SX && root.__SX.save) return root.__SX.save(); } catch (e) {}
    try { return JSON.parse(localStorage.getItem("sx_otome_save_v1") || "{}"); } catch (e) { return {}; }
  }
  function enabled() { return saveObj().music !== false; }
  function vol() { var v = saveObj().musicVol; return (v >= 0 && v <= 1) ? v : 0.7; }

  function ensureCtx() {
    if (!ctx) ctx = new (root.AudioContext || root.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    unlocked = true;
    return ctx;
  }
  function pair() {
    ensureCtx();
    if (!slots) {
      slots = [0, 1].map(function () {
        var el = new Audio();
        el.loop = true; el.preload = "auto";
        var g = ctx.createGain(); g.gain.value = 0;
        ctx.createMediaElementSource(el).connect(g); g.connect(ctx.destination);
        return { el: el, gain: g };
      });
    }
    return slots;
  }

  function startTrack(id) {
    if (!TRACKS[id]) return;
    var p = pair(), next = currentSlot === p[0] ? p[1] : p[0], prev = currentSlot;
    var path = new URL(TRACKS[id].file, document.baseURI).href;
    if (next.el.src !== path) { next.el.src = path; next.el.currentTime = 0; }
    var t = ctx.currentTime;
    next.gain.gain.cancelScheduledValues(t);
    next.gain.gain.setValueAtTime(0, t);
    next.gain.gain.linearRampToValueAtTime(vol(), t + FADE);
    var pr = next.el.play();
    if (pr && pr.catch) pr.catch(function () { pending = id; });
    if (prev && prev !== next) {
      prev.gain.gain.cancelScheduledValues(t);
      prev.gain.gain.setValueAtTime(prev.gain.gain.value, t);
      prev.gain.gain.linearRampToValueAtTime(0, t + FADE);
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(function () { try { if (currentSlot !== prev) prev.el.pause(); } catch (e) {} }, FADE * 1000 + 80);
    }
    currentSlot = next; currentId = id;
  }

  function play(cue) {
    var id = CUE[cue] || cue;
    if (!TRACKS[id]) return;
    currentId = id;
    if (!enabled()) { fadeOut(); return; }
    if (currentSlot && currentSlot.el.src.indexOf(TRACKS[id].file) >= 0 && !currentSlot.el.paused) return;
    if (held || !unlocked) { pending = id; return; }
    startTrack(id);
  }
  function fadeOut() {
    if (!slots || !ctx) return;
    var t = ctx.currentTime;
    slots.forEach(function (s) {
      s.gain.gain.cancelScheduledValues(t);
      s.gain.gain.setValueAtTime(s.gain.gain.value, t);
      s.gain.gain.linearRampToValueAtTime(0, t + 0.3);
    });
    setTimeout(function () { slots.forEach(function (s) { try { s.el.pause(); } catch (e) {} }); currentSlot = null; }, 360);
  }
  function unlock() {
    try {
      ensureCtx();
      pair();
      if (!enabled()) return;
      if (held) return; // 片头 Logo 期间只解锁音频上下文，不开始 BGM
      var id = pending || currentId;
      pending = null;
      if (id) startTrack(id);
    } catch (e) { /* ignore */ }
  }
  function hold() { held = true; }
  function release() {
    held = false;
    if (!enabled()) return;
    var id = pending || currentId;
    if (id && unlocked) { pending = null; if (!(currentSlot && currentSlot.el.src.indexOf(TRACKS[id].file) >= 0 && !currentSlot.el.paused)) startTrack(id); }
  }
  function isHeld() { return held; }
  function sync() {
    if (held) return;
    if (!enabled()) { fadeOut(); return; }
    if (currentSlot && ctx && !currentSlot.el.paused) {
      var t = ctx.currentTime;
      currentSlot.gain.gain.cancelScheduledValues(t);
      currentSlot.gain.gain.linearRampToValueAtTime(vol(), t + 0.12);
    } else if (currentId) unlock();
  }

  document.addEventListener("pointerdown", function () { unlock(); }, true);
  document.addEventListener("keydown", function () { unlock(); }, true);
  document.addEventListener("visibilitychange", function () {
    if (!currentId) return;
    if (document.hidden) {
      if (slots) slots.forEach(function (s) { try { s.el.pause(); } catch (e) {} });
    } else if (enabled()) unlock();
  });

  function creditsHTML() {
    var lines = ["<strong>音乐致谢</strong>（可合法使用，非原作曲目）"];
    var seen = {};
    Object.keys(TRACKS).forEach(function (k) {
      var t = TRACKS[k]; if (seen[t.title]) return; seen[t.title] = 1;
      lines.push("「" + t.title + "」— " + t.author + " · " + t.license);
    });
    lines.push('Kevin MacLeod 作品须署名，许可：<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>，来源 <a href="https://incompetech.com" target="_blank" rel="noopener">incompetech.com</a>。雨声「Rain (loopable)」由 Ylmir 发布于 OpenGameArt，<a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0</a>。');
    return lines.join("<br />");
  }

  function isPlaying() { return !!(currentSlot && currentSlot.el && !currentSlot.el.paused); }
  root.SXBgm = { play: play, sync: sync, unlock: unlock, hold: hold, release: release, isHeld: isHeld, isPlaying: isPlaying, tracks: TRACKS, cues: CUE, creditsHTML: creditsHTML };
})(typeof self !== "undefined" ? self : this);
