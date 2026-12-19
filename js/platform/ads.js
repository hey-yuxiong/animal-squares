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
var host = require('./host.js');
var analytics = require('./analytics.js');
var logic = require('../core/index.js');

/* ================== 配置（开通流量主后填写） ================== */
var CONFIG = {
  // ★ 提示补给阶段总开关（唯一需要改的地方）★
  //   留空  = 阶段一：提示用完时每天「今日免费领取」1 次，领完显示「今日已领取，明天再来」，不出现任何视频。
  //   填 ID = 阶段二：每天第 1 次仍免费；之后变成「看视频领 1 次提示」，看完才发，不限次数。
  // 开通流量主后，在 mp.weixin.qq.com →「流量主 → 广告管理」创建激励视频广告位，把 ID 粘贴到这里：
  REWARDED_AD_UNIT_ID: 'adunit-a776d8e197dd3505',  // 激励视频广告位 ID（提示补给）
  INTERSTITIAL_AD_UNIT_ID: 'adunit-cd9005f0997cfb16',  // 插屏广告位 ID（下一关过场）
  HOME_BANNER_AD_UNIT_ID: 'adunit-04295b18b03da45c',   // 首页底部横幅广告位 ID（原生模板横幅 / Banner）

  ENABLE_INTERSTITIAL: true,    // 插屏总开关：改成 false 即完全不出插屏
  ENABLE_HOME_BANNER: true,     // 首页底部横幅总开关
  // 连续打卡「看视频补签」开关：开启后允许自愿看视频补回昨天中断的打卡记录
  ENABLE_STREAK_MAKEUP: true,

  // 激励视频：0 = 不设自有每日上限（产品决定阶段二不限次数；平台本身仍有频控，失败时只轻提示）
  REWARDED_DAILY_CAP: 0,

  // 插屏频控（合理平衡手感与曝光收益）
  INTERSTITIAL_EVERY_CLEARS: 3,            // 每通关 3 关可触发一次（原为5关）
  INTERSTITIAL_COOLDOWN_MS: 90000,         // 距上次广告 >= 90 秒（原为180秒，平台底线30秒）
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
  } catch (e) {}
  return null;
}

function storageSet(key, value) {
  try {
    if (typeof wx !== 'undefined' && wx.setStorageSync) wx.setStorageSync(key, value);
  } catch (e) {}
}

/** 北京时间日历日 YYYYMMDD，与每日挑战 / 提示钱包一致。 */
function todayKey() {
  return logic.dailyKey();
}

function hasWx() { return typeof wx !== 'undefined' && wx; }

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
  destroyHomeBanner();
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
  return !!(CONFIG.REWARDED_AD_UNIT_ID && hasWx() && typeof wx.createRewardedVideoAd === 'function');
}

function initRewarded() {
  if (!rewardedSupported() || rewarded) return;
  try {
    rewarded = wx.createRewardedVideoAd({
      adUnitId: CONFIG.REWARDED_AD_UNIT_ID,
      // 关闭 1004 兜底分享页：按钮写的是「看视频」，不让玩家意外进入分享流程
      disableFallbackSharePage: true
    });
  } catch (e) {
    rewarded = null;
    return;
  }
  if (!rewarded) return;
  rewarded.onLoad(function () { rewardedLoaded = true; rewardedErrorAt = 0; });
  rewarded.onError(function (err) {
    rewardedLoaded = false;
    rewardedErrorAt = Date.now();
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
      analytics.trackAdEvent('rewarded', cb.source || 'default', 'reward');
      if (cb.onReward) cb.onReward();
    } else {
      analytics.trackAdEvent('rewarded', cb.source || 'default', 'cancel');
      if (cb.onNotEnded) cb.onNotEnded();
    }
  });
}

/**
 * 激励视频入口状态，供 UI 置灰/隐藏：
 *   { ok, reason: 'unsupported'|'daily_cap'|'cooling'|null, remaining }
 */
