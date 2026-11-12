/**
 * 每日挑战: Beijing-day keys, daily config / board, records, streaks, durations, day-key helpers.
 * (Split out of the former js/logic.js — pure, no wx / canvas unless noted.)
 */
var diffLabel = require('./difficulty.js').diffLabel;
var genOptsFor = require('./difficulty.js').genOptsFor;
var generateLevel = require('./generator.js').generateLevel;
var hashString = require('./rng.js').hashString;
var mulberry32 = require('./rng.js').mulberry32;

/* ---- 每日挑战 (Daily Challenge) ----
 * Every player gets the same board on the same Beijing (UTC+8) date, whatever
 * the device timezone: the key is derived from Date.now() + 8h read in UTC.
 * The board is generated from a PRNG seeded with that key.
 */
var DAILY_TZ_OFFSET_MS = 8 * 3600 * 1000;
var DAILY_SALT = 'animal-squares-daily-v1:';
/* Optional injected clock (js/platform/server-time.js). Default = Date.now.
 * dailyKey() / todayKey() with no args use this so hint top-up, wallet day and
 * daily challenge share one Beijing day that can be server-anchored. */
var _nowMs = function () { return Date.now(); };
function setClock(fn) {
  _nowMs = (typeof fn === 'function') ? fn : function () { return Date.now(); };
}
var DAILY_HISTORY_CAP = 60;
// Indexed by weekday (0 = Sunday). Mon gentle → weekend hardest.
var DAILY_WEEK = [
  { rows: 10, cols: 9, maxArea: 14, d: 0.78, label: '周日' },
  { rows: 7, cols: 7, maxArea: 10, d: 0.40, label: '周一' },
  { rows: 7, cols: 7, maxArea: 10, d: 0.55, label: '周二' },
  { rows: 8, cols: 8, maxArea: 12, d: 0.50, label: '周三' },
  { rows: 8, cols: 8, maxArea: 12, d: 0.62, label: '周四' },
  { rows: 8, cols: 8, maxArea: 12, d: 0.72, label: '周五' },
  { rows: 9, cols: 9, maxArea: 14, d: 0.72, label: '周六' }
];

function pad2(n) { return (n < 10 ? '0' : '') + n; }

/** 'YYYYMMDD' for the Beijing calendar day containing nowMs (default = injected clock / Date.now). */
function dailyKey(nowMs) {
  var d = new Date((nowMs == null ? _nowMs() : nowMs) + DAILY_TZ_OFFSET_MS);
  return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate());
}

function dailyKeyParts(key) {
  key = String(key);
  var y = +key.slice(0, 4), m = +key.slice(4, 6), d = +key.slice(6, 8);
  var day = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  return { y: y, m: m, d: d, day: day, weekday: new Date(day * 86400000).getUTCDay() };
}

/** Days since epoch for a key — used for streak gaps. */
function dailyDayNumber(key) { return dailyKeyParts(key).day; }

function dailyKeyShift(key, deltaDays) {
  var t = new Date((dailyDayNumber(key) + deltaDays) * 86400000);
  return t.getUTCFullYear() + pad2(t.getUTCMonth() + 1) + pad2(t.getUTCDate());
}

/** '10月31日' */
function dailyLabel(key) {
  var p = dailyKeyParts(key);
  return p.m + '月' + p.d + '日';
}

function dailyConfig(key) {
  var p = dailyKeyParts(key);
  var w = DAILY_WEEK[p.weekday];
  return {
    rows: w.rows, cols: w.cols, d: w.d, breather: false,
    diff: diffLabel(w.d, false), weekday: w.label,
    opts: genOptsFor(w.rows, w.cols, w.maxArea, w.d)
  };
}

/** Deterministic daily board: same key → identical level JSON on every device. */
function generateDaily(key) {
  key = key || dailyKey();
  var cfg = dailyConfig(key);
  var rng = mulberry32(hashString(DAILY_SALT + key));
  var level = null;
  // Keep drawing from the same seeded stream until the board has exactly one answer.
  for (var tries = 0; tries < 6; tries++) {
    level = generateLevel(0, { rng: rng, cfg: cfg });
    if (level.metrics && level.metrics.unique) break;
  }
  level.name = '每日挑战';
  level.dailyKey = key;
  return level;
}

/* Streak rule (strict, 连续打卡):
 *   - first completion ever            → streak = 1
 *   - completed the previous day       → streak + 1
 *   - missed one or more days          → streak resets to 1 (a new run starts)
 *   - same day completed again         → unchanged
 *   - key older than lastKey (clock moved back) → record history only, streak unchanged
 * Run rewards: reaching STREAK_REWARD_DAYS (3, 7) grants +1 hint once per run.
 * `runRewards` lists the thresholds already paid in the current run; a reset clears it.
 * Old saves (lenient rule, no runRewards) migrate as-is: runRewards = [].
 */
var STREAK_REWARD_DAYS = [3, 7];
var STREAK_REWARD_HINTS = 1;

function emptyDailyRecord() {
  return { lastKey: null, streak: 0, best: 0, history: [], runRewards: [] };
}

