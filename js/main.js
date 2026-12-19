/**
 * Game composition root for 动物方格 WeChat mini-game: builds the shared context G,
 * installs store / platform / scene modules, then wires platform lifecycle hooks.
 *
 * Layout: js/core (pure rules) · js/store (saves) · js/platform (wx, ads, audio, font)
 *         js/ui (Render + shared widgets) · js/scenes (per-scene logic + views).
 */

var store = require('./store/index.js');
var audio = require('./platform/audio.js');
var host = require('./platform/host.js');
var i18n = require('./platform/i18n.js');
var fontMod = require('./platform/font.js');
var ads = require('./platform/ads.js');
var serverTime = require('./platform/server-time.js');
var meta = require('./core/meta.js');
var Render = require('./ui/index.js').Render;

// Install order matters: profile + state first (their objects are aliased by later modules).
var INSTALLERS = [
  require('./store/profile.js'),
  require('./scenes/state.js'),
  require('./scenes/manager.js'),
  require('./scenes/input.js'),
  require('./scenes/list-scroll.js'),
  require('./platform/user-info.js'),
  require('./scenes/collection.js'),
  require('./scenes/level.js'),
  require('./scenes/hints.js'),
  require('./store/board-progress.js'),
  require('./scenes/daily.js'),
  require('./platform/share.js'),
  require('./scenes/win.js'),
  require('./scenes/level-select.js'),
  require('./scenes/home.js'),
  require('./scenes/settings.js'),
  require('./platform/feedback.js'), // native 意见反馈 button over the settings row
  require('./platform/game-club.js'), // native 游戏圈 button on the welcome icon row
  require('./scenes/poly.js'), // 异形拼块 sample mode (after win.js so it can wrap checkWin)
  require('./scenes/nav.js'), // corner home/back routing (needs every scene's leave fn)
  require('./platform/evaluate.js'),
  require('./scenes/guide.js'),
  require('./scenes/meta-extension.js')
];

