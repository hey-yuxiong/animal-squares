# 动物方格 · Animal Squares（微信小游戏）

 **微信小游戏**（`compileType: game`），灵感来自 Shikaku（四角に切れ）。

## 用微信开发者工具打开

1. 安装并打开 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
2. **导入项目** → 选择本目录（含 `game.js` / `game.json` / `project.config.json`）
3. 项目类型选 **小游戏**（不要选小程序）
4. AppID 可用 **测试号 / touristappid** 游客预览
5. 编译后即可在模拟器中游玩

> 正式发布需替换为你自己的小游戏 AppID；广告接入见下文「广告接入（流量主）」。

## 设计文档

- [docs/DESIGN.md](docs/DESIGN.md)：设计规范，包括色彩 tokens、字体与补字流程、字号、间距、圆角、阴影、安全区、组件、导航、动效、场景、图鉴、玩法、广告与提示、意见反馈、新增功能检查清单、目录结构。
- [docs/PREFERENCES.md](docs/PREFERENCES.md)：产品偏好与约束，记录已拍板的决定（带日期）和长期规则。

做新功能前请先读这两份。数值以代码为准，改了代码要同步更新文档。

## 异形拼块（样本）

主线仍是拖出矩形。首页「开始游戏」下面有一颗 **异形拼块**，进入单独的样本模式，不改关卡进度、星星和主线存档。

- 独立模式里固定 16 关，从 4×3 简单题递进到 6×4。不进主线每 5 关轮换。
- 拼块只有 L3、L4、T4。数字 3 只能被小 L 盖住，数字 4 要看形状。
- 操作：托盘里点中拼块，再点一次或点底栏「旋转」（每次 90°，不能翻转）。按住拖到棋盘上松开。
- 规则：每块必须盖住恰好一个数字，数字等于这块的格子数。铺满即过关。
- 浏览器里多一个快捷键 `R` 旋转当前拼块。微信里没有这个键。
- 还没做：缺格棋盘、翻转、和冰格 / 方向格 / 种子格叠在一起、提示扣库存、动物点名。

不装微信开发者工具也可以在浏览器里玩：

```bash
node scripts/serve-web.js
# 打开 http://127.0.0.1:41773/
```

校验全部固定关都是唯一解、而且不旋转就无解：

```bash
npm test
```

## 规则

1. 棋盘上有若干数字。
2. 把整盘划成互不重叠的轴对齐矩形（可正方形）。
3. 每个矩形里**恰好一个**数字，且数字 = 面积（宽×高）。
4. 铺满、无缝、不重叠即过关。

## 操作

| 操作 | 方式 |
|------|------|
| 放置矩形 | 按住一角拖到对角松开 |
| 1×1 | 点按数字为 1 的格 |
| 移除 | 点已有色块 |
| 撤销 / 重置 / 提示 | 底栏按钮 |
| 下一关 | 解开后启用（无总关数上限） |

## 无尽关卡

- 前 8 关为手写热身；之后为程序化可解生成。
- UI **不展示**总关数、当前关号、进度条。
- 每解 **10** 关触发一次小动物庆祝页（可继续玩）。
- **半关棋盘会本地存档**（键名 `animal_squares_board_v1`）：放置 / 撤销 / 重置 / 点掉色块 / 返回主页 / 切到后台时写入；过关或进入下一关时清除。再进游戏若存档关卡与当前进度一致则续玩同一盘（含随机关的线索布局）。

## 提示钱包（软 F2P，永不硬锁棋盘）

