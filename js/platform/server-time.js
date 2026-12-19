/**
 * Server-anchored Beijing calendar day for hint top-up / daily challenge / wallet day.
 *
 * Why: Date.now() follows the phone clock. Changing the device date to "tomorrow"
 * used to re-grant the daily free hint and roll the daily challenge. We have no
 * custom backend, so we sync once (and on show) via a trusted HTTPS response
 * Date header (RFC 7231), cache the offset, and derive YYYYMMDD from that.
 *
 * Rules:
 *   - nowMs() uses last successful sync's offset, but NEVER reports a Beijing day
 *     past lastSyncedServerDay until a new sync confirms it (blocks forward skew).
 *   - Clock set back: claim/quota day stays at lastClaimServerDay (no re-grant).
 *   - Offline / sync fail: stay on last-known server day; claims that need a new
 *     day get a gentle toast instead of succeeding.
 *
 * Persist key animal_squares_server_time_v1:
 *   { v, offsetMs, lastSyncedServerMs, lastSyncedLocalMs, lastClaimServerDay, provisional }
 *
 * Production: add the sync host(s) to 公众平台 → request 合法域名
 * (devtools currently has urlCheck:false). No wx cloud / custom backend required.
 */
var daily = require('../core/daily.js');
var host = require('./host.js');
var storageGet = require('../store/storage.js').storageGet;
var storageSet = require('../store/storage.js').storageSet;
var STORAGE_KEY = require('../store/keys.js').SERVER_TIME_KEY;
// Prefer Tencent hosts (often already allowlisted). Fallbacks if one fails.
var SYNC_URLS = [
  'https://www.qq.com/',
  'https://developers.weixin.qq.com/',
  'https://www.baidu.com/'
];
var SYNC_TIMEOUT_MS = 8000;
var DAILY_TZ_OFFSET_MS = 8 * 3600 * 1000;

var state = {
  offsetMs: null,           // serverMs - localMs when last synced (null = never)
  lastSyncedServerMs: 0,
  lastSyncedLocalMs: 0,
  lastClaimServerDay: null, // YYYYMMDD max day a free top-up was granted
  provisional: true         // seeded from local before first real HTTPS sync
};
var syncing = false;
var listeners = [];
var installed = false;

function persist() {
  storageSet(STORAGE_KEY, {
    v: 1,
    offsetMs: state.offsetMs,
    lastSyncedServerMs: state.lastSyncedServerMs || 0,
    lastSyncedLocalMs: state.lastSyncedLocalMs || 0,
    lastClaimServerDay: state.lastClaimServerDay || null,
    provisional: !!state.provisional
  });
}

function load() {
  var raw = storageGet(STORAGE_KEY);
  if (!raw || typeof raw !== 'object') return;
  if (typeof raw.offsetMs === 'number') state.offsetMs = raw.offsetMs;
  if (typeof raw.lastSyncedServerMs === 'number') state.lastSyncedServerMs = raw.lastSyncedServerMs;
  if (typeof raw.lastSyncedLocalMs === 'number') state.lastSyncedLocalMs = raw.lastSyncedLocalMs;
  if (typeof raw.lastClaimServerDay === 'string' && /^\d{8}$/.test(raw.lastClaimServerDay)) {
    state.lastClaimServerDay = raw.lastClaimServerDay;
  }
  state.provisional = raw.provisional !== false && !(raw.lastSyncedServerMs && raw.provisional === false);
  if (raw.provisional === false) state.provisional = false;
}

function endOfBeijingDayMs(dayKey) {
  var p = daily.dailyKeyParts(dayKey);
  // Beijing midnight of that day in UTC ms, then +1 day - 1 ms
  return Date.UTC(p.y, p.m - 1, p.d) - DAILY_TZ_OFFSET_MS + 86400000 - 1;
}

function hasRealSync() {
  return !state.provisional && state.lastSyncedServerMs > 0 && state.offsetMs != null;
}

