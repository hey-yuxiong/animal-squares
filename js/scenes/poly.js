/**
 * 异形拼块 sample mode: tray drag, 90° rotate, cover-complete win.
 * Does not touch main-line progress, stars, hints or the board save.
 */
var logic = require('../core/index.js');
var audio = require('../platform/audio.js');
var analytics = require('../platform/analytics.js');
var ads = require('../platform/ads.js');
var store = require('../store/index.js');
var storageGet = require('../store/storage.js').storageGet;
var storageSet = require('../store/storage.js').storageSet;

var POLY_PROGRESS_KEY = 'animal_squares_poly_progress_v1';
var HISTORY_CAP = 40;
var DRAG_SLOP = 12;

function loadPolyCleared() {
  try {
    var raw = storageGet(POLY_PROGRESS_KEY);
    if (typeof raw === 'number' && raw >= 0) return Math.floor(raw);
    if (raw && typeof raw === 'object' && typeof raw.cleared === 'number' && raw.cleared >= 0) {
      return Math.floor(raw.cleared);
    }
  } catch (e) {}
  return 0;
}

function savePolyCleared(n) {
  try {
    storageSet(POLY_PROGRESS_KEY, { cleared: Math.max(0, Math.floor(n || 0)), updatedAt: Date.now() });
  } catch (e) {}
}

