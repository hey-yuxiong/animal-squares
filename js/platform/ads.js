/**
 * 微信小游戏广告封装（激励视频 + 插屏），严格按官方文档：
 *   - 激励视频 wx.createRewardedVideoAd（基础库 >= 2.0.4，全局单例）
 *     https://developers.weixin.qq.com/minigame/dev/guide/open-ability/ad/rewarded-video-ad.html
 *   - 插屏 wx.createInterstitialAd（基础库 >= 2.6.0）
 *     https://developers.weixin.qq.com/minigame/dev/api/ad/wx.createInterstitialAd.html
 *     平台频控：启动后一定时间内不展示(2001)、距上次插屏/激励视频间隔不足(2002)、正在播放(2003)
 *
 * 体验优先原则：
 *   - 激励视频只由玩家主动点击触发，绝不自动弹出、绝不卡关。
 *   - 插屏极度克制，只在「点下一关」的过场出现，可用 ENABLE_INTERSTITIAL 一键关闭。
 *   - 任何失败都静默或一行轻提示，不弹窗。
 *   - 没有 Banner。
 */

var dbg = require('./debug.js');
var logic = require('../core/index.js');

/* ================== 配置（开通微信流量主 / TapTap TapADN 后填写） ================== */
var CONFIG = {
  // ★ 1. 微信小游戏广告位 ID（在 mp.weixin.qq.com →「流量主 → 广告管理」创建）★
  REWARDED_AD_UNIT_ID: 'adunit-a776d8e197dd3505',      // 微信激励视频广告位 ID
  INTERSTITIAL_AD_UNIT_ID: 'adunit-cd9005f0997cfb16',  // 微信插屏广告位 ID

  // ★ 2. TapTap H5 小游戏广告位 ID（由官方 check_ads_status 自动分配，激励/插屏/Banner 共用）★
  //   留空 = 审核/测试过渡期：未填 TapTap 广告位 ID 时，点击激励按钮将优雅降级直接发放奖励，不报错不卡死；
  //   填入 = 正式商业化期：自动调用 tap.createRewardedVideoAd 播放 TapTap 官方激励视频，看完(res.isEnded)才发放奖励。
  TAP_REWARDED_AD_UNIT_ID: '1054324',     // TapTap 激励视频广告位 ID（app 1057706 竖屏自动分配）
  TAP_INTERSTITIAL_AD_UNIT_ID: '1054324', // TapTap 插屏广告位 ID（共用 1054324）
  TAP_BANNER_AD_UNIT_ID: '1054324',       // TapTap Banner 广告位 ID（共用 1054324）

  ENABLE_INTERSTITIAL: true,    // 插屏总开关：改成 false 即完全不出插屏
  ENABLE_BANNER: false,         // Banner 总开关：真机实测 TapTap H5 容器暂不支持 (adShow:fail 暂不支持)，默认关闭
  BANNER_REFRESH_SEC: 30,       // Banner 自动刷新间隔（官方要求 >= 30 秒）
  // 连续打卡「看视频补签」开关：开启后允许自愿看视频补回昨天中断的打卡记录
  ENABLE_STREAK_MAKEUP: true,

  // 激励视频：0 = 不设自有每日上限（产品决定阶段二不限次数；平台本身仍有频控，失败时只轻提示）
  REWARDED_DAILY_CAP: 0,

  // 插屏频控（合理平衡手感与曝光收益）
  INTERSTITIAL_EVERY_CLEARS: 3,            // 每通关 3 关可触发一次（原为5关）
  INTERSTITIAL_COOLDOWN_MS: 120000,        // 距上次广告 >= 120 秒（符合 TapTap 官方 >= 2 分钟建议）
  INTERSTITIAL_MIN_SINCE_LAUNCH_MS: 60000, // 启动后 60 秒内不展示（给玩家留足前两关适应期）
  INTERSTITIAL_SKIP_FIRST_SESSION: false,  // 首次会话正常按频控触发（挽回首日流失玩家曝光）
  INTERSTITIAL_MIN_LEVEL_MS: 12000         // 关卡用时 < 12 秒跳过（过滤极速秒关，原为25秒）
};