/** Corrected "now", clamped so the Beijing day never advances past last sync without a new sync. */
function nowMs() {
  if (state.lastSyncedServerMs > 0) {
    var syncedDay = daily.dailyKey(state.lastSyncedServerMs);
    var candidate;
    if (state.offsetMs != null && !state.provisional) {
      candidate = Date.now() + state.offsetMs;
    } else {
      var elapsed = Date.now() - (state.lastSyncedLocalMs || Date.now());
      if (elapsed < 0) elapsed = 0;
      candidate = state.lastSyncedServerMs + elapsed;
    }
    var candDay = daily.dailyKey(candidate);
    if (candDay > syncedDay) return endOfBeijingDayMs(syncedDay);
    return candidate;
  }
  return Date.now();
}

function todayKey() {
  return daily.dailyKey(nowMs());
}

/**
 * Day key for grants / wallet rollover / daily challenge "today".
 * Returns { ok, day, reason, toast }.
 * ok=false → caller must not treat a newer day as unlocked (show toast for claims).
 */
function dayForGrant() {
  var day = todayKey();
  if (!host.capabilities.externalClock) {
    if (state.lastClaimServerDay && day < state.lastClaimServerDay) {
      return { ok: true, day: state.lastClaimServerDay, reason: 'clock_back', toast: '' };
    }
    return { ok: true, day: day, reason: null, toast: '' };
  }
  if (state.lastClaimServerDay && day < state.lastClaimServerDay) {
    // Clock set back: keep quota on the later claim day (already claimed).
    return { ok: true, day: state.lastClaimServerDay, reason: 'clock_back', toast: '' };
  }
  if (!state.lastSyncedServerMs) {
    return {
      ok: false, day: day, reason: 'nosync',
      toast: '需要联网校准时间后再领取'
    };
  }
  var syncedDay = daily.dailyKey(state.lastSyncedServerMs);
  if (day > syncedDay) {
    return {
      ok: false, day: syncedDay, reason: 'stale',
      toast: '需要联网校准时间后再领取'
    };
  }
  // New calendar day vs last claim requires a real (non-provisional) sync on that day.
  if (state.lastClaimServerDay && day > state.lastClaimServerDay && state.provisional) {
    return {
      ok: false, day: state.lastClaimServerDay, reason: 'provisional',
      toast: '需要联网校准时间后再领取'
    };
  }
  if (state.lastClaimServerDay && day > state.lastClaimServerDay && !hasRealSync()) {
    return {
      ok: false, day: state.lastClaimServerDay, reason: 'stale',
      toast: '需要联网校准时间后再领取'
    };
  }
  return { ok: true, day: day, reason: null, toast: '' };
}

/** Wallet / ads "today": never ahead of last sync; clock-back stays on last claim floor for refill identity. */
function todayKeyForRollover() {
  var g = dayForGrant();
  // For rollover display we still want the clamped todayKey even when grant is blocked;
  // use g.day which is already clamped / floored appropriately.
  if (g.reason === 'nosync') return todayKey();
  return g.day || todayKey();
}

function markClaimDay(day) {
  if (!day || !/^\d{8}$/.test(day)) return;
  if (!state.lastClaimServerDay || day > state.lastClaimServerDay) {
    state.lastClaimServerDay = day;
    persist();
  }
}

function applySync(serverMs, localMs) {
  if (!(serverMs > 0)) return false;
  localMs = localMs || Date.now();
  state.offsetMs = serverMs - localMs;
  state.lastSyncedServerMs = serverMs;
  state.lastSyncedLocalMs = localMs;
  state.provisional = false;
  persist();
  return true;
}

function parseDateHeader(header) {
  if (!header || typeof header !== 'object') return 0;
  var raw = header.Date || header.date || header.DATE;
  if (!raw && typeof header.get === 'function') raw = header.get('Date') || header.get('date');
  if (!raw) return 0;
  var ms = Date.parse(String(raw));
  return ms > 0 ? ms : 0;
}

