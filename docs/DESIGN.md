# 动物方格 · 设计规范（DESIGN）

> 本文所有数值都摘自当前代码（2026-11-05），并注明出处文件，方便对照修改。
> **代码是唯一真相**：改了代码里的值，请同步改这里。产品层面的决定与约束见 [PREFERENCES.md](PREFERENCES.md)。

目录

1. 设计原则
2. 色彩 tokens
3. 字体（KNMaiyuan-UI 子集）
4. 字号 / 间距 / 圆角 / 阴影
5. 安全区与适配
6. 组件规范（按钮、图标按钮、设置行、弹窗、Toast、星级、连击、图标）
7. 导航规则
8. 动效
9. 场景主题
10. 动物图鉴
11. 玩法规则摘要
12. 广告与提示
13. 意见反馈
14. 新增功能检查清单
15. 目录结构

---

## 1. 设计原则

- **体验第一，广告第二**：广告只会在玩家主动点击后播放，不会打断对局，也不会锁住棋盘或进度（`js/platform/ads.js` 文件头注释）。
- **暖橙、柔和、萌系**：主色为暖橙 `orange #FF8A3D`。文字一律用有颜色的墨色，不用纯黑（`js/ui/theme.js` 注释：*Lively text — never pure/near black*）。
- **软光晕，不画硬描边**：外阴影统一用多层低透明度的软光晕 `paintSoftGlow`，不画硬环，也不做向下偏移的投影。
- **弹窗风格统一**：蒙层用浅奶油雾面（`drawScrim`），卡片用轻浮起卡片（`drawPopupCard`），所有弹窗共用这一套。
- **原生 canvas + 自写 JS**：不用任何引擎，所有绘制都通过 `Render` 的 mixin 完成（`js/ui/*`、`js/scenes/*-view.js`）。
- **规则集中、一处可改**：颜色在 `COLORS`，导航在 `NAV_PARENT`，广告开关在 `ads.js CONFIG`，提示规则在 `core/hints.js` 和 `core/topup.js`。
- **遵守微信小游戏官方规范**：不诱导分享，激励视频只在用户主动点击时播放，隐私授权和意见反馈都用官方 API。

---

## 2. 色彩 tokens

来源：`js/ui/theme.js` → `COLORS`。新代码请引用 `COLORS.xxx`，不要另写 hex。

| Token | 值 | 用途（代码中的实际用法） |
|---|---|---|
| `bg` | `#FFF4E8` | 页面底色 |
| `ink` | `#E85D75` | 活泼正文色（不用黑） |
| `inkMuted` | `#9B6BB8` | 次要文字 |
| `inkFaint` | `#D4896A` | 最弱文字；`disabled` 按钮文字 |
| `inkBoard` | `#C45C9A` | 棋盘数字 |
| `inkTitle` | `#E84A6A` | 标题 |
| `inkBody` | `#B86B9A` | 弹窗正文（`drawModalCard`） |
| `line` | `#FFD9B8` | 分隔线 / 弱描边 |
| `lineStrong` | `#FFC28A` | 强描边；棋盘外框兜底色 |
| `card` | `#FFFFFF` | 卡片 / 弹窗底 |
| `accent` | `#FF6B8A` | 珊瑚粉；`primary` 按钮中段色；角标底色 |
| `accentBright` | `#FF8FA6` | 珊瑚亮 |
| `accentDeep` | `#E84A6A` | 珊瑚深；`ghost` 文字；非 soft toast 底色 |
| `accentSoft` | `#FFE0E8` | 珊瑚浅底 |
| `teal` | `#2EC4B6` | 薄荷绿；开关「开」；隐私链接 |
| `tealBright` | `#5EE0D4` | `teal` 按钮顶部色 |
| `tealDeep` | `#1A9E92` | `teal` 按钮底部色 |
| `purple` | `#9B7BFF` | 薰衣草紫 |
| `purpleDeep` | `#7B5CE0` | 紫深 |
| `purpleSoft` | `#EEE8FF` | 紫浅底 |
| **`orange`** | **`#FF8A3D`** | **主色**：主按钮、图标按钮光晕、弹窗描边 |
| `orangeBright` | `#FFB06A` | 主按钮顶部色；弹窗外层光晕 |
| `orangeDeep` | `#E86A1A` | 图标线条、弹窗标题、`secondary`/`orangeSoft` 按钮文字、设置行文字 |
| `orangeSoft` | `#FFE8D6` | `orangeSoft` 按钮底色 |
| `sunny` | `#FFC857` | 星星主色、弹窗暖光晕、皇冠 |
| `sunnySoft` | `#FFF3D6` | 暖黄浅底 |
| `danger` | `#FF5A5F` | 错误 / 提示为 0 时角标底色 |
| `dangerSoft` | `#FFE3E4` | 错误浅底 |
| `dim` | `rgba(120, 70, 110, 0.45)` | 暗化（旧用途） |
| `toastSoft` | `rgba(155, 107, 184, 0.88)` | soft toast 底色 |

**组件内写死的颜色**（改主题时要一起看）：

- 蒙层 `rgba(255,248,240, 0.72)`（`js/ui/popup.js` `drawScrim`）
- `disabled` 按钮底色 `#F5EDE4`，描边 `#FFD9B8` @0.55（`js/ui/buttons.js`）
- `secondary` 按钮光晕 `#FFB07A`，按下底色 `#FFF8F2`
- 开关「关」`#E8DFD6`
- 星星渐变 `#FFE07A` → `sunny`，描边 `#F0A020`；空星底色 `rgba(255,232,214,0.9)`（`js/ui/stars.js`）
- 连击 ≥6 时文字用 `#E84A6A`（`js/ui/effects.js`）
- 拖动预览：可放 `#2EC4B6`，不可放 `#FF5A5F`（`theme.js` `dragFill`）

**动物配色**：`MASCOT_PALETTE`（`theme.js`），16 种动物各有 body / ear / belly / outline 等颜色。

**场景色**：见第 9 节 `SCENES`（`js/core/meta.js`）。

---

## 3. 字体（KNMaiyuan-UI 子集）

- **字体**：荆南麦圆体 KNMaiyuan（SIL OFL 1.1），上游地址 https://github.com/maoken-fonts/KNMaiyuan。许可证见 `fonts/LICENSE.txt`。
- **包内文件**：`fonts/KNMaiyuan-UI.ttf` 只包含代码里实际用到的字（子集，当前 cmap 覆盖 546 个字符），用来控制包体大小。
- **加载**：`js/platform/font.js` 通过 `wx.loadFont('fonts/KNMaiyuan-UI.ttf')` 加载，family 为 `'荆南麦圆体'`。加载失败时回退到 `"PingFang SC","Hiragino Sans GB",sans-serif`。
- **字体串**：统一用 `fontSpec(sizePx, weight)` 生成，默认 weight 为 `'700'`。包里只嵌了 Regular 一种字重，weight 只对回退字体起作用。
- **字距**：canvas 没有 letter-spacing，需要字距时用 `fillTextSpaced(ctx, text, x, y, gapPx)`。
- **贴纸字**：标题用 `fillStickerText`，效果是白描边 + 轻阴影，参数为 `{ gap, strokeWidth, fill }`。
- **Emoji**：故意不进子集，由系统字体显示。

### 新增文案时补字（步骤）

1. 写完新文案后运行：`python3 scripts/check-font-glyphs.py`
   - 它会扫描 `js/**/*.js` 和 `game.js` 里**字符串字面量**中的字（注释里的不算）。
   - 缺字时退出码为 1，并列出缺的字，例如 `U+9886 领 (hints.js)`。