var STATS_KEY = 'animal_squares_ads_v1';

function storageGet(key) {
  try {
    if (typeof wx !== 'undefined' && wx.getStorageSync) {
      var v = wx.getStorageSync(key);
      if (v === '' || v == null) return null;
      if (typeof v === 'string') { try { return JSON.parse(v); } catch (e) { return null; } }
      return v;
    }
    if (typeof localStorage !== 'undefined' && localStorage.getItem) {
      var v = localStorage.getItem(key);
      if (v === '' || v == null) return null;
      if (typeof v === 'string') { try { return JSON.parse(v); } catch (e) { return null; } }
      return v;
    }
  } catch (e) {}
  return null;
}

function storageSet(key, value) {
  try {
    if (typeof wx !== 'undefined' && wx.setStorageSync) {
      wx.setStorageSync(key, value);
      return;
    }
    if (typeof localStorage !== 'undefined' && localStorage.setItem) {
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    }
  } catch (e) {}
}

/** 北京时间日历日 YYYYMMDD，与每日挑战 / 提示钱包一致。 */
function todayKey() {
  return logic.dailyKey();
}

function hasWx() { return typeof wx !== 'undefined' && wx; }

/**
 * 获取当前运行环境的原生广告宿主对象与对应广告位 ID
 * - 微信小游戏环境：使用全局 wx + REWARDED_AD_UNIT_ID
 * - TapTap 小游戏环境：优先使用 tap (window.tap / window.__hostTap) 或宿主桥接 __hostWx + TAP_REWARDED_AD_UNIT_ID
 */
function getAdPlatform() {
  if (hasWx()) {
    return {
      kind: 'wx',
      sdk: wx,
      rewardedUnitId: CONFIG.REWARDED_AD_UNIT_ID,
      interstitialUnitId: CONFIG.INTERSTITIAL_AD_UNIT_ID
    };
  }
  var tapSdk = (typeof tap !== 'undefined' && tap) ||
    (typeof window !== 'undefined' && (window.__hostTap || window.tap || window.__hostWx)) ||
    null;
  if (tapSdk) {
    return {
      kind: 'taptap',
      sdk: tapSdk,
      rewardedUnitId: CONFIG.TAP_REWARDED_AD_UNIT_ID,
      interstitialUnitId: CONFIG.TAP_INTERSTITIAL_AD_UNIT_ID,
      bannerUnitId: CONFIG.TAP_BANNER_AD_UNIT_ID
    };
  }
  return {
    kind: 'web',
    sdk: null,
    rewardedUnitId: '',
    interstitialUnitId: '',
    bannerUnitId: ''
  };
}

function hasNativeAdSdk() {
  var p = getAdPlatform();
  return !!(p.sdk && p.rewardedUnitId && typeof p.sdk.createRewardedVideoAd === 'function');
}

var launchAt = Date.now();
var stats = null;           // { day, rewardedToday, sessions }
var rewarded = null;        // RewardedVideoAd 单例
var rewardedLoaded = false;
var rewardedErrorAt = 0;
var interstitial = null;    // InterstitialAd（小游戏单页面，创建一次复用）
var interstitialLoaded = false;
var showing = null;         // null | 'rewarded' | 'interstitial'
var pending = false;        // 已点击、正在拉取/准备展示
var lastAdCloseAt = 0;
var clearsSinceInterstitial = 0;
var hooks = { onBegin: null, onEnd: null };
var rewardCb = null;        // { onReward, onNotEnded, onFail }；超时后仍保留到 onClose
var rewardAttempt = 0;      // 每次点击 +1，区分迟到的回调属于哪一次

function loadStats() {
  var raw = storageGet(STATS_KEY) || {};
  var t = todayKey();
  stats = {
    day: t,
    rewardedToday: logic.isSameDayKey(raw.day, t) ? (raw.rewardedToday || 0) : 0,
    sessions: (raw.sessions || 0) + 1
  };
  storageSet(STATS_KEY, stats);
}

