/**
 * Daily share card + share-entry handling (wx share APIs, launch / show queries).
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */
var logic = require('../core/index.js');
// Default share card (500×400, 5:4). Packaged; copied from promo/share/转发图1.jpg.
var DEFAULT_SHARE_IMAGE = 'images/share/share-default.jpg';

module.exports = function install(G) {
  var log = G.log, mascotView = G.mascotView, render = G.render,
      saveBoardProgress = G.saveBoardProgress, startDaily = G.startDaily, state = G.state;

  /**
   * Shared share-card payload for button share and capsule「转发」.
   * result: dailyResult-like object → personal clear card; omit → friendly invite.
   * No share-for-reward — player-initiated only.
   */
  function buildDailySharePayload(result) {
    var today = logic.dailyKey();
    var key = (result && result.key) ? String(result.key) : today;
    if (!/^\d{8}$/.test(key)) key = today;
    var title;
    if (result && result.ms != null) {
      var when = (key === today) ? '今天' : (' ' + (result.label || logic.dailyLabel(key)) + ' ');
      title = '我用 ' + logic.formatDurationCn(result.ms) + ' 解开了' + when + '的动物方格挑战，你呢？';
      if ((result.streak | 0) >= 2 && key === today) {
        title = '已连续打卡 ' + result.streak + ' 天！' + title;
      }
    } else {
      title = '来玩动物方格！今日挑战等你来解～';
    }
    var payload = { title: title, query: 'from=daily&d=' + key };
    if (result && result.ms != null) {
      try {
        var img = render.makeDailyShareImage(result, mascotView());
        if (img) payload.imageUrl = img;
      } catch (e) { log('share image fail', e); }
    }
    // Invite share (or clear-card render failed) → fixed packaged 5:4 card, not a screenshot.
    if (!payload.imageUrl) payload.imageUrl = DEFAULT_SHARE_IMAGE;
    return payload;
  }

  /** Player-initiated share only (no share-for-reward, no forced share). */
  function shareDaily() {
    var r = state.dailyResult;
    if (!r) return;
    if (typeof wx === 'undefined' || typeof wx.shareAppMessage !== 'function') {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        var payload = buildDailySharePayload(r);
        navigator.share({
          title: payload.title,
          text: payload.title,
          url: (typeof location !== 'undefined' && location.href) ? location.href : undefined
        }).then(function () {
          if (render && render.showToast) render.showToast('分享成功！', true);
        }).catch(function () {});
        return;
      }
      if (render && render.showToast) render.showToast('截图或保存成绩卡片分享给好友吧～', true);
      return;
    }
    try { wx.shareAppMessage(buildDailySharePayload(r)); } catch (e2) { log('shareAppMessage fail', e2); }
  }

  /** Enable capsule「··· → 转发」and supply title/query (WeChat mini-game). */
  function setupShare() {
    if (typeof wx === 'undefined') return;
    try {
      if (typeof wx.showShareMenu === 'function') {
        try {
          wx.showShareMenu({ menus: ['shareAppMessage'] });
        } catch (eMenus) {
          try { wx.showShareMenu({}); } catch (eBare) { log('showShareMenu fail', eBare); }
        }
      }
    } catch (eShow) { log('showShareMenu fail', eShow); }
    if (typeof wx.onShareAppMessage !== 'function') return;
    try {
      wx.onShareAppMessage(function () {
        // Prefer personal clear card when the player just finished today's daily.
        if (state.dailyResult && state.dailyResult.ms != null) {
          return buildDailySharePayload(state.dailyResult);
        }
        return buildDailySharePayload(null);
      });
    } catch (eOn) { log('onShareAppMessage fail', eOn); }
  }

  /** Normalize launch/onShow query (object or "a=b&c=d" string) → plain map. */
  function normalizeQuery(raw) {
    if (!raw) return {};
    if (typeof raw === 'string') {
      var out = {};
      var s = raw.charAt(0) === '?' ? raw.slice(1) : raw;
      if (!s) return out;
      s.split('&').forEach(function (pair) {
        if (!pair) return;
        var i = pair.indexOf('=');
        var k = i < 0 ? pair : pair.slice(0, i);
        var v = i < 0 ? '' : pair.slice(i + 1);
        try { k = decodeURIComponent(k); } catch (e1) {}
        try { v = decodeURIComponent(v); } catch (e2) {}
        if (k) out[k] = v;
      });
      return out;
    }
    if (typeof raw === 'object') return raw;
    return {};
  }

  function isValidDailyKey(d) {
    if (!d || !/^\d{8}$/.test(String(d))) return false;
    var p = logic.dailyKeyParts(String(d));
    if (!p || p.m < 1 || p.m > 12 || p.d < 1 || p.d > 31) return false;
    // dailyKeyParts uses Date.UTC which normalizes overflow; reject rolled dates.
    var t = new Date(p.day * 86400000);
    return t.getUTCFullYear() === p.y && (t.getUTCMonth() + 1) === p.m && t.getUTCDate() === p.d;
  }

  var lastHandledShareFp = null;

  /**
   * Friend opened a share card with from=daily&d=YYYYMMDD.
   * Today → startDaily(); past/future → friendly toast, no old board.
   * Dedupes the same query within a session so cold-start + onShow don't double-jump.
   */
  function handleDailyShareEntry(rawQuery) {
    var q = normalizeQuery(rawQuery);
    if (String(q.from || '') !== 'daily') return false;
    var d = String(q.d || '');
    if (!isValidDailyKey(d)) return false;
    var fp = 'from=daily&d=' + d;
    if (lastHandledShareFp === fp) return false;
    lastHandledShareFp = fp;

    var today = logic.dailyKey();
    if (d === today) {
      // Don't yank the player if they're already on today's daily play/win.
      if (state.mode === 'daily' && state.dailyKey === today &&
          (state.screen === 'play' || state.screen === 'win')) {
        return true;
      }
      // Preserve in-progress main-line board before switching.
      if ((state.screen === 'play' || state.screen === 'win') && state.mode === 'main' && !state.solved) {
        saveBoardProgress();
      }
      startDaily();
      return true;
    }

    // Past (or unexpected future) share — don't open that day's board (streak semantics).
    var label = logic.dailyLabel(d);
    render.showToast('这是 ' + label + ' 的挑战，今日挑战在首页', true, 2800);
    return true;
  }

  function readLaunchQuery() {
    if (typeof wx !== 'undefined') {
      try {
        if (typeof wx.getLaunchOptionsSync === 'function') {
          var lo = wx.getLaunchOptionsSync();
          if (lo && lo.query) return lo.query;
        }
      } catch (e1) {}
      try {
        if (typeof wx.getEnterOptionsSync === 'function') {
          var eo = wx.getEnterOptionsSync();
          if (eo && eo.query) return eo.query;
        }
      } catch (e2) {}
      return null;
    }
    try {
      if (typeof window !== 'undefined' && window.location && window.location.search) {
        return window.location.search;
      }
    } catch (e3) {}
    return null;
  }

  G.handleDailyShareEntry = handleDailyShareEntry;
  G.readLaunchQuery = readLaunchQuery;
  G.setupShare = setupShare;
  G.shareDaily = shareDaily;
};
