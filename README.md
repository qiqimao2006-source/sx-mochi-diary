# 秋叶之外 · 一叶之秋（私下）

> **非官方同人，仅供个人娱乐，与原作无关。**
> 人物与设定归原作者及权利方所有。本作的立绘、背景、台词均为原创生成/撰写，没有使用任何官方图片、Logo、音乐。请勿转载、发布或商用。

竖屏手机网页小游戏（女性向视觉小说 + 好感度），纯静态，无需服务器、无需外网（可选的「在线对话」除外）。

## 怎么玩

1. 手机上用 **Safari（iPhone）/ Chrome（安卓）** 打开 `index.html` 所在的地址；
   - 最简单：在这个文件夹里运行 `python3 -m http.server 8080`，手机和电脑连同一个 Wi-Fi，打开 `http://电脑IP:8080/`；
   - 想「添加到主屏幕」：Safari 点分享 → 添加到主屏幕（需要通过 http(s) 打开；直接双击 `index.html` 也能玩，只是不能离线缓存）。
2. 点「开始」→ 起名字（留空为「你」）→ 点屏幕推进对白；出现选项时选一个，好感度会涨/跌，他的表情也会变。
3. 主线：开场 + 二十幕（从深夜的训练室到终场之后）+ 六个结局。好感从 20 起算，范围 0–100。
4. 好感与进度自动保存在本机 `localStorage`，「继续上次」可从当前幕开头继续；可无限重玩。
5. **剧情通过第五章后解锁「余温」**（通关任意结局也可进入）。

### 结局

判定顺序：隐藏结局优先，其次是两条旗帜结局，最后才按好感阈值。

| 结局 | 条件 |
|---|---|
| 四 · 只对你说（隐藏） | 好感 ≥ 92（终场还有一段仅在此门槛出现的告白铺垫）。始终最优先。 |
| 五 · 异地的赛季 | 第十四幕对远汐的邀请有所动摇，并在第十八幕明确表示赛季结束后要去；好感 ≥ 30。优先于普通好感结局，但不会压过隐藏结局。 |
| 六 · 最好的搭档 | 在约五处偏职业、数据和分寸感的选项里选中至少 4 处（第二、六、十二、十六、十七幕），且好感 54–91。优先于「别扭的温柔」，但不会压过隐藏结局或异地结局。 |
| 三 · 别扭的温柔 | 好感 54–91，且未走到异地 / 搭档路线 |
| 二 · 试探 | 好感 30–53，且未走到异地路线 |
| 一 · 各自的赛场 | 好感 < 30 |

剧情通过第五章后解锁「余温」；通关任意结局的玩家也可进入。

### 余温
- 主界面显示当前**关系档位**：冷淡 → 留意 → 熟络 → 暧昧 → 亲近 → 专属（好感 0 / 25 / 40 / 55 / 75 / 100）。
- 「遇见他 · 随机日常」：从 28 个日常事件里抽一个（训练后、复盘、深夜闲聊、送礼、雨天伞、输了训练赛、调侃「一叶之秋」、暧昧小事件……），1–3 个选项；不会连续重复；高档位才会解锁更亲密的事件和台词。好感上限 150。
- 点他的立绘会说一句档位相关的随机话。
- 「和他聊聊」：剧情通过第五章解锁。默认是离线选择式话题；若在设置里打开在线对话并填写接口，可改为自由输入（失败会退回离线回复）。