function normalizeDailyRecord(rec) {
  if (!rec || typeof rec !== 'object') return emptyDailyRecord();
  return {
    lastKey: rec.lastKey || null,
    streak: rec.streak | 0,
    best: rec.best | 0,
    history: Array.isArray(rec.history) ? rec.history.slice(-DAILY_HISTORY_CAP) : [],
    runRewards: Array.isArray(rec.runRewards) ? rec.runRewards.filter(function (d) { return typeof d === 'number'; }) : []
  };
}

function dailyHistoryEntry(rec, key) {
  if (!rec || !rec.history) return null;
  for (var i = rec.history.length - 1; i >= 0; i--) if (rec.history[i] && rec.history[i].k === key) return rec.history[i];
  return null;
}

/** Returns { rec, changed, rewards: [days...] }. Pure: does not touch storage or the wallet. */
function applyDailyCompletion(rec, key, ms, hints) {
  rec = normalizeDailyRecord(rec);
  if (dailyHistoryEntry(rec, key)) return { rec: rec, changed: false, rewards: [] };
  var streak = rec.streak;
  var newer = !rec.lastKey || dailyDayNumber(key) > dailyDayNumber(rec.lastKey);
  var rewards = [];
  if (!rec.lastKey) streak = 1;
  else if (newer) {
    var gap = dailyDayNumber(key) - dailyDayNumber(rec.lastKey);
    streak = gap === 1 ? streak + 1 : 1;
  }
  rec.history.push({ k: key, ms: Math.max(0, Math.round(ms || 0)), h: hints | 0 });
  if (rec.history.length > DAILY_HISTORY_CAP) rec.history = rec.history.slice(-DAILY_HISTORY_CAP);
  if (newer) {
    if (streak === 1) rec.runRewards = []; // new run
    rec.lastKey = key;
    rec.streak = streak;
    for (var i = 0; i < STREAK_REWARD_DAYS.length; i++) {
      var d = STREAK_REWARD_DAYS[i];
      if (streak >= d && rec.runRewards.indexOf(d) < 0) {
        rec.runRewards.push(d);
        rewards.push(d);
      }
    }
  }
  rec.best = Math.max(rec.best, rec.streak);
  return { rec: rec, changed: true, rewards: rewards };
}

/** Streak to show on `todayKey`: alive if the last clear was today or yesterday, else 0. */
function dailyStreakFor(rec, todayKey) {
  rec = normalizeDailyRecord(rec);
  if (!rec.lastKey) return 0;
  var gap = dailyDayNumber(todayKey) - dailyDayNumber(rec.lastKey);
  if (gap <= 1) return rec.streak;
  return 0;
}

/** Next reward threshold for a streak that would become `streak + 1` tomorrow (null when none left). */
function nextStreakReward(rec, todayKey) {
  rec = normalizeDailyRecord(rec);
  var cur = dailyStreakFor(rec, todayKey);
  var paid = cur > 0 ? rec.runRewards : [];
  for (var i = 0; i < STREAK_REWARD_DAYS.length; i++) {
    var d = STREAK_REWARD_DAYS[i];
    if (d > cur && paid.indexOf(d) < 0) return { days: d, left: d - cur };
  }
  return null;
}

function formatDuration(ms) {
  var s = Math.max(0, Math.floor((ms || 0) / 1000));
  var m = Math.floor(s / 60);
  s = s % 60;
  if (m >= 60) return Math.floor(m / 60) + ':' + pad2(m % 60) + ':' + pad2(s);
  return m + ':' + pad2(s);
}

/** '2分13秒' for share copy. */
function formatDurationCn(ms) {
  var s = Math.max(0, Math.floor((ms || 0) / 1000));
  var m = Math.floor(s / 60);
  s = s % 60;
  if (m >= 60) return Math.floor(m / 60) + '小时' + (m % 60) + '分';
  return m ? (m + '分' + s + '秒') : (s + '秒');
}

/** 「今天」= 北京时间日历日 YYYYMMDD（经 server-time 校准后的同一口径）。 */
function todayKey() {
  return dailyKey();
}

/** 旧版本按设备本地时间存的 'Y-M-D'（未补零）；升级当天视为同一天，避免重复补发。 */
function legacyLocalDayKey() {
  var d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

function isSameDayKey(stored, today) {
  if (stored === today) return true;
  return typeof stored === 'string' && stored.indexOf('-') > 0 && stored === legacyLocalDayKey();
}

module.exports = {
  setClock: setClock,
  dailyKey: dailyKey,
  dailyKeyParts: dailyKeyParts,
  dailyKeyShift: dailyKeyShift,
  dailyLabel: dailyLabel,
  dailyConfig: dailyConfig,
  generateDaily: generateDaily,
  emptyDailyRecord: emptyDailyRecord,
  normalizeDailyRecord: normalizeDailyRecord,
  dailyHistoryEntry: dailyHistoryEntry,
  applyDailyCompletion: applyDailyCompletion,
  dailyStreakFor: dailyStreakFor,
  nextStreakReward: nextStreakReward,
  STREAK_REWARD_DAYS: STREAK_REWARD_DAYS,
  STREAK_REWARD_HINTS: STREAK_REWARD_HINTS,
  formatDuration: formatDuration,
  formatDurationCn: formatDurationCn,
  DAILY_HISTORY_CAP: DAILY_HISTORY_CAP,
  isSameDayKey: isSameDayKey,
  todayKey: todayKey
};