function saveStats() { storageSet(STATS_KEY, stats); }

function refreshDay() {
  var t = todayKey();
  if (stats.day === t) return;
  // Clock set back: keep the higher day so rewardedToday is not reset for a re-grant exploit.
  if (typeof stats.day === 'string' && /^\d{8}$/.test(stats.day) && t < stats.day) return;
  stats.day = t; stats.rewardedToday = 0; saveStats();
}

function beginAd(kind) {
  showing = kind;
  hideBannerNow();
  if (hooks.onBegin) { try { hooks.onBegin(kind); } catch (e) {} }
}

function endAd() {
  var kind = showing;
  showing = null;
  pending = false;
  lastAdCloseAt = Date.now();
  if (hooks.onEnd) { try { hooks.onEnd(kind); } catch (e) {} }
}

/* ---------------- 激励视频 ---------------- */
function rewardedSupported() {
  var p = getAdPlatform();
  if (p.kind === 'wx') {
    return !!(p.rewardedUnitId && p.sdk && typeof p.sdk.createRewardedVideoAd === 'function');
  }
  if (p.kind === 'taptap' && p.rewardedUnitId) {
    return !!(p.sdk && typeof p.sdk.createRewardedVideoAd === 'function');
  }
  // TapTap 尚未填写 TAP_REWARDED_AD_UNIT_ID 或纯 Web 预览时：支持无感降级领取
  return true;
}

function initRewarded() {
  if (!rewardedSupported() || rewarded || !hasNativeAdSdk()) return;
  var p = getAdPlatform();
  try {
    var createOpts = { adUnitId: p.rewardedUnitId };
    if (p.kind === 'wx') createOpts.disableFallbackSharePage = true;
    rewarded = p.sdk.createRewardedVideoAd(createOpts);
  } catch (e) {
    rewarded = null;
    return;
  }
  if (!rewarded) return;
  rewarded.onLoad(function () { rewardedLoaded = true; rewardedErrorAt = 0; rewardedLastNote = 'load'; });
  rewarded.onError(function (err) {
    rewardedLoaded = false;
    rewardedErrorAt = Date.now();
    rewardedLastNote = 'err(' + (err && (err.errCode != null ? err.errCode : err.errMsg) || 'fail') + ')';
    dbg.warn('[ads] rewarded onError', err && err.errCode, err && err.errMsg);
  });
  rewarded.onClose(function (res) {
    var cb = rewardCb;
    rewardCb = null;
    rewardedLoaded = false; // 关闭后组件会自动拉取下一条
    // 官方：小于 2.1.0 的基础库 res 为 undefined，视为已看完
    var ended = (res && res.isEnded) || res === undefined;
    endAd();
    if (!cb) return;
    if (ended) {
      refreshDay();
      stats.rewardedToday += 1;
      saveStats();
      if (cb.onReward) cb.onReward();
    } else if (cb.onNotEnded) {
      cb.onNotEnded();
    }
  });
  // 按 TapTap H5 官方 AdManager 规范预拉取首条激励视频
  if (p.kind === 'taptap' && typeof rewarded.load === 'function') {
    try {
      var loadRet = rewarded.load();
      if (loadRet && typeof loadRet.catch === 'function') loadRet.catch(function () {});
    } catch (e) {}
  }
}

/**
 * 激励视频入口状态，供 UI 置灰/隐藏：
 *   { ok, reason: 'unsupported'|'daily_cap'|'cooling'|null, remaining }
 */
