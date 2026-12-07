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
    return { name: "你", run: null, endings: {}, best: 0, sound: true,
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
    }
    return d;
  }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }

  /* ================== 通用 UI ================== */
  var screens = ["screen-title", "screen-name", "screen-game", "screen-hub", "screen-chat", "screen-ending", "screen-gallery"];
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
  var EXPS = ["default", "smirk", "annoyed", "surprised", "soft", "smile"];
  EXPS.forEach(function (e) { var i = new Image(); i.src = "assets/chars/sx-" + e + ".jpg"; });
  ["training", "night"].forEach(function (b) { var i = new Image(); i.src = "assets/bg/bg-" + b + ".jpg"; });
  var pA = $("portrait-a"), pB = $("portrait-b"), front = pA, curExp = "default";
  pA.src = "assets/chars/sx-default.jpg";
  function setPortrait(exp) {
    if (!exp || exp === curExp || EXPS.indexOf(exp) < 0) return;
    curExp = exp;
    var back = front === pA ? pB : pA;
    back.src = "assets/chars/sx-" + exp + ".jpg";
    back.classList.remove("hidden"); front.classList.add("hidden"); front = back;
  }
  function resetPortrait(exp) { curExp = ""; setPortrait(exp || "default"); }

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
  function newRun() { run = { scene: 0, aff: STORY.START_AFF }; save.run = { scene: 0, aff: run.aff }; persist(); playScene(0); }
  function playScene(i) {
    var sc = STORY.scenes[i];
    run.scene = i; save.run = { scene: i, aff: run.aff }; persist();
    startFlow(sc.steps, {
      mode: "story", bg: sc.bg, rain: !!sc.rain, dawn: !!sc.dawn, exp: "default",
      getAff: function () { return run.aff; }, setAff: function (v) { run.aff = v; save.run.aff = v; },
      intro: { title: sc.title, sub: sc.sub },
      onEnd: function () { if (i + 1 < STORY.scenes.length) playScene(i + 1); else playEnding(); }
    });
  }
  function pickEnding(aff) {
    var list = STORY.endings.slice().sort(function (a, b) { return b.min - a.min; });
    for (var i = 0; i < list.length; i++) if (aff >= list[i].min) return list[i];
    return list[list.length - 1];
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
    var first = !save.endless.unlocked;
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
  function refreshTitle() {
    $("btn-continue").hidden = !save.run;
    var un = save.endless.unlocked;
    $("btn-endless").disabled = !un;
    $("endless-lock").hidden = un;
  }
  function openName() { $("player-name").value = save.name && save.name !== "你" ? save.name : ""; showScreen("screen-name"); }
  $("btn-start").addEventListener("click", function () { audio(); openName(); });
  $("btn-name-back").addEventListener("click", function () { showScreen("screen-title"); });
  $("btn-name-ok").addEventListener("click", function () {
    save.name = ($("player-name").value || "").trim().slice(0, 8) || "你"; persist(); newRun();
  });
  $("player-name").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); $("btn-name-ok").click(); } });
  $("btn-continue").addEventListener("click", function () {
    audio();
    if (!save.run) return;
    run = { scene: save.run.scene, aff: save.run.aff }; playScene(run.scene);
  });
  $("btn-replay").addEventListener("click", function () { openName(); });
  $("btn-to-title").addEventListener("click", function () { refreshTitle(); showScreen("screen-title"); });
  $("btn-end-endless").addEventListener("click", function () { openHub(); });
  $("btn-endless").addEventListener("click", function () { audio(); openHub(); });

  $("btn-gallery").addEventListener("click", function () {
    var ul = $("ending-list"); ul.innerHTML = "";
    STORY.endings.forEach(function (e) {
      var li = document.createElement("li"), got = !!save.endings[e.id];
      if (!got) li.className = "locked";
      li.innerHTML = "<b></b><span></span>";
      li.querySelector("b").textContent = got ? e.title : "？？？";
      li.querySelector("span").textContent = got ? e.body : (e.id === "best" ? "隐藏结局。需要好感度足够高。" : "尚未达成。");
      ul.appendChild(li);
    });
    var li2 = document.createElement("li"); li2.innerHTML = "<b></b><span></span>";
    li2.querySelector("b").textContent = "最高好感";
    li2.querySelector("span").textContent = (save.best || 0) + (save.endless.unlocked ? "　·　无尽模式当前 " + Math.round(save.endless.aff) : "");
    ul.appendChild(li2);
    showScreen("screen-gallery");
  });
  $("btn-gallery-back").addEventListener("click", function () { showScreen("screen-title"); });

  $("btn-menu").addEventListener("click", function (ev) {
    ev.stopPropagation();
    if (!E) return;
    if (E.mode === "event") { finishEvent(true); return; }
    if (window.confirm("返回标题？进度会保留在本幕开头。")) { clearInterval(E.timer); clearTimeout(E.cardTimer); E = null; refreshTitle(); showScreen("screen-title"); }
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
  var HUB_EXP = ["default", "smirk", "smirk", "soft", "soft", "smile"];
  var hubImg = $("hub-portrait");
  function updateHub() {
    var aff = save.endless.aff, t = tierOf(aff), cur = TIERS[t], nxt = TIERS[t + 1];
    $("hub-tier").textContent = cur.n; $("hub-desc").textContent = cur.d;
    $("hub-num").textContent = Math.round(aff) + (nxt ? " / " + nxt.at : "　MAX");
    $("hub-fill").style.width = (nxt ? clamp((aff - cur.at) / (nxt.at - cur.at), 0, 1) * 100 : 100) + "%";
    hubImg.src = "assets/chars/sx-" + HUB_EXP[t] + ".jpg";
    $("hub-bg").className = "bg night";
  }
  function openHub() { E = null; $("hub-bubble").hidden = true; updateHub(); showScreen("screen-hub"); }
  $("hub-back").addEventListener("click", function () { refreshTitle(); showScreen("screen-title"); });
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

  /* ================== 分享日常 ================== */
  var chatBusy = false;
  var chatImg = $("chat-portrait");
  function chatTier() { return tierOf(save.endless.aff); }
  function setChatExp(exp) { chatImg.src = "assets/chars/sx-" + exp + ".jpg"; }
  function addBubble(kind, text, tag) {
    var d = document.createElement("div"); d.className = "bubble " + kind; d.textContent = text;
    if (tag) { var s = document.createElement("span"); s.className = "tag"; s.textContent = tag; d.appendChild(s); }
    var log = $("chat-log"); log.appendChild(d); log.scrollTop = log.scrollHeight; return d;
  }
  function renderChat() {
    var log = $("chat-log"); log.innerHTML = "";
    var t = chatTier();
    $("chat-tier").textContent = TIERS[t].n;
    if (!save.chat.length) addBubble("sys", "想说什么都可以——今天的事、心情、随便什么。他会用他的方式回你。");
    save.chat.slice(-40).forEach(function (m) { addBubble(m.r === "u" ? "me" : "them", m.c); });
    if (!save.chat.length) addBubble("them", ["……来了？有话就说。", "……有事？", "哦，是你。说吧。", "我在听。……我是说，随便听听。", "找我？……行，说。", "来了就别站着。说。"][Math.min(t, 5)]);
    log.scrollTop = log.scrollHeight;
    setChatExp(HUB_EXP[t]);
    updateChatStatus();
  }
  function llmReady() { var c = LLM.getConfig(); return !!(c.enabled && c.apiKey); }
  function updateChatStatus(fbReason) {
    var el = $("chat-status"), c = LLM.getConfig();
    el.className = "chat-status";
    if (fbReason) { el.textContent = "离线应答"; el.classList.add("fb"); el.title = "在线失败：" + fbReason + "，已使用离线回复"; }
    else if (c.enabled && c.apiKey) { el.textContent = "在线"; el.classList.add("on"); el.title = "在线对话：" + c.model; }
    else if (c.enabled && !c.apiKey) { el.textContent = "离线 · 缺 Key"; el.title = "已启用在线对话，但未填写 API Key"; }
    else { el.textContent = "离线"; el.title = "离线回复"; }
  }
  function openChat() {
    audio(); E = null; showScreen("screen-chat"); $("chat-bg").className = "bg night";
    renderChat(); setTimeout(fitViewport, 50);
  }
  $("btn-chat").addEventListener("click", openChat);
  $("chat-back").addEventListener("click", function () { $("chat-input").blur(); openHub(); });

  function gainAffFromShare() {
    var m = save.chatMeta, now = Date.now(), day = new Date().toISOString().slice(0, 10);
    if (m.day !== day) { m.day = day; m.n = 0; }
    if (now - m.lastGain < 20000 || m.n >= 12) return 0;
    if (save.endless.aff >= ENDLESS_CAP) return 0;
    m.lastGain = now; m.n++;
    save.endless.aff = clamp(save.endless.aff + 1, 0, ENDLESS_CAP);
    return 1;
  }

  function reasonText(err) {
    var c = err && err.code;
    if (c === "NO_KEY") return "未填写 Key";
    if (c === "TIMEOUT") return "超时";
    if (c === "HTTP") return "HTTP " + (err.status || "");
    if (c === "EMPTY") return "空回复";
    return "网络错误";
  }

  var hintTimer;
  async function sendChat(raw) {
    var text = String(raw || "").trim().slice(0, 120);
    if (!text || chatBusy) return;
    chatBusy = true; $("chat-send").disabled = true;
    var tier = chatTier();
    $("chat-log").querySelectorAll(".bubble.sys").forEach(function (n) { n.remove(); });
    addBubble("me", text); save.chat.push({ r: "u", c: text });
    var det = EMO.detect(text);
    $("chat-hint").hidden = true;
    if (det.emotion !== "neutral" && !det.crisis) {
      var h = $("chat-hint"); h.textContent = "他好像听出你……有点" + det.label; h.hidden = false;
      clearTimeout(hintTimer); hintTimer = setTimeout(function () { h.hidden = true; }, 2600);
    }
    var bubble = addBubble("them", ""); bubble.innerHTML = '<span class="typing"><span></span><span></span><span></span></span>';
    var reply = null, fbReason = null, usedLLM = false;

    if (llmReady()) {
      var c = LLM.getConfig();
      var sys = LLM.buildSystemPrompt({ name: nameOf(), tier: TIERS[tier].n, tierDesc: TIERS[tier].d, emotion: det.crisis ? "可能处于严重的低落/绝望" : det.label });
      var msgs = [{ role: "system", content: sys }];
      save.chat.slice(-20).forEach(function (m) { msgs.push({ role: m.r === "u" ? "user" : "assistant", content: m.c }); });
      try {
        reply = await LLM.reply(msgs, {
          timeoutMs: c.timeoutMs || 15000,
          onToken: function (_, full) { bubble.textContent = full; $("chat-log").scrollTop = $("chat-log").scrollHeight; }
        });
        usedLLM = true;
      } catch (err) {
        fbReason = reasonText(err);
        if (err && err.partial && err.partial.length >= 6 && err.code === "TIMEOUT") { reply = err.partial.trim(); usedLLM = true; fbReason = null; }
      }
    }
    var exp;
    if (!reply) {
      var off = CHAT.offlineReply(det, tier);
      reply = off.text; exp = off.exp;
    } else exp = CHAT.expFor(det.crisis ? "crisis" : det.emotion, tier);

    bubble.textContent = reply;
    if (!usedLLM && fbReason) { var tg = document.createElement("span"); tg.className = "tag"; tg.textContent = "离线"; bubble.appendChild(tg); }
    save.chat.push({ r: "a", c: reply });
    if (save.chat.length > 60) save.chat = save.chat.slice(-60);
    setChatExp(exp);
    updateChatStatus(fbReason);
    var gain = gainAffFromShare();
    if (gain) { var nt = chatTier(); if (nt !== tier) { toast("关系变化 · " + TIERS[nt].n + " ♥", 2400); $("chat-tier").textContent = TIERS[nt].n; } else toast("好感 +1", 1000); }
    persist();
    $("chat-log").scrollTop = $("chat-log").scrollHeight;
    chatBusy = false; $("chat-send").disabled = false;
  }
  $("chat-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var inp = $("chat-input"), v = inp.value; inp.value = "";
    sendChat(v);
  });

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
    $("set-llm-on").checked = !!c.enabled;
    $("set-base").value = c.baseUrl; $("set-model").value = c.model; $("set-key").value = c.apiKey;
    $("settings").hidden = false;
  }
  document.querySelectorAll("[data-open-settings]").forEach(function (b) { b.addEventListener("click", function (e) { e.stopPropagation(); openSettings(); }); });
  $("set-close").addEventListener("click", function () { $("settings").hidden = true; if ($("screen-chat").classList.contains("active")) updateChatStatus(); });
  $("settings").addEventListener("click", function (e) { if (e.target === $("settings")) $("set-close").click(); });
  $("set-sound").addEventListener("change", function () { save.sound = $("set-sound").checked; persist(); if (save.sound) { audio(); sfxUp(); } });
  $("set-llm-on").addEventListener("change", function () { LLM.saveConfig({ enabled: $("set-llm-on").checked }); });
  $("set-base").addEventListener("input", function () { LLM.saveConfig({ baseUrl: $("set-base").value.trim() || LLM.DEFAULTS.baseUrl }); });
  $("set-model").addEventListener("input", function () { LLM.saveConfig({ model: $("set-model").value.trim() || LLM.DEFAULTS.model }); });
  $("set-key").addEventListener("input", function () { LLM.saveConfig({ apiKey: $("set-key").value.trim() }); });
  $("set-key-clear").addEventListener("click", function () { $("set-key").value = ""; LLM.clearKey(); toast("已清除本机保存的 Key"); });
  $("set-clear-chat").addEventListener("click", function () { save.chat = []; persist(); if ($("screen-chat").classList.contains("active")) renderChat(); toast("聊天记录已清除"); });
  $("set-reset").addEventListener("click", function () {
    if (!window.confirm("确定重置全部存档（好感度、结局、无尽模式、聊天记录）？API 设置不受影响。")) return;
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    save = loadSave(); run = null; E = null; $("settings").hidden = true; refreshTitle(); showScreen("screen-title"); toast("已重置");
  });

  /* ================== 启动 ================== */
  document.addEventListener("gesturestart", function (e) { e.preventDefault(); });
  document.addEventListener("dblclick", function (e) { e.preventDefault(); });
  refreshTitle();
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () {
      var swUrl = new URL("sw.js", document.baseURI);
      var swScope = new URL("./", document.baseURI);
      navigator.serviceWorker.register(swUrl.href, { scope: swScope.href }).catch(function () { /* ignore */ });
    });
  }
  // 供本地自测使用的只读钩子
  window.__SX = { save: function () { return save; }, tierOf: tierOf, TIERS: TIERS, drawEvent: drawEvent, openHub: openHub, openChat: openChat, sendChat: sendChat, engine: function () { return E; }, persist: persist };
})();
