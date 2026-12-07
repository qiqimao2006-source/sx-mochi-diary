/* 「分享日常」离线回复选择：情绪 + 话题 + 好感档位 -> 孙翔 的一句话。
 * 不联网。SXChat.offlineReply(detection, tier) -> { text, exp, emotion }
 */
(function (root) {
  "use strict";
  var Lines = root.SXLines || (typeof require === "function" ? require("./lines.js") : null);
  var LLMMod = root.SXLLM || (typeof require === "function" ? require("./llm.js") : null);
  function llmApi() { return root.SXLLM || LLMMod; }

  var recent = [];            // 最近用过的台词，避免连续重复
  var RECENT_MAX = 14;

  /* 捂头/扶头发立绘：只在调侃、得意里偶尔用，绝不作为聊天静息默认 */
  var HAND_ON_HEAD = ["default","smirk","annoyed","surprised","soft","smile","embarrassed_scratch_head","warm_laugh","rain_wet_hair","sad_down","sleepy"];
  var REST = "neutral_calm";
  var SPRITES = {
    calm: ["neutral_calm", "listening_curious"],
    happy: ["tender_smile", "soft_gentle"],
    playful: ["smirk_tease", "snicker_cover_mouth", "wink_wave", "looking_back_over_shoulder", "smirk"],
    proud: ["proud_chin_up", "uniform_confident", "default"],
    shy: ["blush_look_away", "blush_flustered", "embarrassed_cover_face"],
    annoyed: ["arms_crossed_annoyed", "pout_sulky"],
    angry: ["angry_glare", "angry_shout"],
    sad: ["wronged_teary", "lonely_window", "head_down_hidden_eyes"],
    surprised: ["shocked", "startled_close"],
    serious: ["serious_focus", "serious_gaming", "uniform_serious"],
    tired: ["tired_yawn", "night_hoodie_up"],
    gentle: ["soft_gentle", "tender_smile", "reaching_hand"],
    cold: ["cold_indifferent", "neutral_calm"],
    jealous: ["jealous_side_eye", "pout_sulky"],
    thoughtful: ["thinking_hand_chin", "listening_curious", "serious_focus"],
    nervous: ["nervous_sweat", "blush_flustered"],
    bored: ["chin_rest_bored", "cold_indifferent"],
    determined: ["determined", "serious_focus"],
    crisis: ["soft_gentle", "tender_smile", "reaching_hand"]
  };
  var EMO_FALLBACK = { neutral: "calm", flirt: "playful", anxious: "nervous", lonely: "sad", scared: "surprised", sick: "tired" };
  var lastSprite = null;
  function resolveEmo(emo) {
    if (llmApi() && llmApi().normalizeEmo) {
      var n = llmApi().normalizeEmo(emo);
      if (n) return n;
    }
    var s = String(emo || "").trim();
    if (SPRITES[s]) return s;
    if (EMO_FALLBACK[s]) return EMO_FALLBACK[s];
    var low = s.toLowerCase();
    if (SPRITES[low]) return low;
    if (EMO_FALLBACK[low]) return EMO_FALLBACK[low];
    return "calm";
  }
  function isHandOnHead(id) { return HAND_ON_HEAD.indexOf(id) >= 0; }
  function pickSprite(emo) {
    var key = resolveEmo(emo);
    var pool = SPRITES[key] || SPRITES.calm;
    var primary = pool.filter(function (id) { return !isHandOnHead(id); });
    var spare = pool.filter(isHandOnHead);
    var r = (typeof rng === "function" ? rng() : Math.random());
    var useSpare = spare.length && primary.length && r < 0.18;
    var bag = useSpare ? spare : (primary.length ? primary : spare);
    var opts = bag.filter(function (id) { return id !== lastSprite; });
    if (!opts.length) opts = (primary.length ? primary : pool).slice();
    var r2 = (typeof rng === "function" ? rng() : Math.random());
    var id = opts[Math.floor(r2 * opts.length)] || REST;
    lastSprite = id;
    return id;
  }
  var KW_RULES = [
    { e: "angry", re: /生气|发怒|够了[！!]|闭嘴/ },
    { e: "annoyed", re: /切[。…！!]?$|切，|烦死|少管|关你什么事|懒得|谁让你/ },
    { e: "shy", re: /别误会|耳朵|脸红|不许笑|不许对外|不是那个意思/ },
    { e: "jealous", re: /吃醋|谁啊[？?]|他是谁|她是谁/ },
    { e: "playful", re: /哼[，,。]|被我抓到|逗你|笑话你|敢不敢/ },
    { e: "proud", re: /当然[。了]|还用问|本来就|谁赢了/ },
    { e: "happy", re: /哈哈|开心|不错嘛/ },
    { e: "sad", re: /算了吧|没意思|……就这样/ },
    { e: "surprised", re: /啊[？?]|什么[？?]|真的假的|哈[？?]/ },
    { e: "tired", re: /困了|去睡|还不睡|晚安|关机/ },
    { e: "gentle", re: /想你|过来|早点休息|我在这|我陪你|别怕/ },
    { e: "cold", re: /随便[。…]|不关我事/ },
    { e: "serious", re: /听好|认真点|训练/ },
    { e: "thoughtful", re: /让我想|其实吧/ },
    { e: "nervous", re: /紧张|别乱说/ },
    { e: "bored", re: /无聊|没劲/ },
    { e: "determined", re: /不会输|我会赢|一起打/ }
  ];
  function classifyEmotion(text) {
    var s = String(text || "");
    for (var i = 0; i < KW_RULES.length; i++) if (KW_RULES[i].re.test(s)) return KW_RULES[i].e;
    return null;
  }
  function applyReplyEmotion(raw, streaming) {
    var parsed = { text: String(raw || ""), emo: null, hadTag: false };
    if (llmApi() && llmApi().parseEmotionTag) parsed = llmApi().parseEmotionTag(raw, !!streaming);
    else parsed.text = String(raw || "");
    var emo = parsed.emo;
    if (!emo && !streaming) emo = classifyEmotion(parsed.text);
    return { text: parsed.text, emo: emo || null, exp: emo ? pickSprite(emo) : REST, hadTag: parsed.hadTag };
  }

  function rnd(n) { return Math.floor(Math.random() * n); }

  function pick(pool, tier) {
    var ok = pool.filter(function (l) { return l.m <= tier; });
    if (!ok.length) ok = pool.slice(0, 1);
    var fresh = ok.filter(function (l) { return recent.indexOf(l.t) < 0; });
    if (!fresh.length) fresh = ok.filter(function (l) { return recent.indexOf(l.t) < 0 || true; });
    // 已解锁的暖句权重更高，让高档位更容易听到新台词
    var bag = [];
    fresh.forEach(function (l) { var w = 1 + (l.m > 0 && tier >= l.m ? Math.min(2, 0.5 + l.m * 0.5) : 0); for (var i = 0; i < Math.ceil(w * 2); i++) bag.push(l); });
    var chosen = bag[rnd(bag.length)];
    recent.push(chosen.t);
    if (recent.length > RECENT_MAX) recent.shift();
    return chosen.t;
  }

  function primaryTopic(topics) {
    var order = ["greetNight", "greetMorning", "exam", "food", "weather", "game"];
    for (var i = 0; i < order.length; i++) if (topics.indexOf(order[i]) >= 0) return order[i];
    return null;
  }

  function offlineReply(det, tier) {
    tier = Math.max(0, Math.min(5, tier | 0));
    var emotion = det.emotion;
    var topic = primaryTopic(det.topics || []);
    var text;
    if (det.crisis) {
      text = pick(Lines.emotion.crisis, 0); emotion = "crisis";
    } else if (emotion === "neutral") {
      text = topic ? pick(Lines.topic[topic], tier) : pick(Lines.emotion.neutral, tier);
    } else {
      var useTopicAlone = topic && Math.random() < 0.25 && topic.indexOf("greet") !== 0;
      if (useTopicAlone) {
        text = pick(Lines.topic[topic], tier);
      } else {
        text = pick(Lines.emotion[emotion], tier);
        if (topic && Math.random() < 0.55) {
          var fl = Lines.follow[topic];
          var extra = fl[rnd(fl.length)];
          if (text.indexOf(extra) < 0) text += "\n" + extra;
        }
      }
    }
    return { text: text, exp: pickSprite(emotion), emotion: resolveEmo(emotion) };
  }

  function expFor(emotion, tier) {
    return pickSprite(emotion);
  }


  /* =====================================================================
   *  选择式对话（离线）+ 自由输入（在线）
   *  数据在 js/dialogues.js（SXDialogues）。本文件负责：解锁/选题/回复/存档/界面。
   *  存档：save.dlg = { seen:{节点id:次数}, topics:{话题id:次数}, recent:[话题id], known:[已知可聊话题], fresh:[新解锁], maxDone, bond }
   * ===================================================================== */
  var DLG_MIN_ACT = 5;          // 剧情通过第五章解锁「分享日常」
  var DAILY_CAP = 12;           // 与原先 chatMeta 每日上限一致
  var RECENT_TOPICS = 8;
  var STARTERS_SHOWN = 4;
  var HIST_MAX = 60;
  var ENDING_IDS = ["distant", "tentative", "warm", "best"];

  var rng = function () { return Math.random(); };
  function D() { return root.SXDialogues || (typeof require === "function" ? require("./dialogues.js") : null); }
  function dlgOf(save) {
    var d = save.dlg;
    if (!d || typeof d !== "object") d = save.dlg = {};
    if (!d.seen) d.seen = {}; if (!d.topics) d.topics = {}; if (!d.recent) d.recent = [];
    if (!d.known) d.known = []; if (!d.fresh) d.fresh = [];
    if (typeof d.maxDone !== "number") d.maxDone = 0; if (typeof d.bond !== "number") d.bond = 0;
    return d;
  }
  function hasEnding(save) {
    var e = save.endings || {};
    for (var i = 0; i < ENDING_IDS.length; i++) if (e[ENDING_IDS[i]]) return true;
    return false;
  }
  /* 已完成第几幕：主线进行中 = run.scene（正在玩第 scene+1 幕，之前的都已完成）；通关/有结局/无尽已解锁 = 20；
   * 并取历史最大值，避免重开一局后话题又被锁上。 */
  function completedActs(save) {
    var d = dlgOf(save), n = 0;
    if (save.run && typeof save.run.scene === "number") n = save.run.scene;
    if ((save.endless && save.endless.unlocked) || hasEnding(save)) n = 20;
    n = Math.max(n, d.maxDone || 0);
    d.maxDone = Math.min(20, n);
    return d.maxDone;
  }
  function gate(save) {
    var n = completedActs(save);
    return { unlocked: n >= DLG_MIN_ACT, done: n, hint: "剧情通过第五章解锁", endless: !!(save.endless && save.endless.unlocked) };
  }
  /* 好感：无尽模式解锁后用无尽好感；主线进行中用主线好感 + 聊天积累的 bond（上限 8） */
  function affOf(save) {
    if (save.endless && save.endless.unlocked) return save.endless.aff || 0;
    return ((save.run && save.run.aff) || 0) + (dlgOf(save).bond || 0);
  }
  function bandOf(tier) { return tier <= 1 ? 0 : (tier <= 3 ? 1 : 2); }
  function slotOf(h) { return h >= 5 && h <= 10 ? "m" : (h >= 11 && h <= 17 ? "d" : (h >= 18 && h <= 21 ? "e" : "n")); }
  function inDate(win, now) {
    var v = (now.getMonth() + 1) * 100 + now.getDate(), a = win[0] * 100 + win[1], b = win[2] * 100 + win[3];
    return a <= b ? (v >= a && v <= b) : (v >= a || v <= b);
  }
  function ctxNow(ctx) { return (ctx && ctx.now) || new Date(); }

  /* 话题是否可用。st = { done, tier, endings:{}, now } */
  function topicOk(t, st) {
    var n = t.need || {};
    if (n.a && st.done < n.a) return false;
    if (n.t != null && st.tier < n.t) return false;
    if (n.tx != null && st.tier > n.tx) return false;
    if (n.e) {
      if (n.e === "any") { if (!st.anyEnd) return false; }
      else if (!st.endings[n.e]) return false;
    }
    if (n.h && n.h.indexOf(slotOf(st.now.getHours())) < 0) return false;
    if (n.d && !inDate(n.d, st.now)) return false;
    return true;
  }
  function stateOf(save, tier, ctx) {
    return { done: completedActs(save), tier: tier, endings: save.endings || {}, anyEnd: hasEnding(save) || !!(save.endless && save.endless.unlocked), now: ctxNow(ctx) };
  }
  function availableTopics(save, tier, ctx) {
    var st = stateOf(save, tier, ctx);
    return D().topics.filter(function (t) { return topicOk(t, st); });
  }

  /* 记录新解锁的话题（第一次打开时只记录，不标 NEW） */
  function syncKnown(save, tier, ctx, first) {
    var d = dlgOf(save), av = availableTopics(save, tier, ctx).map(function (t) { return t.id; });
    var timeless = D().topics.filter(function (t) { return !(t.need && (t.need.h || t.need.d)); }).map(function (t) { return t.id; });
    if (!d.known.length && !first) { /* 旧存档首次接入 */ }
    var newly = av.filter(function (id) { return d.known.indexOf(id) < 0 && timeless.indexOf(id) >= 0; });
    if (d.known.length) newly.forEach(function (id) { if (d.fresh.indexOf(id) < 0) d.fresh.push(id); });
    newly.forEach(function (id) { d.known.push(id); });
    return newly;
  }

  function wpick(items, weights) {
    var sum = 0, i; for (i = 0; i < weights.length; i++) sum += weights[i];
    var r = rng() * sum;
    for (i = 0; i < items.length; i++) { r -= weights[i]; if (r <= 0) return i; }
    return items.length - 1;
  }
  /* 选 n 个开场白：偏向没聊过的、刚解锁的、贴合时段/日期/最新剧情的；同类别尽量不重复；避开最近聊过的和当前展示的 */
  function pickStarters(save, tier, n, exclude, ctx) {
    n = n || STARTERS_SHOWN; exclude = exclude || [];
    var d = dlgOf(save), st = stateOf(save, tier, ctx);
    var all = D().topics.filter(function (t) { return topicOk(t, st); });
    var pool = all.filter(function (t) { return exclude.indexOf(t.id) < 0 && d.recent.indexOf(t.id) < 0; });
    if (pool.length < n) pool = all.filter(function (t) { return exclude.indexOf(t.id) < 0; });
    if (pool.length < n) pool = all.slice();
    var out = [], cats = {};
    pool = pool.slice();
    while (out.length < n && pool.length) {
      var ws = pool.map(function (t) {
        var w = 1, seen = d.topics[t.id] || 0;
        w *= seen ? 1 / (1 + seen) : 3;
        if (d.fresh.indexOf(t.id) >= 0) w *= 6;
        if (t.need && t.need.h) w *= 3;
        if (t.need && t.need.d) w *= 5;
        if (t.need && t.need.a && t.need.a === st.done && t.need.a > DLG_MIN_ACT) w *= 3;
        if (t.need && t.need.e) w *= 1.5;
        if (cats[t.cat]) w *= 0.3;
        return w;
      });
      var i = wpick(pool, ws), t = pool.splice(i, 1)[0];
      out.push(t); cats[t.cat] = 1;
    }
    return out;
  }

  function replyOf(nodeId, tier) {
    var node = D().nodes[nodeId];
    var arr = node.a, b = bandOf(tier);
    var text = arr[b] || arr[0];
    var emo = (node.emos && node.emos[b]) || (node.emos && node.emos[0]) || "calm";
    return { text: text, emo: emo, exp: pickSprite(emo), node: node };
  }
  function markSeen(save, nodeId) {
    var d = dlgOf(save), node = D().nodes[nodeId];
    d.seen[nodeId] = (d.seen[nodeId] || 0) + 1;
    if (/\.0$/.test(nodeId)) {
      d.topics[node.topic] = (d.topics[node.topic] || 0) + 1;
      d.recent.push(node.topic); while (d.recent.length > RECENT_TOPICS) d.recent.shift();
      var fi = d.fresh.indexOf(node.topic); if (fi >= 0) d.fresh.splice(fi, 1);
    }
  }

  /* 好感：话题里 g>0 的选项最多给一次（每个话题 +1），受每日 12 次上限约束。 */
  function applyGain(save, env, g, sess) {
    if (!(g > 0) || sess.gained) return 0;
    var m = save.chatMeta || (save.chatMeta = { lastGain: 0, day: "", n: 0 });
    var day = (env && env.today ? env.today() : new Date().toISOString().slice(0, 10));
    if (m.day !== day) { m.day = day; m.n = 0; }
    if (m.n >= DAILY_CAP) return 0;
    var cap = env.ENDLESS_CAP || 150;
    if (save.endless && save.endless.unlocked) {
      if (save.endless.aff >= cap) return 0;
      save.endless.aff = Math.min(cap, save.endless.aff + 1);
    } else {
      var d = dlgOf(save); if (d.bond >= 8) return 0; d.bond += 1;
    }
    m.n++; m.lastGain = Date.now(); sess.gained = true;
    return 1;
  }

  function stats(ctxSave, tier, ctx) {
    var Dd = D(), n = {}, lines = {}, ch = 0, starters = Dd.topics.length;
    Object.keys(Dd.nodes).forEach(function (k) { var nd = Dd.nodes[k]; nd.a.forEach(function (x) { lines[x] = 1; }); ch += nd.o.length; });
    return { starters: starters, choicesInTopics: ch, totalChoices: starters + ch, nodes: Object.keys(Dd.nodes).length, replyLines: Object.keys(lines).length };
  }

  /* ---------------- 界面 ---------------- */
  var ONLINE_SUGGEST = ["今天过得怎么样？", "我今天有点累", "我今天有好事想告诉你", "你吃饭了吗？", "我有点难过", "陪我聊聊天吧", "你训练得怎么样？", "外面在下雨", "我明天要考试了", "你在想什么？", "晚安", "给我加个油吧"];
  var STYLE = [
    ".sxc-panel{position:absolute;left:12px;right:12px;bottom:calc(var(--sab,0px) + 10px);z-index:6;display:flex;flex-direction:column;gap:8px}",
    "#screen-chat.sxc-online .sxc-panel{bottom:calc(var(--sab,0px) + 68px)}",
    "#screen-chat.sxc-online .chat-hint{bottom:calc(var(--sab,0px) + 112px)}",
    "#screen-chat.sxc-offline .chat-form,#screen-chat.sxc-locked .chat-form{display:none}",
    "#screen-chat.sxc-locked .sxc-panel{display:none}",
    ".sxc-label{font-size:12px;color:var(--pink2,#f4a6c0);letter-spacing:.12em;text-align:center;text-shadow:0 1px 8px #000}",
    ".sxc-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}",
    ".sxc-list{display:flex;flex-direction:column;gap:8px}",
    ".sxc-opt{appearance:none;position:relative;text-align:left;padding:11px 14px;border-radius:14px;border:1px solid rgba(255,166,192,.5);background:rgba(14,12,18,.86);color:var(--ink,#f6efe7);font:500 14.5px/1.45 var(--sans,sans-serif);cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:pop .25s}",
    ".sxc-grid .sxc-opt{font-size:13.5px;padding:10px 11px;min-height:46px;display:flex;align-items:center}",
    ".sxc-opt:active{transform:scale(.97);border-color:var(--pink,#ff86ae)}",
    ".sxc-opt:disabled{opacity:.45}",
    ".sxc-opt.sxc-new::after{content:'NEW';position:absolute;right:8px;top:-7px;font:700 9px/1 var(--sans,sans-serif);letter-spacing:.08em;color:#1a0b12;background:linear-gradient(135deg,#efd391,#b8924a);padding:3px 6px;border-radius:8px}",
    ".sxc-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:var(--dim,#b9aeb4)}",
    ".sxc-btn{appearance:none;padding:7px 14px;border-radius:12px;border:1px solid rgba(227,194,125,.55);background:rgba(20,16,22,.75);color:var(--gold,#e3c27d);font:600 13px var(--sans,sans-serif);cursor:pointer}",
    ".sxc-btn:active{transform:scale(.96)}",
    ".sxc-link{appearance:none;border:none;background:none;padding:6px 2px;color:var(--pink2,#f4a6c0);font:500 12px var(--sans,sans-serif);text-decoration:underline;text-underline-offset:3px;cursor:pointer}",
    ".sxc-chips{display:flex;gap:7px;overflow-x:auto;padding:2px 0 4px;scrollbar-width:none;-webkit-overflow-scrolling:touch}",
    ".sxc-chips::-webkit-scrollbar{display:none}",
    "#btn-title-chat.locked{opacity:.55;border-style:dashed}",
    ".sxc-chips .sxc-opt{flex:0 0 auto;white-space:nowrap;border-radius:18px;padding:8px 13px;font-size:13px}"
  ].join("");

  var ui = { env: null, el: {}, sess: null, busy: false, typingMs: 650, mode: "locked", shown: [] };

  function $(id) { return document.getElementById(id); }
  function mkEl(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function getSave() { return ui.env.save(); }
  function llmReady() {
    try { var c = ui.env.LLM.getConfig(); return !!(c.enabled && c.apiKey && String(c.baseUrl || "").trim()); } catch (e) { return false; }
  }
  function curTier() { return ui.env.tierOf(affOf(getSave())); }
  function ctxNowUi() { return ui.env.now ? { now: ui.env.now() } : null; }

  function init(env) {
    ui.env = env;
    if (!document.getElementById("sxc-style")) { var st = document.createElement("style"); st.id = "sxc-style"; st.textContent = STYLE; document.head.appendChild(st); }
    var scr = $("screen-chat");
    var panel = $("sxc-panel");
    if (!panel) {
      panel = mkEl("div", "sxc-panel"); panel.id = "sxc-panel";
      scr.appendChild(panel);
    }
    ui.el.screen = scr; ui.el.panel = panel; ui.el.log = $("chat-log");
    ui.el.form = $("chat-form"); ui.el.input = $("chat-input");
    if (ui.el.form && !ui.el.form._sxc) {
      ui.el.form._sxc = true;
      ui.el.form.addEventListener("submit", function (e) { e.preventDefault(); var v = ui.el.input.value; ui.el.input.value = ""; sendOnline(v); });
    }
    return ui;
  }

  function addBubble(kind, text, tag) {
    var d = mkEl("div", "bubble " + kind, text);
    if (tag) d.appendChild(mkEl("span", "tag", tag));
    ui.el.log.appendChild(d); ui.el.log.scrollTop = ui.el.log.scrollHeight; return d;
  }
  function pushHist(save, r, c) { save.chat.push({ r: r, c: c }); if (save.chat.length > HIST_MAX) save.chat = save.chat.slice(-HIST_MAX); }
  function setExp(exp) { if (ui.env.setExp) ui.env.setExp(exp); }

  function modeNow() { var g = gate(getSave()); if (!g.unlocked) return "locked"; return llmReady() ? "online" : "offline"; }
  function updateStatus(fb) { if (ui.env.updateStatus) ui.env.updateStatus(fb); }

  function layout() {
    var p = ui.el.panel, sab = 0;
    var h = ui.mode === "locked" ? 0 : (p.offsetHeight || 0);
    var base = ui.mode === "online" ? 68 : 10;
    ui.el.log.style.bottom = "calc(var(--sab,0px) + " + (base + h + 6) + "px)";
  }
  function clearPanel() { ui.el.panel.innerHTML = ""; }

  function render() {
    var save = getSave(), tier = curTier();
    ui.mode = modeNow();
    var cl = ui.el.screen.classList;
    cl.remove("sxc-online", "sxc-offline", "sxc-locked"); cl.add("sxc-" + ui.mode);
    ui.el.log.innerHTML = "";
    var tierEl = $("chat-tier"); if (tierEl) tierEl.textContent = ui.env.TIERS[tier].n;
    var hint = $("chat-hint"); if (hint) hint.hidden = true;
    if (ui.mode === "locked") {
      addBubble("sys", "🔒 " + gate(save).hint + "。\n陪他走完第五幕，他才愿意跟你多说几句。");
      clearPanel(); setExp(REST); updateStatus(); layout(); return;
    }
    if (!save.chat.length) addBubble("sys", ui.mode === "online" ? "想说什么都可以——今天的事、心情、随便什么。他会用他的方式回你。" : "选一个话题，他会回你。");
    save.chat.slice(-40).forEach(function (m) { addBubble(m.r === "u" ? "me" : "them", m.c); });
    if (!save.chat.length) addBubble("them", ["……来了？有话就说。", "……有事？", "哦，是你。说吧。", "我在听。……我是说，随便听听。", "找我？……行，说。", "来了就别站着。说。"][Math.min(tier, 5)]);
    ui.el.log.scrollTop = ui.el.log.scrollHeight;
    setExp(REST);
    updateStatus();
    ui.sess = null;
    if (ui.mode === "offline") showStarters(false); else showOnlineChips();
  }

  /* ---- 离线：开场白 ---- */
  function showStarters(reroll) {
    var save = getSave(), tier = curTier(), ctx = ctxNowUi();
    var pick = pickStarters(save, tier, STARTERS_SHOWN, reroll ? ui.shown : [], ctx);
    ui.shown = pick.map(function (t) { return t.id; });
    var d = dlgOf(save), p = ui.el.panel; clearPanel();
    p.appendChild(mkEl("div", "sxc-label", "想聊点什么？"));
    var grid = mkEl("div", "sxc-grid"); grid.id = "sxc-starters";
    pick.forEach(function (t) {
      var b = mkEl("button", "sxc-opt" + (d.fresh.indexOf(t.id) >= 0 ? " sxc-new" : ""), t.q);
      b.type = "button"; b.setAttribute("data-topic", t.id);
      b.addEventListener("click", function () { chooseStarter(t.id); });
      grid.appendChild(b);
    });
    p.appendChild(grid);
    var foot = mkEl("div", "sxc-foot");
    var re = mkEl("button", "sxc-btn", "换一批"); re.type = "button"; re.id = "sxc-reroll";
    re.addEventListener("click", function () { if (!ui.busy) showStarters(true); });
    var avail = availableTopics(save, tier, ctx).length;
    var link = mkEl("button", "sxc-link", "连接大模型后可自由输入"); link.type = "button"; link.id = "sxc-ai-link";
    link.addEventListener("click", function () { if (ui.env.openSettings) ui.env.openSettings(); });
    foot.appendChild(re); foot.appendChild(mkEl("span", "sxc-count", "可聊话题 " + avail + "/" + D().topics.length)); foot.appendChild(link);
    p.appendChild(foot);
    layout();
  }
  function showNodeOptions(node) {
    var p = ui.el.panel; clearPanel();
    p.appendChild(mkEl("div", "sxc-label", "你说……"));
    var list = mkEl("div", "sxc-list"); list.id = "sxc-choices";
    node.o.forEach(function (o) {
      var b = mkEl("button", "sxc-opt", o.t); b.type = "button"; b.setAttribute("data-next", o.next);
      b.addEventListener("click", function () { chooseOption(o); });
      list.appendChild(b);
    });
    p.appendChild(list);
    var foot = mkEl("div", "sxc-foot");
    var sw = mkEl("button", "sxc-btn", "换个话题"); sw.type = "button"; sw.id = "sxc-switch";
    sw.addEventListener("click", function () { if (!ui.busy) { ui.sess = null; showStarters(false); } });
    foot.appendChild(sw);
    var link = mkEl("button", "sxc-link", "连接大模型后可自由输入"); link.type = "button"; link.id = "sxc-ai-link";
    link.addEventListener("click", function () { if (ui.env.openSettings) ui.env.openSettings(); });
    foot.appendChild(link); p.appendChild(foot);
    layout();
  }
  function lockOptions(on) { ui.el.panel.querySelectorAll("button").forEach(function (b) { b.disabled = on; }); }

  function chooseStarter(topicId) {
    if (ui.busy) return;
    var t = D().topics.filter(function (x) { return x.id === topicId; })[0];
    ui.sess = { topic: topicId, gained: false };
    playNode(t.q, t.start, 0);
  }
  function chooseOption(o) { if (ui.busy) return; playNode(o.t, o.next, o.g); }

  /* 玩家说一句 → 他回一句；有后续选项就继续，没有就回到开场白 */
  function playNode(playerText, nodeId, g) {
    var save = getSave(), tier = curTier();
    ui.busy = true; lockOptions(true);
    ui.el.log.querySelectorAll(".bubble.sys").forEach(function (n) { n.remove(); });
    addBubble("me", playerText); pushHist(save, "u", playerText);
    var bubble = addBubble("them", ""); bubble.innerHTML = '<span class="typing"><span></span><span></span><span></span></span>';
    var finish = function () {
      var r = replyOf(nodeId, tier);
      bubble.textContent = r.text; pushHist(save, "a", r.text);
      markSeen(save, nodeId); setExp(r.exp);
      var gain = applyGain(save, ui.env, g, ui.sess || { gained: false });
      if (gain) {
        var nt = curTier();
        if (nt !== tier) { ui.env.toast("关系变化 · " + ui.env.TIERS[nt].n + " ♥", 2400); var te = $("chat-tier"); if (te) te.textContent = ui.env.TIERS[nt].n; }
        else ui.env.toast("好感 +1", 1000);
        var nw = syncKnown(save, nt, ctxNowUi());
        if (nw.length) setTimeout(function () { ui.env.toast("解锁了 " + nw.length + " 个新话题 ✦", 1800); }, nt !== tier ? 2500 : 1100);
      }
      ui.env.persist();
      ui.el.log.scrollTop = ui.el.log.scrollHeight;
      ui.busy = false;
      if (r.node.o.length) showNodeOptions(r.node);
      else { ui.sess = null; showStarters(false); }
    };
    if (ui.typingMs > 0) setTimeout(finish, ui.typingMs + Math.floor(rng() * 400)); else finish();
  }

  /* ---- 在线：自由输入 + 快捷建议 ---- */
  function showOnlineChips() {
    var p = ui.el.panel; clearPanel();
    var pool = ONLINE_SUGGEST.slice(), pick = [];
    while (pick.length < 4) pick.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    var chips = mkEl("div", "sxc-chips"); chips.id = "sxc-chips";
    pick.forEach(function (q) {
      var b = mkEl("button", "sxc-opt", q); b.type = "button";
      b.addEventListener("click", function () { sendOnline(q); });
      chips.appendChild(b);
    });
    p.appendChild(chips); layout();
  }
  function reasonText(err) {
    var c = err && err.code;
    if (c === "NO_KEY") return "未填写 Key"; if (c === "TIMEOUT") return "超时";
    if (c === "HTTP") return "HTTP " + (err.status || ""); if (c === "EMPTY") return "空回复";
    return "网络错误";
  }
  async function sendOnline(raw) {
    var text = String(raw || "").trim().slice(0, 120);
    if (!text || ui.busy || ui.mode !== "online") return;
    var save = getSave(), env = ui.env, tier = curTier(), EMO = env.EMO, LLM = env.LLM;
    ui.busy = true; var sb = $("chat-send"); if (sb) sb.disabled = true;
    ui.el.log.querySelectorAll(".bubble.sys").forEach(function (n) { n.remove(); });
    addBubble("me", text); pushHist(save, "u", text);
    var det = EMO.detect(text), h = $("chat-hint");
    if (h) { h.hidden = true; if (det.emotion !== "neutral" && !det.crisis) { h.textContent = "他好像听出你……有点" + det.label; h.hidden = false; clearTimeout(ui._ht); ui._ht = setTimeout(function () { h.hidden = true; }, 2600); } }
    var bubble = addBubble("them", ""); bubble.innerHTML = '<span class="typing"><span></span><span></span><span></span></span>';
    var reply = null, fb = null, used = false, shownEmo = null, exp = REST;
    var c = LLM.getConfig();
    var T = env.TIERS[tier];
    var sys = LLM.buildSystemPrompt({ name: env.nameOf(), tier: T.n, tierDesc: T.d, emotion: det.crisis ? "可能处于严重的低落/绝望" : det.label });
    var msgs = [{ role: "system", content: sys }];
    save.chat.slice(-20).forEach(function (m) { msgs.push({ role: m.r === "u" ? "user" : "assistant", content: m.c }); });
    function showLive(full, streaming) {
      var parsed = LLM.parseEmotionTag ? LLM.parseEmotionTag(full, !!streaming) : { text: String(full || ""), emo: null, hadTag: false };
      bubble.textContent = parsed.text;
      if (parsed.hadTag && parsed.emo && parsed.emo !== shownEmo) {
        shownEmo = parsed.emo;
        exp = pickSprite(parsed.emo);
        setExp(exp);
      }
      ui.el.log.scrollTop = ui.el.log.scrollHeight;
      return parsed;
    }
    try {
      reply = await LLM.reply(msgs, { timeoutMs: c.timeoutMs || 15000, onToken: function (_, full) { showLive(full, true); } });
      used = true;
    } catch (err) {
      fb = reasonText(err);
      if (err && err.partial && err.partial.length >= 6 && err.code === "TIMEOUT") { reply = err.partial.trim(); used = true; fb = null; }
    }
    if (!reply) { var off = offlineReply(det, tier); reply = off.text; exp = off.exp; }
    else {
      var applied = applyReplyEmotion(reply, false);
      reply = applied.text;
      if (applied.emo && applied.emo !== shownEmo) { shownEmo = applied.emo; exp = applied.exp; }
      else if (!shownEmo) exp = REST;
    }
    bubble.textContent = reply;
    if (!used && fb) bubble.appendChild(mkEl("span", "tag", "离线"));
    pushHist(save, "a", reply); setExp(exp); updateStatus(fb);
    var gain = applyGain(save, env, 1, { gained: false });
    if (gain) { var nt = curTier(); if (nt !== tier) { env.toast("关系变化 · " + env.TIERS[nt].n + " ♥", 2400); var te = $("chat-tier"); if (te) te.textContent = env.TIERS[nt].n; } else env.toast("好感 +1", 1000); }
    env.persist(); ui.el.log.scrollTop = ui.el.log.scrollHeight;
    ui.busy = false; if (sb) sb.disabled = false;
  }

  function open() { syncKnown(getSave(), curTier(), ctxNowUi(), false); render(); }
  function refresh() { if (ui.el.screen && ui.el.screen.classList.contains("active")) render(); }

  root.SXChat = {
    offlineReply: offlineReply, expFor: expFor, pickSprite: pickSprite, resolveEmo: resolveEmo,
    classifyEmotion: classifyEmotion, applyReplyEmotion: applyReplyEmotion,
    SPRITES: SPRITES, REST: REST, HAND_ON_HEAD: HAND_ON_HEAD, _recent: recent,
    gate: gate, completedActs: completedActs, affOf: affOf, bandOf: bandOf, slotOf: slotOf,
    availableTopics: availableTopics, pickStarters: pickStarters, replyOf: replyOf, topicOk: topicOk, stateOf: stateOf,
    markSeen: markSeen, applyGain: applyGain, syncKnown: syncKnown, stats: stats, dlgOf: dlgOf,
    setRng: function (f) { rng = f; },
    ui: { init: init, open: open, refresh: refresh, render: render, state: ui, sendOnline: sendOnline, chooseStarter: chooseStarter, chooseOption: chooseOption, showStarters: showStarters }
  };
  if (typeof module === "object" && module.exports) module.exports = root.SXChat;
})(typeof self !== "undefined" ? self : this);
