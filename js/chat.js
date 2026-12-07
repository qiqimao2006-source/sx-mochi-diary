/* 「分享日常」离线回复选择：情绪 + 话题 + 好感档位 -> 孙翔 的一句话。
 * 不联网。SXChat.offlineReply(detection, tier) -> { text, exp, emotion }
 */
(function (root) {
  "use strict";
  var Lines = root.SXLines || (typeof require === "function" ? require("./lines.js") : null);

  var recent = [];            // 最近用过的台词，避免连续重复
  var RECENT_MAX = 14;

  var EXP = {
    happy: ["smirk", "smirk", "smile"], sad: ["annoyed", "soft", "soft"], angry: ["annoyed", "default", "default"],
    anxious: ["default", "soft", "soft"], tired: ["default", "soft", "soft"], lonely: ["surprised", "soft", "soft"],
    flirt: ["surprised", "smirk", "soft"], scared: ["default", "soft", "soft"], bored: ["smirk", "smirk", "default"],
    sick: ["annoyed", "soft", "soft"], crisis: ["soft", "soft", "soft"], neutral: ["default", "default", "soft"]
  };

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
    var tierIdx = tier >= 4 ? 2 : (tier >= 2 ? 1 : 0);
    var exps = EXP[emotion] || EXP.neutral;
    return { text: text, exp: exps[Math.min(tierIdx, exps.length - 1)], emotion: emotion };
  }

  function expFor(emotion, tier) {
    var tierIdx = tier >= 4 ? 2 : (tier >= 2 ? 1 : 0);
    var exps = EXP[emotion] || EXP.neutral;
    return exps[Math.min(tierIdx, exps.length - 1)];
  }

  root.SXChat = { offlineReply: offlineReply, expFor: expFor, _recent: recent };
  if (typeof module === "object" && module.exports) module.exports = root.SXChat;
})(typeof self !== "undefined" ? self : this);
