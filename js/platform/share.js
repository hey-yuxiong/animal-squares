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
      render.showToast('请在微信中分享', true);
      return;
    }
    try { wx.shareAppMessage(buildDailySharePayload(r)); } catch (e2) { log('shareAppMessage fail', e2); }
  }

  function getTotalStarsSafe() {
    var total = 0;
    try {
      var starsObj = G.stars || (state && state.stars);
      if (starsObj && typeof starsObj === 'object') {
        var keys = Object.keys(starsObj);
        for (var i = 0; i < keys.length; i++) {
          var v = starsObj[keys[i]];
          if (typeof v === 'number' && v > 0) total += v;
          else if (v && typeof v === 'object' && typeof v.stars === 'number' && v.stars > 0) total += v.stars;
        }
      }
    } catch (eStars) {}
    return total;
  }

  /** Passive menu「转发给朋友」payload: daily clear card > star progress > default invite. */
  function buildPassiveSharePayload() {
    if (state.dailyResult && state.dailyResult.ms != null) {
      return buildDailySharePayload(state.dailyResult);
    }
    var curStars = getTotalStarsSafe();
    if (curStars > 0) {
      return {
        title: '快来和我比拼！我已经在动物方格收集了 ' + curStars + ' 颗星⭐',
        imageUrl: DEFAULT_SHARE_IMAGE,
        query: 'from=menu&stars=' + curStars
      };
    }
    return buildDailySharePayload(null);
  }

  /** Passive menu「分享到朋友圈」payload (WeChat mini-game timeline). */
  function buildTimelineSharePayload() {
    if (state.dailyResult && state.dailyResult.ms != null) {
      var r = state.dailyResult;
      var today = logic.dailyKey();
      var key = (r.key && /^\d{8}$/.test(String(r.key))) ? String(r.key) : today;
      var when = (key === today) ? '今天' : (' ' + (r.label || logic.dailyLabel(key)) + ' ');
      var t = '我用 ' + logic.formatDurationCn(r.ms) + ' 解开了' + when + '的动物方格挑战，你敢来试吗？';
      if ((r.streak | 0) >= 2 && key === today) {
        t = '已连续打卡 ' + r.streak + ' 天！' + t;
      }
      return {
        title: t,
        imageUrl: DEFAULT_SHARE_IMAGE,
        query: 'from=daily&d=' + key
      };
    }
    var curStars = getTotalStarsSafe();
    if (curStars > 0) {
      return {
        title: '我在动物方格已收集 ' + curStars + ' 颗星⭐，超治愈的方格解谜小游戏！',
        imageUrl: DEFAULT_SHARE_IMAGE,
        query: 'from=timeline&stars=' + curStars
      };
    }
    return {
      title: '超治愈的动物方格解谜！按数字拖拽划定领地，帮小动物温暖安家 🐾',
      imageUrl: DEFAULT_SHARE_IMAGE,
      query: 'from=timeline'
    };
  }

  /** Enable capsule「··· → 转发 / 分享到朋友圈」and supply unified title/query (WeChat mini-game). */
  function setupShare() {
    if (typeof wx === 'undefined') return;
    try {
      if (typeof wx.showShareMenu === 'function') {
        try {
          wx.showShareMenu({ withShareTicket: false, menus: ['shareAppMessage', 'shareTimeline'] });
        } catch (eBoth) {
          try {
            wx.showShareMenu({ menus: ['shareAppMessage'] });
          } catch (eMenus) {
            try { wx.showShareMenu({}); } catch (eBare) { log('showShareMenu fail', eBare); }
          }
        }
      }
    } catch (eShow) { log('showShareMenu fail', eShow); }
    if (typeof wx.onShareAppMessage === 'function') {
      try {
        wx.onShareAppMessage(function () {
          return buildPassiveSharePayload();
        });
      } catch (eOn) { log('onShareAppMessage fail', eOn); }
    }
    if (typeof wx.onShareTimeline === 'function') {
      try {
        wx.onShareTimeline(function () {
          return buildTimelineSharePayload();
        });
      } catch (eTl) { log('onShareTimeline fail', eTl); }
    }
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
    if (typeof wx === 'undefined') return null;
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

  G.handleDailyShareEntry = handleDailyShareEntry;
  G.readLaunchQuery = readLaunchQuery;
  G.setupShare = setupShare;
  G.shareDaily = shareDaily;
};