function rewardedStatus() {
  if (!rewardedSupported()) return { ok: false, reason: 'unsupported', remaining: 0 };
  if (hasNativeAdSdk() && !rewarded) initRewarded();
  if (hasNativeAdSdk() && !rewarded) return { ok: false, reason: 'unsupported', remaining: 0 };
  refreshDay();
  var capped = CONFIG.REWARDED_DAILY_CAP > 0;
  var remaining = capped ? Math.max(0, CONFIG.REWARDED_DAILY_CAP - stats.rewardedToday) : Infinity;
  if (remaining <= 0) return { ok: false, reason: 'daily_cap', remaining: 0 };
  // 刚拉取失败（如 1004 暂无合适广告）时短暂置灰，20 秒后允许再试
  if (rewardedErrorAt && Date.now() - rewardedErrorAt < 20000) return { ok: false, reason: 'cooling', remaining: remaining };
  return { ok: true, reason: null, remaining: remaining };
}

/**
 * 仅由玩家点击调用。cb: { onReward, onNotEnded, onFail }
 * 超时（10s）只先给失败轻提示并解锁触摸，但奖励回调保留到 onClose：
 * 若平台随后仍把这条广告展示出来且玩家看完，照样发奖励（onClose 里只发一次）。
 */
function showRewarded(cb) {
  if (showing || pending) return false;
  var st = rewardedStatus();
  if (!st.ok) { if (cb && cb.onFail) cb.onFail(st.reason); return false; }
  var attempt = ++rewardAttempt;
  pending = true;
  rewardCb = cb || null;
  beginAd('rewarded');

  // 当处于纯 Web 或 TapTap 尚未填入 TAP_REWARDED_AD_UNIT_ID 过渡期时：优雅降级为短延时后发放奖励，防止卡死
  if (!hasNativeAdSdk()) {
    setTimeout(function () {
      if (attempt !== rewardAttempt) return;
      refreshDay();
      stats.rewardedToday += 1;
      saveStats();
      endAd();
      var c = rewardCb;
      rewardCb = null;
      if (c && c.onReward) {
        try { c.onReward(); } catch (e) {}
      }
    }, 300);
    return true;
  }

  var shown = false;    // 广告已真正展示
  var settled = false;  // 已向玩家报告过失败（含超时）
  function isCurrent() { return attempt === rewardAttempt; }
  function onShown() {
    if (!isCurrent() || shown) return;
    shown = true;
    rewardedErrorAt = 0;
    // 超时后广告才迟到展示：重新进入广告态（暂停 BGM、锁触摸），奖励在 onClose 结算
    if (settled && !showing) beginAd('rewarded');
  }
  function reportFail(err, keepCb) {
    if (shown || settled || !isCurrent()) return;
    settled = true;
    dbg.warn('[ads] rewarded show failed', err && err.errCode, err && err.errMsg);
    rewardedErrorAt = Date.now();
    var c = rewardCb;
    if (!keepCb) rewardCb = null;
    endAd();
    if (c && c.onFail) c.onFail('error');
  }
  function giveUp(err) {
    // 真正失败：若已因超时报告过，只需丢弃保留的回调
    if (settled) { if (isCurrent() && !shown) rewardCb = null; return; }
    reportFail(err, false);
  }
  // 兜底：拉取长时间无响应时解锁触摸，避免卡住（保留回调等待可能迟到的展示）
  setTimeout(function () {
    if (!shown && !settled && isCurrent() && showing === 'rewarded') reportFail({ errMsg: 'timeout' }, true);
  }, 10000);
  try {
    rewarded.show().then(onShown).catch(function () {
      // 官方推荐：失败后手动 load 再 show，只重试一次；已超时报告过就不再主动弹出
      rewarded.load()
        .then(function () {
          if (settled || !isCurrent()) return Promise.reject({ errMsg: 'late' });
          return rewarded.show();
        })
        .then(onShown)
        .catch(giveUp);
    });
  } catch (e) { giveUp(e); }
  return true;
}

/* ---------------- 插屏 ---------------- */
function interstitialSupported() {
  var p = getAdPlatform();
  return !!(CONFIG.ENABLE_INTERSTITIAL && p.interstitialUnitId &&
    p.sdk && typeof p.sdk.createInterstitialAd === 'function');
}