module.exports = function install(G) {
  var render = G.render, state = G.state;
  var on = G.hitHandlers;
  var wallet = G.wallet;

  function cloneTray(list) {
    return (list || []).map(function (t) {
      return { uid: t.uid, shape: t.shape, rot: t.rot || 0, colorIndex: t.colorIndex || 0 };
    });
  }

  function clonePlaced(list) {
    return (list || []).map(function (p) {
      return {
        shape: p.shape, rot: p.rot || 0, r: p.r, c: p.c, uid: p.uid,
        colorIndex: p.colorIndex || 0, animalIndex: p.animalIndex, id: p.id,
        relayOwner: p.relayOwner || null
      };
    });
  }

  function snapshot() {
    return { placed: clonePlaced(state.placed), tray: cloneTray(state.polyTray), selected: state.polySelected };
  }

  function pushPolyHistory() {
    state.history.push(snapshot());
    if (state.history.length > HISTORY_CAP) state.history.splice(0, state.history.length - HISTORY_CAP);
  }

  function loadPoly(index) {
    var n = logic.polySampleCount();
    index = ((index % n) + n) % n;
    state.mode = 'poly';
    state.polyIndex = index;
    state.playReturn = 'welcome';
    state.level = logic.polySample(index);
    state.polyTray = logic.polyMakeTray(state.level);
    state.polySelected = null;
    state.polyTap = null;
    state.placed = [];
    state.history = [];
    state.drag = null;
    state.polyHint = null;
    state.solved = false;
    state.isRelaySpectator = false;
    state.nextId = 1;
    state.failStreak = 0;
    state.nudgedThisPuzzle = false;
    state.usedHintThisPuzzle = false;
    state.winMeta = null;
    state.modal = null;
    state.replay = false;
    state.unlockAfterContinue = false;
    state.polyLevelStartedAt = Date.now();
    state.polyDoubleClaimed = false;
    state.levelStartedAt = Date.now();
    G.resetPlayStats();
    render.stopParade();
    render.scenePill = null;

    // Interactive onboarding guide on sample 0 if not seen yet
    var guideSeen = !!(G.variantSeenRec && G.variantSeenRec.seen && G.variantSeenRec.seen.polyGuide);
    if (!guideSeen && index === 0) {
      var sol0 = (state.level && state.level.solution && state.level.solution[0]) || { shape: 'L4', rot: 1, r: 0, c: 0 };
      state.polyGuide = {
        stage: 'select',
        targetUid: (state.polyTray && state.polyTray[0]) ? state.polyTray[0].uid : 'p0',
        targetRot: sol0.rot != null ? sol0.rot : 1,
        bornAt: Date.now()
      };
    } else {
      state.polyGuide = null;
    }
    analytics.trackLevelStart('poly', index + 1);
  }

  function startPoly(index) {
    state.playReturn = 'welcome';
    state.started = true;
    audio.ensureAudio();
    audio.startBgm();
    if (G.destroyUserInfoBtn) G.destroyUserInfoBtn();
    G.beginTransition({
      kind: 'fade',
      apply: function () {
        loadPoly(index || 0);
        state.screen = 'play';
      }
    });
  }

  function trayByUid(uid) {
    var i;
    for (i = 0; i < (state.polyTray || []).length; i++) {
      if (state.polyTray[i].uid === uid) return state.polyTray[i];
    }
    return null;
  }

  function updateInteractiveGuide() {
    if (!state.polyGuide || state.polyGuide.stage === 'done') return;
    if (state.placed && state.placed.length > 0) {
      state.polyGuide.stage = 'done';
      markGuideSeen();
      render.showToast('太棒了！把棋盘铺满吧', true, 2200);
      return;
    }
    var guide = state.polyGuide;
    var piece = trayByUid(guide.targetUid);
    if (!piece) {
      state.polyGuide.stage = 'done';
      markGuideSeen();
      return;
    }
    if (guide.stage === 'select') {
      if (state.polySelected === guide.targetUid) {
        guide.stage = (piece.rot || 0) === guide.targetRot ? 'drag' : 'rotate';
      }
    } else if (guide.stage === 'rotate') {
      if (state.polySelected !== guide.targetUid) {
        guide.stage = 'select';
      } else if ((piece.rot || 0) === guide.targetRot) {
        guide.stage = 'drag';
      }
    } else if (guide.stage === 'drag') {
      if (state.polySelected !== guide.targetUid) {
        guide.stage = 'select';
      } else if ((piece.rot || 0) !== guide.targetRot) {
        guide.stage = 'rotate';
      }
    }
  }

  function rotateUid(uid, silent) {
    var piece = trayByUid(uid);
    if (!piece) return false;
    piece.rot = ((piece.rot || 0) + 1) & 3;
    state.polySelected = uid;
    state.polyHint = null;
    if (state.drag && state.drag.kind === 'poly' && state.drag.uid === uid) state.drag.rot = piece.rot;
    if (!silent) audio.playClickSound();
    updateInteractiveGuide();
    return true;
  }

  function polyRotate() {
    var tray = state.polyTray || [];
    if (!tray.length) {
      render.showToast('拼块都在棋盘上', true);
      return;
    }
    var uid = state.polySelected;
    if (!trayByUid(uid)) {
      render.showToast('先点一块', true);
      return;
    }
    rotateUid(uid, true);
  }

  function polyDirty() {
    if (state.placed && state.placed.length) return true;
    var i;
    for (i = 0; i < (state.polyTray || []).length; i++) if (state.polyTray[i].rot) return true;
    return false;
  }

  function polyUndo() {
    if (!state.history.length) return;
    var snap = state.history.pop();
    state.placed = clonePlaced(snap.placed);
    state.polyTray = cloneTray(snap.tray);
    state.polySelected = snap.selected;
    state.drag = null;
    state.polyTap = null;
    state.polyHint = null;
    state.solved = false;
    state.isRelaySpectator = false;
    if (state.modal === 'polywin') state.modal = null;
    updateInteractiveGuide();
    if (state.isRelayMode && typeof G.saveRelayProgress === 'function') G.saveRelayProgress();
  }

  function polyReset() {
    if (state.isRelayMode && typeof G.resetRelayToInitial === 'function') {
      G.resetRelayToInitial();
      return;
    }
    if (!polyDirty() && !state.history.length) return;
    if (polyDirty()) pushPolyHistory();
    state.placed = [];
    state.polyTray = logic.polyMakeTray(state.level);
    state.polySelected = null;
    state.drag = null;
    state.polyTap = null;
    state.polyHint = null;
    state.solved = false;
    state.isRelaySpectator = false;
    state.nextId = 1;
    if (state.modal === 'polywin') state.modal = null;
    updateInteractiveGuide();
  }

  function returnPiece(idx) {
    var piece = state.placed[idx];
    if (!piece) return;
    pushPolyHistory();
    state.placed.splice(idx, 1);
    state.polyTray.push({
      uid: piece.uid,
      shape: piece.shape,
      rot: piece.rot || 0,
      colorIndex: piece.colorIndex || 0
    });
    state.polySelected = piece.uid;
    state.polyHint = null;
    state.solved = false;
    state.isRelaySpectator = false;
    if (state.modal === 'polywin') state.modal = null;
    audio.playClickSound();
    if (state.isRelayMode) {
      if (typeof G.onRemovePlacedInRelay === 'function') G.onRemovePlacedInRelay(piece);
      if (typeof G.saveRelayProgress === 'function') G.saveRelayProgress();
    }
    updateInteractiveGuide();
  }

  function flashPiece(piece) {
    var cells = logic.polyCells(piece);
    var vis = [];
    var i, cell, level = state.level;
    for (i = 0; i < cells.length; i++) {
      cell = cells[i];
      if (cell.r >= 0 && cell.c >= 0 && cell.r < level.rows && cell.c < level.cols) vis.push(cell);
    }
    if (vis.length) render.flashInvalid({ poly: true, cells: vis });
  }

  function tryPlace(drag) {
    var anchor = logic.polyAnchorAt(state.level, drag, drag.pointerX, drag.pointerY, render.boardLayout);
    if (!anchor) return;
    var piece = { shape: drag.shape, rot: drag.rot || 0, r: anchor.r, c: anchor.c };
    var check = logic.polyValidate(state.level, piece, state.placed);
    if (!check.ok) {
      flashPiece(piece);
      audio.playErrorSound();
      return;
    }
    pushPolyHistory();
    var kept = [];
    var i;
    for (i = 0; i < state.polyTray.length; i++) {
      if (state.polyTray[i].uid !== drag.uid) kept.push(state.polyTray[i]);
    }
    state.polyTray = kept;
    state.placed.push({
      shape: piece.shape,
      rot: piece.rot,
      r: piece.r,
      c: piece.c,
      uid: drag.uid,
      colorIndex: drag.colorIndex || 0,
      animalIndex: G.pickAnimalIndexFor ? G.pickAnimalIndexFor(piece) : 0,
      id: state.nextId++,
      fresh: true,
      bornAt: Date.now()
    });
    state.polySelected = null;
    state.polyHint = null;
    audio.feedbackPlaceSuccess(0);
    updateInteractiveGuide();
    if (state.isRelayMode && typeof G.saveRelayProgress === 'function') G.saveRelayProgress();
    G.checkWin();
  }

  function polyHintReady() {
    var next = logic.polyNextSolutionPiece(state.level, state.placed);
    if (!next) return false;
    var i;
    for (i = 0; i < (state.polyTray || []).length; i++) {
      if (state.polyTray[i].shape === next.shape) return true;
    }
    return false;
  }

  /** Turn the next tray piece to the solution angle and mark where it belongs. Does not place it. */
  function previewPolyHint() {
    var next = logic.polyNextSolutionPiece(state.level, state.placed);
    var piece = null;
    var i;
    if (!next) return false;
    var selected = trayByUid(state.polySelected);
    if (selected && selected.shape === next.shape) piece = selected;
    if (!piece) {
      for (i = 0; i < state.polyTray.length; i++) {
        if (state.polyTray[i].shape === next.shape) { piece = state.polyTray[i]; break; }
      }
    }
    if (!piece) return false;
    piece.rot = next.rot || 0;
    state.polySelected = piece.uid;
    var cells = logic.polyCells(next);
    var clueAt = null;
    for (i = 0; i < cells.length; i++) {
      if (state.level.clues[cells[i].r][cells[i].c] != null) clueAt = cells[i];
    }
    var clue = logic.polyCoveredClue(state.level, next);
    state.polyHint = {
      uid: piece.uid, shape: next.shape, rot: next.rot || 0,
      r: next.r, c: next.c, cells: cells, clue: clue, clueAt: clueAt
    };
    var msg = state.polyRulesTold
      ? ('把这块转好，盖住数字 ' + clue)
      : ('数字等于格数，每块只盖一个。把这块转好，盖住数字 ' + clue);
    state.polyRulesTold = true;
    render.showToast(msg, true, 2800);
    return true;
  }

  function polyPointerDown(x, y, hz) {
    if (state.solved || state.modal || !state.level) return;
    if (hz && hz.id && hz.id.indexOf('poly_piece_') === 0) {
      var index = hz.meta && hz.meta.index != null ? hz.meta.index : -1;
      var piece = state.polyTray[index];
      if (!piece) return;
      state.polyTap = {
        index: index,
        uid: piece.uid,
        x: x,
        y: y,
        wasSelected: state.polySelected === piece.uid
      };
      state.polySelected = piece.uid;
      audio.playClickSound();
      updateInteractiveGuide();
      return;
    }
    var cell = render.pointerToCell(x, y, state.level);
    if (!cell) return;
    var found = logic.polyFindAt(state.placed, cell.r, cell.c);
    if (found >= 0) returnPiece(found);
  }

  function polyPointerMove(x, y) {
    if (state.polyTap && !(state.drag && state.drag.kind === 'poly')) {
      var dx = x - state.polyTap.x;
      var dy = y - state.polyTap.y;
      if (dx * dx + dy * dy < DRAG_SLOP * DRAG_SLOP) return;
      var piece = trayByUid(state.polyTap.uid);
      state.polyTap = null;
      if (!piece) return;
      state.drag = {
        kind: 'poly',
        uid: piece.uid,
        shape: piece.shape,
        rot: piece.rot || 0,
        colorIndex: piece.colorIndex || 0,
        pointerX: x,
        pointerY: y
      };
      if (audio && audio.vibrateShort) audio.vibrateShort('light');
      return;
    }
    if (state.drag && state.drag.kind === 'poly') {
      state.drag.pointerX = x;
      state.drag.pointerY = y;
    }
  }

  function polyPointerUp(x, y) {
    if (state.drag && state.drag.kind === 'poly') {
      if (x != null) state.drag.pointerX = x;
      if (y != null) state.drag.pointerY = y;
      var drag = state.drag;
      state.drag = null;
      state.polyTap = null;
      tryPlace(drag);
      return;
    }
    if (state.polyTap) {
      var tap = state.polyTap;
      state.polyTap = null;
      if (tap.wasSelected) rotateUid(tap.uid, true);
    }
  }

  function finishPolyWin() {
    if (state.solved) return;
    if (state.isRelayMode && typeof G.completeRelayLevel === 'function') {
      state.drag = null;
      state.polyTap = null;
      G.completeRelayLevel();
      return;
    }
    state.solved = true;
    state.drag = null;
    state.polyTap = null;
    state.lastLevelMs = state.polyLevelStartedAt ? (Date.now() - state.polyLevelStartedAt) : null;
    analytics.trackLevelClear('poly', (state.polyIndex || 0) + 1, 3, state.lastLevelMs || 0, state.usedHintThisPuzzle ? 1 : 0);
    advancePolyProgress(state.polyIndex || 0);
    ads.noteLevelClear();
    audio.playWinSound();
    G.openModal('polywin');
  }

  function clearModalNow() {
    state.modal = null;
    state.transition = null;
    render.setTransition(null);
  }

  function advancePoly() {
    var n = logic.polySampleCount();
    clearModalNow();
    if ((state.polyIndex || 0) + 1 >= n) {
      G.showWelcome();
      return;
    }
    var levelMs = state.lastLevelMs;
    state.lastLevelMs = null;
    ads.maybeInterstitialThen(levelMs, function () {
      G.beginTransition({
        kind: 'fade',
        apply: function () {
          loadPoly((state.polyIndex || 0) + 1);
          state.screen = 'play';
        }
      });
    });
  }

  function retryPoly() {
    var idx = state.polyIndex || 0;
    clearModalNow();
    loadPoly(idx);
    state.screen = 'play';
  }

  var GUIDE = [0, 1, 2, 3];

  function markGuideSeen() {
    if (!G.variantSeenRec.seen.polyGuide) {
      G.variantSeenRec.seen.polyGuide = 1;
      storageSet(G.VARIANT_SEEN_KEY, G.variantSeenRec);
    }
  }

  function openPolyGuide() {
    state.polyGuideStep = 0;
    G.openModal('polyguide');
  }

  on.poly_help = function () { openPolyGuide(); };
  on.polyguide_next = function () {
    markGuideSeen();
    G.closeModal();
  };
  on.polyguide_skip = function () {
    markGuideSeen();
    G.closeModal();
  };

  function getPolyProgress() {
    var total = logic.polySampleCount();
    var c = loadPolyCleared();
    if (total <= 0) return 0;
    return c >= total ? (c % total) : c;
  }

  function advancePolyProgress(solvedIdx) {
    var cur = loadPolyCleared();
    var next = Math.max(cur, (solvedIdx | 0) + 1);
    if (next > cur) savePolyCleared(next);
    return next;
  }

  G.polyGuideSteps = GUIDE;
  G.openPolyGuide = openPolyGuide;
  G.getPolyProgress = getPolyProgress;
  G.getPolyClearedCount = loadPolyCleared;
  G.advancePolyProgress = advancePolyProgress;
  G.loadPoly = loadPoly;
  G.startPoly = startPoly;
  on.welcome_poly = function () { startPoly(getPolyProgress()); };
  on.poly_rotate = function () { polyRotate(); };
  on.poly_next = function () {
    if (state.isRelaySpectator) {
      state.isRelaySpectator = false;
      if (typeof G.showWelcome === 'function') G.showWelcome();
      return;
    }
    if (state.solved) advancePoly();
  };
  on.polywin_next = function () { advancePoly(); };
  on.polywin_double = function () {
    if (state.polyDoubleClaimed) return;
    if (!ads.rewardedConfigured || !ads.rewardedConfigured()) {
      advancePoly();
      return;
    }
    ads.showRewarded({
      onReward: function () {
        var gained = 2;
        wallet.hints = Math.min(logic.HINT_CAP, (wallet.hints || 0) + gained);
        store.saveWallet(wallet);
        state.polyDoubleClaimed = true;
        audio.playSparkleSound();
        render.showToast('已领取提示 +' + gained, true, 2000);
        setTimeout(function () {
          advancePoly();
        }, 600);
      },
      onNotEnded: function () {
        render.showToast('看完视频才能获得奖励哦', true);
      },
      onFail: function () {
        render.showToast('视频准备中，稍后再试', true);
      }
    });
  };
  on.polywin_home = function () { clearModalNow(); G.showWelcome(); };
  on.polywin_retry = function () { retryPoly(); };

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('keydown', function (e) {
      if (!state.level || state.level.rule !== 'poly' || state.screen !== 'play' || state.modal) return;
      if (e.key === 'r' || e.key === 'R') polyRotate();
    });
  }

  var prevCheck = G.checkWin;
  G.checkWin = function () {
    if (state.level && state.level.rule === 'poly') {
      if (state.solved) return;
      if (!logic.polyIsSolved(state.level, state.placed)) return;
      finishPolyWin();
      return;
    }
    if (prevCheck) prevCheck();
  };

  G.polyPointerDown = polyPointerDown;
  G.polyPointerMove = polyPointerMove;
  G.polyPointerUp = polyPointerUp;
  G.polyUndo = polyUndo;
  G.polyReset = polyReset;
  G.polyHintReady = polyHintReady;
  G.previewPolyHint = previewPolyHint;
  G.startPoly = startPoly;
  G.loadPoly = loadPoly;
};
