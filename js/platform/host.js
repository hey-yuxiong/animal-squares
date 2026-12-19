/**
 * Unified Host Adapter (WeChat Mini Game / YouTube Playables / Generic Web H5).
 *
 * Keeps WeChat Mini Game 100% untouched while enabling:
 *  - YouTube Playables SDK v1 (lifecycle, cloud save, audio sync, interstitial ads, language, score)
 *  - Standalone English/Chinese Web H5 (responsive resize, visibility pause, localStorage)
 */

var dbg = require('./debug.js');

function getGlobal() {
  if (typeof window !== 'undefined') return window;
  if (typeof globalThis !== 'undefined') return globalThis;
  if (typeof global !== 'undefined') return global;
  return {};
}

function getYtGame() {
  var g = getGlobal();
  return (g && g.ytgame && typeof g.ytgame === 'object') ? g.ytgame : null;
}

function detectHostName() {
  var g = getGlobal();
  if (g.__HOST_TARGET__ === 'youtube' || getYtGame()) return 'youtube';
  if (typeof wx !== 'undefined' && wx) return 'wechat';
  return 'web';
}

var HOST_NAME = detectHostName();

var CAPABILITIES_MAP = {
  wechat: {
    cloudSave: false,
    externalClock: true,
    gameClub: true,
    userInfoAuth: true,
    feedbackBtn: true,
    friendRank: true,
    relay: true,
    share: true,
    addToMiniProgram: true,
    homeBanner: true,
    langToggle: false
  },
  youtube: {
    cloudSave: true,
    externalClock: false,
    gameClub: false,
    userInfoAuth: false,
    feedbackBtn: false,
    friendRank: false,
    relay: false,
    share: false,
    addToMiniProgram: false,
    homeBanner: false,
    langToggle: true
  },
  web: {
    cloudSave: false,
    externalClock: false,
    gameClub: false,
    userInfoAuth: false,
    feedbackBtn: false,
    friendRank: false,
    relay: false,
    share: false,
    addToMiniProgram: false,
    homeBanner: false,
    langToggle: true
  }
};

function getCapabilities() {
  return CAPABILITIES_MAP[HOST_NAME] || CAPABILITIES_MAP.web;
}

/* ---------------- YouTube Cloud Save Bridge (Sync Memory Cache + Debounced Flush) ---------------- */
var cloudStore = {};
var cloudHydrated = false;
var cloudDirty = false;
var cloudSaveTimer = null;
var CLOUD_SAVE_DEBOUNCE_MS = 800;

function flushCloudSave() {
  if (!cloudDirty) return;
  if (cloudSaveTimer) {
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
  }
  var yt = getYtGame();
  if (!yt || !yt.game || typeof yt.game.saveData !== 'function') {
    cloudDirty = false;
    return;
  }
  cloudDirty = false;
  try {
    var payload = JSON.stringify(cloudStore);
    if (payload.length > 2900000) {
      dbg.warn('[Host:YT] saveData skipped: payload exceeds 2.9 MB safety cap', payload.length);
      return;
    }
    if (payload.length > 500000) {
      dbg.warn('[Host:YT] saveData payload approaching 500 KiB recommendation', payload.length);
    }
    var p = yt.game.saveData(payload);
    if (p && typeof p.catch === 'function') {
      p.catch(function (err) {
        dbg.warn('[Host:YT] saveData failed', err && err.message);
      });
    }
  } catch (e) {
    dbg.warn('[Host:YT] saveData throw', e && e.message);
  }
}

function scheduleCloudSave() {
  cloudDirty = true;
  if (cloudSaveTimer) return;
  cloudSaveTimer = setTimeout(function () {
    cloudSaveTimer = null;
    flushCloudSave();
  }, CLOUD_SAVE_DEBOUNCE_MS);
}

function hydrateStorage(cb) {
  var doneCalled = false;
  function finish() {
    if (doneCalled) return;
    doneCalled = true;
    cloudHydrated = true;
    if (typeof cb === 'function') cb();
  }
  if (HOST_NAME !== 'youtube') {
    finish();
    return;
  }
  var yt = getYtGame();
  if (!yt || !yt.game || typeof yt.game.loadData !== 'function') {
    finish();
    return;
  }
  var timer = setTimeout(finish, 2500);
  try {
    var p = yt.game.loadData();
    if (p && typeof p.then === 'function') {
      p.then(function (data) {
        clearTimeout(timer);
        if (typeof data === 'string' && data.length > 0) {
          try {
            var parsed = JSON.parse(data);
            if (parsed && typeof parsed === 'object') cloudStore = parsed;
          } catch (eParse) {}
        } else if (data && typeof data === 'object') {
          cloudStore = data;
        }
        finish();
      }).catch(function () {
        clearTimeout(timer);
        finish();
      });
    } else {
      clearTimeout(timer);
      finish();
    }
  } catch (e) {
    clearTimeout(timer);
    finish();
  }
}

function usesCloudStorage() {
  return HOST_NAME === 'youtube' && !!getYtGame();
}