function initInterstitial() {
  if (!interstitialSupported() || interstitial) return;
  var p = getAdPlatform();
  try {
    interstitial = p.sdk.createInterstitialAd({ adUnitId: p.interstitialUnitId });
  } catch (e) {
    interstitial = null;
    return;
  }
  if (!interstitial) return;
  interstitial.onLoad(function () { interstitialLoaded = true; });
  interstitial.onError(function (err) {
    interstitialLoaded = false;
    dbg.warn('[ads] interstitial onError', err && err.errCode, err && err.errMsg);
  });
  interstitial.onClose(function () {
    interstitialLoaded = false;
    var done = interstitialDone;
    interstitialDone = null;
    endAd();
    if (done) done();
  });
  if (p.kind === 'taptap' && typeof interstitial.load === 'function') {
    try {
      var iload = interstitial.load();
      if (iload && typeof iload.catch === 'function') iload.catch(function () {});
    } catch (e) {}
  }
}

var interstitialDone = null;

/** 每次通关调用一次（只计数，不展示）。 */
function noteLevelClear() {
  clearsSinceInterstitial += 1;
}

/** 是否满足全部插屏频控（levelMs：刚解完这关用了多久）。 */
function interstitialEligible(levelMs) {
  if (!interstitialSupported()) return false;
  if (!interstitial) initInterstitial();
  if (!interstitial) return false;
  if (showing || pending) return false;
  if (CONFIG.INTERSTITIAL_SKIP_FIRST_SESSION && stats.sessions <= 1) return false;
  var now = Date.now();
  if (now - launchAt < CONFIG.INTERSTITIAL_MIN_SINCE_LAUNCH_MS) return false;
  if (lastAdCloseAt && now - lastAdCloseAt < CONFIG.INTERSTITIAL_COOLDOWN_MS) return false;
  if (clearsSinceInterstitial < CONFIG.INTERSTITIAL_EVERY_CLEARS) return false;
  if (levelMs != null && levelMs < CONFIG.INTERSTITIAL_MIN_LEVEL_MS) return false;
  return true;
}

/**
 * 在「去下一关」的过场调用。满足频控则展示插屏，关闭（或失败）后再调用 next；
 * 不满足则直接 next。任何失败都静默。
 */
function maybeInterstitialThen(levelMs, next) {
  if (!interstitialEligible(levelMs)) { next(); return; }
  var called = false;
  function proceed() { if (called) return; called = true; next(); }
  pending = true;
  interstitialDone = proceed;
  beginAd('interstitial');
  var shown = false, failed = false;
  function onShown() { shown = true; clearsSinceInterstitial = 0; }
  function fail(err) {
    if (shown || failed) return;
    failed = true;
    // 2001/2002/2003 为平台频控，静默跳过
    dbg.warn('[ads] interstitial skipped', err && err.errCode, err && err.errMsg);
    interstitialDone = null;
    endAd();
    proceed();
  }
  // 兜底：拉取过慢就不等了，直接进下一关，过场保持顺滑
  setTimeout(function () { fail({ errMsg: 'timeout' }); }, 3000);
  try {
    interstitial.show().then(onShown).catch(function (err) {
      var code = err && err.errCode;
      if (code === 2001 || code === 2002 || code === 2003) { fail(err); return; }
      interstitial.load()
        .then(function () { if (failed) return Promise.reject({ errMsg: 'late' }); return interstitial.show(); })
        .then(onShown)
        .catch(fail);
    });
  } catch (e) { fail(e); }
}

/* ---------------- Banner（TapTap 非对局页底部展示） ---------------- */
var banner = null;
var bannerVisible = false;
var bannerDesiredVisible = false;
var bannerLoaded = false;
var bannerErrorAt = 0;
var bannerHeight = 0;
var bannerBottomSpace = 0;
var bannerShowPending = false;
var bannerShowAttemptAt = 0;
var bannerLastNote = '';
var rewardedLastNote = '';

function bannerSupported() {
  var p = getAdPlatform();
  return !!(CONFIG.ENABLE_BANNER && p.kind === 'taptap' && p.bannerUnitId &&
    p.sdk && typeof p.sdk.createBannerAd === 'function');
}

