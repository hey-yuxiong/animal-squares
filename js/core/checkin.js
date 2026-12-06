/**
 * 七日签到次日回访礼 + 「添加到我的小程序」一次性轻引导数据层（纯逻辑 + 持久化，支持无头单测）
 */

var dailyCore = require('./daily.js');

var CHECKIN_KEY = 'animal_squares_checkin_v1';
var FAV_GUIDE_KEY = 'animal_squares_fav_guide_v1';

var REWARDS = [
  { day: 1, title: '第 1 天', hints: 1, affinity: 0, autoPlace: false, shortLabel: '💡 提示×1', desc: '提示 +1', highlight: false, tag: '' },
  { day: 2, title: '第 2 天', hints: 2, affinity: 3, autoPlace: false, shortLabel: '🐾+3 💡×2', desc: '亲密度 +3、提示 +2', highlight: true, tag: '次日豪礼' },
  { day: 3, title: '第 3 天', hints: 2, affinity: 0, autoPlace: false, shortLabel: '💡 提示×2', desc: '提示 +2', highlight: false, tag: '' },
  { day: 4, title: '第 4 天', hints: 1, affinity: 0, autoPlace: true,  shortLabel: '⚡开局 💡×1', desc: '闪电开局 +1、提示 +1', highlight: false, tag: '' },
  { day: 5, title: '第 5 天', hints: 0, affinity: 4, autoPlace: false, shortLabel: '🐾 亲密+4', desc: '伙伴亲密度 +4', highlight: false, tag: '' },
  { day: 6, title: '第 6 天', hints: 3, affinity: 0, autoPlace: false, shortLabel: '💡 提示×3', desc: '提示 +3', highlight: false, tag: '' },
  { day: 7, title: '第 7 天', hints: 3, affinity: 6, autoPlace: false, shortLabel: '🐾 亲密度+6 · 💡 提示×3', desc: '亲密度 +6、提示 +3', highlight: true, tag: '终极大奖' }
];

function readStore(key) {
  try {
    if (typeof wx !== 'undefined' && typeof wx.getStorageSync === 'function') {
      var v = wx.getStorageSync(key);
      if (typeof v === 'string' && v) return JSON.parse(v);
      return v || null;
    }
    if (typeof localStorage !== 'undefined') {
      var s = localStorage.getItem(key);
      return s ? JSON.parse(s) : null;
    }
  } catch (e) {}
  return null;
}

function writeStore(key, val) {
  try {
    if (typeof wx !== 'undefined' && typeof wx.setStorageSync === 'function') {
      wx.setStorageSync(key, val);
      return;
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(val));
    }
  } catch (e) {}
}

function todayStr() {
  try {
    if (dailyCore && typeof dailyCore.todayKey === 'function') return String(dailyCore.todayKey());
  } catch (e) {}
  var now = new Date();
  var m = now.getMonth() + 1;
  var d = now.getDate();
  return '' + now.getFullYear() + (m < 10 ? '0' : '') + m + (d < 10 ? '0' : '') + d;
}

var _cache = null;
var _favCache = null;

function resetCache() {
  _cache = null;
  _favCache = null;
}

function normalizeCheckin(raw) {
  var out = { v: 1, claimedDays: 0, lastClaimDay: '', totalClaims: 0 };
  if (!raw || typeof raw !== 'object') return out;
  out.claimedDays = Math.max(0, Math.min(7, (raw.claimedDays | 0)));
  if (typeof raw.lastClaimDay === 'string') out.lastClaimDay = raw.lastClaimDay;
  out.totalClaims = Math.max(0, (raw.totalClaims | 0));
  return out;
}

function loadCheckin() {
  if (!_cache) _cache = normalizeCheckin(readStore(CHECKIN_KEY));
  return _cache;
}

function saveCheckin(d) {
  _cache = normalizeCheckin(d || _cache);
  writeStore(CHECKIN_KEY, _cache);
  return _cache;
}

function getStatus(today) {
  var dayKey = today || todayStr();
  var d = loadCheckin();
  // 防回拨系统时间重复领取
  var isClockBack = !!(d.lastClaimDay && /^\d{8}$/.test(d.lastClaimDay) && /^\d{8}$/.test(dayKey) && dayKey < d.lastClaimDay);
  var claimedToday = (d.lastClaimDay === dayKey) || isClockBack;
  // 已领满 7 天且到了新的一天：自动开启新一轮 7 日签到
  var cycleDays = (!claimedToday && d.claimedDays >= 7) ? 0 : d.claimedDays;
  var todayIndex = claimedToday ? Math.max(0, cycleDays - 1) : Math.min(6, cycleDays);
  return {
    todayKey: dayKey,
    claimedToday: claimedToday,
    canClaim: !claimedToday,
    claimedDays: cycleDays,
    todayDay: todayIndex + 1,
    todayReward: REWARDS[todayIndex],
    nextReward: REWARDS[Math.min(6, todayIndex + 1)],
    totalClaims: d.totalClaims
  };
}

function canClaimToday(today) {
  return getStatus(today).canClaim;
}

/** 领取今日签到奖励；multiplier 为 1（直接领）或 2（看视频双倍） */
function claimToday(multiplier, today) {
  var st = getStatus(today);
  if (!st.canClaim) return { ok: false, reason: 'already_claimed', status: st };
  var mult = (multiplier === 2) ? 2 : 1;
  var r = st.todayReward;
  var d = loadCheckin();
  d.claimedDays = st.todayDay;
  d.lastClaimDay = st.todayKey;
  d.totalClaims = (d.totalClaims || 0) + 1;
  saveCheckin(d);
  return {
    ok: true,
    day: r.day,
    multiplier: mult,
    hints: r.hints * mult,
    affinity: r.affinity * mult,
    autoPlace: !!r.autoPlace,
    reward: r,
    status: getStatus(st.todayKey)
  };
}

/* ---- 「添加到我的小程序」一次性轻引导 ---- */
function isFavGuideShown() {
  if (_favCache === null) {
    var raw = readStore(FAV_GUIDE_KEY);
    _favCache = !!(raw && raw.shown);
  }
  return _favCache;
}

function markFavGuideShown() {
  _favCache = true;
  writeStore(FAV_GUIDE_KEY, { shown: true, at: Date.now() });
}

function shouldShowFavGuide(clearedCount) {
  if (isFavGuideShown()) return false;
  return (clearedCount | 0) >= 3;
}

module.exports = {
  CHECKIN_KEY: CHECKIN_KEY,
  FAV_GUIDE_KEY: FAV_GUIDE_KEY,
  REWARDS: REWARDS,
  resetCache: resetCache,
  loadCheckin: loadCheckin,
  getStatus: getStatus,
  canClaimToday: canClaimToday,
  claimToday: claimToday,
  isFavGuideShown: isFavGuideShown,
  markFavGuideShown: markFavGuideShown,
  shouldShowFavGuide: shouldShowFavGuide
};