function requestOne(url, cb) {
  if (typeof wx === 'undefined' || !wx.request) {
    cb(new Error('no wx.request'));
    return;
  }
  var done = false;
  var timer = setTimeout(function () {
    if (done) return;
    done = true;
    cb(new Error('timeout'));
  }, SYNC_TIMEOUT_MS);
  try {
    wx.request({
      url: url,
      method: 'GET',
      // We only need the Date header; body is ignored.
      success: function (res) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        var ms = parseDateHeader(res && (res.header || res.headers));
        if (!ms) cb(new Error('no Date header'));
        else cb(null, ms);
      },
      fail: function (err) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        cb(err || new Error('request fail'));
      }
    });
  } catch (e) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    cb(e);
  }
}

function sync(cb) {
  if (typeof cb !== 'function') cb = function () {};
  if (!host.capabilities.externalClock) {
    applySync(Date.now(), Date.now());
    try { cb(null, todayKey()); } catch (eLocal) {}
    return;
  }
  if (syncing) {
    listeners.push(cb);
    return;
  }
  syncing = true;
  listeners.push(cb);
  var urls = SYNC_URLS.slice();
  var localAtStart = Date.now();

  function finish(err, serverMs) {
    syncing = false;
    var ok = false;
    if (!err && serverMs) ok = applySync(serverMs, localAtStart);
    var queue = listeners.splice(0, listeners.length);
    for (var i = 0; i < queue.length; i++) {
      try { queue[i](ok ? null : (err || new Error('sync failed')), ok ? todayKey() : null); } catch (eCb) {}
    }
  }

  function tryNext() {
    if (!urls.length) return finish(new Error('all sync urls failed'));
    var url = urls.shift();
    requestOne(url, function (err, ms) {
      if (err || !ms) tryNext();
      else finish(null, ms);
    });
  }
  tryNext();
}

/**
 * Seed a provisional anchor from local clock so first paint has a stable day.
 * Does not clear lastClaimServerDay. Skipped when a real sync already exists.
 */
function seedProvisionalFromLocal() {
  if (hasRealSync()) return;
  if (state.lastSyncedServerMs > 0 && !state.provisional) return;
  var local = Date.now();
  // Keep existing provisional anchor if any (so offline relaunch doesn't jump).
  if (!state.lastSyncedServerMs) {
    state.lastSyncedServerMs = local;
    state.lastSyncedLocalMs = local;
    state.offsetMs = 0;
    state.provisional = true;
    persist();
  }
}

function install() {
  if (installed) return;
  installed = true;
  load();
  seedProvisionalFromLocal();
  daily.setClock(nowMs);
  sync();
}

function _resetForTests() {
  state = {
    offsetMs: null,
    lastSyncedServerMs: 0,
    lastSyncedLocalMs: 0,
    lastClaimServerDay: null,
    provisional: true
  };
  syncing = false;
  listeners = [];
  installed = false;
  daily.setClock(null);
}

function _forceStateForTests(partial) {
  for (var k in partial) if (partial.hasOwnProperty(k)) state[k] = partial[k];
}

module.exports = {
  STORAGE_KEY: STORAGE_KEY,
  SYNC_URLS: SYNC_URLS,
  install: install,
  sync: sync,
  nowMs: nowMs,
  todayKey: todayKey,
  todayKeyForRollover: todayKeyForRollover,
  dayForGrant: dayForGrant,
  markClaimDay: markClaimDay,
  hasRealSync: hasRealSync,
  applySync: applySync,
  seedProvisionalFromLocal: seedProvisionalFromLocal,
  load: load,
  persist: persist,
  _resetForTests: _resetForTests,
  _forceStateForTests: _forceStateForTests,
  _parseDateHeader: parseDateHeader
};