2. **先备份**：`cp fonts/KNMaiyuan-UI.ttf fonts/KNMaiyuan-UI.ttf.bak-pre-<功能名>`
   - 已有的备份：`.bak-pre-dailyintro`、`.bak-pre-feedback`、`.bak-pre-hinttopup`、`.bak-pre-servertoday`。
3. 用完整字体重建子集：`python3 scripts/subset-font.py [/path/to/KNMaiyuan-Regular.ttf]`
   - 默认源文件是 `/tmp/fontdl/maiyuan_src/KNMaiyuan-main/fonts/TTF/KNMaiyuan-Regular.ttf`。box 上 `/tmp/fontdl/KNMaiyuan-Regular.ttf` 也有一份。
   - 重建范围 = 代码里所有字符串用到的字 + 可打印 ASCII，底层调用 `pyftsubset`。
4. 再跑一次 `check-font-glyphs.py`，看到 `OK: every used character is in the font` 才算完成。
5. 建议对比新旧 cmap，确认只增不减：拿 `fontTools.ttLib.TTFont(...).getBestCmap()` 做集合差。
6. 重新出预览图，确认新字正常显示（第 14 节）。

> `.bak-*` 字体备份留在 `fonts/` 里，但不要同步进发布包。如果对包体敏感，可以在 `project.config.json` 的 `packOptions.ignore` 里排除。

---

## 4. 字号 / 间距 / 圆角 / 阴影

### 字号 token（`theme.js` `TYPE`，2026-11-02 起）

小字一律走 `TYPE`，不要再在场景里写 9–13 这类裸数字。层级：**body 15 > caption / label 14 > micro / badge 12**。

| token | 字号 | 用途 | 改前 |
|---|---|---|---|
| `TYPE.body` | 15 | 弹窗正文、Toast、隐私说明、终场副标题、每日「明天再来」、图鉴小档案正文 | 14 |
| `TYPE.caption` | 14 | 提示 / 说明 / 脚注小字：选关「重玩可以刷新星星」和底部「彩点 = 特别关…」、图鉴「闪光 n/16」和底部「再通关…」、动物卡「第 N 关结识」、闪光 chip、解锁卡「图鉴 n / 16…」、「动物小档案」标签、过关统计行「失误 · 用时 · 连击」、「库存 n / 5」、每日统计「天连续 / 用时 / 提示」和奖励 pill、首页「点击头像授权」、今日挑战副行和连续天数、特别关提示 pill、点名任务行和过关卡点名结果行 | 12–13（「天连续」为 11） |
| `TYPE.label` | 14 | 粗体副标题 / pill：每日结果副标题、首页一行版规则、今日挑战 pill | 14（不变） |
| `TYPE.micro` | 12 | 很挤的位置：首页「ANIMAL SQUARES」、首页底部署名、图鉴格子副标题起始字号、选关「继续」下限、规则 chip 基准（× sc）、点名任务行的「点名」小签 | 9–11 |
| `TYPE.badge` | 12 | 固定尺寸圆内的数字角标 | 12（不变） |

- **缩小适配** `fitFont(ctx, text, size, weight, maxW, min)`：单行小字放不下时逐级缩小（默认最多 −3px）。用在选关两行说明、图鉴底部、过关统计行、每日奖励 pill、关卡页「ANIMAL SQUARES」（11 → 最小 9，放不下就不画）。
- **弹窗正文换行**：`drawModalCard` 里一行超过卡片宽度时，先在「 · 」处断行，否则按字断成两行，卡片高度随行数增加，不会溢出。
- **容器跟着调**：「点击头像授权」pill 高 20 → 22；隐私说明行距 22 → 24；小档案行高 = `round(fs × 1.45)`。
- **选关头部**：星星统计行下方留白 34 → 38；滑到头部下面的格子按露出比例淡出（alpha = 露出比例²），顶部渐隐 14 → 22px，不再出现切半的格子。「重玩可以刷新星星」改为按剩余空间判断是否显示，不再写死 W ≥ 340。
- 对比图：`node scripts/preview-caption.js <备份目录> before && node scripts/preview-caption.js . after && node scripts/caption-compare.js` → `scripts/out/caption-compare.png`。

### 其他字号（`fontSpec(px)`，实际在用的值）

| 用途 | 字号 / 字重 | 出处 |
|---|---|---|
| 终场 / 过关大标题 | 40 / 700 | `scenes/win-view.js` |
| 首页标题 | 36 / 700 | `scenes/home-view.js` |
| 每日结果大数字 | 34、30 / 700 | `scenes/daily-view.js` |
| 解锁卡标题 | 26 / 700 | `scenes/collection-view.js` |
| 「开始游戏」按钮 | 26 | `home-view.js`（`drawButton` 的 fontPx 参数） |
| 页面标题（图鉴、选关） | 24 / 700 | `collection-view.js`、`level-select-view.js` |
| 设置标题 | 22 / 700 | `settings-view.js` |
| 弹窗标题 | 20 / 700，贴纸字 | `ui/popup.js` `drawModalCard` |
| 按钮默认字号 | `min(h * 0.38, 20)` / 700 | `ui/buttons.js` |
| 设置行文字 / 选关「已获得」/ 图鉴「已收集」 | 15 / 700 | `drawLinkRow` / `drawToggleRow` 等 |
| 弹窗正文 / Toast | `TYPE.body` 15（600 / 700） | `drawModalCard` / `drawToast` |
| 角标数字 | `TYPE.badge` 12 / 700 | `drawIconButton` badge |
| 连击文字 | `min(26, 17 + n * 1.2)` / 700 | `ui/effects.js` |

### 间距与尺寸

| 项 | 值 | 出处 |
|---|---|---|
| 弹窗宽度 | `min(300, round(W * 0.82), W - 56)` | `popup.js` `popupWidth` |
| 弹窗高度 | `72 + 正文行数 × 24 + 按钮数 × 58 + 28` | `drawModalCard` |
| 弹窗标题位置 | `cy + 26` | 同上 |
| 弹窗正文位置 | 从 `cy + 64` 开始，行高 24 | 同上 |
| 弹窗按钮 | 左右各缩进 24，高 46，行距 58 | 同上 |
| 首页圆形图标按钮 | `iconSize = 46`，间距 12 | `home-view.js:24` |
| 选关、图鉴页的导航按钮 | `btn = 46` | `level-select-view.js:22`、`collection-view.js:23` |
| 左上角图标位置 | `x = max(16, max(20, W*0.06) - 4)`，`y = contentTop + 15` | `ui/renderer.js` `cornerIconPos` |
| 对局顶栏 / 底栏 | `headerH = 58`，`toolbarH = 88` | `level-view.js` `computeBoardLayout` |
| 对局顶栏下间距 | `gapHead = 40` | 同上 |
| 关卡胶囊 | 首选高度 `prefTagH = 34` | 同上 |
| 胶囊与棋盘间距 | `gapTagBoard = 12` | 同上 |
| 设置行 | `rowH = 56`（行本身高 48） | `settings-view.js` |
| 设置行内容 | 文字左距 16 | 同上 |
| 设置开关 | 52×30，圆钮 24 | 同上 |
| 图标按钮触控区 | 四周各外扩 6px，按圆形判定 | `drawIconButton` |

### 圆角