function cloudGet(key) {
  if (!Object.prototype.hasOwnProperty.call(cloudStore, key)) return null;
  var v = cloudStore[key];
  return v == null ? null : v;
}

function cloudSet(key, value) {
  cloudStore[key] = value;
  scheduleCloudSave();
}

function cloudRemove(key) {
  if (Object.prototype.hasOwnProperty.call(cloudStore, key)) {
    delete cloudStore[key];
    scheduleCloudSave();
  }
}

/* ---------------- YouTube Playables Lifecycle & Engagement ---------------- */
var firstFrameSent = false;
var gameReadySent = false;
var lastScoreSent = -1;

function firstFrameReady() {
  if (firstFrameSent) return;
  firstFrameSent = true;
  var yt = getYtGame();
  if (yt && yt.game && typeof yt.game.firstFrameReady === 'function') {
    try { yt.game.firstFrameReady(); } catch (e) {}
  }
}

function gameReady() {
  if (gameReadySent) return;
  gameReadySent = true;
  var yt = getYtGame();
  if (yt && yt.game && typeof yt.game.gameReady === 'function') {
    try { yt.game.gameReady(); } catch (e) {}
  }
}

function isAudioEnabled() {
  var yt = getYtGame();
  if (yt && yt.system && typeof yt.system.isAudioEnabled === 'function') {
    try { return yt.system.isAudioEnabled() !== false; } catch (e) {}
  }
  return true;
}

function sendScore(scoreValue) {
  var n = Math.max(0, Math.floor(Number(scoreValue) || 0));
  if (n <= 0 || n === lastScoreSent) return;
  var yt = getYtGame();
  if (yt && yt.engagement && typeof yt.engagement.sendScore === 'function') {
    lastScoreSent = n;
    try {
      var p = yt.engagement.sendScore({ value: n });
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) {}
  }
}

/**
 * Resolve host language strictly per platform rules:
 *  - YouTube Playables: MUST use ytgame.system.getLanguage(), NEVER navigator.language.
 *  - WeChat: 'zh'
 *  - Generic Web: URL ?lang= > saved preference > global __DEFAULT_LANG__ > 'zh'
 */
function resolveLanguage(cb) {
  var g = getGlobal();
  if (g.__FORCE_LANG__ === 'en' || g.__FORCE_LANG__ === 'zh') {
    if (typeof cb === 'function') cb(g.__FORCE_LANG__);
    return g.__FORCE_LANG__;
  }
  if (HOST_NAME === 'youtube') {
    var yt = getYtGame();
    if (yt && yt.system && typeof yt.system.getLanguage === 'function') {
      try {
        var res = yt.system.getLanguage();
        if (res && typeof res.then === 'function') {
          res.then(function (tag) {
            var lang = (typeof tag === 'string' && /^zh\b/i.test(tag)) ? 'zh' : 'en';
            if (typeof cb === 'function') cb(lang);
          }).catch(function () {
            if (typeof cb === 'function') cb('en');
          });
          return 'en';
        }
        if (typeof res === 'string') {
          var syncLang = /^zh\b/i.test(res) ? 'zh' : 'en';
          if (typeof cb === 'function') cb(syncLang);
          return syncLang;
        }
      } catch (e) {}
    }
    if (typeof cb === 'function') cb('en');
    return 'en';
  }
  if (HOST_NAME === 'wechat') {
    if (typeof cb === 'function') cb('zh');
    return 'zh';
  }
  // Generic Web H5
  var detected = null;
  try {
    if (typeof location !== 'undefined' && location.search) {
      var m = /[?&]lang=(en|zh)\b/i.exec(location.search);
      if (m) detected = m[1].toLowerCase();
    }
  } catch (eUrl) {}
  if (!detected) {
    try {
      if (typeof localStorage !== 'undefined') {
        var saved = localStorage.getItem('animal_squares_lang_v1');
        if (saved === 'en' || saved === 'zh') detected = saved;
      }
    } catch (eLs) {}
  }
  if (!detected && (g.__DEFAULT_LANG__ === 'en' || g.__DEFAULT_LANG__ === 'zh')) {
    detected = g.__DEFAULT_LANG__;
  }
  detected = detected || 'zh';
  if (typeof cb === 'function') cb(detected);
  return detected;
}

function showInterstitial(hooks) {
  hooks = hooks || {};
  var yt = getYtGame();
  if (!yt || !yt.ads || typeof yt.ads.requestInterstitialAd !== 'function') {
    return false;
  }
  if (typeof hooks.onBegin === 'function') {
    try { hooks.onBegin(); } catch (e0) {}
  }
  var finished = false;
  function done() {
    if (finished) return;
    finished = true;
    if (typeof hooks.onEnd === 'function') {
      try { hooks.onEnd(); } catch (e1) {}
    }
  }
  try {
    var p = yt.ads.requestInterstitialAd();
    if (p && typeof p.then === 'function') {
      p.then(done, done);
    } else {
      done();
    }
    return true;
  } catch (e) {
    done();
    return false;
  }
}

