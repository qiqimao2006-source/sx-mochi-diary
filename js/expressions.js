/* 孙翔立绘表情清单（尚未接入 story.js）
 * id -> { file, label(中文), mood(情绪), pose(姿势), outfit(casual|uniform), tags[] }
 * 所有立绘均为 864x1152、深色背景，和原有 6 张可无缝互换。
 * 用法：window.SX_EXPR.src(id) 取图片路径（找不到回退 default）；
 *       window.SX_EXPR.ids() / byMood(m) / byTag(t) 筛选。
 * 旧代码按 "assets/chars/sx-"+id+".jpg" 拼路径，换成 SX_EXPR.src(id) 即可同时支持 .jpg 与 .webp。
 */
(function (root) {
  "use strict";
  var EXPRESSIONS = {
  "default": { file: "assets/chars/sx-default.jpg", label: "默认（扶头发·得意）", mood: "neutral", pose: "hand_in_hair", outfit: "casual", tags: ["original"] },
  "smirk": { file: "assets/chars/sx-smirk.jpg", label: "坏笑", mood: "playful", pose: "hand_in_hair", outfit: "casual", tags: ["original"] },
  "annoyed": { file: "assets/chars/sx-annoyed.jpg", label: "不爽", mood: "annoyed", pose: "hand_in_hair", outfit: "casual", tags: ["original"] },
  "surprised": { file: "assets/chars/sx-surprised.jpg", label: "惊讶", mood: "surprised", pose: "hand_in_hair", outfit: "casual", tags: ["original"] },
  "soft": { file: "assets/chars/sx-soft.jpg", label: "柔和", mood: "gentle", pose: "hand_in_hair", outfit: "casual", tags: ["original"] },
  "smile": { file: "assets/chars/sx-smile.jpg", label: "微笑", mood: "happy", pose: "hand_in_hair", outfit: "casual", tags: ["original"] },
  "blush_look_away": { file: "assets/chars/sx-blush_look_away.webp", label: "脸红别过头", mood: "shy", pose: "hand_down", outfit: "casual", tags: ["blush", "love"] },
  "blush_flustered": { file: "assets/chars/sx-blush_flustered.webp", label: "脸红慌乱", mood: "shy", pose: "hand_chin", outfit: "casual", tags: ["blush", "flustered"] },
  "pout_sulky": { file: "assets/chars/sx-pout_sulky.webp", label: "赌气嘟嘴", mood: "sulky", pose: "arms_crossed", outfit: "casual", tags: ["tsundere"] },
  "angry_glare": { file: "assets/chars/sx-angry_glare.webp", label: "生气瞪人", mood: "angry", pose: "front", outfit: "casual", tags: ["glare"] },
  "angry_shout": { file: "assets/chars/sx-angry_shout.webp", label: "生气吼人", mood: "angry", pose: "fist_raised", outfit: "casual", tags: ["shout"] },
  "wronged_teary": { file: "assets/chars/sx-wronged_teary.webp", label: "委屈含泪", mood: "sad", pose: "front", outfit: "casual", tags: ["tears"] },
  "sad_down": { file: "assets/chars/sx-sad_down.webp", label: "低落垂眸", mood: "sad", pose: "hand_head", outfit: "casual", tags: ["gloomy"] },
  "lonely_window": { file: "assets/chars/sx-lonely_window.webp", label: "孤单望远", mood: "sad", pose: "hug_arm", outfit: "casual", tags: ["night", "lonely"] },
  "shocked": { file: "assets/chars/sx-shocked.webp", label: "震惊", mood: "surprised", pose: "hands_up", outfit: "casual", tags: ["shock"] },
  "startled_close": { file: "assets/chars/sx-startled_close.webp", label: "吓一跳（近景）", mood: "surprised", pose: "closeup", outfit: "casual", tags: ["blush", "closeup"] },
  "embarrassed_scratch_head": { file: "assets/chars/sx-embarrassed_scratch_head.webp", label: "害羞挠头", mood: "shy", pose: "hand_in_hair", outfit: "casual", tags: ["blush"] },
  "smirk_tease": { file: "assets/chars/sx-smirk_tease.webp", label: "坏笑逗你", mood: "playful", pose: "hand_in_pocket", outfit: "casual", tags: ["tease", "smirk"] },
  "snicker_cover_mouth": { file: "assets/chars/sx-snicker_cover_mouth.webp", label: "捂嘴偷笑", mood: "playful", pose: "cover_mouth", outfit: "casual", tags: ["snicker"] },
  "proud_chin_up": { file: "assets/chars/sx-proud_chin_up.webp", label: "得意扬下巴", mood: "proud", pose: "hand_on_hip", outfit: "casual", tags: ["cocky"] },
  "serious_focus": { file: "assets/chars/sx-serious_focus.webp", label: "认真专注", mood: "serious", pose: "front", outfit: "casual", tags: ["focus"] },
  "serious_gaming": { file: "assets/chars/sx-serious_gaming.webp", label: "戴耳麦认真打游戏", mood: "serious", pose: "headset", outfit: "casual", tags: ["gaming", "headset"] },
  "tired_yawn": { file: "assets/chars/sx-tired_yawn.webp", label: "疲倦打哈欠", mood: "tired", pose: "cover_yawn", outfit: "casual", tags: ["yawn"] },
  "sleepy": { file: "assets/chars/sx-sleepy.webp", label: "困倦", mood: "tired", pose: "hand_head", outfit: "casual", tags: ["sleepy"] },
  "jealous_side_eye": { file: "assets/chars/sx-jealous_side_eye.webp", label: "吃醋斜眼", mood: "jealous", pose: "arms_crossed", outfit: "casual", tags: ["side_eye"] },
  "soft_gentle": { file: "assets/chars/sx-soft_gentle.webp", label: "温和柔软", mood: "gentle", pose: "front", outfit: "casual", tags: ["soft"] },
  "tender_smile": { file: "assets/chars/sx-tender_smile.webp", label: "温柔微笑", mood: "gentle", pose: "hand_on_chest", outfit: "casual", tags: ["blush", "love", "smile"] },
  "warm_laugh": { file: "assets/chars/sx-warm_laugh.webp", label: "开怀大笑", mood: "happy", pose: "hand_in_hair", outfit: "casual", tags: ["laugh"] },
  "nervous_sweat": { file: "assets/chars/sx-nervous_sweat.webp", label: "紧张冒汗", mood: "nervous", pose: "hand_neck", outfit: "casual", tags: ["sweat"] },
  "embarrassed_cover_face": { file: "assets/chars/sx-embarrassed_cover_face.webp", label: "羞到捂脸", mood: "shy", pose: "cover_face", outfit: "casual", tags: ["blush"] },
  "determined": { file: "assets/chars/sx-determined.webp", label: "坚定握拳", mood: "determined", pose: "fist", outfit: "casual", tags: ["resolve"] },
  "cold_indifferent": { file: "assets/chars/sx-cold_indifferent.webp", label: "冷淡漠然", mood: "cold", pose: "hands_in_pockets", outfit: "casual", tags: ["cold"] },
  "arms_crossed_annoyed": { file: "assets/chars/sx-arms_crossed_annoyed.webp", label: "抱臂不爽", mood: "annoyed", pose: "arms_crossed", outfit: "casual", tags: ["grumpy"] },
  "chin_rest_bored": { file: "assets/chars/sx-chin_rest_bored.webp", label: "托腮无聊", mood: "bored", pose: "chin_rest", outfit: "casual", tags: ["bored"] },
  "looking_back_over_shoulder": { file: "assets/chars/sx-looking_back_over_shoulder.webp", label: "回头看你", mood: "playful", pose: "looking_back", outfit: "casual", tags: ["back_view"] },
  "head_down_hidden_eyes": { file: "assets/chars/sx-head_down_hidden_eyes.webp", label: "低头藏住眼睛", mood: "sad", pose: "head_down", outfit: "casual", tags: ["hidden_eyes"] },
  "reaching_hand": { file: "assets/chars/sx-reaching_hand.webp", label: "向你伸手", mood: "gentle", pose: "reaching", outfit: "casual", tags: ["blush", "reach", "love"] },
  "uniform_confident": { file: "assets/chars/sx-uniform_confident.webp", label: "队服·自信抱臂", mood: "proud", pose: "arms_crossed", outfit: "uniform", tags: ["match"] },
  "uniform_serious": { file: "assets/chars/sx-uniform_serious.webp", label: "队服·严肃", mood: "serious", pose: "front", outfit: "uniform", tags: ["match"] },
  "uniform_victory": { file: "assets/chars/sx-uniform_victory.webp", label: "队服·胜利欢呼", mood: "happy", pose: "fist_raised", outfit: "uniform", tags: ["match", "victory"] },
  "uniform_defeated": { file: "assets/chars/sx-uniform_defeated.webp", label: "队服·失败落泪", mood: "sad", pose: "hug_arm", outfit: "uniform", tags: ["match", "defeat", "tears"] },
  "rain_wet_hair": { file: "assets/chars/sx-rain_wet_hair.webp", label: "雨夜淋湿", mood: "gentle", pose: "hand_in_hair", outfit: "casual", tags: ["rain", "wet", "blush"] },
  "night_hoodie_up": { file: "assets/chars/sx-night_hoodie_up.webp", label: "深夜戴帽", mood: "calm", pose: "hands_in_pockets", outfit: "casual", tags: ["night", "hood"] },
  "neutral_calm": { file: "assets/chars/sx-neutral_calm.webp", label: "平静", mood: "neutral", pose: "front", outfit: "casual", tags: ["neutral"] },
  "wink_wave": { file: "assets/chars/sx-wink_wave.webp", label: "眨眼挥手", mood: "playful", pose: "wave", outfit: "casual", tags: ["wink", "greeting"] },
  "listening_curious": { file: "assets/chars/sx-listening_curious.webp", label: "侧耳倾听", mood: "neutral", pose: "head_tilt", outfit: "casual", tags: ["listening", "half_smile"] },
  "thinking_hand_chin": { file: "assets/chars/sx-thinking_hand_chin.webp", label: "托下巴思考", mood: "thoughtful", pose: "hand_chin", outfit: "casual", tags: ["thinking"] }
  };
  function src(id) { var e = EXPRESSIONS[id] || EXPRESSIONS["default"]; return e.file; }
  function ids() { return Object.keys(EXPRESSIONS); }
  function filter(fn) { return ids().filter(function (k) { return fn(EXPRESSIONS[k]); }); }
  var api = {
    list: EXPRESSIONS,
    has: function (id) { return !!EXPRESSIONS[id]; },
    src: src,
    label: function (id) { return (EXPRESSIONS[id] || {}).label || id; },
    ids: ids,
    byMood: function (m) { return filter(function (e) { return e.mood === m; }); },
    byPose: function (p) { return filter(function (e) { return e.pose === p; }); },
    byOutfit: function (o) { return filter(function (e) { return e.outfit === o; }); },
    byTag: function (t) { return filter(function (e) { return e.tags.indexOf(t) >= 0; }); },
    preload: function (list) { (list || ids()).forEach(function (k) { var i = new Image(); i.src = src(k); }); }
  };
  root.SX_EXPR = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