| 元素 | 圆角 |
|---|---|
| 按钮 | `h / 2`（胶囊形） |
| 弹窗卡片 | 24（`drawPopupCard` 默认值） |
| 设置行 | 16 |
| 原生反馈按钮 | 16 |
| 棋盘外框卡片 | 18 |
| 已放置色块、错误闪烁 | 10 |
| 拖动光晕 | 12 |
| Toast | `min(20, th / 2)` |
| 角标 | 高 20，圆角 10 |

### 阴影 / 光晕（`theme.js` `paintSoftGlow`）

- **基础光晕**：14 层，最大外扩 `(15 + breathe*4) * strength`，峰值 alpha `0.09 * strength`，按二次方衰减，alpha < 0.006 的层不画。
- **按钮光晕强度**：
  - `primary` 为 1.1，`orange` 为 1.15，`teal`、`purple`、`sunny` 为 1。
  - `secondary` 为 0.75，`orangeSoft` 为 0.55。
  - 按下时强度降到 0.4–0.75。
- **弹窗卡片**（`drawPopupCard`）共三层光晕，外面再加一圈细边：
  1. 最外层宽而淡：18 层，外扩 28，峰值 0.055，颜色 `orangeBright`。
  2. `sunny` 光晕：强度 0.85，breathe 0.12。
  3. `orange` 光晕：强度 0.55，breathe 0.08。
  - 细边：`orange` @0.45，线宽 1.5px。**不做底部偏移投影。**
- **图标按钮**：圆形光晕 14 层，强度 0.95（按下 0.5）。主体白色圆盘，渐变 `#FFFFFF` → `#FFF8F2`（按下 `#FFF1E6`），描边为光晕色 @0.35，线宽 1.5px。

---

## 5. 安全区与适配

来源：`js/ui/renderer.js` `resize`。

- **读取**：`statusBarHeight`、`safeArea`（`safeTop`、`safeBottom = H - safeArea.bottom`），以及胶囊按钮 `wx.getMenuButtonBoundingClientRect()`。
- **内容顶部**：`contentTop = max(statusBar, safeTop, capsuleBottom) + 10`。顶栏图标和提示筹码都会避开微信胶囊。
- **底部**：对局底栏使用 `max(8, safeBottom)`。
- **隐私弹窗**：放在屏幕下半部（`cy = max(H*0.42, H - ch - max(40, safeBottom + 24))`），避免压住首页头像上的原生授权按钮。
- **原生按钮**（头像授权、意见反馈）：坐标用 CSS px，也就是 windowWidth 坐标系，**不乘 pixelRatio**。

**必测的 4 个尺寸**（预览脚本里的 `DEV` / `DEVICES` 表）：

| 名称 | W×H | statusBar | 底部安全区 | 胶囊 top / bottom / left |
|---|---|---|---|---|
| `390x844` | 390×844 | 47 | 34 | 51 / 83 / 296 |
| `375x667` | 375×667 | 20 | 0 | 24 / 56 / 281 |
| `320x568` | 320×568 | 20 | 0 | 24 / 56 / 226 |
| `430x932` | 430×932 | 59 | 34 | 62 / 94 / 336 |

所有尺寸的胶囊都是 87×32。`320x568` 是最窄的屏，文案和按钮都必须在这个尺寸上放得下。

---

## 6. 组件规范

### 6.1 按钮 `drawButton(x, y, w, h, label, style, id, fontPx, icon)`（`js/ui/buttons.js`）

| style | 外观 | 什么时候用 |
|---|---|---|
| `orange` | `orangeBright` → `orange` → `orangeDeep` 渐变，白字，暖光晕 | **主行动**：开始游戏、下一关、开始挑战、今日免费领取、看视频 |
| `orangeSoft` | `orangeSoft` 底，`orangeDeep` 字，`orange` @0.4 描边 | 柔和的次要入口：关闭、回首页、看图鉴、知道了 |
| `secondary`（默认） | 白底，`orangeDeep` 字，`#FFD9B8` @0.7 描边 | 次要选项：自己再试试、再玩一次 |
| `primary` | 珊瑚粉渐变 `#FF9BB0` → `accent` → `accentDeep` | 少量场景：隐私「同意并继续」、终场「继续玩」 |
| `teal` / `purple` / `sunny` | 对应色系的渐变；`sunny` 用深色字 `#7A4E00` | 保留，目前很少用 |
| `ghost` | 无底，只有 `accentDeep` 字 | 极弱选项：隐私「暂不」 |
| `disabled` | `#F5EDE4` 底，`inkFaint` 字 | 不可点：提示已满、今日已领取、当前伙伴；不可点时调用方 id 传 null（`drawButton` 只有传了 id 才 `addHit`） |

- **按下**：缩放到 `PRESS_DOWN = 0.92`，用时 `PRESS_DOWN_MS = 0.11s`（ease-out cubic）。抬起时回弹到 `PRESS_OVERSHOOT = 1.03`，用时 `PRESS_BOUNCE_MS = 0.22s`（`js/scenes/manager.js`）。按下时光晕变弱，按钮略向下沉。
- **icon 参数**：
  - `'play'`：只用于看视频按钮，在文字前加小播放圆标，明确告诉玩家点了会播视频。
  - `'undo'`：撤销箭头。
  - `'hint'`：灯泡加号。
- **文字字距**：传了 `fontPx` 时为 3px，否则为 1.2px。

### 6.2 圆形图标按钮 `drawIconButton(x, y, size, glowHex, id, drawGlyph, badge)`

- 白色贴纸圆盘加圆形软光晕，图形尺寸为 `size * 0.5`。
- 首页和各页角落的按钮统一用 `size = 46`、`glowHex = COLORS.orange`，图形线条色为 `COLORS.orangeDeep`。
- **角标** badge `{ text, bg }`：高 20，字号 `TYPE.badge` 12。提示数为 0 时底色用 `danger`，否则用 `orange`（`home-view.js`）。

### 6.3 设置行

| 组件 | 规格 |
|---|---|
| `drawToggleRow` | 白卡，圆角 16，`orange` @0.4 描边 2px，文字 15 / 700 `orangeDeep`；开关「开」为 `teal`，「关」为 `#E8DFD6` |
| `drawLinkRow` | 外观同上，行尾 › 为 `drawFluentBackIcon` 水平镜像，大小 16。返回整行 rect，用来叠放原生按钮 |

### 6.4 弹窗（`js/ui/popup.js`）

- **蒙层：浅奶油雾面** `drawScrim(p)`，颜色 `rgba(255,248,240, 0.72 × p)`。效果是柔和的奶油雾，不是警示橙，棋盘还能隐约透出来。**所有弹窗都用它**，过关页也一样（`win-view.js` 注释：*match shared scrim strength*）。
- **卡片：轻浮起卡片** `drawPopupCard`，参数见第 4 节阴影。宽度统一用 `popupWidth()`，圆角 24。
- **通用弹窗** `drawModalCard(title, bodyLines, buttons)`：
  - 标题：贴纸字 20 号，`gap 1.5`，`strokeWidth 6`，填充色 `orangeDeep`。
  - 正文：`inkBody` `TYPE.body` 15 / 600，行距 24；超宽自动换行（先断在「 · 」）。
  - 按钮：竖排，从上到下按重要程度排（主行动 → 次要）。
- **出现动画**：sheet 打开 220ms、关闭 200ms。打开时卡片从下方 28px 上滑到位，蒙层同步淡入。过关卡上滑距离为 24px。
- **文案语气**：温和、不催促。例如 「别着急，差一点点就好」、「棋盘不会被锁定，可以继续自己解」。