### 和他聊聊（默认完全离线）
- 离线时以选择式话题推进（`js/dialogues.js`），选项记录只存在本机。
- **离线情绪识别**（`js/emotion.js`）：约 1100 条加权词典（含「破防 / emo / 累麻了 / 心态崩了」等网络用语）+ 否定（不/没/别/一点也不…）+ 程度副词（好/超/特别/太…）+ 表情符号与标点语气 + 场景事件（被骂/挂科/分手 → 难过；拿奖/满分/放假 → 开心）。
- 情绪：开心、难过/委屈、烦躁、焦虑/压力、疲惫、想他/孤单、害怕/不安、无聊、不舒服、撒娇/调侃，另有话题叠加（考试、吃饭、天气、游戏/荣耀、早安晚安）与中性回复池。
- 台词在 `js/lines.js`：每种情绪 13–15 句，按好感档位分层（高档位出现更暧昧的句子），不连续重复。
- 检测到严重低落/自伤字眼时，会放下玩笑，认真建议联系身边的人或当地求助热线。
- 每次分享有小幅好感增长（20 秒冷却，每天最多 12 次）。

## 可选：在线对话（OpenAI 兼容接口）

默认关闭。设置（⚙）里可打开，填写三项：**接口地址**、**模型名**、**API Key**。

- 所有联网代码只在 **`js/llm.js`** 一个文件里；对外只有 `SXLLM.reply(messages, opts)`。想换服务商、换提示词、加参数，只改这个文件（或直接在设置里改三项）。
- 人设提示词是 `js/llm.js` 顶部的常量 `PERSONA_PROMPT`，会带入你的名字、当前好感档位、离线检测到的情绪提示。
- 请求：`POST {接口地址}/chat/completions`，`Authorization: Bearer <Key>`，`stream: true`（流式；服务端不流式时自动按整包解析）。
  - 接口地址末尾的 `/` 会被去掉；已经以 `/v1`、`/v4` 结尾的直接拼接；若你填的已是完整 `…/chat/completions` 则原样使用；没写 `https://` 会补上。
- 上下文：最近约 10 轮（20 条）聊天；聊天记录滚动保存在 `localStorage`。
- **失败自动降级**：未填 Key、网络错误、HTTP 错误、空回复、超时（15 秒）→ 静默改用离线回复，聊天页右上角小标签显示「离线应答」。
- **Key 只存在本机浏览器的 `localStorage`**（输入框为密码样式，可一键清除），不写进任何代码文件，也不放进存档。请不要把这个页面或设备分享给别人。
- 打开在线对话后，你输入的话会发送给你所填的服务商。

### 示例配置

接口地址与模型名取自各家官方文档（2026-12-07 查阅）。**模型名更新很快，请以官方文档为准。**

| 服务商 | 接口地址 | 模型名示例 | 浏览器直连（CORS 预检） |
|---|---|---|---|
| DeepSeek | `https://api.deepseek.com` | `deepseek-chat`（本游戏默认值；官方文档现在示例用 `deepseek-flash`，**请以官方文档为准**） | ✅ 通过 |
| 通义千问（阿里云百炼，OpenAI 兼容） | `https://dashscope.aliyuncs.com/compatible-mode/v1`（北京）；新加坡 `https://dashscope-intl.aliyuncs.com/compatible-mode/v1`。官方建议改用业务空间专属域名 `https://{WorkspaceId}.cn-beijing.maas.aliyuncs.com/compatible-mode/v1`，API Key 需与地域匹配 | `qwen-plus`（示例，请以官方文档为准） | ✅ 通过（默认域名） |
| Kimi（Moonshot） | `https://api.moonshot.cn/v1` | 请以官方文档为准（文档示例为 `kimi-k3.1-pro`） | ✅ 通过 |
| 智谱 BigModel | `https://open.bigmodel.cn/api/paas/v4` | 请以官方文档为准（文档示例为 `glm-5.4`） | ⚠️ 预检未返回 CORS 头，浏览器直连很可能被拦截，需要自建转发 |

> CORS 列是 2026-12-07 用 `curl -X OPTIONS`（Origin: https://example.com，请求头 authorization,content-type）在服务端实测的结果，不代表每个域名/账号/地区永远如此。被拦截的话可以：自己搭一个极简转发（Cloudflare Workers / 自家服务器）转发到官方接口，再把转发地址填进「接口地址」。

## 文件结构

