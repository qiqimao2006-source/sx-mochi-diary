/* 主程序：界面、剧情引擎、存档、无尽模式、分享日常、设置。（非官方同人，仅供个人娱乐） */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var STORY = window.SXStory, ENDLESS = window.SXEndless, LLM = window.SXLLM, EMO = window.SXEmotion, CHAT = window.SXChat;

  /* ================== 档位 ================== */
  var TIERS = [
    { n: "冷淡", at: 0, d: "他还把你当成普通同事，嘴硬又疏远。" },
    { n: "留意", at: 25, d: "他开始偷偷留意你，只是嘴上从不承认。" },
    { n: "熟络", at: 40, d: "别扭地熟了起来，他会用「顺路」做借口靠近你。" },
    { n: "暧昧", at: 55, d: "目光会停留，沉默会发烫，他开始不知所措。" },
    { n: "亲近", at: 75, d: "他不再躲你的视线，嘴硬之下全是温柔。" },
    { n: "专属", at: 100, d: "只对你一个人别扭，也只对你一个人坦率。" }
  ];
  var ENDLESS_CAP = 150;
  function tierOf(aff) { var t = 0; for (var i = 0; i < TIERS.length; i++) if (aff >= TIERS[i].at) t = i; return t; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ================== 存档 ================== */
  var SAVE_KEY = "sx_otome_save_v1";
  var save = loadSave();
  function defaults() {
    return { name: "你", run: null, endings: {}, best: 0, sound: true, splash: "all",
      music: true, musicVol: 0.7,
      endless: { unlocked: false, aff: 0, recent: [], plays: 0 },
      chat: [], chatMeta: { lastGain: 0, day: "", n: 0 } };
  }
  function loadSave() {
    var d = defaults(), s = null;
    try { s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); } catch (e) { s = null; }
    if (s && typeof s === "object") {
      for (var k in s) d[k] = s[k];
      d.endless = Object.assign({ unlocked: false, aff: 0, recent: [], plays: 0 }, s.endless || {});
      d.chatMeta = Object.assign({ lastGain: 0, day: "", n: 0 }, s.chatMeta || {});
      if (["all", "logo", "off"].indexOf(d.splash) < 0) d.splash = "all";
      if (typeof d.music !== "boolean") d.music = true;
      if (!(d.musicVol >= 0 && d.musicVol <= 1)) d.musicVol = 0.7;
    }
    return d;
  }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }

  /* ================== 通用 UI ================== */
  var screens = ["screen-splash", "screen-title", "screen-name", "screen-game", "screen-hub", "screen-chat", "screen-ending", "screen-gallery"];
  function showScreen(id) {
    screens.forEach(function (s) { $(s).classList.toggle("active", s === id); });
    if (id !== "screen-chat") resetViewport();
  }
  var toastTimer;
  function toast(msg, ms) {
    var t = $("toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, ms || 1800);
  }

  /* ---- 声音（原创、极简 WebAudio）---- */
  var actx = null;
  function audio() {
    if (!save.sound) return null;
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
    if (actx && actx.state === "suspended") actx.resume();
    return actx;
  }
  function beep(freq, dur, vol, when) {
    var c = audio(); if (!c) return;
    var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + (when || 0);
    o.type = "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function sfxTick() { beep(620, 0.05, 0.012); }
  function sfxUp() { beep(784, 0.18, 0.04); beep(1047, 0.28, 0.04, 0.09); }
  function sfxDown() { beep(330, 0.25, 0.035); }

  /* ---- 立绘 ---- */
  function hasExp(id) { return window.SX_EXPR ? SX_EXPR.has(id) : ["default","smirk","annoyed","surprised","soft","smile"].indexOf(id) >= 0; }
  function expSrc(id) { return window.SX_EXPR ? SX_EXPR.src(id) : ("assets/chars/sx-" + (id || "default") + ".jpg"); }
  (window.SX_EXPR ? SX_EXPR.ids().slice(0, 6) : ["default","smirk","annoyed","surprised","soft","smile"]).forEach(function (e) { var i = new Image(); i.src = expSrc(e); });
  ["training", "night"].forEach(function (b) { var i = new Image(); i.src = "assets/bg/bg-" + b + ".jpg"; });
  var pA = $("portrait-a"), pB = $("portrait-b"), front = pA, curExp = "default";
  pA.src = expSrc("default");
  pA.setAttribute("data-exp", "default");
  function setPortrait(exp) {
    if (!exp || exp === curExp || !hasExp(exp)) return;
    curExp = exp;
    var back = front === pA ? pB : pA;
    back.src = expSrc(exp);
    back.setAttribute("data-exp", exp);
    back.classList.remove("hidden"); front.classList.add("hidden"); front = back;
  }
  function resetPortrait(exp) { curExp = ""; setPortrait(exp || "default"); }
  function preloadSteps(steps, seen) {
    seen = seen || {};
    (steps || []).forEach(function (s) {
      if (s && s.exp && hasExp(s.exp)) { if (!seen[s.exp]) { seen[s.exp] = 1; var im = new Image(); im.src = expSrc(s.exp); } }
      if (s && s.choice) s.choice.forEach(function (o) { if (o.e) { if (!seen[o.e] && hasExp(o.e)) { seen[o.e] = 1; var im2 = new Image(); im2.src = expSrc(o.e); } } preloadSteps(o.then, seen); });
      if (s && s.then) preloadSteps(s.then, seen);
      if (s && s.else) preloadSteps(s.else, seen);
    });
  }

  function setBg(name) { $("bg").className = "bg " + (name || "training"); }
  function setClose(on) { $("portrait-wrap").classList.toggle("close", !!on); $("close-glow").classList.toggle("on", !!on); }
  function setRain(on) { $("rain").hidden = !on; }
  function setDawn(on) { $("dawn").hidden = !on; }
  function shake() { var w = $("portrait-wrap"); w.classList.remove("shake"); void w.offsetWidth; w.classList.add("shake"); }

  /* ---- 特效 ---- */
  function heartAt(x, y, small) {
    var layer = $("fx-layer"), r = layer.getBoundingClientRect();
    var h = document.createElement("span"); h.className = "fx-heart"; h.textContent = "♥";
    h.style.left = (x - r.left) + "px"; h.style.top = (y - r.top) + "px";
    h.style.setProperty("--dx", (Math.random() * 40 - 20) + "px");
    if (small) h.style.fontSize = "16px";
    layer.appendChild(h); setTimeout(function () { h.remove(); }, 1000);
  }
  function floatDelta(n) {
    var d = document.createElement("div"); d.className = "fx-delta " + (n > 0 ? "up" : "down");
    d.textContent = "好感 " + (n > 0 ? "+" : "−") + Math.abs(n) + (n > 0 ? " ♥" : "");
    $("fx-layer").appendChild(d); setTimeout(function () { d.remove(); }, 1400);
    var aff = document.querySelector("#screen-game .aff"); aff.classList.remove("bump"); void aff.offsetWidth; aff.classList.add("bump");
    if (n > 0) {
      var r = aff.getBoundingClientRect();
      for (var i = 0; i < Math.min(5, n); i++) setTimeout(function () { heartAt(r.left + 24 + Math.random() * 60, r.top + 18, true); }, i * 90);
      sfxUp();
    } else sfxDown();
  }

  /* ================== 剧情引擎 ================== */
  var E = null;      // 当前流程
  var lineEl = $("line-text"), tapHint = $("tap-hint"), plate = $("nameplate");

  function nameOf() { return save.name || "你"; }
  function fill(t) { return String(t || "").split("{n}").join(nameOf()); }

  function updateAffUI(aff) {
    var tier = tierOf(aff);
    $("aff-fill").style.width = clamp(aff, 0, 100) + "%";
    $("aff-tier").textContent = TIERS[tier].n;
    $("aff-num").textContent = Math.round(aff);
  }

  function startFlow(steps, o) {
    clearInterval(E && E.timer);
    E = { queue: steps.slice(), mode: o.mode, getAff: o.getAff, setAff: o.setAff, onEnd: o.onEnd, typing: false, full: "", timer: null, wait: null, gained: 0 };
    showScreen("screen-game");
    $("choices").hidden = true; $("choices").innerHTML = "";
    lineEl.textContent = ""; plate.className = "nameplate none"; tapHint.style.visibility = "hidden";
    setBg(o.bg); setRain(!!o.rain); setDawn(!!o.dawn); setClose(false);
    resetPortrait(o.exp || "default");
    updateAffUI(E.getAff());
    if (o.intro) {
      $("sc-title").textContent = o.intro.title; $("sc-sub").textContent = o.intro.sub; $("scene-card").hidden = false;
      E.wait = "card";
      E.cardTimer = setTimeout(endCard, o.intro.ms || 1900);
    } else next();
  }
  function endCard() {
    if (!E || E.wait !== "card") return;
    clearTimeout(E.cardTimer); $("scene-card").hidden = true; E.wait = null; next();
  }

  function applyDelta(n) {
    if (!n) return;
    var cap = E.mode === "event" ? ENDLESS_CAP : 100;
    var before = E.getAff(), after = clamp(before + n, 0, cap);
    E.setAff(after); E.gained += (after - before);
    updateAffUI(after);
    if (after !== before) floatDelta(after - before);
  }

  function next() {
    if (!E) return;
    var s = E.queue.shift();
    if (!s) { var f = E.onEnd; if (f) f(); return; }
    if (s.ifAff != null) { E.queue = (E.getAff() >= s.ifAff ? s.then : s.else).concat(E.queue); return next(); }
    if (s.ifTier != null) { E.queue = (tierOf(E.getAff()) >= s.ifTier ? s.then : s.else).concat(E.queue); return next(); }
    if (s.ifFlag != null) { var on = !!(run && run.flags && run.flags[s.ifFlag]); E.queue = (on ? s.then : (s.else || [])).concat(E.queue); return next(); }
    if (s.choice) return showChoices(s.choice);
    if (!s.w) { if (s.d != null) applyDelta(s.d); return next(); }
    showLine(s);
  }

  function showLine(s) {
    if (s.bg) setBg(s.bg);
    if (s.rain != null) setRain(s.rain);
    if (s.close != null) setClose(s.close);
    if (s.exp) setPortrait(s.exp);
    if (s.shake) shake();
    if (s.skip || !s.t) return next();
    var text = fill(s.t);
    if (s.w === "sx") { plate.className = "nameplate"; plate.textContent = "孙翔"; lineEl.className = "line-text"; }
    else if (s.w === "me") { plate.className = "nameplate me"; plate.textContent = nameOf(); lineEl.className = "line-text"; }
    else { plate.className = "nameplate none"; lineEl.className = "line-text narr"; }
    E.wait = "tap"; tapHint.style.visibility = "hidden";
    typeText(text);
  }
  function typeText(text) {
    clearInterval(E.timer);
    var i = 0; E.full = text; E.typing = true; lineEl.textContent = "";
    E.timer = setInterval(function () {
      i++; lineEl.textContent = text.slice(0, i);
      if (i % 3 === 0) sfxTick();
      if (i >= text.length) finishTyping();
    }, 24);
  }
  function finishTyping() {
    if (!E) return;
    clearInterval(E.timer); E.typing = false; lineEl.textContent = E.full; tapHint.style.visibility = "visible";
  }

  function showChoices(opts) {
    var tier = tierOf(E.getAff());
    var list = opts.filter(function (o) { return o.min == null || tier >= o.min; });
    var box = $("choices"); box.innerHTML = ""; E.wait = "choice";
    tapHint.style.visibility = "hidden";
    list.forEach(function (o) {
      var b = document.createElement("button"); b.type = "button"; b.className = "choice"; b.textContent = fill(o.t);
      b.addEventListener("click", function (ev) { ev.stopPropagation(); pick(o); });
      box.appendChild(b);
    });
    box.hidden = false;
  }
  function pick(o) {
    if (!E || E.wait !== "choice") return;
    $("choices").hidden = true; $("choices").innerHTML = ""; E.wait = null;
    applyDelta(o.d || 0);
    if (run && E.mode === "story") {
      if (!run.flags) run.flags = {};
      if (o.flag) run.flags[o.flag] = true;
      if (o.pro) run.pro = (run.pro || 0) + 1;
      persistRun();
    }
    var isAct = /^（[^）]*）$/.test(o.t);
    var line = { w: isAct ? "n" : "me", t: o.t, exp: o.e };
    E.queue = [line].concat(o.then || []).concat(E.queue);
    next();
  }

  $("screen-game").addEventListener("click", function (ev) {
    if (!E) return;
    var r = $("fx-layer").getBoundingClientRect();
    if (ev.clientY > r.top + 56) heartAt(ev.clientX, ev.clientY, true);
    audio();
    if (E.wait === "card") return endCard();
    if (E.wait === "choice") return;
    if (E.wait === "tap") { if (E.typing) finishTyping(); else next(); }
  });

  /* ================== 主线 ================== */
  var run = null;
  function persistRun() {
    if (!run) return;
    save.run = { scene: run.scene, aff: run.aff, flags: run.flags || {}, pro: run.pro || 0 };
    persist();
  }
  function endingById(id) {
    var list = STORY.endings;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[0];
  }
  function newRun() { run = { scene: 0, aff: STORY.START_AFF, flags: {}, pro: 0 }; persistRun(); playScene(0); }
  function playScene(i) {
    var sc = STORY.scenes[i];
    run.scene = i; persistRun();
    preloadSteps(sc.steps);
    if (window.SXBgm) window.SXBgm.play(sc.cue || ["meet","replay","defeat","rain","private"][i] || "meet");
    startFlow(sc.steps, {
      mode: "story", bg: sc.bg, rain: !!sc.rain, dawn: !!sc.dawn, exp: "default",
      getAff: function () { return run.aff; }, setAff: function (v) { run.aff = v; persistRun(); },
      intro: { title: sc.title, sub: sc.sub },
      onEnd: function () { if (i + 1 < STORY.scenes.length) playScene(i + 1); else playEnding(); }
    });
  }
  function pickEnding(aff) {
    var T = STORY.THRESH || { tentative: 30, warm: 54, best: 92 };
    var flags = (run && run.flags) || {};
    var pro = (run && run.pro) || 0;
    /* 隐藏结局始终最优先，内容与门槛不变。 */
    if (aff >= T.best) return endingById("best");
    /* 旗帜结局优先于普通好感阈值，但不会压过隐藏结局。异地优先于搭档。 */
    if (flags.awayYes && aff >= 30) return endingById("away");
    if (pro >= 4 && aff >= T.warm) return endingById("partners");
    if (aff >= T.warm) return endingById("warm");
    if (aff >= T.tentative) return endingById("tentative");
    return endingById("distant");
  }
  function playEnding() {
    var e = pickEnding(run.aff);
    startFlow(e.steps, {
      mode: "ending", bg: e.bg, exp: e.exp,
      getAff: function () { return run.aff; }, setAff: function (v) { run.aff = v; },
      intro: { title: e.tag, sub: e.title, ms: 2200 },
      onEnd: function () { showEnding(e); }
    });
  }
  function showEnding(e) {
    if (window.SXBgm) window.SXBgm.play("end-" + e.id);
    var first = !yuwenReady();
    save.endings[e.id] = true; save.best = Math.max(save.best || 0, Math.round(run.aff));
    save.endless.unlocked = true; save.endless.aff = Math.max(save.endless.aff || 0, run.aff);
    save.run = null; persist();
    $("ending-tag").textContent = e.tag; $("ending-title").textContent = e.title; $("ending-body").textContent = e.body;
    $("ending-aff").textContent = Math.round(run.aff) + "　·　" + TIERS[tierOf(run.aff)].n;
    $("ending-unlock").hidden = !first;
    showScreen("screen-ending");
    E = null; refreshTitle();
  }

  /* ================== 标题 / 回忆 ================== */
  var END_META = {
    distant: { label: "结局一", title: "各自的赛场" },
    tentative: { label: "结局二", title: "试探" },
    warm: { label: "结局三", title: "别扭的温柔" },
    best: { label: "隐藏结局", title: "只对你说" },
    away: { label: "结局五", title: "异地的赛季" },
    partners: { label: "结局六", title: "最好的搭档" }
  };
  function yuwenReady() {
    if (save.endless && save.endless.unlocked) return true;
    if (window.CHAT && CHAT.gate) return !!CHAT.gate(save).unlocked;
    var n = 0;
    if (save.run && typeof save.run.scene === "number") n = save.run.scene;
    if (save.dlg && typeof save.dlg.maxDone === "number") n = Math.max(n, save.dlg.maxDone);
    var e = save.endings || {};
    for (var k in e) if (e[k]) return true;
    return n >= 5;
  }
  function ensureYuwenAff() {
    if (!save.endless) save.endless = { unlocked: false, aff: 0, recent: [], plays: 0 };
    if (save.endless.seeded) return;
    var story = (save.run && typeof save.run.aff === "number") ? save.run.aff : 0;
    var seed = Math.max(save.endless.aff || 0, story, save.best || 0);
    if (!seed) seed = (STORY && STORY.START_AFF) || 20;
    save.endless.aff = seed;
    save.endless.seeded = true;
    persist();
  }
  function refreshTitle() {
    $("btn-continue").hidden = !save.run;
    var un = yuwenReady();
    $("btn-endless").disabled = !un;
    var lock = $("endless-lock");
    lock.textContent = "剧情通过第五章解锁";
    lock.hidden = un;
    if (un && !save.endless.unlocked && !save.endless.notified) {
      save.endless.notified = true;
      persist();
    }
    var chat = $("btn-title-chat");
    if (chat) { var cg = CHAT.gate(save); chat.hidden = false; chat.classList.toggle("locked", !cg.unlocked); chat.textContent = cg.unlocked ? "和他聊聊" : "🔒 和他聊聊"; chat.title = cg.unlocked ? "" : cg.hint; }
    var badges = document.querySelectorAll("#title-endings .end-badge");
    for (var i = 0; i < badges.length; i++) {
      var id = badges[i].getAttribute("data-end");
      var on = !!(save.endings && save.endings[id]);
      badges[i].classList.toggle("lit", on);
      var meta = END_META[id] || { label: "结局", title: "" };
      badges[i].setAttribute("aria-label", on ? ("已解锁：" + meta.label + "「" + meta.title + "」") : (meta.label + " 未解锁"));
    }
  }
  var titleHintTimer = null;
  var titleMenuReady = true;
  function enterTitle(opts) {
    opts = opts || {};
    var root = $("screen-title");
    var hint = !!opts.hint && !reduceMotion;
    clearTimeout(titleHintTimer);
    root.classList.remove("await-tap", "entered", "from-hint", "instant");
    var shift = root.querySelector(".title-art-shift");
    if (shift) shift.style.transform = "";
    if (hint) {
      titleMenuReady = false;
      root.classList.add("await-tap");
      titleHintTimer = setTimeout(function () { revealTitleMenu(); }, 2200);
    } else {
      titleMenuReady = true;
      root.classList.add("entered");
      if (opts.instant) root.classList.add("instant");
    }
  }
  function revealTitleMenu() {
    if (titleMenuReady) return;
    titleMenuReady = true;
    clearTimeout(titleHintTimer);
    var root = $("screen-title");
    root.classList.remove("await-tap");
    void root.offsetWidth;
    root.classList.add("entered", "from-hint");
  }
  function goTitle(opts) {
    opts = opts || {};
    refreshTitle();
    enterTitle({ hint: !!opts.hint, instant: !!opts.instant });
    if (window.SXBgm && opts.music !== false) window.SXBgm.play("title");
    showScreen("screen-title");
  }
  function openName() { $("player-name").value = save.name && save.name !== "你" ? save.name : ""; showScreen("screen-name"); }
  $("btn-start").addEventListener("click", function () { audio(); openName(); });
  $("btn-name-back").addEventListener("click", function () { goTitle({ instant: true }); });
  $("btn-name-ok").addEventListener("click", function () {
    save.name = ($("player-name").value || "").trim().slice(0, 8) || "你"; persist(); newRun();
  });
  $("player-name").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); $("btn-name-ok").click(); } });
  $("btn-continue").addEventListener("click", function () {
    audio();
    if (!save.run) return;
    run = { scene: save.run.scene, aff: save.run.aff, flags: save.run.flags || {}, pro: save.run.pro || 0 }; playScene(run.scene);
  });
  $("btn-replay").addEventListener("click", function () { openName(); });
  $("btn-to-title").addEventListener("click", function () { goTitle({ instant: true }); });
  $("btn-end-endless").addEventListener("click", function () { openHub(); });
  $("btn-endless").addEventListener("click", function () { if (!yuwenReady()) { toast("🔒 剧情通过第五章解锁", 2200); return; } audio(); openHub(); });
  $("btn-title-chat").addEventListener("click", function () { openChat(); });
  $("title-hint").addEventListener("click", function (e) { e.stopPropagation(); revealTitleMenu(); });
  $("screen-title").addEventListener("click", function (e) {
    if (!titleMenuReady) { e.preventDefault(); revealTitleMenu(); }
  });
  $("title-endings").addEventListener("click", function () { $("btn-gallery").click(); });
  (function () {
    var shift = document.querySelector(".title-art-shift");
    if (!shift) return;
    $("screen-title").addEventListener("pointermove", function (e) {
      if (reduceMotion || !$("screen-title").classList.contains("active")) return;
      var r = $("screen-title").getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      shift.style.transform = "translate(" + (x * 14).toFixed(1) + "px," + (y * 8).toFixed(1) + "px)";
    });
    $("screen-title").addEventListener("pointerleave", function () { shift.style.transform = ""; });
  })();

  $("btn-gallery").addEventListener("click", function () {
    var ul = $("ending-list"); ul.innerHTML = "";
    STORY.endings.forEach(function (e) {
      var li = document.createElement("li"), got = !!save.endings[e.id];
      if (!got) li.className = "locked";
      li.innerHTML = "<b></b><span></span>";
      li.querySelector("b").textContent = got ? e.title : "？？？";
      li.querySelector("span").textContent = got ? e.body : (e.id === "best" ? "隐藏结局。需要好感度足够高。" : (e.id === "away" || e.id === "partners" ? "尚未达成。" : "尚未达成。"));
      ul.appendChild(li);
    });
    var li2 = document.createElement("li"); li2.innerHTML = "<b></b><span></span>";
    li2.querySelector("b").textContent = "最高好感";
    if (yuwenReady()) ensureYuwenAff();
    li2.querySelector("span").textContent = (save.best || 0) + (yuwenReady() ? "　·　余温 · 当前好感 " + Math.round(save.endless.aff) : "");
    ul.appendChild(li2);
    showScreen("screen-gallery");
  });
  $("btn-gallery-back").addEventListener("click", function () { goTitle({ instant: true }); });

  $("btn-menu").addEventListener("click", function (ev) {
    ev.stopPropagation();
    if (!E) return;
    if (E.mode === "event") { finishEvent(true); return; }
    if (window.confirm("返回标题？进度会保留在本幕开头。")) { clearInterval(E.timer); clearTimeout(E.cardTimer); E = null; goTitle({ instant: true }); }
  });

  /* ================== 无尽模式 ================== */
  var IDLE = [
    ["……看什么。", "没事别盯着我。", "要说什么就说。"],
    ["……你又来了。", "我可没在等你。", "来了就坐吧。"],
    ["今天……有空吗？我是说，顺便问问。", "你来得正好，我刚想找人比一局。", "哼，我可没有特意留位置。"],
    ["你一来，这里好像就没那么吵了。", "……别笑，我是认真的。", "站近点。……我说的是，看屏幕更清楚。"],
    ["我在想你什么时候来。……现在不想了，因为你来了。", "今天也一起吧。……不是请求。", "手给我。……别问，我想牵一下。"],
    ["你在这里就好。哪儿也别去。", "我喜欢你。……这话不许再让我说一遍。", "今天也只想看着你。"]
  ];
  var HUB_EXP = ["neutral_calm", "smirk_tease", "smirk_tease", "soft_gentle", "tender_smile", "tender_smile"];
  var hubImg = $("hub-portrait");
  function updateHub() {
    var aff = save.endless.aff, t = tierOf(aff), cur = TIERS[t], nxt = TIERS[t + 1];
    $("hub-tier").textContent = cur.n; $("hub-desc").textContent = cur.d;
    $("hub-num").textContent = Math.round(aff) + (nxt ? " / " + nxt.at : "　MAX");
    $("hub-fill").style.width = (nxt ? clamp((aff - cur.at) / (nxt.at - cur.at), 0, 1) * 100 : 100) + "%";
    hubImg.src = expSrc(HUB_EXP[t]); hubImg.setAttribute("data-exp", HUB_EXP[t]);
    $("hub-bg").className = "bg night";
  }
  function openHub() { E = null; ensureYuwenAff(); $("hub-bubble").hidden = true; updateHub(); if (window.SXBgm) window.SXBgm.play("hub"); showScreen("screen-hub"); }
  $("hub-back").addEventListener("click", function () { refreshTitle(); if (window.SXBgm) window.SXBgm.play("title"); showScreen("screen-title"); });
  var bubbleT, lastIdle = "";
  $("hub-portrait-wrap").addEventListener("click", function (ev) {
    audio();
    var t = tierOf(save.endless.aff), arr = IDLE[t], m;
    do { m = arr[Math.floor(Math.random() * arr.length)]; } while (m === lastIdle && arr.length > 1);
    lastIdle = m;
    var b = $("hub-bubble"); b.textContent = m; b.hidden = false; clearTimeout(bubbleT); bubbleT = setTimeout(function () { b.hidden = true; }, 2600);
    var sp = document.createElement("span"); sp.className = "fx-heart"; sp.textContent = "♥"; sp.style.cssText = "position:fixed;left:" + ev.clientX + "px;top:" + ev.clientY + "px;pointer-events:none;z-index:20"; document.body.appendChild(sp); setTimeout(function () { sp.remove(); }, 900);
  });

  function pickEvent() {
    var tier = tierOf(save.endless.aff);
    var pool = ENDLESS.events.filter(function (e) { return e.min <= tier; });
    var recent = save.endless.recent || [];
    var fresh = pool.filter(function (e) { return recent.indexOf(e.id) < 0; });
    if (!fresh.length) fresh = pool;
    var bag = [];
    fresh.forEach(function (e) { var w = (e.min > 0 && e.min >= tier - 1) ? 3 : 1; for (var i = 0; i < w; i++) bag.push(e); });
    var ev = bag[Math.floor(Math.random() * bag.length)];
    recent.push(ev.id); while (recent.length > 6) recent.shift();
    save.endless.recent = recent;
    return ev;
  }
  var curEvent = null;
  function drawEvent(forceId) {
    audio();
    var ev = forceId ? ENDLESS.events.filter(function (e) { return e.id === forceId; })[0] : pickEvent();
    curEvent = ev; save.endless.plays = (save.endless.plays || 0) + 1; persist();
    startFlow(ev.steps, {
      mode: "event", bg: ev.bg || "night", rain: !!ev.rain, dawn: !!ev.dawn, exp: "default",
      getAff: function () { return save.endless.aff; },
      setAff: function (v) { save.endless.aff = v; persist(); },
      intro: { title: "日常", sub: ev.name, ms: 1300 },
      onEnd: function () { finishEvent(false); }
    });
  }
  function finishEvent(early) {
    var gained = E ? E.gained : 0;
    if (E) { clearInterval(E.timer); clearTimeout(E.cardTimer); }
    E = null; persist(); openHub();
    if (!early && gained) toast("好感 " + (gained > 0 ? "+" : "−") + Math.abs(gained));
  }
  $("btn-draw").addEventListener("click", function () { drawEvent(); });
  $("btn-story-again").addEventListener("click", function () { openName(); });

  /* ================== 分享日常（离线=选择式；在线=自由输入。逻辑在 js/chat.js + js/dialogues.js） ================== */
  var chatA = $("chat-portrait"), chatB = $("chat-portrait-b"), chatFront = chatA, chatCur = "";
  function setChatExp(exp) {
    exp = exp || (window.SXChat && SXChat.REST) || "neutral_calm";
    if (!hasExp(exp)) exp = "neutral_calm";
    if (exp === chatCur && chatA.src) return;
    if (!chatCur) {
      chatA.src = expSrc(exp); chatA.setAttribute("data-exp", exp); chatA.classList.remove("hidden");
      if (chatB) chatB.classList.add("hidden");
      chatFront = chatA; chatCur = exp; return;
    }
    var back = chatFront === chatA ? chatB : chatA;
    if (!back) { chatA.src = expSrc(exp); chatA.setAttribute("data-exp", exp); chatCur = exp; return; }
    back.src = expSrc(exp); back.setAttribute("data-exp", exp);
    back.classList.remove("hidden"); chatFront.classList.add("hidden"); chatFront = back; chatCur = exp;
  }
  function updateChatStatus(fbReason) {
    var el = $("chat-status"), c = LLM.getConfig();
    el.className = "chat-status";
    if (fbReason) { el.textContent = "离线应答"; el.classList.add("fb"); el.title = "在线失败：" + fbReason + "，已使用离线回复"; }
    else if (c.enabled && c.apiKey) { el.textContent = "在线"; el.classList.add("on"); el.title = "在线对话：" + c.model; }
    else if (c.enabled && !c.apiKey) { el.textContent = "离线 · 缺 Key"; el.title = "已启用在线对话，但未填写 API Key"; }
    else { el.textContent = "离线"; el.title = "离线：选择式对话"; }
  }
  CHAT.ui.init({
    save: function () { return save; }, persist: persist, tierOf: tierOf, TIERS: TIERS, LLM: LLM, EMO: EMO, toast: toast, nameOf: nameOf,
    setExp: setChatExp, defaultExp: function () { return "neutral_calm"; }, updateStatus: updateChatStatus,
    openSettings: function () { openSettings(); }, ENDLESS_CAP: ENDLESS_CAP
  });
  var chatFromHub = false;
  function openChat(opts) {
    var g = CHAT.gate(save);
    if (!g.unlocked) { toast("🔒 " + g.hint, 2200); return; }
    chatFromHub = !!(opts && opts.fromHub);
    audio(); E = null; if (window.SXBgm) window.SXBgm.play("chat"); showScreen("screen-chat"); $("chat-bg").className = "bg night";
    CHAT.ui.open(); setTimeout(fitViewport, 50);
  }
  $("btn-chat").addEventListener("click", function () { openChat({ fromHub: true }); });
  $("chat-back").addEventListener("click", function () { $("chat-input").blur(); if (chatFromHub && yuwenReady()) openHub(); else goTitle({ instant: true }); });

  /* iOS 键盘：让整个应用随可视区域缩放，避免输入框被遮挡 */
  function fitViewport() {
    var vv = window.visualViewport; if (!vv) return;
    $("app").style.height = vv.height + "px"; window.scrollTo(0, 0);
  }
  function resetViewport() { $("app").style.height = ""; }
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", function () { if ($("screen-chat").classList.contains("active")) fitViewport(); });
    window.visualViewport.addEventListener("scroll", function () { if ($("screen-chat").classList.contains("active")) window.scrollTo(0, 0); });
  }

  /* ================== 设置 ================== */
  function openSettings() {
    var c = LLM.getConfig();
    $("set-sound").checked = !!save.sound;
    $("set-splash").value = save.splash || "all";
    $("set-music").checked = !!save.music;
    $("set-music-vol").value = String(Math.round((save.musicVol == null ? 0.7 : save.musicVol) * 100));
    $("set-music-vol-n").textContent = $("set-music-vol").value;
    $("set-llm-on").checked = !!c.enabled;
    $("set-base").value = c.baseUrl; $("set-model").value = c.model; $("set-key").value = c.apiKey;
    if (window.SXBgm) $("music-credits").innerHTML = window.SXBgm.creditsHTML();
    $("settings").hidden = false;
  }
  document.querySelectorAll("[data-open-settings]").forEach(function (b) { b.addEventListener("click", function (e) { e.stopPropagation(); openSettings(); }); });
  $("set-close").addEventListener("click", function () { $("settings").hidden = true; CHAT.ui.refresh(); });
  if (window.SXUpdate) {
    var verEl = $("set-version");
    if (verEl) verEl.textContent = "当前版本 " + window.SXUpdate.currentVersion();
    var checkBtn = $("set-check-update");
    if (checkBtn) checkBtn.addEventListener("click", function () { window.SXUpdate.check({ manual: true }); });
  }

  $("settings").addEventListener("click", function (e) { if (e.target === $("settings")) $("set-close").click(); });
  $("set-sound").addEventListener("change", function () { save.sound = $("set-sound").checked; persist(); if (save.sound) { audio(); sfxUp(); } });
  $("set-splash").addEventListener("change", function () { save.splash = $("set-splash").value; persist(); });
  $("set-music").addEventListener("change", function () { save.music = $("set-music").checked; persist(); if (window.SXBgm) window.SXBgm.sync(); });
  $("set-music-vol").addEventListener("input", function () { save.musicVol = Math.max(0, Math.min(1, (+$("set-music-vol").value) / 100)); $("set-music-vol-n").textContent = $("set-music-vol").value; persist(); if (window.SXBgm) window.SXBgm.sync(); });
  $("set-llm-on").addEventListener("change", function () { LLM.saveConfig({ enabled: $("set-llm-on").checked }); });
  $("set-base").addEventListener("input", function () { LLM.saveConfig({ baseUrl: $("set-base").value.trim() || LLM.DEFAULTS.baseUrl }); });
  $("set-model").addEventListener("input", function () { LLM.saveConfig({ model: $("set-model").value.trim() || LLM.DEFAULTS.model }); });
  $("set-key").addEventListener("input", function () { LLM.saveConfig({ apiKey: $("set-key").value.trim() }); });
  $("set-key-clear").addEventListener("click", function () { $("set-key").value = ""; LLM.clearKey(); toast("已清除本机保存的 Key"); });
  $("set-clear-chat").addEventListener("click", function () { save.chat = []; persist(); CHAT.ui.refresh(); toast("聊天记录已清除"); });
  $("set-reset").addEventListener("click", function () {
    if (!window.confirm("确定重置全部存档（好感度、结局、余温、聊天记录）？API 设置不受影响。")) return;
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    save = loadSave(); run = null; E = null; $("settings").hidden = true; refreshTitle(); if (window.SXBgm) window.SXBgm.play("title"); showScreen("screen-title"); toast("已重置");
  });


  /* ---- 片头音效（自制，本地文件，不发起网络请求）---- */
  var logoSting = null;
  function logoStingVol() {
    var v = (save.musicVol == null ? 0.7 : save.musicVol);
    return Math.max(0, Math.min(1, v * 0.48));
  }
  function stopLogoSting(immediate) {
    if (!logoSting) return;
    try {
      var a = logoSting; logoSting = null;
      if (immediate) { try { a.pause(); a.currentTime = 0; } catch (e2) {} return; }
      var step = a.volume / 8;
      var t = setInterval(function () {
        try { a.volume = Math.max(0, a.volume - step); if (a.volume <= 0.02) { clearInterval(t); a.pause(); a.currentTime = 0; } } catch (e) { clearInterval(t); }
      }, 30);
    } catch (e) { logoSting = null; }
  }
  function playLogoSting() {
    stopLogoSting();
    if (!save.sound) return;
    try {
      var a = document.createElement("audio");
      a.preload = "auto";
      a.volume = logoStingVol();
      var ogg = document.createElement("source"); ogg.src = new URL("assets/sfx/logo-sting.ogg", document.baseURI).href; ogg.type = "audio/ogg";
      var mp3 = document.createElement("source"); mp3.src = new URL("assets/sfx/logo-sting.mp3", document.baseURI).href; mp3.type = "audio/mpeg";
      a.appendChild(ogg); a.appendChild(mp3);
      logoSting = a;
      var p = a.play();
      if (p && p.catch) p.catch(function () { /* 浏览器拦截自动播放时安静跳过，不挡住开屏 */ if (logoSting === a) logoSting = null; });
    } catch (e) { /* ignore */ }
  }
  /* ================== 开屏动画 ================== */
  var splashPhase = "idle"; // idle | logo | game | done
  var splashTimer = null;
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var SPLASH_MS = reduceMotion ? { logo: 1100, game: 1000, fade: 200 } : { logo: 3000, game: 2800, fade: 350 };
  var LOGO_STING_MS = 3050; // 与自制 logo-sting 时长一致；片头 BGM 必须等它播完并淡出后再开始

  function holdOpeningBgm() { if (window.SXBgm && window.SXBgm.hold) window.SXBgm.hold(); }
  function startOpeningBgm() {
    if (!window.SXBgm) return;
    if (window.SXBgm.release) window.SXBgm.release();
    window.SXBgm.play("title");
    // 允许自动播放的环境（APK / 已有手势）在 splash 2 或标题出现时立刻起 BGM
    if (window.SXBgm.unlock) window.SXBgm.unlock();
  }
  function logoPhaseMs() {
    // 动画与音效尾音都结束后才离开 splash 1；音效被拦截或已关闭则只等动画
    if (!save.sound || !logoSting) return SPLASH_MS.logo;
    return Math.max(SPLASH_MS.logo, LOGO_STING_MS);
  }

  function bootSplash() {
    var mode = save.splash || "all";
    if (mode === "off" || document.documentElement.classList.contains("skip-splash")) {
      finishSplash(true);
      return;
    }
    holdOpeningBgm();
    document.body.classList.add("splash-playing");
    var root = $("screen-splash");
    if (reduceMotion) root.classList.add("reduced");
    root.classList.add("active");
    root.setAttribute("aria-hidden", "false");
    $("splash-1").hidden = false;
    $("splash-2").hidden = true;
    // restart CSS animations
    restartAnim($("splash-1"));
    splashPhase = "logo";
    document.documentElement.classList.add("ready");
    showScreen("screen-splash");
    playLogoSting();
    armSplash(logoPhaseMs(), function () { advanceSplash(false); });
  }
  function restartAnim(el) {
    el.querySelectorAll("*").forEach(function (n) { n.style.animation = "none"; });
    void el.offsetWidth;
    el.querySelectorAll("*").forEach(function (n) { n.style.animation = ""; });
  }
  function armSplash(ms, fn) {
    clearTimeout(splashTimer);
    splashTimer = setTimeout(fn, ms);
  }
  function advanceSplash(fromSkip) {
    if (splashPhase === "logo") {
      // 跳过：立刻停音效，等 splash 1 淡出后再起 BGM，绝不叠在 Logo 底下
      stopLogoSting(!!fromSkip);
      if ((save.splash || "all") === "logo") { finishSplash(false); return; }
      goSplash2();
    } else if (splashPhase === "game") {
      finishSplash(false);
    }
  }
  function goSplash2() {
    clearTimeout(splashTimer);
    var root = $("screen-splash");
    root.classList.add("leaving");
    setTimeout(function () {
      root.classList.remove("leaving");
      $("splash-1").hidden = true;
      $("splash-2").hidden = false;
      restartAnim($("splash-2"));
      splashPhase = "game";
      startOpeningBgm();
      armSplash(SPLASH_MS.game, function () { finishSplash(false); });
    }, SPLASH_MS.fade);
  }
  function finishSplash(immediate) {
    stopLogoSting(!!immediate);
    clearTimeout(splashTimer);
    splashPhase = "done";
    document.body.classList.remove("splash-playing");
    document.documentElement.classList.add("ready");
    var root = $("screen-splash");
    function go() {
      if (root) { root.classList.remove("active", "leaving", "leaving-2"); root.setAttribute("aria-hidden", "true"); }
      startOpeningBgm();
      goTitle({ hint: !immediate, music: false });
    }
    if (immediate) go();
    else {
      root.classList.add("leaving-2");
      setTimeout(go, SPLASH_MS.fade);
    }
  }
  function skipSplash() {
    if (splashPhase === "logo" || splashPhase === "game") advanceSplash(true);
  }
  $("screen-splash").addEventListener("click", function () { skipSplash(); });
  $("screen-splash").addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); skipSplash(); } });

  /* ================== 启动 ================== */
  document.addEventListener("gesturestart", function (e) { e.preventDefault(); });
  document.addEventListener("dblclick", function (e) { e.preventDefault(); });
  refreshTitle();
  bootSplash();
  window.addEventListener("load", function () {
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      var swUrl = new URL("sw.js", document.baseURI);
      var swScope = new URL("./", document.baseURI);
      navigator.serviceWorker.register(swUrl.href, { scope: swScope.href }).catch(function () { /* ignore */ });
    }
    if (window.SXUpdate) {
      setTimeout(function () { window.SXUpdate.check({ manual: false }); }, 2500);
    }
  });
  // 供本地自测使用的只读钩子
  window.__SX = { save: function () { return save; }, tierOf: tierOf, TIERS: TIERS, drawEvent: drawEvent, openHub: openHub, openChat: openChat, sendChat: CHAT.ui.sendOnline, engine: function () { return E; }, persist: persist, skipSplash: function () { skipSplash(); }, splashPhase: function () { return splashPhase; }, goTitle: goTitle, revealTitleMenu: revealTitleMenu, refreshTitle: refreshTitle, pickEnding: pickEnding, persistRun: persistRun, yuwenReady: yuwenReady };

})();
