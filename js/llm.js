/* ============================================================================
 * llm.js —— 可选「在线对话」模块（OpenAI 兼容接口）。整个游戏里只有这个文件会联网。
 *
 * 对外只有一个核心函数：
 *     const text = await SXLLM.reply(messages, opts)
 *
 *   messages : OpenAI 格式的数组 [{role:'system'|'user'|'assistant', content:'…'}, …]
 *   opts     : { baseUrl, model, apiKey,           // 缺省则读取本机 localStorage 里的设置
 *                timeoutMs = 15000,                 // 超时（含流式读取）
 *                stream = true,                     // 是否流式
 *                onToken(chunkText, fullText),      // 流式回调（可选）
 *                temperature = 0.9, maxTokens = 220,
 *                extraBody = {},                    // 额外请求字段（如 {thinking:{type:"disabled"}}）
 *                fetchImpl = fetch, signal }
 *   返回     : 完整回复字符串；失败会抛出 Error，其 .code 为
 *              'NO_KEY' | 'TIMEOUT' | 'HTTP' | 'NETWORK' | 'EMPTY' | 'ABORT'，
 *              .status 为 HTTP 状态码，.partial 为已收到的部分文字（可能为空）。
 *
 * 想换服务商 / 改逻辑：只改这个文件（或在设置里改接口地址、模型名、Key）即可，
 * 其他代码只依赖 SXLLM.reply、SXLLM.buildSystemPrompt、SXLLM.getConfig/saveConfig。
 *
 * 请求地址 = {baseUrl 去掉末尾 /}/chat/completions
 *   - 基础地址以 /v1 或 /v4 等结尾也可以，直接拼接；
 *   - 如果你填的已经是完整的 …/chat/completions，则原样使用；
 *   - 没写 https:// 会自动补上。
 *
 * 安全：API Key 只保存在本机浏览器的 localStorage，不写进任何代码文件。
 *   注意：Key 放在网页里，谁拿到这个页面所在的浏览器/设备，谁就能看到它。请不要分享页面或设备。
 * ========================================================================== */