### 6.5 Toast `showToast(msg, soft, ms)` / `drawToast`

> [!CAUTION]
> **【铁律：严禁使用微信原生 `wx.showToast`】**  
> 微信原生 `wx.showToast` 为黑底白字高反差方形遮罩弹框，会严重破坏游戏整体治愈暖橙粉的森系视觉调性。全工程**严禁使用任何 `wx.showToast` 调用**。  
> 所有轻提示、错误兜底、广告结果、领奖通知，必须严格使用游戏内置 Canvas 自绘软胶囊 Toast：  
> `toastHelper.showGameToast(G, msg, isSoft, duration)` 或 `render.showToast(msg, true, ms)`。

- **尺寸**：宽 `min(300, W * 0.8)`，位于 `y = H * 0.42`。
- **文字**：白字 `TYPE.body` 15 / 700，行高 20，最多 3 行，超出用 `…` 截断。
- **底色**：`soft = true` 时用 `toastSoft`（紫灰），一般信息都用它；否则用 `accentDeep`。
- **时长**：默认 1200ms；较长的说明可以传 `ms`，例如反馈兜底文案用 2600。
- **用法**：广告失败、领取结果等都只弹一行 toast，**不另开弹窗**。

### 6.6 星级（`js/ui/stars.js`）

- **星形**：圆角五角星，内径为 `0.48 × r`。
  - 实心星：渐变 `#FFE07A` → `sunny`，描边 `#F0A020`，左上角带一点小高光。
  - 空星：底色 `rgba(255,232,214,0.9)`，描边 `orange` @0.32。
- **一排三颗**（`drawStarRow`）：中间那颗大一圈（×1.1），并上移；两边各 ×0.88。
- **弹出**：第 i 颗在 `0.22 + i × 0.2` s 时开始，用 0.32s 放大到 1.25 再回到 1，同时冒出白色和 `#FFE27A` 两种闪光，持续 1.6s。

### 6.7 连击（`js/core/scoring.js` `comboLabel` + `js/ui/effects.js`）

| 连击数 n | 文案 |
|---|---|
| 2–3 | `连击 ×n` |
| 4–5 | `漂亮 ×n` |
| 6–8 | `超棒 ×n` |
| ≥ 9 | `神速 ×n` |

- 连续正确放置 ≥ 2 次时出现。文字从刚放下的方块处升起，用贴纸字。
- **动画**：
  - 持续 `life = 900ms`。
  - 缩放 0.6 → 1.15 → 1，上升约 34px，最后 35% 的时间里淡出。
  - 同时爆出 `min(10, 4 + n)` 颗闪光，颜色为白色和 `#FFD35A`。
- **颜色**：n ≥ 6 时用 `#E84A6A`，否则用 `orangeDeep`。
- **音效**：音高随连击数上升，从 E5 起（`platform/audio.js`）。
- **断连**：放错一次连击归零。每日挑战里放错不计入失误。

### 6.8 图标（`js/ui/icons.js`）

- **风格**：细线、圆角线头（`lineJoin` / `lineCap = 'round'`），线宽 `max(1.75, s * 0.11)`，颜色 `orangeDeep`。
- **主页**：`drawFluentHomeIcon`，细线小屋，由屋顶、墙体和小圆角门组成，不做填充块。
- **返回**：`drawFluentBackIcon`，柔化的 ‹。
  - 线宽、线头和视觉大小与小屋**完全一致**。
  - 尖端 `tipX = -s * 0.20`（旧的尖锐版是 `-0.28`），并用 `arcTo` 把尖端磨圆，半径 `tipR = max(lw * 1.1, s * 0.09)`；箭臂 `armX = 0.20s`，`armY = 0.34s`。
  - **不是**撤销那样的弧线（那一版已被否决）。
- **只用图标，不加文字**：导航按钮下面不写「返回 / 选关」等字样。
- **其他图标**：齿轮 `drawFluentGearIcon`、书本（图鉴）`drawBookIcon`、灯泡+ `drawFluentBulbPlusIcon`、日历 `drawCalendarIcon`、火苗（连续打卡）`drawFlameIcon`、对勾 `drawCheckDisc`、撤销 `drawUndoArrowIcon`、皇冠 `_drawCrown`。新图标请沿用同一套线宽规则。

---

## 7. 导航规则

来源：`js/scenes/nav.js`（唯一知道页面父子关系的地方）+ `js/scenes/nav-view.js`（唯一画角落按钮的地方）。

- **页面深度**：`getDepth(page)` 中首页 `welcome` 为 1，其他页面的深度 = 1 + 父页面的深度。
- **图标只看深度**，各页面不再自己写 if/else：
  - 深度 2（父页面是首页）→ 主页小屋图标。
  - 深度 ≥ 3 → 柔化返回箭头 ‹。
- **点击行为**：都调用 `G.navigateUp()`，**每次只回到上一级**（父页面）。

| 页面 | 父页面（`NAV_PARENT`） | 深度 | 图标 |
|---|---|---|---|
| `welcome` 首页 | — | 1 | （设置齿轮，不是导航按钮） |
| `chapters` 章节地图 | `welcome` | 2 | 主页 |
| `levels` 选关（某一章的关卡网格） | `chapters` | 3 | 返回 ‹ |
| `settings` 设置 | `welcome` | 2 | （弹窗，用「关闭」） |
| `dailyintro` 每日挑战引导 | `welcome` | 2 | — |
| `play` 关卡（从首页进入，或每日挑战） | `welcome` | 2 | 主页 |
| `play` 关卡（从选关进入，`playReturn === 'levels'`） | `levels` | 4 | 返回 ‹ |
| `win` 过关 | 与 `play` 相同 | 同 `play` | 同 `play` |
| `collection` 图鉴（从首页进入） | `welcome` | 2 | 主页 |
| `collection` 图鉴（从主线对局进入，`collectionReturn === 'play'`） | `play` | 3 或 4 | 返回 ‹ |

- **新增页面**：在 `NAV_PARENT` 里加一行 `newPage: 'parentPage'`（父页面会变时写成函数）。如果离开页面时需要保存或做动画，再在 `install()` 的 `LEAVE` 里加一行。页面里只调用 `this.drawNavButton(x, y, 46, id, 'newPage')`。
- **弹窗也算页面**：如果当前弹窗在 `NAV_PARENT` 里有定义，就优先按弹窗算（`currentPage`）。
- **测试**：`scripts/test-nav.js`。

---

## 8. 动效

| 动效 | 参数 | 出处 |
|---|---|---|
| 页面切换（fade） | `TRANS_MS = 240`；进行到一半时切换页面，前半淡入遮罩、后半淡出 | `scenes/manager.js` |
| 弹窗打开 / 关闭 | 220ms / 200ms；上滑 28px（过关卡 24px），蒙层同步 | `openModal` / `closeModal` |
| 按钮按压 | 0.92，0.11s → 回弹 1.03，0.22s | `manager.js` |
| 连击弹字 | 900ms，0.6 → 1.15 → 1，上升 34px | `ui/effects.js` |
| 星星弹出 | 依次间隔 0.2s，每颗 0.32s，最大 1.25 倍 | `ui/stars.js` |
| 撒花 | 默认 90 片；`soft` 模式下速度 ×0.55、尺寸 ×0.7、寿命 ×0.75、alpha 0.72；重力 280 | `ui/effects.js` |
| 软光晕呼吸 | `paintSoftGlow` 的 `breathe` 参数（0–1） | `ui/theme.js` |
| 广告结束 | 重置 `G.lastTs = 0`，避免动画跳帧；BGM 渐入 | `js/main.js` `ads.init` |

