/**
 * 提示补给（两阶段，纯逻辑，无 wx / canvas）。持久化见 js/scenes/hints.js（key HINT_TOPUP_KEY）。
 *
 *   阶段一（未开流量主，ads.js CONFIG.REWARDED_AD_UNIT_ID 为空）：
 *     每个日历日可「今日免费领取」1 次（+1）；领过后显示「今日已领取，明天再来」，没有视频入口。
 *   阶段二（填了激励视频广告位 ID）：
 *     每天第 1 次仍免费（+1，不看广告）；之后变成「看视频领 1 次提示」，不限次数。
 *   两个阶段都绝不超过 HINT_CAP；满了显示「提示已满」。
 *   不与分享挂钩（微信禁止诱导分享）。
 */
var HINT_CAP = require('./hints.js').HINT_CAP;

var TOPUP_FREE_PER_DAY = 1;   // 每天免费领取次数
var TOPUP_FREE_AMOUNT = 1;    // 每次免费领取 +1
var TOPUP_VIDEO_AMOUNT = 1;   // 阶段二每看完一次视频 +1

/** Normalize the stored record { v: 1, day: 'YYYYMMDD', free: n } for `today` (new day → free reset). */
function normalizeTopup(raw, today) {
  var rec = { v: 1, day: today, free: 0 };
  if (raw && typeof raw === 'object' && raw.day === today && typeof raw.free === 'number' && raw.free >= 0) {
    rec.free = Math.floor(raw.free);
  }
  return rec;
}

/**
 * What the top-up button should offer now.
 * opts: { hints, adsEnabled } → { kind: 'full' | 'free' | 'claimed' | 'video', amount }
 *   adsEnabled = 阶段二（配置了激励视频广告位）。
 */
function topupKind(rec, opts) {
  var hints = (opts && opts.hints) || 0;
  if (hints >= HINT_CAP) return { kind: 'full', amount: 0 };
  if ((rec.free || 0) < TOPUP_FREE_PER_DAY) return { kind: 'free', amount: TOPUP_FREE_AMOUNT };
  if (opts && opts.adsEnabled) return { kind: 'video', amount: TOPUP_VIDEO_AMOUNT };
  return { kind: 'claimed', amount: 0 };
}

/** Claim today's free top-up in place. Returns gained (0 when not allowed / full). */
function claimFreeTopup(rec, wallet) {
  var before = wallet.hints || 0;
  if (before >= HINT_CAP || (rec.free || 0) >= TOPUP_FREE_PER_DAY) return 0;
  wallet.hints = Math.min(HINT_CAP, before + TOPUP_FREE_AMOUNT);
  rec.free = (rec.free || 0) + 1;
  return wallet.hints - before;
}

/** Grant a finished rewarded video (阶段二). Returns gained, never above HINT_CAP. */
function grantVideoTopup(wallet) {
  var before = wallet.hints || 0;
  wallet.hints = Math.min(HINT_CAP, before + TOPUP_VIDEO_AMOUNT);
  return wallet.hints - before;
}

module.exports = {
  TOPUP_FREE_PER_DAY: TOPUP_FREE_PER_DAY,
  TOPUP_FREE_AMOUNT: TOPUP_FREE_AMOUNT,
  TOPUP_VIDEO_AMOUNT: TOPUP_VIDEO_AMOUNT,
  normalizeTopup: normalizeTopup,
  topupKind: topupKind,
  claimFreeTopup: claimFreeTopup,
  grantVideoTopup: grantVideoTopup
};