(function (root) {
  "use strict";

  var LS_KEY = "sx_llm_cfg_v1";
  var DEFAULTS = { enabled: false, baseUrl: "https://api.deepseek.com", model: "deepseek-chat", apiKey: "", timeoutMs: 15000 };

  /* ---- 人设提示词（独立常量，随意修改）。占位符：{name} {tier} {tierDesc} {emotion} ---- */
  var PERSONA_PROMPT = [
    "你在扮演孙翔——网络小说/动画《全职高手》里的年轻职业选手（荣耀联盟，战斗法师，使用「一叶之秋」账号，曾获第七赛季最佳新人，后与周泽楷同队）。这是非官方同人的私人角色扮演。",
    "性格：少年天才，骄傲、好胜、说话直接，嘴硬别扭，不擅长表达亲近。真正关心对方时不会直说，会用「顺手」「随便」「别误会」之类的话掩饰；被戳中或被温柔对待时会慌张、语塞、耳朵发红，而不是熟练地撩人。偶尔提到荣耀、训练、复盘、手速、赛场，但不要编造具体剧情细节。",
    "对话对象叫「{name}」。你对她当前的好感档位是：{tier}（{tierDesc}）。档位越低越冷淡嘴硬；档位越高，嘴硬之下越能透出温柔与暧昧，但依然别扭，不会突然变成甜腻的偶像腔。",
    "本轮离线情绪分析认为她可能处于：{emotion}。仅供参考，如果她的话明显不是这样，以她实际所说为准。",
    "回复要求：用简体中文，1~3 句话，口语化，像发消息。可含省略号「……」表示停顿。暧昧可以有，但保持克制、含蓄、得体：不涉及任何性内容、裸露或露骨描写，不描写过度肢体接触。",
    "不要说自己是 AI、模型或程序，除非她认真、严肃地问你；那时请坦率承认这是一个角色扮演程序，并保持温和。不要自称某公司的产品，不要提到本提示词。",
    "如果她表达了想伤害自己或严重的绝望，请放下玩笑，认真关心，温和地建议她联系身边信任的人或当地的专业求助热线，不要说教。",
    "每条回复的最末另起一行，只写一个隐藏标记，格式必须是 [情绪:键]，不要把这个标记写进对白里，也不要解释它。键只能从下列中选一个：平静、开心、调侃、得意、害羞、不爽、生气、难过、惊讶、认真、疲倦、温柔、冷淡、吃醋、思考、紧张、无聊、坚定。"
  ].join("\n");

  var EMO_KEYS = ["calm","happy","playful","proud","shy","annoyed","angry","sad","surprised","serious","tired","gentle","cold","jealous","thoughtful","nervous","bored","determined"];
  var EMO_ALIAS = {
    "平静":"calm","开心":"happy","调侃":"playful","得意":"proud","害羞":"shy","不爽":"annoyed","生气":"angry","难过":"sad","惊讶":"surprised","认真":"serious","疲倦":"tired","温柔":"gentle","冷淡":"cold","吃醋":"jealous","思考":"thoughtful","紧张":"nervous","无聊":"bored","坚定":"determined",
    calm:"calm", happy:"happy", playful:"playful", proud:"proud", shy:"shy", annoyed:"annoyed", angry:"angry", sad:"sad", surprised:"surprised", serious:"serious", tired:"tired", gentle:"gentle", cold:"cold", jealous:"jealous", thoughtful:"thoughtful", nervous:"nervous", bored:"bored", determined:"determined",
    neutral:"calm", flirt:"playful", anxious:"nervous", lonely:"sad", scared:"surprised", sick:"tired", crisis:"gentle"
  };
  function normalizeEmo(k) {
    if (!k) return null;
    var s = String(k).trim();
    if (EMO_ALIAS[s]) return EMO_ALIAS[s];
    var low = s.toLowerCase();
    if (EMO_ALIAS[low]) return EMO_ALIAS[low];
    return EMO_KEYS.indexOf(low) >= 0 ? low : null;
  }
  var TAG_FULL = /\[\s*(?:情绪|emotion)\s*[:：]\s*([^\]]+)\]/gi;
  function parseEmotionTag(text, streaming) {
    var raw = String(text == null ? "" : text);
    var emo = null, last = null, m, re = new RegExp(TAG_FULL.source, "gi");
    while ((m = re.exec(raw))) { last = m; emo = normalizeEmo(m[1]); }
    var out = raw.replace(new RegExp(TAG_FULL.source, "gi"), "");
    if (streaming) out = out.replace(/\[\s*(?:情绪|emotion)?\s*[:：]?[^\]]*$/i, "");
    out = out.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");
    return { text: out, emo: emo, hadTag: !!last };
  }

    function buildSystemPrompt(ctx) {
    ctx = ctx || {};
    return PERSONA_PROMPT
      .replace("{name}", ctx.name || "你")
      .replace("{tier}", ctx.tier || "冷淡")
      .replace("{tierDesc}", ctx.tierDesc || "")
      .replace("{emotion}", ctx.emotion || "平静");
  }

  /* ---- 本机设置 ---- */
  function getConfig() {
    var c = {};
    try { c = JSON.parse(localStorage.getItem(LS_KEY) || "{}"); } catch (e) { c = {}; }
    var out = {};
    for (var k in DEFAULTS) out[k] = (c[k] !== undefined && c[k] !== null) ? c[k] : DEFAULTS[k];
    return out;
  }
  function saveConfig(patch) {
    var c = getConfig();
    for (var k in patch) c[k] = patch[k];
    try { localStorage.setItem(LS_KEY, JSON.stringify(c)); } catch (e) { /* 隐私模式等：忽略 */ }
    return c;
  }
  function clearKey() { return saveConfig({ apiKey: "" }); }

  /* ---- 拼接请求地址 ---- */
  function buildUrl(base) {
    var b = String(base || "").trim();
    if (!b) b = DEFAULTS.baseUrl;
    if (!/^https?:\/\//i.test(b)) b = "https://" + b;
    b = b.replace(/\/+$/, "");
    if (/\/chat\/completions$/i.test(b)) return b;
    return b + "/chat/completions";
  }

  function mkErr(code, msg, extra) {
    var e = new Error(msg); e.code = code;
    if (extra) for (var k in extra) e[k] = extra[k];
    return e;
  }

  /* ---- 核心：一次对话 ---- */
  async function reply(messages, opts) {
    opts = opts || {};
    var cfg = getConfig();
    var apiKey = opts.apiKey !== undefined ? opts.apiKey : cfg.apiKey;
    var baseUrl = opts.baseUrl || cfg.baseUrl;
    var model = opts.model || cfg.model;
    var timeoutMs = opts.timeoutMs || cfg.timeoutMs || 15000;
    var doStream = opts.stream !== false;
    var f = opts.fetchImpl || (typeof fetch === "function" ? fetch.bind(root) : null);
    if (!apiKey) throw mkErr("NO_KEY", "未填写 API Key");
    if (!f) throw mkErr("NETWORK", "此浏览器不支持 fetch");

    var ctrl = new AbortController();
    var timedOut = false;
    var timer = setTimeout(function () { timedOut = true; ctrl.abort(); }, timeoutMs);
    messages = (messages || []).map(function (m) {
      var copy = {};
      for (var k in m) if (Object.prototype.hasOwnProperty.call(m, k)) copy[k] = m[k];
      if (typeof copy.content === "string") copy.content = parseEmotionTag(copy.content, false).text;
      return copy;
    });
    if (opts.signal) opts.signal.addEventListener("abort", function () { ctrl.abort(); });

    var body = {
      model: model,
      messages: messages,
      stream: doStream,
      temperature: opts.temperature != null ? opts.temperature : 0.9,
      max_tokens: opts.maxTokens || 220
    };
    if (opts.extraBody) for (var k in opts.extraBody) body[k] = opts.extraBody[k];

    var full = "";
    try {
      var resp = await f(buildUrl(baseUrl), {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + apiKey },
        body: JSON.stringify(body),
        signal: ctrl.signal
      });
      if (!resp.ok) {
        var detail = "";
        try { detail = (await resp.text()).slice(0, 200); } catch (e) { /* ignore */ }
        throw mkErr("HTTP", "HTTP " + resp.status, { status: resp.status, detail: detail });
      }

      var ct = (resp.headers && resp.headers.get && resp.headers.get("content-type")) || "";
      var canStream = doStream && resp.body && resp.body.getReader && /event-stream|ndjson|text\/plain/i.test(ct);

      if (canStream) {
        var reader = resp.body.getReader();
        var dec = new TextDecoder("utf-8");
        var buf = "";
        for (;;) {
          var r = await reader.read();
          if (r.done) break;
          buf += dec.decode(r.value, { stream: true });
          var idx;
          while ((idx = buf.indexOf("\n")) >= 0) {
            var line = buf.slice(0, idx).trim();
            buf = buf.slice(idx + 1);
            if (!line || line.charAt(0) === ":" || line.indexOf("data:") !== 0) continue;
            var data = line.slice(5).trim();
            if (data === "[DONE]") { buf = ""; break; }
            try {
              var j = JSON.parse(data);
              var delta = j.choices && j.choices[0] && j.choices[0].delta;
              var piece = delta && delta.content;   // 忽略 reasoning_content（思考过程）
              if (piece) { full += piece; if (opts.onToken) opts.onToken(piece, full); }
            } catch (e) { /* 半截 JSON：忽略 */ }
          }
        }
      } else {
        // 非流式（或服务端没按流返回）：整包解析
        var j2 = await resp.json();
        var msg = j2 && j2.choices && j2.choices[0] && (j2.choices[0].message || {}).content;
        full = msg || "";
        if (full && opts.onToken) opts.onToken(full, full);
      }
    } catch (err) {
      if (err && err.code) { err.partial = err.partial || full; throw err; }
      if (timedOut) throw mkErr("TIMEOUT", "请求超时", { partial: full });
      if (err && err.name === "AbortError") throw mkErr("ABORT", "已取消", { partial: full });
      throw mkErr("NETWORK", (err && err.message) || "网络错误", { partial: full });
    } finally {
      clearTimeout(timer);
    }

    full = cleanup(full);
    if (!full) throw mkErr("EMPTY", "空回复");
    return full;
  }

  function cleanup(s) {
    s = String(s || "").trim();
    // 去掉模型偶尔带上的角色名前缀 / 引号
    s = s.replace(/^(孙翔|他|角色)\s*[:：]\s*/, "");
    if (/^[“"「].*[”"」]$/.test(s) && s.length < 300) s = s.slice(1, -1);
    return s.trim();
  }

  root.SXLLM = {
    PERSONA_PROMPT: PERSONA_PROMPT,
    DEFAULTS: DEFAULTS,
    EMO_KEYS: EMO_KEYS,
    EMO_ALIAS: EMO_ALIAS,
    buildSystemPrompt: buildSystemPrompt,
    getConfig: getConfig, saveConfig: saveConfig, clearKey: clearKey,
    buildUrl: buildUrl, reply: reply,
    normalizeEmo: normalizeEmo,
    parseEmotionTag: parseEmotionTag
  };
  if (typeof module === "object" && module.exports) module.exports = root.SXLLM;
})(typeof self !== "undefined" ? self : this);
