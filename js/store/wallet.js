/**
 * Hint wallet persistence + daily top-up (key 'shikaku_hint_wallet_v1', unchanged).
 */
var isSameDayKey = require('../core/daily.js').isSameDayKey;
var todayKey = require('../core/daily.js').todayKey;
var HINT_CAP = require('../core/hints.js').HINT_CAP;
var HINT_DAILY_FREE = require('../core/hints.js').HINT_DAILY_FREE;
var storageGetStrict = require('./json-storage.js').storageGetStrict;
var storageSetJSON = require('./json-storage.js').storageSetJSON;

var LS_KEY = 'shikaku_hint_wallet_v1';

function saveWallet(w) { storageSetJSON(LS_KEY, w); }

/**
 * 跨天检查（冷启动 + 每次 wx.onShow 调用）。就地修改 wallet，同一天内重复调用不会重复补发。
 * Soft daily top-up: if below daily free, refill to daily free; never wipe surplus.
 * 返回 { changed, refilled }。
 */
function refreshWalletDay(w) {
  var today = todayKey(); // server-time clock when installed (js/platform/server-time.js)
  if (!w || typeof w !== 'object') return { changed: false, refilled: 0 };
  if (w.day === today) return { changed: false, refilled: 0 };
  // Clock set back (or clamp): do not treat an older day as a fresh refill.
  if (typeof w.day === 'string' && /^\d{8}$/.test(w.day) && /^\d{8}$/.test(today) && today < w.day) {
    return { changed: false, refilled: 0 };
  }
  if (isSameDayKey(w.day, today)) {
    // 旧格式迁移到北京日历日键，不补发
    w.day = today;
    saveWallet(w);
    return { changed: true, refilled: 0 };
  }
  var carry = typeof w.hints === 'number' ? Math.max(0, Math.min(w.hints, 99)) : 0;
  if (typeof w.hintBank === 'number' && w.hintBank > 0) {
    carry = Math.min(99, carry + w.hintBank);
    w.hintBank = 0;
  }
  var hints = carry >= HINT_DAILY_FREE ? carry : HINT_DAILY_FREE;
  w.day = today;
  w.hints = hints;
  w.adsToday = 0;
  w.cleared = w.cleared || 0;
  w.reached = w.reached || 0;
  if (typeof w.clearsSinceHintUse !== 'number') w.clearsSinceHintUse = 0;
  saveWallet(w);
  return { changed: true, refilled: hints - carry };
}

function loadWallet() {
  var raw = storageGetStrict(LS_KEY);
  if (!raw || typeof raw !== 'object') {
    raw = { day: null, hints: 0, adsToday: 0, cleared: 0, reached: 0, clearsSinceHintUse: 0 };
  }
  refreshWalletDay(raw);
  if (typeof raw.clearsSinceHintUse !== 'number') raw.clearsSinceHintUse = 0;
  if (typeof raw.hintBank !== 'number' || raw.hintBank < 0) raw.hintBank = 0;
  // 迁移旧存档中的 hintBank，直接合并进可见的 hints，避免玩家以为提示丢失
  if (raw.hintBank > 0) {
    raw.hints = Math.min(99, (raw.hints || 0) + raw.hintBank);
    raw.hintBank = 0;
    saveWallet(raw);
  }
  return raw;
}

module.exports = {
  LS_KEY: LS_KEY,
  refreshWalletDay: refreshWalletDay,
  loadWallet: loadWallet,
  saveWallet: saveWallet
};