function safeSystemInfo(sdk) {
  try {
    if (sdk && typeof sdk.getSystemInfoSync === 'function') return sdk.getSystemInfoSync();
  } catch (e) {}
  return null;
}

function computeBannerStyle(sdk, curHeight) {
  var sys = safeSystemInfo(sdk);
  var sw = (sys && sys.screenWidth > 0) ? sys.screenWidth : 375;
  var sh = (sys && sys.screenHeight > 0) ? sys.screenHeight : 667;
  var bw = Math.max(300, sw);
  var bh = curHeight > 0 ? curHeight : 100;
  var bottomLimit = (sys && sys.safeArea && sys.safeArea.bottom > 0 && sys.safeArea.bottom <= sh)
    ? sys.safeArea.bottom : sh;
  var top = Math.max(0, Math.round(bottomLimit - bh));
  return { left: 0, top: top, width: bw, height: bh, screenHeight: sh, bottomLimit: bottomLimit };
}

function destroyBanner() {
  bannerVisible = false;
  bannerLoaded = false;
  bannerShowPending = false;
  bannerShowAttemptAt = 0;
  bannerHeight = 0;
  bannerBottomSpace = 0;
  if (!banner) return;
  try { if (typeof banner.hide === 'function') banner.hide(); } catch (e) {}
  try { if (typeof banner.destroy === 'function') banner.destroy(); } catch (e) {}
  banner = null;
}

function hideBannerNow() {
  bannerShowPending = false;
  if (!banner) { bannerVisible = false; return; }
  if (bannerVisible) {
    bannerVisible = false;
    try { if (typeof banner.hide === 'function') banner.hide(); } catch (e) {}
  }
}

function showBannerNow() {
  if (!banner || bannerVisible || bannerShowPending || !bannerDesiredVisible || showing || pending) return;
  var now = Date.now();
  if (!bannerLoaded && bannerShowAttemptAt && now - bannerShowAttemptAt < 10000) return;
  bannerShowAttemptAt = now;
  bannerShowPending = true;
  try {
    var ret = banner.show();
    if (ret && typeof ret.then === 'function') {
      ret.then(function () {
        bannerShowPending = false;
        if (!banner || !bannerDesiredVisible || showing || pending) {
          hideBannerNow();
          return;
        }
        bannerVisible = true;
        bannerLastNote = 'show';
        if (bannerHeight <= 0 && banner.style && banner.style.realHeight > 0) {
          bannerHeight = banner.style.realHeight;
        }
      }).catch(function (err) {
        bannerShowPending = false;
        bannerVisible = false;
        bannerLastNote = 'showErr(' + (err && (err.errCode || err.errMsg) || 'reject') + ')';
        dbg.warn('[ads] banner show failed', err && err.errCode, err && err.errMsg);
      });
    } else {
      bannerShowPending = false;
      bannerVisible = true;
      bannerLastNote = 'show';
    }
  } catch (e) {
    bannerShowPending = false;
    bannerVisible = false;
    bannerLastNote = 'showEx(' + (e && e.message || 'err') + ')';
  }
}

