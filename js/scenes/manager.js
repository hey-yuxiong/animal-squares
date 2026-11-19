/**
 * Scene manager: resize, screen transitions, modals, press feedback, per-frame
 * update + draw dispatch, error reporting and the main loop.
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */
var dbg = require('../platform/debug.js');
var logic = require('../core/index.js');
var audio = require('../platform/audio.js');
var meta = require('../core/meta.js');
var ads = require('../platform/ads.js');

module.exports = function install(G) {
  var canvas = G.canvas, collection = G.collection, ctx = G.ctx, render = G.render,
      starsRec = G.starsRec, state = G.state, sys = G.sys, wallet = G.wallet;

  G.lastTs = 0;
  var running = true;
  var TRANS_MS = 240;
  /** Soft press: ease to this scale (uniform — not fusion squash). */
  var PRESS_DOWN = 0.92;
  var PRESS_OVERSHOOT = 1.03;
  var PRESS_DOWN_MS = 0.11;
  var PRESS_BOUNCE_MS = 0.22;

  function refreshSys() {
    if (typeof wx === 'undefined' && typeof window !== 'undefined' && typeof document !== 'undefined' && typeof document.getElementById === 'function') {
      var container = document.getElementById('game-container');
      var rawW = (container && container.clientWidth) || window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 0;
      var rawH = (container && container.clientHeight) || window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
      if (rawW > 0 && rawH > 0) {
        sys.windowWidth = Math.floor(rawW);
        sys.windowHeight = Math.floor(rawH);
        sys.pixelRatio = window.devicePixelRatio || sys.pixelRatio || 2;
        sys.statusBarHeight = 48;
        var hostMenu = null;
        try {
          var hwx = window.__hostWx;
          if (hwx && typeof hwx.getMenuButtonBoundingClientRect === 'function') {
            hostMenu = hwx.getMenuButtonBoundingClientRect();
          }
        } catch (eMenu) {}
        var capBot = (hostMenu && hostMenu.bottom > 0) ? Math.max(92, hostMenu.bottom) : 92;
        sys.menuButton = {
          top: (hostMenu && hostMenu.top > 0) ? hostMenu.top : 54,
          bottom: capBot,
          left: (hostMenu && hostMenu.left > 0) ? hostMenu.left : (Math.floor(rawW) - 98),
          right: Math.floor(rawW) - 10,
          width: 88,
          height: 32
        };
      }
      return;
    }
    if (typeof wx === 'undefined') return;
    try {
      var info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      if (info) {
        sys.windowWidth = info.windowWidth;
        sys.windowHeight = info.windowHeight;
        sys.pixelRatio = info.pixelRatio || sys.pixelRatio;
        if (info.statusBarHeight != null) sys.statusBarHeight = info.statusBarHeight;
        if (info.safeArea) sys.safeArea = info.safeArea;
      }
    } catch (e) {}
    try {
      if (wx.getMenuButtonBoundingClientRect) {
        sys.menuButton = wx.getMenuButtonBoundingClientRect();
      }
    } catch (e2) {}
  }

  function resize() {
    refreshSys();
    var info = sys || {};
    var w = info.windowWidth || (canvas && canvas.clientWidth) || 375;
    var h = info.windowHeight || (canvas && canvas.clientHeight) || 667;
    if (w <= 0) w = 375;
    if (h <= 0) h = 667;
    var dpr = info.pixelRatio || (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    if (canvas.style) {
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render.resize(w, h, dpr, sys);
  }

  /* ---- Transitions ---- */
  function beginTransition(opts) {
    // opts: { kind: 'fade'|'sheet', apply: fn, after?: fn, openSheet?: bool }
    if (state.transition) {
      // finish previous immediately
      if (state.transition.apply) state.transition.apply();
      state.transition = null;
    }
    state.transition = {
      kind: opts.kind || 'fade',
      t: 0,
      duration: (opts.duration || TRANS_MS) / 1000,
      progress: 0,
      midDone: false,
      apply: opts.apply || null,
      after: opts.after || null,
      opening: !!opts.opening
    };
  }

  function setScreen(next, viaTransition) {
    if (!viaTransition) {
      state.screen = next;
      return;
    }
    beginTransition({
      kind: 'fade',
      apply: function () {
        state.screen = next;
        state.modal = null;
      }
    });
  }

  function openModal(name) {
    state.modal = name;
    beginTransition({
      kind: 'sheet',
      opening: true,
      apply: null,
      duration: 220
    });
  }

  function closeModal() {
    if (!state.modal) return;
    beginTransition({
      kind: 'sheet',
      opening: false,
      apply: null,
      duration: 200
    });
  }

  function updatePress(dt) {
    if (!state.pressPhase) return;
    state.pressT += dt;
    if (state.pressPhase === 'down') {
      // Ease-out cubic 1 → PRESS_DOWN
      var u = Math.min(1, state.pressT / PRESS_DOWN_MS);
      var e = 1 - Math.pow(1 - u, 3);
      var s = 1 + (PRESS_DOWN - 1) * e;
      render.setPress(state.pressId, s);
    } else if (state.pressPhase === 'bounce') {
      // Soft rise to slight overshoot, then ease back to 1
      var u = Math.min(1, state.pressT / PRESS_BOUNCE_MS);
      var s;
      var from = (render.pressScale != null) ? render.pressScale : PRESS_DOWN;
      if (from > PRESS_OVERSHOOT) from = PRESS_DOWN;
      if (u < 0.4) {
        var t = u / 0.4;
        var e = 1 - Math.pow(1 - t, 2);
        s = from + (PRESS_OVERSHOOT - from) * e;
      } else {
        var t2 = (u - 0.4) / 0.6;
        var e2 = 1 - Math.pow(1 - t2, 3);
        s = PRESS_OVERSHOOT + (1 - PRESS_OVERSHOOT) * e2;
      }
      render.setPress(state.pressId, s);
    }
  }

  function updateTransition(dt) {
    var tr = state.transition;
    if (!tr) {
      render.setTransition(null);
      return;
    }
    tr.t += dt;
    var p = Math.min(1, tr.t / tr.duration);
    tr.progress = p;
    if (tr.kind === 'fade') {
      if (!tr.midDone && p >= 0.5) {
        tr.midDone = true;
        if (tr.apply) { tr.apply(); tr.apply = null; }
      }
      var alpha = (p < 0.5) ? (p / 0.5) : (1 - (p - 0.5) / 0.5);
      render.setTransition({ kind: 'fade', progress: p, alpha: alpha });
    } else {
      // sheet open: progress 0→1; close: 1→0 visually via (1-p)
      var sp = tr.opening ? p : (1 - p);
      render.setTransition({ kind: 'sheet', progress: sp, alpha: 0 });
    }
    if (p >= 1) {
      if (tr.apply) tr.apply();
      if (tr.kind === 'sheet' && !tr.opening && state.modal) state.modal = null;
      // Clear this transition before `after` so unlock / next fades can start cleanly.
      var afterFn = tr.after;
      tr.after = null;
      if (state.transition === tr) {
        state.transition = null;
        render.setTransition(null);
      }
      // after may open unlock sheet or start a new fade (unlock → 图鉴).
      if (afterFn) afterFn();
    }
  }

  function draw() {
    var veil = state.transition && state.transition.kind === 'fade' ? state.transition : null;
    // When fading, still draw current (post-mid) screen; veil on top
    // Hold the scene pill while a card covers the board so it is actually seen afterwards
    if (state.modal && render.scenePill) render.scenePill.born = Date.now();
    // Corner home/back icon for the current screen (single source: scenes/nav.js)
    render.nav = G.navButtonFor ? G.navButtonFor(state.screen === 'win' ? 'play' : state.screen) : null;
    if (state.screen === 'welcome') {
      var colUnlocked = meta.unlockedCount(wallet.cleared || 0, collection.order.length);
      render.collectionUi = { dot: collection.viewed < colUnlocked };
      render.levelsUi = { show: G.progressIndex() >= 1, stars: logic.totalStars(starsRec) };
      render.drawWelcome(wallet, G.rewardUi(), G.dailyInfo());
    } else if (state.screen === 'collection') {
      if (G.userInfoButton) G.destroyUserInfoBtn();
      var cdv = G.collectionData();
      cdv.scroll = state.coll ? state.coll.y : 0;
      cdv.wallet = wallet;
      render.drawCollection(cdv);
    } else if (state.screen === 'chapters') {
      if (G.userInfoButton) G.destroyUserInfoBtn();
      var chd = G.chaptersData();
      chd.scroll = state.coll ? state.coll.y : 0;
      chd.wallet = wallet;
      render.drawChapterMap(chd);
    } else if (state.screen === 'levels') {
      if (G.userInfoButton) G.destroyUserInfoBtn();
      var lvd = G.levelsData();
      lvd.scroll = state.coll ? state.coll.y : 0;
      lvd.wallet = wallet;
      render.drawLevelSelect(lvd);
    } else {
      if (G.userInfoButton) G.destroyUserInfoBtn();
      if (state.screen === 'finale') {
        render.drawFinale(wallet.cleared || 0, {
          newFriend: !!(state.unlockAfterContinue || G.pendingNewAnimals().length),
          stars: state.winMeta && state.winMeta.stars != null ? state.winMeta.stars : null,
          starsAt: state.winMeta ? state.winMeta.at : 0,
          task: state.winMeta ? state.winMeta.task : null
        });
      } else if (state.screen === 'play' || state.screen === 'win') {
        if (state.mode === 'daily') {
          state.dailyClockMs = G.dailyElapsed();
          // flame in the daily tag: streak that is alive today (before or after today's clear)
          state.dailyStreak = logic.dailyStreakFor(G.dailyRec, state.dailyKey || logic.dailyKey());
        }
        render.drawPlay(state, wallet);
        if (state.screen === 'win') {
          if (state.mode === 'daily') render.drawDailyWinOverlay(state.dailyResult);
          else render.drawWinOverlay(state.winMeta, wallet);
        }
      }
    }
    if (state.screen === 'welcome') G.syncMascotAuthButton(false);
    if (state.modal === 'hint') render.drawHintSheet(state.hintSheetMode, wallet, G.rewardUi());
    else if (state.modal === 'nudge') render.drawNudgeSheet();
    else if (state.modal === 'settings') render.drawSettings(audio.getSettings());
    else if (state.modal === 'privacy') render.drawPrivacySheet();
    else if (state.modal === 'daily') render.drawDailyResultSheet(state.dailyResult);
    else if (state.modal === 'dailyintro' && state.dailyIntroKind) {
      var dcfg = logic.dailyConfig(state.dailyKey || logic.dailyKey());
      render.drawDailyIntroSheet({
        kind: state.dailyIntroKind,
        label: logic.dailyLabel(state.dailyKey || logic.dailyKey()),
        size: dcfg.cols + '×' + dcfg.rows,
        diff: dcfg.diff,
        msText: state.dailyAccMs ? logic.formatDuration(state.dailyAccMs) : null
      });
    }
    else if (state.modal === 'animal') render.drawAnimalSheet(G.animalSheetInfo());
    else if (state.modal === 'variant') render.drawVariantIntro(state.variantRule);
    else if (state.modal === 'rollcall') render.drawRollcallIntro(state.level && state.level.rollcall);
    else if (state.modal === 'timeup') render.drawTimeUpSheet();
    else if (state.modal === 'limitup') render.drawLimitUpSheet();
    else if (state.modal === 'polywin') render.drawPolyWin(state);
    else if (state.modal === 'polyguide') render.drawPolyGuide(state.polyGuideStep || 0);
    else if (state.modal === 'unlock') {
      var cd = G.collectionData();
      render.drawUnlockSheet(state.unlockName, Math.min(cd.unlocked, collection.announced + 1), cd.total);
    }
    if (state.screen !== 'finale' && state.screen !== 'collection' && state.screen !== 'levels') render.drawToast();
    // Native 意见反馈 button: only while settings is fully open, over its row (platform/feedback.js)
    if (G.syncFeedbackButton) G.syncFeedbackButton();
    // Native 游戏圈 button: only on welcome with no modal covering it (platform/game-club.js)
    if (G.syncGameClubButton) G.syncGameClubButton();
    // TapTap Banner: only on welcome/collection/levels with no modal/transition/ad covering it
    if (ads.syncBanner) ads.syncBanner({ screen: state.screen, blocked: !!(state.modal || veil) });

    if (veil && veil.alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, veil.alpha) * 0.55;
      ctx.fillStyle = COLORS_BG_VEIL;
      ctx.fillRect(0, 0, render.W, render.H);
      ctx.restore();
    }
  }

  var COLORS_BG_VEIL = '#FFF4E8';

  function scheduleNext() {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(tick);
    } else if (typeof wx !== 'undefined' && wx.requestAnimationFrame) {
      wx.requestAnimationFrame(tick);
    } else {
      setTimeout(function () { tick(Date.now()); }, 16);
    }
  }

  // Throttled error report: same message at most once per 5s (avoid per-frame spam).
  var lastErrKey = null, lastErrAt = 0, suppressedErrs = 0;
  function reportError(where, e) {
    var msg = (e && (e.message || e.errMsg)) || String(e);
    var key = where + '|' + msg;
    var now = Date.now();
    if (key === lastErrKey && now - lastErrAt < 5000) { suppressedErrs++; return; }
    if (suppressedErrs) dbg.error('[Animal Squares] previous error repeated ' + suppressedErrs + ' more time(s)');
    lastErrKey = key; lastErrAt = now; suppressedErrs = 0;
    dbg.error('[Animal Squares] ' + where + ': ' + msg);
    if (typeof window !== 'undefined' && typeof window.__showLaunchError === 'function') {
      window.__showLaunchError(new Error('[' + where + '] ' + msg));
    }
    try {
      if (ctx) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = 'rgba(230, 40, 40, 0.9)';
        ctx.fillRect(10, 100, (canvas.width || 375) - 20, 140);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('【启动/渲染报错】 ' + where, 20, 110);
        ctx.font = '11px sans-serif';
        var chunks = String(msg).match(/.{1,32}/g) || [msg];
        for (var ci = 0; ci < Math.min(5, chunks.length); ci++) {
          ctx.fillText(chunks[ci], 20, 135 + ci * 18);
        }
        ctx.restore();
      }
    } catch (_) {}
  }

  function tick(ts) {
    if (!running) return;
    // Queue the next frame first so a throw below can never stop the loop.
    scheduleNext();
    if (typeof wx === 'undefined' && typeof window !== 'undefined' && typeof document !== 'undefined' && typeof document.getElementById === 'function') {
      var cEl = document.getElementById('game-container');
      var cw = (cEl && cEl.clientWidth) || window.innerWidth || 0;
      var ch = (cEl && cEl.clientHeight) || window.innerHeight || 0;
      if (cw > 0 && ch > 0 && (Math.abs(cw - render.W) > 2 || Math.abs(ch - render.H) > 2)) {
        resize();
      }
    }
    var curDpr = (render && render.dpr) || 1;
    ctx.setTransform(curDpr, 0, 0, curDpr, 0, 0);
    try {
      if (!G.lastTs) G.lastTs = ts;
      var dt = Math.min(0.05, Math.max(0, (ts - G.lastTs) / 1000));
      G.lastTs = ts;

      if (state.screen === 'finale' || (state.screen === 'win' && state.mode === 'daily')) {
        if (state.screen === 'finale') render.updateParade(dt);
        render.updateConfetti(dt);
      }
      updatePress(dt);
      updateTransition(dt);
      G.updateDragMagnet(dt);
      G.updateCollScroll(dt);
      G.maybeShowUnlock();
      G.maybeShowVariant();
      G.maybeShowRollcall();
      G.updatePlayClock(dt);
    } catch (eUpd) {
      reportError('update', eUpd);
    }
    try {
      draw();
    } catch (eDraw) {
      reportError('draw', eDraw);
      try { ctx.restore(); } catch (eR) {}
    }
  }

  function startLoop() {
    G.lastTs = 0;
    var now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    tick(now);
  }

  G.PRESS_BOUNCE_MS = PRESS_BOUNCE_MS;
  G.TRANS_MS = TRANS_MS;
  G.beginTransition = beginTransition;
  G.closeModal = closeModal;
  G.openModal = openModal;
  G.reportError = reportError;
  G.resize = resize;
  G.startLoop = startLoop;
};
