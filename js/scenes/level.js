/**
 * Level (play) scene: puzzle loading, play stats + combo, 限时 / 特别关 flow,
 * placement, drag hysteresis + magnet.
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */
var logic = require('../core/index.js');
var store = require('../store/index.js');
var audio = require('../platform/audio.js');
var analytics = require('../platform/analytics.js');
var ads = require('../platform/ads.js');
var BOARD_HISTORY_CAP = require('../store/keys.js').BOARD_HISTORY_CAP;
var storageSet = require('../store/storage.js').storageSet;
var companionTraits = require('./meta/companion-traits.js');

module.exports = function install(G) {
  var VARIANT_SEEN_KEY = G.VARIANT_SEEN_KEY, openModal = G.openModal,
      pendingNewAnimals = G.pendingNewAnimals, pickAnimalIndex = G.pickAnimalIndex,
      render = G.render, state = G.state, wallet = G.wallet;

  /* ---- 可玩性: 连击 / 失误 / 用时 / 限时 / 特别关 ---- */
  function resetPlayStats() {
    state.stats = { mistakes: 0, combo: 0, maxCombo: 0, activeMs: 0, relaxed: false };
    state.timer = null;
    if (state.level && state.level.rule === 'timed' && state.mode !== 'daily') {
      state.timer = { limitMs: (state.level.timeLimit || logic.timeLimitFor(state.level.rows, state.level.cols)) * 1000, leftMs: 0, relaxed: false, fired: false };
      state.timer.leftMs = state.timer.limitMs;
    }
    state.variantPending = (state.level && state.level.rule && state.mode !== 'daily') ? state.level.rule : null;
    state.rollcallPending = !!(state.level && state.level.rollcall && state.mode !== 'daily');
    companionTraits.resetCompanionState(state);
  }

  function restorePlayStats(raw) {
    resetPlayStats();
    if (!raw || typeof raw !== 'object') return;
    var st = state.stats;
    st.mistakes = Math.max(0, raw.mistakes | 0);
    st.maxCombo = Math.max(0, raw.maxCombo | 0);
    st.activeMs = Math.max(0, +raw.activeMs || 0);
    st.relaxed = !!raw.relaxed;
    if (state.timer) {
      state.timer.relaxed = st.relaxed;
      // Coming back to a nearly expired clock: leave a short, fair window
      if (!st.relaxed && state.timer.limitMs - st.activeMs < 10000) st.activeMs = Math.max(0, state.timer.limitMs - 10000);
      state.timer.leftMs = state.timer.limitMs - st.activeMs;
    }
  }

  function noteMistake() {
    if (!state.stats) return;
    state.stats.combo = 0;
    if (state.mode !== 'daily') state.stats.mistakes += 1;
  }

  function breakCombo() { if (state.stats) state.stats.combo = 0; }

  function noteGoodPlacement(rect) {
    if (!state.stats) return 0;
    var st = state.stats;
    st.combo += 1;
    if (st.combo > st.maxCombo) st.maxCombo = st.combo;
    if (st.combo >= 2) render.spawnComboPop(rect, st.combo, logic.comboLabel(st.combo));
    return st.combo;
  }

  /** Accrue play time + run the 限时 clock (only while the board is really in play). */
  function updatePlayClock(dt) {
    if (state.screen !== 'play' || state.mode === 'daily' || !state.stats || !state.level) return;
    if (state.solved || state.modal || state.transition || state.variantPending || ads.isBusy()) return;
    state.stats.activeMs += dt * 1000;
    var tm = state.timer;
    if (tm && !tm.relaxed) {
      tm.leftMs = tm.limitMs - state.stats.activeMs;
      if (tm.leftMs <= 0 && !tm.fired) {
        tm.fired = true;
        tm.leftMs = 0;
        state.drag = null;
        openModal('timeup');
      }
    }
  }

  /** 特别关 intro card the first time a rule appears, then only a soft pill. */
  function maybeShowVariant() {
    var rule = state.variantPending;
    if (!rule) return;
    if (state.screen !== 'play' || state.mode === 'daily' || state.solved) { state.variantPending = null; return; }
    if (state.modal || state.transition || state.drag || ads.isBusy()) return;
    if (state.unlockAfterContinue || pendingNewAnimals().length) return; // the unlock card goes first
    state.variantPending = null;
    var info = logic.VARIANT_INFO[rule];
    if (!info) return;
    if (rule === 'poly') {
      render.showScenePill('特别关 · ' + info.title);
      return;
    }
    if (!G.variantSeenRec.seen[rule]) {
      G.variantSeenRec.seen[rule] = 1;
      storageSet(VARIANT_SEEN_KEY, G.variantSeenRec);
      state.variantRule = rule;
      openModal('variant');
    } else {
      var extra = '';
      if (rule === 'timed' && state.timer) extra = ' · ' + Math.round(state.timer.limitMs / 1000) + ' 秒';
      else if (rule === 'limit' && state.level) extra = ' · ' + (state.level.mistakeLimit || logic.mistakeLimitFor()) + ' 颗红心';
      render.showScenePill('特别关 · ' + info.title + extra);
    }
  }

  /** 点名任务: one-time intro card the first time a task level shows up. */
  function maybeShowRollcall() {
    if (!state.rollcallPending) return;
    if (state.screen !== 'play' || state.mode === 'daily' || state.solved || !state.level || !state.level.rollcall) { state.rollcallPending = false; return; }
    if (state.modal || state.transition || state.drag || ads.isBusy() || state.variantPending) return;
    if (state.unlockAfterContinue || pendingNewAnimals().length) return; // the unlock card goes first
    state.rollcallPending = false;
    if (!G.variantSeenRec.seen.rollcall) {
      G.variantSeenRec.seen.rollcall = 1;
      storageSet(VARIANT_SEEN_KEY, G.variantSeenRec);
      openModal('rollcall');
    }
  }

  function retryTimed() {
    pushHistory();
    state.nextId = 1;
    prepareSpecialCells(state.level);
    state.solved = false;
    state.isRelaySpectator = false;
    state.stats = { mistakes: 0, combo: 0, maxCombo: 0, activeMs: 0, relaxed: false };
    if (state.timer && state.level) {
      var baseSec = state.level.timeLimit || logic.timeLimitFor(state.level.rows, state.level.cols);
      state.timer.limitMs = baseSec * 1000;
      state.timer.fired = false;
      state.timer.relaxed = false;
      state.timer.leftMs = state.timer.limitMs;
    }
    if (state.level && state.level.rule === 'limit') state.level.mistakeLimit = logic.mistakeLimitFor(state.level.rows, state.level.cols);
    companionTraits.resetCompanionState(state);
    G.saveBoardProgress();
  }

  function relaxTimed() {
    if (state.stats) state.stats.relaxed = true;
    if (state.timer) state.timer.relaxed = true;
    G.saveBoardProgress();
    render.showToast('不限时啦，慢慢来', true);
  }

  function pushHistory() {
    state.history.push(state.placed.map(function (p) {
      return {
        r: p.r, c: p.c, h: p.h, w: p.w,
        colorIndex: p.colorIndex, animalIndex: p.animalIndex, id: p.id,
        locked: !!p.locked,
        relayOwner: p.relayOwner || null
      };
    }));
    if (state.history.length > BOARD_HISTORY_CAP) {
      state.history.splice(0, state.history.length - BOARD_HISTORY_CAP);
    }
  }

  /** Furthest puzzle the player has reached; board size never goes backwards. */
  function progressIndex() {
    return Math.max(wallet.cleared || 0, wallet.reached || 0);
  }


  /** Apply locked seeds + clear ice melts for a freshly loaded board. */
  function prepareSpecialCells(level) {
    state.melted = {};
    var seeds = logic.initialSeedPlaced(level, state.nextId || 1);
    if (seeds.length) {
      for (var i = 0; i < seeds.length; i++) {
        if (seeds[i].animalIndex == null) seeds[i].animalIndex = G.pickAnimalIndexFor(seeds[i]);
      }
      state.placed = seeds;
      var maxId = 0;
      for (var j = 0; j < seeds.length; j++) if (seeds[j].id > maxId) maxId = seeds[j].id;
      state.nextId = maxId + 1;
    } else {
      state.placed = [];
    }
  }

  function meltIceAt(r, c) {
    if (!state.level || !logic.isIceCell(state.level, r, c)) return false;
    if (!state.melted) state.melted = {};
    var key = r + ',' + c;
    if (state.melted[key]) return false;
    state.melted[key] = Date.now();
    if (render && render.spawnIceBreak) render.spawnIceBreak(r, c);
    if (audio.playIceBreakSound) audio.playIceBreakSound();
    else audio.playClickSound();
    if (audio.vibrateShort) audio.vibrateShort('light');
    if (!state.solved) G.saveBoardProgress();
    return true;
  }


  function loadPuzzle(index) {
    state.mode = 'main';
    state.puzzleIndex = Math.max(0, index);
    if ((wallet.reached || 0) < state.puzzleIndex) {
      wallet.reached = state.puzzleIndex;
      store.saveWallet(wallet);
    }
    state.level = logic.makeLevelForIndex(state.puzzleIndex);
    if (!logic.isSolved(state.level, state.level.solution)) {
      state.level = logic.generateLevel(state.puzzleIndex);
    }
    G.resolveRollcall(state.level, state.puzzleIndex);
    state.history = [];
    state.drag = null;
    state.solved = false;
    state.isRelaySpectator = false;
    state.nextId = 1;
    state.failStreak = 0;
    state.nudgedThisPuzzle = false;
    state.usedHintThisPuzzle = false;
    state.winMeta = null;
    state.modal = null;
    state.levelStartedAt = Date.now();
    state.replay = false;
    prepareSpecialCells(state.level);
    resetPlayStats();
    render.stopParade();
    // Snapshot the (possibly random) level so leave/reopen resumes the same board
    G.saveBoardProgress();
    analytics.trackLevelStart('main', state.puzzleIndex + 1);
  }

  /** 选关重玩: same rules / size as level `index`, progress-neutral. */
  function loadReplay(index) {
    state.mode = 'main';
    state.puzzleIndex = Math.max(0, index);
    state.level = logic.makeLevelForIndex(state.puzzleIndex);
    if (!logic.isSolved(state.level, state.level.solution)) state.level = logic.generateLevel(state.puzzleIndex);
    G.resolveRollcall(state.level, state.puzzleIndex);
    G.resetBoardState();
    state.nextId = 1;
    prepareSpecialCells(state.level);
    state.replay = true;
    state.unlockAfterContinue = false;
    state.levelStartedAt = Date.now();
    resetPlayStats();
  }

  G.hintPlacing = false;
  function placeRect(rect) {
    var check = logic.validatePlacement(state.level, rect, state.placed, { melted: state.melted || {}, checkLocks: true });
    if (!check.ok) {
      render.flashInvalid(rect);
      audio.playErrorSound();
      state.failStreak += 1;
      // A stray 1×1 tap is not a real attempt → never costs a star
      if (!G.hintPlacing && !(rect.h === 1 && rect.w === 1)) {
        noteMistake();
        if (state.level && state.level.rule === 'limit' && state.mode !== 'daily' && state.stats && !state.stats.relaxed) {
          var lim = state.level.mistakeLimit || logic.mistakeLimitFor();
          if (state.stats.mistakes >= lim) {
            state.drag = null;
            G.saveBoardProgress();
            openModal('limitup');
            return false;
          }
          G.saveBoardProgress();
        }
      } else if (!G.hintPlacing) {
        breakCombo();
      }
      maybeNudge();
      return false;
    }
    state.failStreak = 0;
    pushHistory();
    state.placed.push({
      r: rect.r, c: rect.c, h: rect.h, w: rect.w,
      colorIndex: state.placed.length % logic.PASTELS.length,
      animalIndex: G.pickAnimalIndexFor(rect),
      id: state.nextId++,
      fresh: true,
      bornAt: Date.now()
    });
    audio.feedbackPlaceSuccess(G.hintPlacing ? 0 : noteGoodPlacement(rect));
    G.checkWin();
    if (!state.solved) G.saveBoardProgress();
    return true;
  }

  function removeRectAtIndex(idx) {
    if (idx < 0 || idx >= state.placed.length) return;
    if (logic.isLockedPlaced(state.placed[idx])) {
      render.showToast('种子方块拆不掉', true);
      return;
    }
    var removed = state.placed[idx];
    pushHistory();
    state.placed.splice(idx, 1);
    if (typeof G.onRemovePlacedInRelay === 'function') {
      try { G.onRemovePlacedInRelay(removed); } catch (eRel) {}
    }
    breakCombo();
    if (state.solved) {
      state.solved = false;
    state.isRelaySpectator = false;
      if (state.screen === 'win') state.screen = 'play';
    }
    G.saveBoardProgress();
  }

  function maybeNudge() {
    if (state.nudgedThisPuzzle || state.failStreak < logic.FAIL_STREAK_NUDGE || state.solved) return;
    // 体验优先：只在还有提示时轻轻问一句；提示用完时不主动弹任何与广告相关的面板
    if (wallet.hints <= 0) return;
    state.nudgedThisPuzzle = true;
    openModal('nudge');
  }

  /** Fraction into the next cell required before the selection expands. */
  var DRAG_EXPAND_IN = 0.35;
  /** On release: if finger only grazed the near edge of the outer cell, retract. */
  var DRAG_RELEASE_EDGE = 0.30;

  /** Continuous board position (fc/fr); clamps near-edge drags so selection can settle. */
  function continuousCellPos(x, y, level) {
    var bl = render.boardLayout;
    if (!bl || !level || !bl.cell) return null;
    var fc = (x - bl.x) / bl.cell;
    var fr = (y - bl.y) / bl.cell;
    // Allow a little overshoot past the board, then clamp — helps release near edges
    if (fc < -0.5 || fr < -0.5 || fc >= level.cols + 0.5 || fr >= level.rows + 0.5) return null;
    fc = Math.max(0, Math.min(level.cols - 0.0001, fc));
    fr = Math.max(0, Math.min(level.rows - 0.0001, fr));
    return { fc: fc, fr: fr };
  }

  /**
   * Map a continuous axis position to an end cell with expand hysteresis.
   * Expanding past the current span only commits ~35% into the new cell;
   * moving inside the current span (shrink) follows the finger immediately.
   */
  function hystereticEnd1D(start, currentEnd, continuous, cellCount) {
    continuous = Math.max(0, Math.min(cellCount - 0.0001, continuous));
    var raw = Math.floor(continuous);
    var frac = continuous - raw;
    if (raw === currentEnd) return currentEnd;
    var lo = Math.min(start, currentEnd);
    var hi = Math.max(start, currentEnd);
    // Inside current span: shrink / adjust with no lag
    if (raw >= lo && raw <= hi) return raw;
    // Outside span → expanding: require depth into the new cell
    if (raw > hi) {
      if (frac < DRAG_EXPAND_IN) return hi;
      return raw;
    }
    // raw < lo
    if (frac > (1 - DRAG_EXPAND_IN)) return lo;
    return raw;
  }

  /** If release finger only sits in the near-edge band of the outer cell, pull back one. */
  function releaseRetract1D(start, end, continuous) {
    if (end === start) return end;
    var frac = continuous - end;
    if (end > start) {
      if (frac >= 0 && frac < DRAG_RELEASE_EDGE) return end - 1;
    } else if (end < start) {
      if (frac >= 0 && frac <= 1 && frac > (1 - DRAG_RELEASE_EDGE)) return end + 1;
    }
    return end;
  }


  /**
   * Magnetic cell snap + restored elastic whole-mask squash.
   * Cover springs onto full cell bounds (吸附); stretch overshoots on row/col grow.
   */
  function updateDragMagnet(dt) {
    var d = state.drag;
    if (!d || d.kind === 'poly' || !state.level) return;
    var bl = render.boardLayout;
    if (!bl) return;
    var cs = bl.cell;
    var inset = 3;
    var pr = logic.normalizeRect(d.startR, d.startC, d.endR, d.endC);
    var tx = bl.x + pr.c * cs + inset;
    var ty = bl.y + pr.r * cs + inset;
    var tw = pr.w * cs - inset * 2;
    var th = pr.h * cs - inset * 2;

    if (d.magX == null) {
      d.magX = tx; d.magY = ty; d.magW = tw; d.magH = th;
      d.magVX = 0; d.magVY = 0; d.magVW = 0; d.magVH = 0;
      d.stretchX = 1; d.stretchY = 1;
      d.stretchVX = 0; d.stretchVY = 0;
      return;
    }

    // Spring toward snapped cell rect (magnetic 吸附) — slightly snappier
    var stiff = 250;
    var damp = 22;
    function stepSpring(pos, vel, target) {
      var force = (target - pos) * stiff - vel * damp;
      vel += force * dt;
      pos += vel * dt;
      // settle when very close
      if (Math.abs(target - pos) < 0.15 && Math.abs(vel) < 8) {
        pos = target;
        vel = 0;
      }
      return { pos: pos, vel: vel };
    }
    var sx = stepSpring(d.magX, d.magVX, tx);
    d.magX = sx.pos; d.magVX = sx.vel;
    var sy = stepSpring(d.magY, d.magVY, ty);
    d.magY = sy.pos; d.magVY = sy.vel;
    var sw = stepSpring(d.magW, d.magVW, tw);
    d.magW = sw.pos; d.magVW = sw.vel;
    var sh = stepSpring(d.magH, d.magVH, th);
    d.magH = sh.pos; d.magVH = sh.vel;

    // Elastic whole-mask pulse on span change (grow overshoots out; shrink starts from left span)
    if (d.lastGrowAt && d._elasticAt !== d.lastGrowAt) {
      d._elasticAt = d.lastGrowAt;
      var axis = d.lastGrowAxis;
      var spanDir = d.lastSpanDir || 'grow';
      // On shrink: reset mag rect to the exact previous span bounds so bounce doesn't
      // inherit spring overshoot (which looked like starting from a larger ghost size).
      if ((spanDir === 'shrink' || spanDir === 'both') && d._snapFromW != null) {
        d.magX = d._snapFromX;
        d.magY = d._snapFromY;
        d.magW = d._snapFromW;
        d.magH = d._snapFromH;
        d.magVX = 0; d.magVY = 0; d.magVW = 0; d.magVH = 0;
        d._snapFromX = d._snapFromY = null;
        d._snapFromW = d._snapFromH = null;
      }
      if (spanDir === 'shrink') {
        // Mild inward squash along the shrinking axis (2 → 1), not outward grow stretch
        if (axis === 'row') {
          d.stretchY = 0.88; d.stretchX = 1.06;
          d.stretchVY = 0; d.stretchVX = 0;
        } else if (axis === 'col') {
          d.stretchX = 0.88; d.stretchY = 1.06;
          d.stretchVX = 0; d.stretchVY = 0;
        } else {
          d.stretchX = 0.92; d.stretchY = 0.92;
          d.stretchVX = 0; d.stretchVY = 0;
        }
      } else if (axis === 'row') {
        d.stretchY = 1.18; d.stretchX = 0.90;
        d.stretchVY = 0; d.stretchVX = 0;
      } else if (axis === 'col') {
        d.stretchX = 1.18; d.stretchY = 0.90;
        d.stretchVX = 0; d.stretchVY = 0;
      } else {
        d.stretchX = 1.12; d.stretchY = 1.12;
        d.stretchVX = 0; d.stretchVY = 0;
      }
    }
    // Spring stretch back to 1 (squash/stretch settle)
    var estiff = 160;
    var edamp = 14;
    function stepStretch(val, vel) {
      var force = (1 - val) * estiff - vel * edamp;
      vel += force * dt;
      val += vel * dt;
      if (Math.abs(val - 1) < 0.002 && Math.abs(vel) < 0.05) {
        val = 1; vel = 0;
      }
      return { pos: val, vel: vel };
    }
    var stx = stepStretch(d.stretchX == null ? 1 : d.stretchX, d.stretchVX || 0);
    d.stretchX = stx.pos; d.stretchVX = stx.vel;
    var sty = stepStretch(d.stretchY == null ? 1 : d.stretchY, d.stretchVY || 0);
    d.stretchY = sty.pos; d.stretchVY = sty.vel;

    // Finger velocity → soft leading-edge bulge (visual only)
    if (d.pointerX != null && d.pointerY != null) {
      var safeDt = Math.max(dt, 0.008);
      if (d._prevPX == null) {
        d._prevPX = d.pointerX;
        d._prevPY = d.pointerY;
      }
      var rawVX = (d.pointerX - d._prevPX) / safeDt;
      var rawVY = (d.pointerY - d._prevPY) / safeDt;
      d._prevPX = d.pointerX;
      d._prevPY = d.pointerY;
      var va = 0.32;
      d.velX = (d.velX || 0) * (1 - va) + rawVX * va;
      d.velY = (d.velY || 0) * (1 - va) + rawVY * va;
      var speed = Math.sqrt(d.velX * d.velX + d.velY * d.velY);
      if (speed > 12) {
        d.dirX = d.velX / speed;
        d.dirY = d.velY / speed;
      }
      // ~0 at rest, ~1 around 550 px/s; tiny residual while finger held still
      var targetBulge = Math.min(1, speed / 550);
      if (targetBulge < 0.04) targetBulge = 0;
      d.bulge = (d.bulge || 0) * 0.72 + targetBulge * 0.28;
      if (d.bulge < 0.03) d.bulge = 0;
    }
  }

  /* ---- taps: level (play) ---- */
  var on = G.hitHandlers;
  on.variant_ok = function () { state.variantRule = null; G.closeModal(); };
  on.rollcall_ok = function () { G.closeModal(); };
  on.timeup_retry = function () { G.closeModal(); retryTimed(); };
  on.timeup_relax = function () { G.closeModal(); relaxTimed(); };
  on.limitup_retry = function () { G.closeModal(); retryTimed(); };
  on.limitup_relax = function () {
    G.closeModal();
    if (state.stats) state.stats.relaxed = true;
    G.saveBoardProgress();
    render.showToast('已切到自由模式，慢慢拼', true);
  };
  on.undo = function () {
    if (state.level && state.level.rule === 'poly') { if (G.polyUndo) G.polyUndo(); return; }
    if (!state.history.length) return;
    breakCombo();
    state.placed = state.history.pop();
    state.solved = false;
    state.isRelaySpectator = false;
    if (state.screen === 'win') state.screen = 'play';
    G.saveBoardProgress();
  };
  on.reset = function () {
    if (state.level && state.level.rule === 'poly') { if (G.polyReset) G.polyReset(); return; }
    if (state.isRelayMode && typeof G.resetRelayToInitial === 'function') {
      G.resetRelayToInitial();
      return;
    }
    var seedN = (state.level && state.level.seeds && state.level.seeds.length) || 0;
    if (state.placed.length <= seedN && !state.history.length && !(state.melted && Object.keys(state.melted).length)) return;
    breakCombo();
    pushHistory();
    state.nextId = 1;
    prepareSpecialCells(state.level);
    companionTraits.resetCompanionState(state, { preserveTurtle: true });
    state.solved = false;
    state.isRelaySpectator = false;
    if (state.screen === 'win') state.screen = 'play';
    G.saveBoardProgress();
  };


  G.breakCombo = breakCombo;
  G.continuousCellPos = continuousCellPos;
  G.hystereticEnd1D = hystereticEnd1D;
  G.loadPuzzle = loadPuzzle;
  G.loadReplay = loadReplay;
  G.maybeShowVariant = maybeShowVariant;
  G.maybeShowRollcall = maybeShowRollcall;
  G.placeRect = placeRect;
  G.progressIndex = progressIndex;
  G.pushHistory = pushHistory;
  G.relaxTimed = relaxTimed;
  G.releaseRetract1D = releaseRetract1D;
  G.removeRectAtIndex = removeRectAtIndex;
  G.meltIceAt = meltIceAt;
  G.prepareSpecialCells = prepareSpecialCells;
  G.resetPlayStats = resetPlayStats;
  G.restorePlayStats = restorePlayStats;
  G.retryTimed = retryTimed;
  G.updateDragMagnet = updateDragMagnet;
  G.updatePlayClock = updatePlayClock;
};