function initBanner() {
  if (!bannerSupported() || banner) return;
  if (bannerErrorAt && Date.now() - bannerErrorAt < 60000) return;
  var p = getAdPlatform();
  var st = computeBannerStyle(p.sdk, 0);
  try {
    banner = p.sdk.createBannerAd({
      adUnitId: p.bannerUnitId,
      adIntervals: Math.max(30, CONFIG.BANNER_REFRESH_SEC || 30),
      style: { left: st.left, top: st.top, width: st.width, height: st.height }
    });
    bannerLastNote = 'init';
  } catch (e) {
    banner = null;
    bannerErrorAt = Date.now();
    bannerLastNote = 'createEx(' + (e && e.message || 'err') + ')';
    return;
  }
  if (!banner) { bannerLastNote = 'null'; return; }
  bannerHeight = st.height;
  bannerBottomSpace = Math.max(0, st.screenHeight - st.top);
  banner.onLoad(function () {
    bannerLoaded = true;
    bannerErrorAt = 0;
    bannerShowAttemptAt = 0;
    bannerLastNote = bannerVisible ? 'show' : 'load';
    if (bannerDesiredVisible && !showing && !pending) showBannerNow();
  });
  banner.onError(function (err) {
    bannerLastNote = 'err(' + (err && (err.errCode != null ? err.errCode : err.errMsg) || 'fail') + ')';
    dbg.warn('[ads] banner onError', err && err.errCode, err && err.errMsg);
    destroyBanner();
    bannerErrorAt = Date.now();
  });
  banner.onResize(function (res) {
    if (!res || !(res.height > 0) || !banner) return;
    bannerHeight = res.height;
    var pCur = getAdPlatform();
    var nextSt = computeBannerStyle(pCur.sdk, res.height);
    bannerBottomSpace = Math.max(0, nextSt.screenHeight - nextSt.top);
    if (banner.style && Math.abs((banner.style.top || 0) - nextSt.top) > 1) {
      banner.style.top = nextSt.top;
    }
  });
}

function syncBanner(opts) {
  opts = opts || {};
  var allowedScreen = opts.screen === 'welcome' || opts.screen === 'collection' || opts.screen === 'levels';
  var want = !!(bannerSupported() && allowedScreen && !opts.blocked && !showing && !pending);
  bannerDesiredVisible = want;
  if (!want) {
    hideBannerNow();
    return;
  }
  if (!banner) initBanner();
  if (banner && !bannerVisible) showBannerNow();
}

function bannerBottomInset() {
  if (!bannerVisible || !bannerLoaded || bannerBottomSpace <= 0) return 0;
  return bannerBottomSpace + 6;
}

function getDiag() {
  var p = getAdPlatform();
  var sdkCaps = p.sdk
    ? ((typeof p.sdk.createBannerAd === 'function' ? '+bn' : '-bn') +
       (typeof p.sdk.createRewardedVideoAd === 'function' ? '+rw' : '-rw'))
    : 'none';
  return p.kind + '(' + sdkCaps + ') bn:' + (bannerLastNote || (bannerSupported() ? 'ready' : 'off')) +
    ' rw:' + (rewardedLastNote || (rewardedLoaded ? 'load' : (rewarded ? 'init' : 'none')));
}

/* ---------------- 公共 ---------------- */
function init(opts) {
  opts = opts || {};
  hooks.onBegin = opts.onBegin || null;
  hooks.onEnd = opts.onEnd || null;
  if (!stats) loadStats();
  initRewarded();       // 提前创建即预加载
  initInterstitial();
}

function isBusy() { return !!(showing || pending); }

/** 阶段二？＝ 已填激励视频广告位 ID（见 CONFIG.REWARDED_AD_UNIT_ID）。只看配置，不看本机是否支持。 */
function rewardedConfigured() { return !!CONFIG.REWARDED_AD_UNIT_ID; }

/**
 * Reserved: whether a "watch a video to keep yesterday's streak" offer may be shown.
 * Disabled stub: returns false while CONFIG.ENABLE_STREAK_MAKEUP is false, and no UI calls it yet.
 * If enabled later it still requires a rewarded unit id; wiring the offer is a separate product decision.
 */
function canOfferStreakMakeup() {
  if (CONFIG.ENABLE_STREAK_MAKEUP !== true) return false;
  return rewardedSupported();
}

module.exports = {
  bannerBottomInset: bannerBottomInset,
  canOfferStreakMakeup: canOfferStreakMakeup,
  CONFIG: CONFIG,
  destroyBanner: destroyBanner,
  getDiag: getDiag,
  init: init,
  isBusy: isBusy,
  rewardedConfigured: rewardedConfigured,
  rewardedStatus: rewardedStatus,
  showRewarded: showRewarded,
  syncBanner: syncBanner,
  noteLevelClear: noteLevelClear,
  maybeInterstitialThen: maybeInterstitialThen
};