原则：动效要轻、短、可预期。不用会挡住操作的长动画，也不要突然切页。

---

## 9. 场景主题（每 20 关换一次）

来源：`js/core/meta.js`。

- `SCENE_SPAN = 20`：第 1–20 关为场景 0，第 21–40 关为场景 1，依次类推，5 个场景循环。
- 每循环一轮，色相偏移 `CYCLE_HUE_STEP = 14°`，正负交替（0、+14、−14、+28…），偏移幅度限制在 42° 以内，保证颜色始终偏暖、偏柔。
- **只有主线关卡换场景**，每日挑战和首页始终用默认外观。

| id | 名称 | motif | bg | frame |
|---|---|---|---|---|
| meadow | 草原 | grass | `#FFF6E6` | `#E9C46A` |
| ocean | 海洋 | bubbles | `#FFF4EC` | `#7EC8D8` |
| forest | 森林 | leaves | `#FBF5E8` | `#9CC08A` |
| snow | 雪地 | snow | `#FFF7F2` | `#AFB8E8` |
| garden | 花园 | flowers | `#FFF3EE` | `#F29AAE` |

每个场景还定义了 `blobs`（3 个背景色团）、`cellA` / `cellB`（棋盘格的交替色）和 `line`。

---

## 10. 动物图鉴

来源：`js/core/meta.js`、`js/ui/animals.js`、`js/ui/theme.js`。

- **素材**：16 种动物，取自 Microsoft Fluent UI Emoji（MIT），图片在 `images/animals/*.png`。名单 `ANIMAL_NAMES` 偏向日常少见的真实动物，例如考拉、水獭、浣熊、火烈鸟、刺猬、袋鼠、长颈鹿、海豚、乌龟等。旧存档里的常见宠物会按 `ANIMAL_REMAP` 映射为新动物，已解锁的格子不会丢。
- **解锁**：
  - `UNLOCK_EVERY = 10`，每通过 10 关解锁 1 只。
  - `STARTER_COUNT = 2`，开局就有 2 只。
  - 140 关时集齐 16/16。
  - 解锁卡与「每 10 关庆祝」同时出现，等庆祝页关掉后再弹。
- **未解锁时完全认不出**：`_drawMysteryBadge` 对所有动物都画同一个神秘徽章（暖色圆盘 + 爪印 + 「?」），不用剪影。
- **动物小档案**：`ANIMAL_FACT`，每只动物一句适合孩子的真实小知识，目标长度 12–24 字。
- **伙伴**：
  - 可以把任一已解锁的动物设为伙伴（`animal_squares_companion_v1`）。
  - 伙伴会替代首页吉祥物，在主线棋盘上出现的概率是其他动物的 `COMPANION_WEIGHT = 1.5` 倍。
- **伙伴足迹**（`animal_squares_footprints_v1`）：
  - `met`：相遇日期，北京时间 YYYYMMDD。
  - `comp`：作为伙伴陪你通关的次数（「陪你通关 N 关」）。
  - `seen`：出场次数。
- **闪光版**：
  - 每次主线通关有 `SHINY_CHANCE = 0.03` 的概率出现。
  - 用的是独立的随机数生成器，不影响谜题随机。
  - 闪光效果全部用 canvas 画，不新增素材。
- **每日挑战装饰**：每日挑战棋盘上的动物固定用 `CLASSIC_ANIMALS`（前 8 只），与解锁进度无关。

---

## 11. 玩法规则摘要

### 难度曲线（`js/core/difficulty.js`）

- **棋盘尺寸** `SIZE_TIERS` 只增不减：

  | 关卡 | 尺寸 |
  |---|---|
  | 1–2 | 4×4 |
  | 3–5 | 5×5 |
  | 6–10 | 6×6 |
  | 11–18 | 7×7 |
  | 19–28 | 8×8 |
  | 29–40 | 9×9 |
  | 41–49 | 10×9 |
  | 50–58 | 11×9 |
  | 59 起 | 12×9 |

- **新手关**：前 `ONBOARDING_LEVELS = 5` 关。之后每 `BREATHER_EVERY = 5` 关有一关「喘息关」，难度 −0.32。
- **平滑**：相邻两个普通关的难度最多只升 `DIFF_STEP_MAX = 0.055`，难度上限 `DIFF_CAP = 0.94`。换新尺寸时会先降一点难度。
- **关卡数**：无尽关卡，UI 不显示总关数。

### 特别关（`js/core/variants.js`）

- **出现时机**：从第 `VARIANT_FIRST_LEVEL = 13` 关开始，每 `VARIANT_EVERY = 5` 关一次（13、18、23、28、33、38…），按 `big → block → timed → dir → seed → ice` 轮换（`VARIANT_ORDER`）。
- **不会出现**在新手关、喘息关和**每日挑战**里。
- **一关只挂一种新格子规则**：方向 / 种子 / 冰格互不叠在同一关（与大方块、障碍、限时同属轮换槽）。
- **六种规则**：
  - `big` 大方块关：每块至少 2×2。
  - `block` 障碍格关：灰色石头格不能框进方块。
  - `timed` 限时挑战。
  - `dir` 方向格关：部分格子带横/竖箭头。盖住该格的方块必须是对应方向的长条——横箭头要求 `h === 1`（可任意宽），竖箭头要求 `w === 1`（可任意高）。生成时从唯一解的长条块上戳箭头，再在方向约束下重校验唯一解（`solver` + `ruleFor.dirs`）。
  - `seed` 种子格关：开局预放 1–3 块已锁定的方块（`level.seeds` → `initialSeedPlaced`，`locked: true`），玩家不能拆掉，只能往外继续分。求解唯一性仍是整盘唯一铺法。
  - `ice` 冰格关（**解冻再框**，非双盖）：若干非数字格开局结冰，表现上等同障碍，**点一下解冻**（`meltIceAt`，不进撤销栈）后当普通格。真·双盖会和「棋盘唯一划分」模型打架，所以采用解冻手感。存档带 `ice` + `melted`。
- **固定题目**：棋盘由关卡号派生的种子生成，同一关的规则和棋盘永远一样，重玩也一样；每块棋盘都会在对应规则下校验唯一解（生成失败则退回普通关）。
- **介绍**：某个规则第一次出现时弹介绍卡（`VARIANT_INFO`），之后只显示一条轻提示「特别关 · …」。
- **限时时长**：`timeLimitFor`，7×7 及以下为 60 秒，每多一格加 1 秒，四舍五入到 5 秒。
- **超时**：软失败。弹「时间到啦」卡片，可选「再试一次」或「不限时继续」（不限时完成最多 2 星）。**超时后不弹广告。**
- **暂停**：打开弹窗、切页动画、广告播放期间，计时都会暂停（`scenes/level.js` `updatePlayClock`）。

### 异形拼块样本（`js/core/polyomino.js`，2026-11-06）

不在 `VARIANT_ORDER` 里，所以第 13 关起的轮换不变。首页「开始游戏」下面的「异形拼块」进入这个模式，`state.mode = 'poly'`。下一关只在模式内前进，最后一关回首页。不写主线进度、星星、提示库存，也不写 `animal_squares_board_v1`。