function rewardedStatus() {
  if (host.hasRewardedAd()) {
    if (rewardedErrorAt && Date.now() - rewardedErrorAt < 20000) return { ok: false, reason: 'cooling', remaining: Infinity };
    return { ok: true, reason: null, remaining: Infinity };
  }
  if (!rewardedSupported() || !rewarded) return { ok: false, reason: 'unsupported', remaining: 0 };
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
  if (host.hasRewardedAd()) {
    var sourceId = (cb && cb.source) ? String(cb.source) : 'rewarded-hint';
    pending = true;
    analytics.trackAdEvent('rewarded', sourceId, 'click');
    return host.showRewarded(sourceId, {
      onBegin: function () { beginAd('rewarded'); },
      onEnd: function () { endAd(); },
      onReward: function () {
        rewardedErrorAt = 0;
        analytics.trackAdEvent('rewarded', sourceId, 'reward');
        if (cb && cb.onReward) cb.onReward();
      },
      onFail: function (reason) {
        if (reason === 'cancelled') {
          analytics.trackAdEvent('rewarded', sourceId, 'cancel');
          if (cb && cb.onNotEnded) cb.onNotEnded();
          else if (cb && cb.onFail) cb.onFail('cancelled');
          return;
        }
        rewardedErrorAt = Date.now();
        analytics.trackAdEvent('rewarded', sourceId, 'fail');
        if (cb && cb.onFail) cb.onFail(reason || 'error');
      }
    });
  }
  var st = rewardedStatus();
  if (!st.ok) { if (cb && cb.onFail) cb.onFail(st.reason); return false; }
  var attempt = ++rewardAttempt;
  pending = true;
  rewardCb = cb || null;
  analytics.trackAdEvent('rewarded', (cb && cb.source) || 'default', 'click');
  beginAd('rewarded');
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
    analytics.trackAdEvent('rewarded', (c && c.source) || 'default', 'fail');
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
  return !!(CONFIG.ENABLE_INTERSTITIAL && CONFIG.INTERSTITIAL_AD_UNIT_ID &&
    hasWx() && typeof wx.createInterstitialAd === 'function');
}