> ⚠️ 本节部分内容是旧规则（视频 +2、上限 12、每日 10 次）。当前规则是两阶段提示补给，视频一次 +1，提示上限 5，以 [docs/DESIGN.md §12](docs/DESIGN.md#12-广告与提示) 为准。

设计目标：前期慷慨、中期收紧；过关能攒提示，看视频是可选的额外途径；「下一关」永远免费。

| 规则 | 数值 |
|------|------|
| 每日免费（不足则补到此值，不抹掉盈余） | **2** |
| 每过 5 关奖励 | **+1**（未满 5 关过关页显示「再过 N 关 +1」） |
| 完整看完 1 次激励视频（玩家主动点击） | **+2** |
| 提示库存上限 | **5** |
| 提示用尽点「提示」 | 面板：看视频得 2 次提示 / 自己再试试；棋盘可继续自己解 |
| 连续误放约 6 次 | 仅在还有提示时轻问「卡住了？」；提示为 0 时不弹任何面板 |

持久化：`wx.getStorageSync` / `wx.setStorageSync`，键名 `shikaku_hint_wallet_v1`（含 `clearsSinceHintUse`）。


## 广告接入（流量主）

> ⚠️ 本节部分内容是旧规则（视频 +2、上限 12、每日 10 次）。当前规则是两阶段提示补给，视频一次 +1，提示上限 5，以 [docs/DESIGN.md §12](docs/DESIGN.md#12-广告与提示) 为准。

广告逻辑集中在 `js/platform/ads.js`，遵循微信小游戏官方激励视频 / 插屏文档与运营规范。**体验优先：广告绝不打断游戏、绝不锁棋盘或进度，没有 Banner。**

### 开通后怎么填

1. 小游戏累计用户达到门槛后，在 [mp.weixin.qq.com](https://mp.weixin.qq.com) →「流量主」开通。
2. 「流量主 → 广告管理 → 新建广告位」分别创建 **激励视频** 和 **插屏** 两个广告位。
3. 把广告位 ID（形如 `adunit-xxxxxxxx`）填入 `js/platform/ads.js` 顶部：
   ```js
   REWARDED_AD_UNIT_ID: 'adunit-...',
   INTERSTITIAL_AD_UNIT_ID: 'adunit-...',
   ENABLE_INTERSTITIAL: true, // 不想要插屏就改 false
   ```
4. 用正式 AppID 真机预览测试（开发者工具里广告可能拉不到，属正常）。

ID 为空、基础库过低（无 `wx.createRewardedVideoAd` / `wx.createInterstitialAd`）或拉取失败时，广告自动停用：首页视频入口隐藏，提示面板显示「视频提示暂不可用」，游戏照常可玩。

### 激励视频（只由玩家主动点击）

| 项 | 规则 |
|----|------|
| 入口 | ① 对局中提示用完时点「提示」弹出的面板（主入口）；② 首页「今日提示」卡片里的小按钮（次要入口）。不自动弹出、不催促、不出现在过关页 |
| 文案 | 「▶ 看视频得 2 次提示」，明确是看视频，无诱导性措辞 |
| 发奖 | 仅 `onClose` 中 `res.isEnded === true`（或旧基础库 `res === undefined`）时 +2；中途关闭轻提示「看完视频才能获得提示哦」 |
| 上限 | 提示满 12 次时按钮置灰；每天最多领取 10 次（`animal_squares_ads_v1`） |
| 失败 | `show()` 失败 → `load().then(show)` 重试一次，仍失败只给一行轻提示，不弹窗 |
| 其它 | 关闭 1004 兜底分享页（按钮写的是看视频，不引导分享） |

### 插屏（极度克制）

只在 **过关后点「下一关」的过场** 判断，庆祝动画已完整播完；绝不在启动、对局中、庆祝页、返回首页时出现。须**同时满足**：

| 条件 | 值 |
|------|----|
| 总开关 `ENABLE_INTERSTITIAL` | `true`（改 false 即关闭） |
| 首次安装后的第一次会话 | 完全不出 |
| 启动后 | ≥ 90 秒（平台限制约 30 秒，错误码 2001） |
| 距上次任何广告（插屏 / 激励视频）关闭 | ≥ 180 秒（平台 2002） |
| 本次会话距上次插屏的通关数 | ≥ 5 关 |
| 刚解完这关的用时 | ≥ 25 秒（连胜手感正顺时跳过，不打断节奏） |

不满足或 `show()` 失败（含 2001/2002/2003 频控）→ 静默直接进入下一关。

### 播放期间

- BGM 暂停、音效与震动静音；关闭后 BGM 从 0 渐入约 0.8 秒，避免突兀。
- 锁住棋盘与按钮触摸，头像授权按钮隐藏，防误触；关闭后恢复，动画不跳帧。
- 广告与「用户信息 / 头像授权」流程完全无关。

## 目录结构

```
game.js                 # 入口
game.json               # 竖屏等小游戏配置
project.config.json     # compileType: game
js/
  main.js               # 组合根：创建共享上下文 G、按顺序安装各模块、挂接 wx 生命周期
  core/                 # 纯玩法规则（无 wx / canvas，可在 node 里测试）
    index.js            #   对外门面（与旧 logic.js 同名导出，存档函数除外）
    rng.js board.js solver.js generator.js difficulty.js variants.js levels.js
    scoring.js daily.js hints.js meta.js   # 三星/连击、每日挑战、提示规则、图鉴/场景
  store/                # 存档层（所有存储 key 不变，旧存档兼容）
    index.js keys.js storage.js json-storage.js wallet.js stars.js mascot.js
    profile.js          #   启动时读取钱包/图鉴/伙伴/足迹/星级等
    board-progress.js   #   主线棋盘进度保存/恢复
  platform/             # 平台层
    debug.js            #   日志开关 DEBUG（发布保持 false）
    ads.js              #   激励视频 + 插屏（广告位 ID、频控配置）
    audio.js            #   BGM / SFX / 震动 / 点击音 + 设置
    font.js             #   wx.loadFont → 荆南麦圆体 KNMaiyuan
    user-info.js        #   头像昵称授权 + 隐私协议
    share.js            #   每日挑战分享卡 + 分享进入
  ui/                   # Render 类 + 通用绘制
    index.js            #   组装 Render（renderer + 全部绘制 mixin）
    renderer.js theme.js popup.js buttons.js stars.js effects.js icons.js
    animals.js mascot.js background.js
  scenes/               # 每个场景：逻辑 + 视图(*-view.js)
    manager.js          #   场景管理：转场、弹窗、按压、每帧更新/绘制、主循环
    input.js            #   触摸路由，点击按 id 分发到各场景注册的 G.hitHandlers
    state.js list-scroll.js
    home.js level.js hints.js win.js daily.js collection.js level-select.js settings.js
fonts/KNMaiyuan-UI.ttf      # 荆南麦圆体 UI 子集（SIL OFL 1.1）
fonts/LICENSE.txt
audio/bgm.mp3           # Happy Vibes (CC0)
audio/LICENSE.txt
images/animals/*.png    # Fluent UI Emoji（MIT）转 PNG
images/share/share-default.jpg  # 默认转发图 500×400（取自 promo/share/转发图1.jpg）
assets/LICENSE.txt
web/index.html          # 原浏览器 Demo（参考用）
```

## 素材

动物表情为 **Microsoft Fluent UI Emoji**（MIT），见 `assets/LICENSE.txt`。  
撒花为自绘 canvas 粒子（无 party.js CDN）。

## 字体

主字体：**荆南麦圆体（KNMaiyuan）**（SIL OFL 1.1），见 `fonts/KNMaiyuan-UI.ttf` + `fonts/LICENSE.txt`。

- 上游：https://github.com/maoken-fonts/KNMaiyuan
- 风格：超圆润手写萌系；标题用白描边+轻阴影做贴纸/泡泡字效果
- 小游戏用 `wx.loadFont('fonts/KNMaiyuan-UI.ttf')` 加载（见 `js/platform/font.js`）
- 不是方正/黑体/Heiti/PingFang；也不是阿朱泡泡体（后者嵌入授权不稳）
- 加载失败才回退系统栈


## 音频与震动

| 项 | 说明 |
|----|------|
| 背景音乐 | `audio/bgm.mp3` — **Happy Vibes** by Ruskerdax，[OpenGameArt](https://opengameart.org/content/happy-vibes)，**CC0**；已压成 mono 96kbps。循环播放，设置可关；`onHide` 暂停。 |
| 音效 | Web Audio 轻提示音（覆盖成功 / 过关 / 庆祝），设置可关。 |
| 震动 | 矩形覆盖成功（动物出现）时 `wx.vibrateShort({ type: 'light' })`，设置可关。 |

设置项持久化键：`animal_squares_settings_v1`（`bgm` / `sfx` / `vibrate`）。

## 安全区

欢迎页与对局顶栏按 `statusBarHeight` / `safeArea` / `wx.getMenuButtonBoundingClientRect()` 下移，提示筹码避让微信胶囊按钮。

## 动效与首页

- 按钮按下缩放约 0.94 + 阴影压扁，抬起轻微回弹；点击轻音效（受音效开关控制）。
- 欢迎↔对局、过关、设置/表单：约 220–240ms 淡入淡出或上滑，避免瞬间切页。
- 首页三按钮分色：开始（珊瑚粉）/ 获取更多提示（薄荷绿）/ 设置（薰衣草紫）。
- 过关页标题与文案用活泼色（珊瑚 / 紫 / 金），不用黑色；展示「提示 +1」。
- 首页 logo 为随机动物剪影（bear/cat/dog/fox/panda/rabbit/chick/fish），脸部圆形裁切微信头像；外形种子 + 头像 URL + 昵称持久化在 `animal_squares_mascot_v1`。
- 拖动覆盖蒙层 / 已放色块 / 按钮 / 提示筹码 / 首页按钮：外阴影为**多层低透明软光晕**（流动感微呼吸），不再画 3 层硬描边环。

## 微信头像与昵称（小游戏）

依据小游戏文档（minigame/dev/guide/open-ability/user-info、privacy）：

| 时机 | 做法 |
|------|------|
| 已授权 / 本地已有 URL | 启动 `getSetting` → `scope.userInfo` 为 true 时静默 `getUserInfo` |
| 首次未授权 | 欢迎页在**动物头像正上方**放透明 `wx.createUserInfoButton`（CSS px 坐标 = windowWidth 空间，不乘 pixelRatio）；用户点头像 → 系统授权框 |
| 隐私 | `wx.onNeedPrivacyAuthorization` 注册自定义隐私弹窗（曝光/同意/拒绝上报，`wx.openPrivacyContract` 打开指引） |
| 失败 | `onTap` 的 errMsg 含 fail 时 `console.warn` + 屏幕提示原因（112/1025/1026/104 有中文解释）；按钮保留，可再点 |

- 不使用 `wx.getUserProfile`（小程序 API，小游戏文档无此接口），也不用 `wx.authorize(scope.userInfo)`（不会弹窗）。
- 进入其他页面/弹层时按钮隐藏或销毁，回到首页自动重建。
- **必须在公众平台配置**：mp.weixin.qq.com →「设置 → 基本设置（服务内容声明）→ 用户隐私保护指引 → 更新」，勾选声明“用户信息（昵称、头像）”，提交审核通过后才生效。否则报 `errno 112 api scope is not declared in the privacy agreement` 或 `1025/1026`。
- 可选：「基本设置 → 隐私授权弹窗」开启官方弹窗组件（一经开启不能关）；本工程已自带自定义弹窗，二选一即可。
- 新版微信可能只返回匿名资料（昵称「微信用户」+ 灰头像），此时保留可爱脸蛋并提示。
- 开发者工具 / 游客 AppID 可能拿不到真实头像，以真机 + 正式 AppID 为准。

## 已知局限

- 广告需正式 AppID + 开通流量主 + 填入广告位 ID 后才会出现；未填时自动停用。
- 开发者工具 PC 模拟器可用鼠标；真机为触摸。