- **块**：L3、L4（只做一种朝向，不能翻成镜像）、T4。托盘给出固定组合，开局都是 0°。
- **操作**：点中后再点一次，或底栏「旋转」，每次顺时针 90°。按住拖到棋盘，松手时按格子吸附。点棋盘上已放下的块会收回托盘。撤销 / 重置照常。
- **放下**：落在盘内、不重叠，并且刚好盖住一个数字，数字等于格数。
- **过关**：每个格子都被盖住（因此每个数字也都被用掉）。弹「拼好了」，可以「下一关 / 继续下一关」或再拼一次。不进普通过关页，不加提示。
- **50 关分卷扩容**（`POLY_LEVELS`，题库扩充至 50 关）：从 4×3 到 6×4 / 7×3 大盘，胶囊写「拼块 n/50」和「宽×高 · 难度」。拼块涵盖 L3 / L4 / T4。求解器要求恰好一种铺法，而且不许旋转时无解。`npm test` 会逐关再查。开发用的 `catalogPolyLevels` 不会在对局里出新关。
- **以后再接**：`level.clueHooks` 留给「这个数字格必须是某只动物」。`polyNextSolutionPiece` 留给提示，这一版不扣提示。缺格、翻转、和其他特别关叠加都不在这一版。

### 章节地图（`js/core/chapters.js` + `scenes/level-select.js`）

- **入口**：首页「选关」先打开章节地图（`chapters`），再进某一章的关卡网格（`levels`）。
- **划分**：每 `SCENE_SPAN = 20` 关一章，主题复用场景名（草原 / 海洋 / 森林 / 雪地 / 花园），卡片上展示 3 只主题动物（已结识显示中文名，否则 `?`）和星数进度。
- **解锁**：进度 `progressIndex >= 该章 startIndex` 才可进；未解锁点卡片 toast「先通关前面的章节吧」。列表**始终一次展示全部 5 个主题章**（草原 / 海洋 / 森林 / 雪地 / 花园），未解锁灰态并标「通关上一章解锁」。第一轮共 `5 × SCENE_SPAN = 100` 关，之后主题循环。
- **导航深度**：首页 → 章节(2, 主页) → 选关网格(3, 返回) → 关卡(4, 返回)。从选关进关再返回仍回到本章网格。
- **不影响**：星级存档、点名、每日挑战、伙伴足迹仍按原逻辑；选关重玩依旧进度中立。

### 点名任务（`js/core/rollcall.js`，2026-11-03 起）

点名任务给关卡加一个**可选**的小目标，写在顶部一行。**清完棋盘照常过关**，完成任务才能拿**第 3 颗星**。

- **棋盘上的动物**：任务关会有几只小动物坐在固定的格子里（不在数字格上），叫「点名动物」。
  - 画法：白底小圆片加橙色细环，伙伴是更粗的阳光黄环（`level-view.js` `_drawRollcallTokens`）。圆片永远画在方块上面。
  - 框住点名动物的方块不再随机挑吉祥物，直接用它自己（`collection.js` `pickAnimalIndexFor`）。
  - 普通方块不会用到本关点名动物的种类，免得看混。
- **为什么任务有意义**：普通关的棋盘只有唯一解，任何铺法都一样，任务就没意义了。任务关先用种子生成一块唯一解棋盘，再把 1–2 对相邻方块里的数字挪到「两种切法都合法」的位置，让棋盘有 **2–8 种合法铺法**（`ambiguate`，用 `solver.enumerateSolutions` 穷举）。任务在目标铺法里成立，**至少在另一种铺法里不成立**。所有铺法都算过关。
- **一定能完成**：每个任务都在真实棋盘上用求解器验证过。挑不出合适任务的棋盘会换一个种子，最多试 `ROLLCALL_BOARD_TRIES = 4` 块棋盘；仍不行就退回到没有任务的唯一解棋盘。L1–220 里任务覆盖约 95%。
- **固定题目**：棋盘用 `animal-squares-rollcall-board-v1:<关卡号>` 作种子，任务档位用 `…-tier-v1:<关卡号>`。同一关的棋盘、任务和动物位置永远一样，重玩也一样。
  - 角色到具体动物的对应（A/B/C 是谁）取决于玩家已结识的动物和当前伙伴，**在棋盘生成之后才决定**，所以伙伴不影响出题（`resolveNames`，由 `scenes/collection.js` `resolveRollcall` 调用）。
- **出现节奏**：
  - 第 1–6 关（含新手关）没有任务，第 `ROLLCALL_FIRST_LEVEL = 7` 关开始。
  - 喘息关、特别关、每日挑战都**没有**任务；其余关卡里关卡号是 3 的倍数的也跳过（`ROLLCALL_SKIP_EVERY = 3`），保持节奏。
  - 第 7–19 关只出单项任务。第 `ROLLCALL_COMBO_LEVEL = 20` 关起开始出组合任务，组合占比：20–34 关 50%，35–59 关 60%，60 关以后 70%。组合挑不出时退回单项。
  - 角色动物数不超过玩家到这一关时一定已经结识的动物数减 1（`roleCapForIndex`），伙伴不算在内。
- **任务模板**（A、B、C 是不同的动物，「伙伴」是玩家当前的伙伴；名字超过两个字时去掉开头的「小」，如「小狐狸」写成「狐狸」）：

  | id | 档位 | 文案 |
  |---|---|---|
  | `two_same` | 单项 | 把 2 只{A}框在同一块 |
  | `three_same` | 单项 | 所有{A}都在同一块 |
  | `size` | 单项 | {A}所在的块正好 {n} 格 |
  | `square` | 单项 | {A}所在的块是正方形（≥ 2×2） |
  | `strip` | 单项 | {A}所在的块是长条（宽 1、长 ≥ 3） |
  | `pair` | 单项 | {A}和{B}在同一块 |
  | `apart` | 单项 | {A}和{B}不在同一块 |
  | `each_apart` | 单项 | 每只{A}各在不同的块 |
  | `comp_size` | 单项 | 伙伴所在的块正好 {n} 格 |
  | `comp_with` | 单项 | 伙伴和{A}在同一块 |
  | `comp_largest` | 单项 | 伙伴所在的块是最大的（严格最大，并列不算） |
  | `pair_square` | 组合 | {A}和{B}同块，且是正方形 |
  | `pair_size` | 组合 | {A}和{B}同块，且正好 {n} 格 |
  | `two_alone` | 组合 | 两只{A}同块，{B}单独一块 |
  | `two_strip` | 组合 | 两只{A}同块，且是长条 |
  | `apart_square` | 组合 | {A}和{B}分开，{A}块是正方形 |
  | `square_strip` | 组合 | {A}块是正方形，{B}块是长条 |
  | `two_pairs` | 组合 | {A}和{B}同块，两只{C}也同块 |
  | `comp_largest_alone` | 组合 | 伙伴块最大，且没有别的动物 |
  | `comp_with_not` | 组合 | 伙伴和{A}同块，{B}不在这块 |
  | `comp_size_apart` | 组合 | 伙伴块正好 {n} 格，{A}不在这块 |

- **顶部任务行**（`level-view.js` `drawRollcallLine`）：
  - 位置在头部和关卡胶囊之间的 40px 空隙，高 28，白底胶囊。
  - 左边是阳光黄小签「点名」（`TYPE.micro`），中间是任务文案（`TYPE.caption`，放不下时用 `fitFont` 最多缩 3px），右边是状态圈。
  - 状态圈：游戏中是橙色空心圈；过关时达成变成青色对勾（`drawCheckDisc`），没达成变成灰色虚线圈，文案变淡。
  - 「新场景」等轻提示 pill 出现时，任务行先让位，pill 消失后再显示。