function createGame(canvas, ctx, sys) {
  var G = { canvas: canvas, ctx: ctx, sys: sys, hitHandlers: {} };
  fontMod.load();
  // Anchor Beijing calendar day to HTTPS Date before wallet / daily / top-up read "today".
  try { serverTime.install(); } catch (eClock) {}
  var render = new Render(canvas, ctx);
  G.render = render;
  G.serverTime = serverTime;
  INSTALLERS.forEach(function (install) { install(G); });
  var bindInput = G.bindInput, clearPress = G.clearPress, collection = G.collection,
      collectionGrew = G.collectionGrew, collectionIntro = G.collectionIntro,
      dailyCache = G.dailyCache, destroyUserInfoBtn = G.destroyUserInfoBtn,
      flushBankSoon = G.flushBankSoon, handleDailyShareEntry = G.handleDailyShareEntry, log = G.log,
      mascot = G.mascot, pauseDailyClock = G.pauseDailyClock,
      promptUserInfoOnEnter = G.promptUserInfoOnEnter, readLaunchQuery = G.readLaunchQuery,
      reportError = G.reportError, resize = G.resize, resumeDailyClock = G.resumeDailyClock,
      saveBoardProgress = G.saveBoardProgress, setupPrivacy = G.setupPrivacy,
      setupShare = G.setupShare, startLoop = G.startLoop, state = G.state, wallet = G.wallet;

  resize();
  bindInput();
  if (typeof wx !== 'undefined' && typeof wx.onError === 'function') {
    try {
      wx.onError(function (res) {
        reportError('wx.onError', { message: (res && (res.message || res.errMsg)) || String(res) });
      });
    } catch (eOnErr) {}
  }
  ads.init({
    onBegin: function () {
      audio.suspendForAd();
      state.drag = null;
      clearPress();
    },
    onEnd: function () {
      state.drag = null;
      clearPress();
      audio.resumeAfterAd();
      G.lastTs = 0; // 避免广告期间累计的 dt 造成动画跳帧
    }
  });
  setupPrivacy();
  promptUserInfoOnEnter();
  setupShare();
  // Banked streak hints (if any) arrive when there is room; one-time 图鉴 intro for existing players
  try {
    if (!flushBankSoon()) {
      if (collectionIntro) {
        render.showToast('动物图鉴开放啦：已结识 ' + meta.unlockedCount(wallet.cleared || 0, collection.order.length) + ' 位小伙伴', true, 2600);
      } else if (collectionGrew) {
        render.showToast('动物图鉴新增 ' + collection.added + ' 位小伙伴，继续闯关去结识它们吧', true, 2800);
      }
    }
  } catch (eMeta) { log('meta init', eMeta); }
  // Cold start: relay puzzle card takes priority, otherwise check daily share card.
  try {
    var handledRelay = (typeof G.checkRelayLaunch === 'function') && G.checkRelayLaunch();
    if (!handledRelay) handleDailyShareEntry(readLaunchQuery());
  } catch (eLaunch) { log('launch share query', eLaunch); }
  if (typeof wx !== 'undefined' && wx.onWindowResize) {
    wx.onWindowResize(function () {
      resize();
      destroyUserInfoBtn();
      G.lastAuthBtnRect = null;
      if (G.destroyFeedbackBtn) G.destroyFeedbackBtn(); // recreated at the new rect next frame
      if (G.destroyGameClubBtn) G.destroyGameClubBtn();
    });
  }
  if (typeof wx !== 'undefined' && wx.onHide) {
    wx.onHide(function () {
      if (state.isRelayMode && typeof G.pauseRelayClock === 'function') G.pauseRelayClock();
      if ((state.screen === 'play' || state.screen === 'win') && !state.solved) {
        if (state.mode === 'daily') pauseDailyClock();
        saveBoardProgress();
      }
    });
  }
  if (typeof wx !== 'undefined' && wx.onShow) {
    wx.onShow(function (res) {
      if (state.isRelayMode && !state.modal && typeof G.resumeRelayClock === 'function') G.resumeRelayClock();
      if (state.screen === 'play' && state.mode === 'daily' && !state.solved && !state.modal) resumeDailyClock();
      dailyCache.key = null; // date may have changed while hidden
      // Re-sync server clock, then refresh wallet day (idempotent; will not advance without sync).
      try {
        serverTime.sync(function () {
          try {
            store.refreshWalletDay(wallet);
            if (state.screen === 'welcome') flushBankSoon();
          } catch (eDay) { log('wallet day refresh', eDay); }
        });
      } catch (eSync) {
        try {
          store.refreshWalletDay(wallet);
          if (state.screen === 'welcome') flushBankSoon();
        } catch (eDay2) { log('wallet day refresh', eDay2); }
      }
      // Hot start / re-entry from a share card (deduped vs cold-start launch query).
      try {
        var q = res && res.query;
        if (!q && typeof wx.getEnterOptionsSync === 'function') {
          try {
            var eo = wx.getEnterOptionsSync();
            if (eo) q = eo.query;
          } catch (eEo) {}
        }
        handleDailyShareEntry(q);
      } catch (eShowQ) { log('onShow share query', eShowQ); }
    });
  }

  host.bindLifecycle({
    onPause: function () {
      if (G.pauseLoop) G.pauseLoop();
      audio.suspendForHost();
      state.drag = null;
      state.polyTap = null;
      clearPress();
      if (state.isRelayMode && typeof G.pauseRelayClock === 'function') G.pauseRelayClock();
      if ((state.screen === 'play' || state.screen === 'win') && !state.solved) {
        if (state.mode === 'daily') pauseDailyClock();
        saveBoardProgress();
      }
      host.flushCloudSave();
    },
    onResume: function () {
      if (G.resumeLoop) G.resumeLoop();
      audio.resumeAfterHost();
      if (state.isRelayMode && !state.modal && typeof G.resumeRelayClock === 'function') G.resumeRelayClock();
      if (state.screen === 'play' && state.mode === 'daily' && !state.solved && !state.modal) resumeDailyClock();
    },
    onAudioChange: function (enabled) {
      audio.setHostMuted(!enabled);
    },
    onResize: function () {
      resize();
    }
  });
  i18n.onChange(function (lang) {
    try {
      if (typeof document !== 'undefined') {
        document.title = lang === 'en' ? 'Animal Squares · Cozy Logic Puzzle' : '动物方格 · Animal Squares';
      }
    } catch (eTitle) {}
  });

  return {
    start: startLoop,
    resize: resize,
    wallet: wallet,
    state: state,
    mascot: mascot,
    render: render
  };
}

module.exports = { createGame: createGame };
