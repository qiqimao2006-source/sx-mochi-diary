/* 检查更新：启动时每天最多查一次；设置里可手动检查。失败时自动检查保持安静。 */
(function (global) {
  "use strict";

  var WEB_VERSION = "1.1.1";
  var VERSION_URL_ABS = "https://qiqimao2006-source.github.io/sx-mochi-diary/version.json";
  var CHECK_KEY = "sx_update_last_check_v1";
  var STYLE_ID = "sx-update-style";
  var MODAL_ID = "sx-update-modal";

  function isApp() {
    try {
      if (global.SXApp) return true;
      return location.hostname === "appassets.androidplatform.net";
    } catch (e) {
      return false;
    }
  }

  function currentVersion() {
    try {
      if (global.SXApp && typeof global.SXApp.versionName === "function") {
        var v = global.SXApp.versionName();
        if (v) return String(v);
      }
    } catch (e) { /* ignore */ }
    try {
      var q = new URLSearchParams(location.search);
      var p = q.get("appVersion");
      if (p) return String(p);
    } catch (e) { /* ignore */ }
    return WEB_VERSION;
  }

  function currentCode() {
    try {
      if (global.SXApp && typeof global.SXApp.versionCode === "function") {
        var c = global.SXApp.versionCode();
        var n = typeof c === "number" ? c : parseInt(c, 10);
        if (n > 0) return n;
      }
    } catch (e) { /* ignore */ }
    try {
      var q = new URLSearchParams(location.search);
      var p = q.get("appVersionCode");
      if (p) {
        var n2 = parseInt(p, 10);
        if (n2 > 0) return n2;
      }
    } catch (e) { /* ignore */ }
    return 0;
  }

  function parseVer(s) {
    var core = String(s == null ? "0" : s).replace(/^[vV]/, "").split(/[+-]/)[0];
    var p = core.split(".").map(function (n) {
      var x = parseInt(n, 10);
      return isNaN(x) ? 0 : x;
    });
    while (p.length < 3) p.push(0);
    return p;
  }

  function compare(a, b) {
    var A = parseVer(a), B = parseVer(b);
    var len = Math.max(A.length, B.length);
    for (var i = 0; i < len; i++) {
      var d = (A[i] || 0) - (B[i] || 0);
      if (d) return d < 0 ? -1 : 1;
    }
    return 0;
  }

  function todayKey(now) {
    var d = now ? new Date(now) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }

  function alreadyCheckedToday(store, now) {
    try { return (store || localStorage).getItem(CHECK_KEY) === todayKey(now); } catch (e) { return false; }
  }

  function markChecked(store, now) {
    try { (store || localStorage).setItem(CHECK_KEY, todayKey(now)); } catch (e) { /* ignore */ }
  }

  function versionUrl() {
    var bust = "t=" + Date.now();
    if (isApp()) return VERSION_URL_ABS + "?" + bust;
    try {
      var u = new URL("version.json", (typeof document !== "undefined" && document.baseURI) || location.href);
      u.search = bust;
      return u.href;
    } catch (e) {
      return "version.json?" + bust;
    }
  }

  function needsUpdate(man, cur, code) {
    if (!man || man.latest == null || man.latest === "") return false;
    if (compare(cur, man.latest) < 0) return true;
    var remoteCode = parseInt(man.versionCode, 10);
    if (compare(cur, man.latest) === 0 && code > 0 && remoteCode > 0 && code < remoteCode) return true;
    return false;
  }

  function isForced(man, cur) {
    if (!man) return false;
    if (man.force === true) return true;
    if (man.minSupported && compare(cur, man.minSupported) < 0) return true;
    return false;
  }

  function ensureStyle() {
    if (typeof document === "undefined") return;
    if (document.getElementById(STYLE_ID)) return;
    var css = document.createElement("style");
    css.id = STYLE_ID;
    css.textContent = [
      "#sx-update-modal{position:absolute;inset:0;z-index:80;background:rgba(5,4,7,.72);",
      "backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);",
      "display:flex;align-items:flex-end;justify-content:center;}",
      "#sx-update-modal.sx-upd-fixed{position:fixed;}",
      "#sx-update-modal .sx-upd-card{width:100%;max-height:92dvh;overflow-y:auto;",
      "padding:22px 18px calc(env(safe-area-inset-bottom,0px) + 18px);",
      "border-radius:22px 22px 0 0;background:#14101a;border:1px solid rgba(227,194,125,.55);",
      "display:flex;flex-direction:column;gap:12px;animation:sx-upd-up .3s;box-sizing:border-box;}",
      "@keyframes sx-upd-up{from{transform:translateY(16px);opacity:0}to{transform:none;opacity:1}}",
      "#sx-update-modal h2{margin:0 0 2px;font:900 22px/1.4 Songti SC,Noto Serif CJK SC,STSong,SimSun,serif;",
      "letter-spacing:.4em;color:#e3c27d;}",
      "#sx-update-modal .sx-upd-ver{margin:0;font-size:14px;letter-spacing:.08em;color:#e3c27d;}",
      "#sx-update-modal .sx-upd-notes{margin:4px 0 8px;padding-left:1.15em;}",
      "#sx-update-modal .sx-upd-notes li{margin:0 0 6px;font-size:15px;line-height:1.7;color:#f6efe7;}",
      "#sx-update-modal .sx-upd-notes li::marker{color:#b8924a;}",
      "#sx-update-modal .sx-upd-empty{margin:0 0 8px;font-size:14.5px;line-height:1.7;color:#b9aeb4;}",
      "#sx-update-modal .sx-upd-actions{display:flex;gap:10px;width:100%;}",
      "#sx-update-modal .sx-upd-actions > *{flex:1;appearance:none;display:block;text-align:center;",
      "text-decoration:none;border:1px solid rgba(227,194,125,.55);border-radius:14px;",
      "padding:15px 12px;font:600 16px/1 -apple-system,PingFang SC,Hiragino Sans GB,sans-serif;",
      "letter-spacing:.12em;cursor:pointer;box-sizing:border-box;}",
      "#sx-update-modal .sx-upd-dl{background:linear-gradient(135deg,#efd391,#b8924a);",
      "border-color:rgba(255,235,180,.7);color:#1a1206;box-shadow:0 6px 22px rgba(227,194,125,.22);}",
      "#sx-update-modal .sx-upd-later{background:rgba(255,255,255,.04);color:#f6efe7;}",
      "#sx-update-modal .sx-upd-dl:active,#sx-update-modal .sx-upd-later:active{transform:scale(.97);}",
      "#sx-update-toast{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 90px);",
      "transform:translateX(-50%);z-index:85;padding:10px 18px;border-radius:20px;font-size:13.5px;",
      "background:rgba(10,8,12,.92);border:1px solid rgba(227,194,125,.55);color:#f6efe7;",
      "white-space:nowrap;pointer-events:none;}",
      "#sx-update-toast.sx-upd-fixed{position:fixed;}"
    ].join("");
    document.head.appendChild(css);
  }

  function hostEl() {
    return document.getElementById("app") || document.body;
  }

  var toastTimer;
  function toast(msg, ms) {
    if (typeof document === "undefined") return;
    var t = document.getElementById("toast");
    if (t) {
      t.textContent = msg;
      t.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { t.hidden = true; }, ms || 1800);
      return;
    }
    ensureStyle();
    var el = document.getElementById("sx-update-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "sx-update-toast";
      if (!document.getElementById("app")) el.className = "sx-upd-fixed";
      hostEl().appendChild(el);
    }
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, ms || 1800);
  }

  function hidePopup() {
    var el = document.getElementById(MODAL_ID);
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function openExternal(url) {
    if (!url) return;
    try {
      if (global.SXApp && typeof global.SXApp.openUrl === "function") {
        global.SXApp.openUrl(url);
        return;
      }
    } catch (e) { /* ignore */ }
    try {
      var a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e2) {
      try { global.open(url, "_blank", "noopener"); } catch (e3) { /* ignore */ }
    }
  }

  function applyWebUpdate() {
    var reloaded = false;
    function go() {
      if (reloaded) return;
      reloaded = true;
      try { location.reload(); } catch (e) { /* ignore */ }
    }
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      go();
      return;
    }
    var timer = setTimeout(go, 1200);
    navigator.serviceWorker.getRegistration().then(function (reg) {
      function onChange() {
        navigator.serviceWorker.removeEventListener("controllerchange", onChange);
        clearTimeout(timer);
        go();
      }
      navigator.serviceWorker.addEventListener("controllerchange", onChange);
      if (!reg) { clearTimeout(timer); go(); return; }
      function pingWaiting() {
        if (reg.waiting) {
          try { reg.waiting.postMessage("skipWaiting"); } catch (e) { /* ignore */ }
          try { reg.waiting.postMessage({ type: "SKIP_WAITING" }); } catch (e2) { /* ignore */ }
        }
      }
      pingWaiting();
      return reg.update().then(function () { pingWaiting(); }).catch(function () { /* ignore */ });
    }).catch(function () { clearTimeout(timer); go(); });
  }

  function notesList(man) {
    var notes = man && man.notes;
    if (!notes) return [];
    if (typeof notes === "string") return notes.trim() ? [notes] : [];
    if (Array.isArray(notes)) {
      return notes.map(function (n) { return String(n == null ? "" : n).trim(); }).filter(Boolean);
    }
    return [];
  }

  function showPopup(man, cur) {
    if (typeof document === "undefined") return;
    ensureStyle();
    hidePopup();
    var forced = isForced(man, cur);
    var wrap = document.createElement("div");
    wrap.id = MODAL_ID;
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-labelledby", "sx-upd-title");
    if (!document.getElementById("app")) wrap.className = "sx-upd-fixed";

    var card = document.createElement("div");
    card.className = "sx-upd-card";

    var h2 = document.createElement("h2");
    h2.id = "sx-upd-title";
    h2.textContent = "发现新版本";
    card.appendChild(h2);

    var ver = document.createElement("p");
    ver.className = "sx-upd-ver";
    ver.textContent = (cur || "") + "  →  " + (man.latest || "");
    card.appendChild(ver);

    var list = notesList(man);
    if (list.length) {
      var ul = document.createElement("ul");
      ul.className = "sx-upd-notes";
      list.forEach(function (n) {
        var li = document.createElement("li");
        li.textContent = n;
        ul.appendChild(li);
      });
      card.appendChild(ul);
    } else {
      var empty = document.createElement("p");
      empty.className = "sx-upd-empty";
      empty.textContent = "有新的游戏版本可以更新。";
      card.appendChild(empty);
    }

    var actions = document.createElement("div");
    actions.className = "sx-upd-actions";

    var dl = document.createElement("button");
    dl.type = "button";
    dl.className = "sx-upd-dl";
    dl.textContent = "下载更新";
    dl.addEventListener("click", function () {
      if (isApp()) {
        openExternal(man.apk || VERSION_URL_ABS.replace(/version\.json$/, ""));
      } else {
        applyWebUpdate();
      }
    });
    actions.appendChild(dl);

    if (!forced) {
      var later = document.createElement("button");
      later.type = "button";
      later.className = "sx-upd-later";
      later.textContent = "稍后";
      later.addEventListener("click", hidePopup);
      actions.appendChild(later);
      wrap.addEventListener("click", function (e) {
        if (e.target === wrap) hidePopup();
      });
    }
    card.appendChild(actions);
    wrap.appendChild(card);
    hostEl().appendChild(wrap);
    try { dl.focus(); } catch (e) { /* ignore */ }
  }

  function fetchManifest(fetchFn) {
    var impl = fetchFn || global.fetch;
    if (!impl) return Promise.reject(new Error("no fetch"));
    return impl(versionUrl(), { cache: "no-store", credentials: "omit" }).then(function (r) {
      if (!r || !r.ok) throw new Error("http " + (r && r.status));
      return r.json();
    });
  }

  function check(opts) {
    opts = opts || {};
    var manual = !!opts.manual;
    var store = opts.store || (typeof localStorage !== "undefined" ? localStorage : null);
    var now = opts.now;
    var cur = opts.current != null ? String(opts.current) : currentVersion();
    var code = opts.currentCode != null ? opts.currentCode : currentCode();

    if (!manual && !opts.skipThrottle && alreadyCheckedToday(store, now)) {
      return Promise.resolve({ status: "throttled", current: cur });
    }

    return fetchManifest(opts.fetch).then(function (man) {
      if (store) markChecked(store, now);
      if (!needsUpdate(man, cur, code)) {
        if (manual) toast("已是最新版");
        return { status: "latest", current: cur, manifest: man };
      }
      showPopup(man, cur);
      return { status: "update", current: cur, manifest: man, forced: isForced(man, cur) };
    }).catch(function (err) {
      if (manual) toast("检查失败");
      return { status: "error", current: cur, error: String(err && err.message || err) };
    });
  }

  global.SXUpdate = {
    WEB_VERSION: WEB_VERSION,
    VERSION_URL: VERSION_URL_ABS,
    CHECK_KEY: CHECK_KEY,
    compare: compare,
    currentVersion: currentVersion,
    currentCode: currentCode,
    isApp: isApp,
    needsUpdate: needsUpdate,
    isForced: isForced,
    check: check,
    showPopup: showPopup,
    hidePopup: hidePopup,
    toast: toast,
    applyWebUpdate: applyWebUpdate
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