- **过关卡**：星星和统计行下面多一行：达成时是青色对勾加「点名任务完成」，没达成时是灰圈加「点名任务未完成 · 重玩可拿第 3 星」。卡片相应加高 30px。10 关庆祝页（finale）在星星下面显示同一行。
- **介绍卡**：第一次进入任务关时弹一次（`drawRollcallIntro`，用 `drawModalCard`）。标题「点名任务」，正文「棋盘上的小动物在等你点名」「照顶部任务把它们框好」「完成任务才能拿第 3 颗星」「没完成也能正常过关」，按钮「知道了」。是否看过记在 `animal_squares_variants_v1.seen.rollcall`；解锁卡优先。
- **存档**：任务关的 `level.rollcall`（任务、动物位置、已决定的动物名、文案）随棋盘存进 `animal_squares_board_v1`（`board-progress.js` `cloneRollcall`）。更新前存下的旧棋盘没有这个字段，按普通关继续玩。
- **提示**：提示按目标铺法放方块，所以用提示会顺带完成任务，但用过提示本来就最多 2 星。

### 三星（`js/core/scoring.js` `starsFor`）

| 条件 | 星级 |
|---|---|
| 失误 0–1 | 3 星 |
| 失误 2–4 | 2 星 |
| 失误 ≥ 5 | 1 星 |

- **调整规则**：
  - 本关最大连击 ≥ 5 时，抵消 1 次失误。
  - 用时超过 2.5 倍标准时间，减 1 星。标准时间 `parTimeMs = (30 + 1.5 × (格数 − 障碍格)) × 1000`。
  - 用过提示，或选了「不限时继续」，最高 2 星。
  - 点名任务关没完成任务，最高 2 星（`starsFor` 的 `task === false`）；没有任务的关卡传 `null`，不受影响。
  - 最低 1 星。
- **存储**：每关保留最好成绩，存于 `animal_squares_stars_v1`。选关页显示每关星级和总星数，可以重玩。已经拿到的星星不会因为后来的规则（比如点名任务）而减少。

### 每日挑战（`js/core/daily.js`、`js/scenes/daily*.js`）

- **同一关**：全国同一天同一关，日期按**服务器校准后的**北京时间（UTC+8）计算，与设备时区无关；本地改日期不会单独让每日挑战跨天。
- **难度**：按星期安排（`DAILY_WEEK`），周一最温和，周末最难。
- **⚠️ 没有倒计时**：只有正计时，成绩看用时。
- **进入后不马上计时**：先显示引导卡 `drawDailyIntroSheet`，有三种：
  - `howto`：新手或从分享卡进来的玩家。正文三行：「棋盘上有数字，把它划成矩形」「数字 = 面积，铺满即过关」「点 开始挑战 后才开始计时」。
  - `ready`：已通关过至少 1 关的玩家。
  - `resume`：有未完成的棋盘，从中断处继续。
- **开始计时**：只有点「开始挑战」或「继续」后才开始（`dailyResumeAt = 0` 时不计时）。
- **连续打卡**：断一天就从 1 重新算。连续 `STREAK_REWARD_DAYS = [3, 7]` 天时各奖励 `+1` 提示，每轮各发一次。提示满了也不浪费，先存进 `hintBank`，有空位再到账。
- **分享**：只是普通分享，**不送任何奖励**。

---

## 12. 广告与提示

### 提示钱包（`js/core/hints.js`、`js/store/wallet.js`，键 `shikaku_hint_wallet_v1`）

| 规则 | 值 |
|---|---|
| 每日免费补到 | `HINT_DAILY_FREE = 2`（不足才补，多出的不清零） |
| 主线每过 N 关 | `HINT_CLEAR_EVERY = 5` 关奖励 `HINT_CLEAR_REWARD = +1` |
| 库存上限 | **`HINT_CAP = 5`** |
| 看完一次视频 | `HINT_AD_REWARD = 1`（只在阶段二） |
| 连续打卡奖励 | 3 天 / 7 天各 +1；满了先存进 `hintBank`，最多存 `HINT_BANK_CAP = 5` |

提示用完时，棋盘**不会被锁住**，玩家可以继续自己解。「下一关」永远免费。

### 提示补给：两个阶段（`js/core/topup.js`、`js/scenes/hints.js`，键 `animal_squares_hint_topup_v1`）

**唯一的开关**：`js/platform/ads.js` → `CONFIG.REWARDED_AD_UNIT_ID`。

| 状态 | 阶段一（`REWARDED_AD_UNIT_ID: ''`，目前就是这个） | 阶段二（填了 `'adunit-…'`） |
|---|---|---|
| 当天还没领 | `今日免费领取`（+1，orange 按钮） | `今日免费领取`（+1，**不播广告**） |
| 当天已领 | `今日已领取，明天再来`（disabled，没有视频入口） | `▶ 看视频领 1 次提示`，看完 +1，不限次数 |
| 库存已满 5 | `提示已满 5 次`（disabled） | 同左 |
| 视频拉取失败 | — | toast「视频暂时没准备好，稍后再试」，不发提示；之后 20 秒内按钮置灰为「视频准备中，稍后再试」（`rewardedStatus` 的 `cooling`） |
| 中途关闭视频 | — | 不发提示，不打扰 |
| 旧版微信没有 `wx.createRewardedVideoAd` | — | 回到「今日已领取」，不显示用不了的按钮 |

- **日期**：按**服务器校准后的北京日历日**计算，0 点重置（`js/platform/server-time.js`）。
  - 启动 / `onShow` 时用 HTTPS 响应头 `Date` 同步（`www.qq.com` 等），缓存 `offsetMs`、`lastSyncedServerMs`、`lastClaimServerDay`。
  - 未同步成功时，北京日**不会**因本地改日期而前进；改日期刷领会被拒绝并 toast「需要联网校准时间后再领取」。
  - 时钟回拨不会重置已领取额度。每日挑战 / 提示钱包跨天与此同一口径（`daily.setClock`）。
- **只有看完才发**：只有在 `onClose` 里 `res.isEnded === true` 时才发奖励。旧基础库返回的 `res === undefined` 也算看完。
- **关闭兜底分享页**：`disableFallbackSharePage: true`，避免看视频时被引导去分享。
- **自有次数上限**：`REWARDED_DAILY_CAP: 0`，表示游戏自己不设每日上限，平台本身仍有频控。
- **播放期间**：BGM 暂停，触摸锁定，头像按钮和反馈按钮隐藏，限时关计时暂停（`ads.isBusy()`）。

### 广告形态

- **激励视频**：只在玩家主动点击时播放，用于领取提示。
- **Banner**：没有。
- **插屏**：代码里有（`ENABLE_INTERSTITIAL: true`），但 `INTERSTITIAL_AD_UNIT_ID` 为空，所以**目前不会展示**。
  - 它的频控很严：首次会话不出；启动 90 秒内不出；距上次广告不足 180 秒不出；每 5 关最多一次；刚解完的关用时不到 25 秒也不出。
  - 产品上倾向不做插屏（见 PREFERENCES）。真要开通时，建议先把 `ENABLE_INTERSTITIAL` 改成 `false`。
- **分享**：**不做任何分享换奖励**（诱导分享违规）。`share.js` 只负责普通分享卡和分享进入。

---

## 13. 意见反馈（`js/platform/feedback.js`）