function hasInterstitialAd() {
  var yt = getYtGame();
  return !!(yt && yt.ads && typeof yt.ads.requestInterstitialAd === 'function');
}

function hasRewardedAd() {
  var yt = getYtGame();
  return !!(yt && yt.ads && typeof yt.ads.requestRewardedAd === 'function');
}

function showRewarded(rewardId, hooks) {
  hooks = hooks || {};
  var yt = getYtGame();
  if (!yt || !yt.ads || typeof yt.ads.requestRewardedAd !== 'function') {
    if (typeof hooks.onFail === 'function') {
      try { hooks.onFail('unsupported'); } catch (e0) {}
    }
    return false;
  }
  flushCloudSave();
  if (typeof hooks.onBegin === 'function') {
    try { hooks.onBegin(); } catch (e1) {}
  }
  var settled = false;
  function finish(ok, reason) {
    if (settled) return;
    settled = true;
    if (typeof hooks.onEnd === 'function') {
      try { hooks.onEnd(); } catch (e2) {}
    }
    if (ok) {
      if (typeof hooks.onReward === 'function') {
        try { hooks.onReward(); } catch (e3) {}
      }
    } else {
      if (typeof hooks.onFail === 'function') {
        try { hooks.onFail(reason || 'error'); } catch (e4) {}
      }
    }
  }
  var safeId = String(rewardId || 'default-reward').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64) || 'default-reward';
  try {
    var p = yt.ads.requestRewardedAd(safeId);
    if (p && typeof p.then === 'function') {
      p.then(function (res) {
        var earned = (res !== false) && !(res && typeof res === 'object' && res.rewardEarned === false);
        finish(earned, earned ? null : 'cancelled');
      }, function () {
        finish(false, 'error');
      });
    } else {
      var syncEarned = (p !== false) && !(p && typeof p === 'object' && p.rewardEarned === false);
      finish(syncEarned, syncEarned ? null : 'cancelled');
    }
    return true;
  } catch (e) {
    finish(false, 'error');
    return false;
  }
}

function bindLifecycle(handlers) {
  handlers = handlers || {};
  var yt = getYtGame();
  if (yt && yt.system) {
    if (typeof yt.system.onPause === 'function') {
      try {
        yt.system.onPause(function () {
          flushCloudSave();
          if (typeof handlers.onPause === 'function') handlers.onPause();
        });
      } catch (e) {}
    }
    if (typeof yt.system.onResume === 'function') {
      try {
        yt.system.onResume(function () {
          if (typeof handlers.onResume === 'function') handlers.onResume();
        });
      } catch (e) {}
    }
    if (typeof yt.system.onAudioEnabledChange === 'function') {
      try {
        yt.system.onAudioEnabledChange(function (enabled) {
          if (typeof handlers.onAudioChange === 'function') handlers.onAudioChange(!!enabled);
        });
      } catch (e) {}
    }
  }
  // YouTube Playables MUST rely exclusively on ytgame.system.onPause/onResume (never Page Visibility API).
  if (HOST_NAME === 'web' && typeof document !== 'undefined' && document.addEventListener) {
    try {
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
          flushCloudSave();
          if (typeof handlers.onPause === 'function') handlers.onPause();
        } else {
          if (typeof handlers.onResume === 'function') handlers.onResume();
        }
      });
    } catch (eVis) {}
  }
  if (HOST_NAME !== 'wechat' && typeof window !== 'undefined' && window.addEventListener) {
    try {
      window.addEventListener('resize', function () {
        if (typeof handlers.onResize === 'function') handlers.onResize();
      });
    } catch (eRes) {}
  }
}

function refreshHostForTests() {
  HOST_NAME = detectHostName();
  firstFrameSent = false;
  gameReadySent = false;
  lastScoreSent = -1;
  cloudStore = {};
  cloudHydrated = false;
  cloudDirty = false;
  if (cloudSaveTimer) {
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = null;
  }
}

module.exports = {
  get name() { return HOST_NAME; },
  get capabilities() { return getCapabilities(); },
  isWeChat: function () { return HOST_NAME === 'wechat'; },
  isYouTube: function () { return HOST_NAME === 'youtube'; },
  isWeb: function () { return HOST_NAME === 'web'; },
  hydrateStorage: hydrateStorage,
  usesCloudStorage: usesCloudStorage,
  cloudGet: cloudGet,
  cloudSet: cloudSet,
  cloudRemove: cloudRemove,
  flushCloudSave: flushCloudSave,
  firstFrameReady: firstFrameReady,
  gameReady: gameReady,
  isAudioEnabled: isAudioEnabled,
  sendScore: sendScore,
  resolveLanguage: resolveLanguage,
  showInterstitial: showInterstitial,
  hasInterstitialAd: hasInterstitialAd,
  showRewarded: showRewarded,
  hasRewardedAd: hasRewardedAd,
  bindLifecycle: bindLifecycle,
  _refreshForTests: refreshHostForTests
};