function initInterstitial() {
  if (!interstitialSupported() || interstitial) return;
  try {
    interstitial = wx.createInterstitialAd({ adUnitId: CONFIG.INTERSTITIAL_AD_UNIT_ID });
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
}

var interstitialDone = null;

/** 每次通关调用一次（只计数，不展示）。 */
function noteLevelClear() {
  clearsSinceInterstitial += 1;
}

/** 是否满足全部插屏频控（levelMs：刚解完这关用了多久）。 */
function interstitialEligible(levelMs) {
  var ytEligible = !!(CONFIG.ENABLE_INTERSTITIAL && host.hasInterstitialAd());
  if (!ytEligible && (!interstitialSupported() || !interstitial)) return false;
  if (showing || pending) return false;
  if (CONFIG.INTERSTITIAL_SKIP_FIRST_SESSION && stats && stats.sessions <= 1) return false;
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
  if (host.hasInterstitialAd()) {
    clearsSinceInterstitial = 0;
    host.showInterstitial({
      onBegin: function () { beginAd('interstitial'); },
      onEnd: function () { endAd(); next(); }
    });
    return;
  }
  var called = false;
  function proceed() { if (called) return; called = true; next(); }
  pending = true;
  interstitialDone = proceed;
  beginAd('interstitial');
  var shown = false, failed = false;
  function onShown() { shown = true; clearsSinceInterstitial = 0; analytics.trackAdEvent('interstitial', 'next_level', 'reward'); }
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

/* ---------------- 首页底部横幅广告（原生模板 CustomAd 优先，自动兼容旧 BannerAd） ---------------- */
var homeBannerAd = null;
var homeBannerKind = null; // 'custom' | 'banner'
var homeBannerForceLegacy = false;
var homeBannerWantShow = false;
var homeBannerDismissed = false;
var homeBannerRetryAt = 0;

function homeBannerConfigured() {
  return !!(host.capabilities.homeBanner && CONFIG.ENABLE_HOME_BANNER && CONFIG.HOME_BANNER_AD_UNIT_ID);
}

function destroyHomeBanner() {
  var ad = homeBannerAd;
  homeBannerAd = null;
  homeBannerKind = null;
  if (!ad) return;
  try { if (typeof ad.hide === 'function') ad.hide(); } catch (e) {}
  try { if (typeof ad.destroy === 'function') ad.destroy(); } catch (e2) {}
}

/**
 * 每帧或状态变化时同步首页底部横幅显隐：
 * - 严格仅在首页无弹窗、无过场、无全屏广告时展示；
 * - 离开首页立刻 hide + destroy，杜绝 iOS 异步 onLoad/show 穿透到棋盘页。
 */
function syncHomeBanner(wantShow, layout) {
  // TapTap H5 优先跳过微信底部广告
  if (typeof tap !== 'undefined') return;
  if (!homeBannerConfigured() || !hasWx()) return;

  var shouldShow = !!(wantShow && !showing && !pending);
  homeBannerWantShow = shouldShow;

  if (!shouldShow) {
    homeBannerDismissed = false; // 离开首页后重置用户手动关闭标记，下次回到首页可重新展示
    if (homeBannerAd) destroyHomeBanner();
    return;
  }

  if (homeBannerDismissed) return;
  if (homeBannerAd) return;
  if (Date.now() < homeBannerRetryAt) return;

  var W = (layout && layout.W) || 375;
  var H = (layout && layout.H) || 667;
  var safeBottom = (layout && layout.safeBottom) || 0;
  var adW = Math.min(340, Math.max(300, Math.round(W - 24)));
  var adLeft = Math.max(0, Math.round((W - adW) / 2));
  var estH = Math.round(adW * 0.30); // 约 96~102px（适配 20:7 模板与标准 Banner）
  var adTop = Math.max(120, Math.round(H - safeBottom - estH - 8));

  var useCustom = !homeBannerForceLegacy && typeof wx.createCustomAd === 'function';
  if (!useCustom && typeof wx.createBannerAd !== 'function') return;

  try {
    var ad;
    if (useCustom) {
      ad = wx.createCustomAd({
        adUnitId: CONFIG.HOME_BANNER_AD_UNIT_ID,
        adIntervals: 30,
        style: { left: adLeft, top: adTop, width: adW, fixed: false }
      });
      homeBannerKind = 'custom';
    } else {
      ad = wx.createBannerAd({
        adUnitId: CONFIG.HOME_BANNER_AD_UNIT_ID,
        adIntervals: 30,
        style: { left: adLeft, top: adTop, width: adW }
      });
      homeBannerKind = 'banner';
    }
    homeBannerAd = ad;

    if (typeof ad.onResize === 'function') {
      ad.onResize(function (res) {
        if (homeBannerAd !== ad || !res) return;
        try {
          var rh = res.height || estH;
          var rw = res.width || adW;
          ad.style.left = Math.max(0, Math.round((W - rw) / 2));
          ad.style.top = Math.max(120, Math.round(H - safeBottom - rh - 8));
        } catch (eR) {}
      });
    }

    if (typeof ad.onLoad === 'function') {
      ad.onLoad(function () {
        if (homeBannerAd !== ad) return;
        if (!homeBannerWantShow || showing || pending) {
          destroyHomeBanner();
          return;
        }
        try {
          var p = ad.show();
          if (p && typeof p.then === 'function') {
            p.then(function () {
              if (!homeBannerWantShow || showing || pending) destroyHomeBanner();
            }).catch(function () {});
          }
        } catch (eS) {}
      });
    }

    if (typeof ad.onClose === 'function') {
      ad.onClose(function () {
        if (homeBannerAd !== ad) return;
        homeBannerDismissed = true;
        destroyHomeBanner();
      });
    }

    if (typeof ad.onError === 'function') {
      ad.onError(function (err) {
        if (homeBannerAd !== ad) return;
        var code = err && err.errCode;
        var msg = (err && err.errMsg) || '';
        dbg.warn('[ads] home banner error (' + homeBannerKind + ')', code, msg);
        var wasCustom = homeBannerKind === 'custom';
        destroyHomeBanner();
        // 若用户创建的是旧版 Banner 广告位，CustomAd 报 1002/1007 时自动切到 createBannerAd 重试
        if (wasCustom && !homeBannerForceLegacy && typeof wx.createBannerAd === 'function' && (code === 1002 || code === 1007 || /banner/i.test(msg))) {
          homeBannerForceLegacy = true;
          homeBannerRetryAt = Date.now() + 300;
        } else {
          homeBannerRetryAt = Date.now() + 30000;
        }
      });
    }

    // BannerAd 通常需主动 show() 触发拉取展示
    if (homeBannerKind === 'banner' && typeof ad.show === 'function') {
      var bp = ad.show();
      if (bp && typeof bp.then === 'function') {
        bp.then(function () {
          if (!homeBannerWantShow || showing || pending) destroyHomeBanner();
        }).catch(function () {});
      }
    }
  } catch (e) {
    dbg.warn('[ads] create home banner failed', e && e.message);
    destroyHomeBanner();
    homeBannerRetryAt = Date.now() + 30000;
  }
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
function rewardedConfigured() {
  if (host.isYouTube()) return host.hasRewardedAd();
  if (host.isWeb()) return false;
  return !!CONFIG.REWARDED_AD_UNIT_ID;
}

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
  canOfferStreakMakeup: canOfferStreakMakeup,
  CONFIG: CONFIG,
  init: init,
  isBusy: isBusy,
  rewardedConfigured: rewardedConfigured,
  rewardedStatus: rewardedStatus,
  showRewarded: showRewarded,
  noteLevelClear: noteLevelClear,
  maybeInterstitialThen: maybeInterstitialThen,
  homeBannerConfigured: homeBannerConfigured,
  syncHomeBanner: syncHomeBanner,
  destroyHomeBanner: destroyHomeBanner
};