- **入口**：设置弹窗里的「意见反馈」行（`drawLinkRow`，id `settings_feedback`）。
- **原理**：微信只允许用户点击原生 `wx.createFeedbackButton`（基础库 ≥ 2.1.2）来打开官方反馈页，没有接口可以直接打开。所以先在 canvas 上画这一行，再把一个**透明的原生按钮**精确叠在 `render.feedbackRect` 上。
  - 样式：`type: 'text'`、`text: ''`、透明底和透明边、`borderRadius: 16`。
- **生命周期**：
  - 只在设置弹窗完全打开时存在。
  - 弹窗动画或广告播放时隐藏。
  - 关闭设置或窗口尺寸变化时销毁。
  - 布局有变化时，优先移动按钮位置，不重建。
- **旧版兜底**：没有这个 API 或创建失败时，点击这一行弹 toast「当前微信版本暂不支持，可点右上角 ··· → 反馈与投诉」（2600ms）。
- **查看反馈**：在微信公众平台 → 管理 → 用户反馈。
- **测试**：`scripts/test-feedback.js`。预览图 `pp-settings-feedback-native-*.png` 用蓝色虚线标出原生按钮的范围。

---

## 14. 新增功能检查清单

- [ ] **先备份**：
  - 整个项目：`/workspace/animal-squares-minigame.bak-<日期>-<功能>`。
  - 字体单独备份：`fonts/KNMaiyuan-UI.ttf.bak-pre-<功能>`。
  - 记下 Mac 端当前文件的 md5，作为同步包的 `pre-md5.txt`。
- [ ] **颜色、字号、圆角都用现有 token 和组件**：`COLORS`、`TYPE`（小字别写裸数字）、`fontSpec`、`drawButton` 的 style、`drawModalCard`、`drawScrim`、`drawPopupCard`、`showToast`。不另写 hex，也不另造弹窗样式。
- [ ] **文案语气温和**，不催促、不诱导，不出现「分享得奖励」之类的说法。
- [ ] **查缺字**：`python3 scripts/check-font-glyphs.py`。缺字就按第 3 节补。
- [ ] **新页面**：在 `nav.js` 的 `NAV_PARENT` 加一行（需要的话在 `LEAVE` 加一行），页面里用 `drawNavButton`，只放图标。
- [ ] **原生组件**（反馈、授权按钮等）：用 CSS px 坐标，有弹窗、动画或广告时隐藏，离开页面时销毁。
- [ ] **广告**：只在玩家点击后播放；失败或中途关闭都不发奖励、不弹窗；不加 Banner；不做分享奖励。
- [ ] **跑全部测试**（都要通过）：
  ```
  node scripts/test-meta.js         # 38
  node scripts/test-audio.js        # 6
  node scripts/smoke-retention.js   # smoke OK
  node scripts/curve-check.js       # invalid 0
  node scripts/test-playability.js  # 16
  node scripts/test-nav.js          # 7
  node scripts/test-feedback.js     # 5
  node scripts/test-hint-topup.js   # 12
  node scripts/test-rollcall.js     # 9
  python3 scripts/check-font-glyphs.py
  ```
  另外对所有 js 文件跑一遍语法检查：`for f in $(find js -name '*.js'); do node --check $f; done`。
- [ ] **出预览图**：输出到 `scripts/out/`，至少覆盖 390x844，最好 4 个尺寸都出（390x844、375x667、320x568、430x932）。
  - 可以参照的预览脚本：`preview-rollcall.js`、`preview-playability.js`、`preview-retention.js`、`preview-daily.js`、`preview-hinttopup.js`、`preview-shiny.js`、`preview-scrim.js`、`preview-welcome.js`。
  - 重点看 320x568 会不会挤，原生按钮区域会不会和其他点击区重叠。
- [ ] **符合微信规范**：
  - 不诱导分享。
  - 激励视频按官方流程：`isEnded`，`show` 失败后 `load` 再 `show` 一次。
  - 隐私：`wx.onNeedPrivacyAuthorization`，并在公众平台更新隐私指引。
  - 反馈用官方 FeedbackButton。
  - 不用小游戏里没有的 API，比如 `wx.getUserProfile`。
- [ ] **同步到 Mac**：
  - 打包改动的文件，生成 `md5.txt` 和 `pre-md5.txt`。
  - 用 `apply.sh` 做预检、备份到 `/Users/yuxiong/Git/animal-squares-backup-<日期>-<功能>`、解包、逐个校验 md5。
  - 同步包要放在 `/Users/yuxiong/Git/` 下面，不能放 `/tmp`。
- [ ] **真机验证**：在 iOS 和 Android 上都看一遍刘海屏、胶囊遮挡、原生按钮位置和透明度。

---

## 15. 目录结构

```
game.js / game.json / project.config.json   入口与小游戏配置（packOptions.ignore 排除 scripts/ promo/ web/ 等）
js/
  main.js        组合根：创建共享上下文 G，安装各模块，挂接 wx 生命周期和广告钩子
  core/          纯规则（不依赖 wx / canvas，可在 node 里测试）
    board solver generator difficulty variants levels rng
    scoring.js   三星 / 连击        daily.js   每日挑战 / 连续打卡
    hints.js     提示钱包规则       topup.js   提示补给两阶段
    meta.js      图鉴 / 伙伴 / 足迹 / 闪光 / 场景主题
    index.js     对外门面
  store/         存档层：keys storage json-storage wallet stars mascot profile board-progress
  platform/      平台层：ads audio font debug share user-info feedback server-time
  ui/            Render 类和通用绘制：renderer theme popup buttons stars effects icons animals mascot background
  scenes/        各场景的逻辑 + *-view.js 视图
    manager.js   转场 / 弹窗 / 按压 / 主循环     input.js  触摸分发到 G.hitHandlers
    nav.js       导航表（NAV_PARENT）           nav-view.js  角落主页 / 返回按钮
    home level hints win daily collection level-select settings state list-scroll
fonts/KNMaiyuan-UI.ttf (+ .bak-pre-*)   UI 字体子集
images/animals/*.png   16 种 Fluent 动物     images/share/share-default.jpg  默认转发图 500×400
audio/bgm.mp3          Happy Vibes（CC0）
scripts/               测试、预览、字体工具（不进发布包）；输出在 scripts/out/
docs/                  DESIGN.md（本文）、PREFERENCES.md
```

**存储 key 一览**（`js/store/keys.js` 及各模块）：

| 内容 | key |
|---|---|
| 提示钱包 | `shikaku_hint_wallet_v1` |
| 主线棋盘进度 | `animal_squares_board_v1` |
| 每日挑战记录 / 棋盘 | `animal_squares_daily_v1` / `animal_squares_daily_board_v1` |
| 图鉴 | `animal_squares_collection_v1` |
| 足迹 | `animal_squares_footprints_v1` |
| 伙伴 | `animal_squares_companion_v1` |
| 首页吉祥物 | `animal_squares_mascot_v1` |
| 场景提示 | `animal_squares_scene_v1` |
| 星级 | `animal_squares_stars_v1` |
| 特别关介绍记录 | `animal_squares_variants_v1` |
| 设置 | `animal_squares_settings_v1` |
| 广告统计 | `animal_squares_ads_v1` |
| 提示补给 | `animal_squares_hint_topup_v1` |
| 服务器时间锚点 | `animal_squares_server_time_v1` |

**不要改已有 key 的名字**；结构变了就升版本号（`_v2`）并写迁移逻辑。