```
index.html          页面
styles.css          样式（粉 / 金 / 黑）
manifest.webmanifest, sw.js   PWA（添加到主屏幕、离线缓存）
js/story.js         主线剧本（20 幕 + 6 结局）
js/expressions.js   47 张立绘表情清单
js/dialogues.js     选择式聊天话题
js/update.js        检查更新
js/bgm.js           背景音乐
js/endless.js       「余温」事件池
js/emotion.js       离线情绪识别
js/lines.js         孙翔 的离线回复台词
js/chat.js          离线回复挑选逻辑
js/llm.js           可选在线对话（唯一联网的文件，含人设提示词）
js/main.js          界面 / 引擎 / 存档 / 设置
assets/chars/       立绘表情（原创生成，含 webp）
assets/sfx/         自制片头 Logo 音效
privacy.html        隐私协议
assets/bg/          2 张背景（训练室夜、雨后夜街）
assets/icon-*.png   图标
```

## 备注
- 立绘为 AI 生成的原创插画（金发、琥珀色眼睛、毛领黑外套、红毛衣、露指手套、耳钉），现有 47 种表情。
- 操作提示音为 WebAudio 合成的极简音效，可在设置里关闭。片头 Logo 音效为自制本地文件（`assets/sfx/logo-sting`），随「音效」开关与音乐音量，浏览器若拦截自动播放会安静跳过，不挡住开屏。
- 设置里可检查更新（请求本项目 GitHub Pages 上的 `version.json`，不上传存档），也可阅读隐私协议。
- 当前版本 **1.1.0**。
- 想清空：设置 → 重置全部存档（API 设置不受影响）。


## 音乐致谢

游戏内背景音乐均为可合法使用的原曲（**不是**《全职高手》或任何动画原声）。设置里也有同样的「音乐致谢」。

| 使用场景 | 曲目 | 作者 | 许可 | 来源 |
|---|---|---|---|---|
| 开场第二段 / 标题 / 「余温」主界面 | Beauty Flow | Kevin MacLeod | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [incompetech.com](https://incompetech.com/music/royalty-free/index.html?keywords=Beauty+Flow) |
| 初见、「余温」日常、结局「最好的搭档」 | Almost Bliss | Kevin MacLeod | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [incompetech.com](https://incompetech.com/music/royalty-free/index.html?keywords=Almost+Bliss) |
| 复盘 | Bit Quest | Kevin MacLeod | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [incompetech.com](https://incompetech.com/music/royalty-free/index.html?keywords=Bit+Quest) |
| 输了的夜晚、结局「各自的赛场」 | Sad Trio | Kevin MacLeod | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [incompetech.com](https://incompetech.com/music/royalty-free/index.html?keywords=Sad+Trio) |
| 雨夜 | Water Prelude（混入雨声） | Kevin MacLeod（钢琴）；Ylmir（雨声） | 钢琴 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)；雨声 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | [Water Prelude](https://incompetech.com/music/royalty-free/index.html?keywords=Water+Prelude)；[Rain (loopable)](https://opengameart.org/content/rain-loopable) |
| 只有你知道 / 高好感、结局「别扭的温柔」、「和他聊聊」 | Healing | Kevin MacLeod | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [incompetech.com](https://incompetech.com/music/royalty-free/index.html?keywords=Healing) |
| 结局「试探」、结局「异地的赛季」 | Bittersweet | Kevin MacLeod | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [incompetech.com](https://incompetech.com/music/royalty-free/index.html?keywords=Bittersweet) |
| 隐藏结局「只对你说」 | Lasting Hope | Kevin MacLeod | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | [incompetech.com](https://incompetech.com/music/royalty-free/index.html?keywords=Lasting+Hope) |

使用 Kevin MacLeod 的作品时须署名，并附上 CC BY 4.0 许可链接。游戏内已将原曲裁成约 80–90 秒、带淡入淡出的循环片段，便于作背景音乐。
