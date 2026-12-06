/**
 * Touch input routing: press tracking, drag start/move/end, hit dispatch to the
 * scene handlers registered on G.hitHandlers, input binding.
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */
var logic = require('../core/index.js');
var audio = require('../platform/audio.js');
var ads = require('../platform/ads.js');

module.exports = function install(G) {
  var MODAL_PREFIX = G.MODAL_PREFIX, PRESS_BOUNCE_MS = G.PRESS_BOUNCE_MS, canvas = G.canvas,
      render = G.render, state = G.state;

  function isButtonHit(hz) {
    if (!hz || !hz.id) return false;
    if (hz.id === 'board') return false;
    if (hz.id.indexOf('_disabled') >= 0) return false;
    return true;
  }

  function clearPress() {
    state.pressId = null;
    state.pressPhase = null;
    state.pressT = 0;
    state.pendingHit = null;
    render.setPress(null, 1);
  }

  var rankScrollY = null;

  /* ---- Input ---- */
  function onTouchStart(x, y) {
    if (ads.isBusy()) return; // 广告期间锁触摸，防误触
    audio.ensureAudio();
    audio.resumeBgmIfEnabled();
    if (state.transition && state.transition.kind === 'fade' && !state.transition.midDone) return;

    var hz = render.hitTest(x, y);

    if (state.modal) {
      if (state.modal === 'rank' && hz && hz.id === 'rank_card_block') {
        rankScrollY = y;
        return;
      }
      if (hz && isButtonHit(hz) && hz.id.indexOf(MODAL_PREFIX[state.modal] || '@@') === 0) {
        beginPress(hz);
      }
      return;
    }
    if (hz && hz.id && hz.id.indexOf('poly_piece_') === 0 && G.polyPointerDown) {
      G.polyPointerDown(x, y, hz);
      return;
    }
    if (state.screen === 'welcome' || state.screen === 'win' || state.screen === 'finale' || state.screen === 'collection' || state.screen === 'levels' || state.screen === 'chapters') {
      // Daily result overlay: only its own buttons (no undo/reset underneath)
      if (state.screen === 'win' && state.mode === 'daily' && hz && hz.id.indexOf('dailywin_') !== 0) return;
      var isCard = hz && (hz.id.indexOf('collcard_') === 0 || hz.id.indexOf('lvl_') === 0 || hz.id.indexOf('chap_') === 0);
      if (hz && !isCard && isButtonHit(hz)) { beginPress(hz); return; }
      if (state.screen === 'collection' || state.screen === 'levels' || state.screen === 'chapters') G.collScrollStart(x, y);
      return;
    }
    // play
    if (hz && hz.id !== 'board' && isButtonHit(hz)) {
      beginPress(hz);
      return;
    }
    if (state.solved || !state.level) return;
    if (state.level.rule === 'poly') {
      if (G.polyPointerDown) G.polyPointerDown(x, y, hz);
      return;
    }
    var cell = render.pointerToCell(x, y, state.level);
    if (!cell) return;
    var existing = logic.findRectAt(state.placed, cell.r, cell.c);
    if (existing >= 0) {
      G.removeRectAtIndex(existing);
      return;
    }
    if (state.level.blocked && logic.isBlockedCell(state.level, cell.r, cell.c)) return; // 石头/空缺格不能起拖
    // 冰格: first tap melts (undo-free); do not start a drag on a still-frozen cell
    if (logic.isFrozenCell(state.level, cell.r, cell.c, state.melted || {})) {
      G.meltIceAt(cell.r, cell.c);
      return;
    }
    // 锁格: locked until an orthogonally adjacent block is placed
    if (logic.isLockedCellAt(state.level, cell.r, cell.c, state.placed)) {
      audio.playErrorSound();
      render.showToast('先在相邻格放好方块解锁', true);
      return;
    }
    state.drag = {
      startR: cell.r, startC: cell.c, endR: cell.r, endC: cell.c,
      spanRows: 1, spanCols: 1, lastGrowAt: Date.now(), lastGrowAxis: null,
      pointerX: x, pointerY: y,
      _prevPX: x, _prevPY: y,
      velX: 0, velY: 0, dirX: 0, dirY: 0, bulge: 0,
      magX: null, magY: null, magW: null, magH: null,
      magVX: 0, magVY: 0, magVW: 0, magVH: 0,
      stretchX: 1, stretchY: 1, stretchVX: 0, stretchVY: 0,
      _elasticAt: null, lastSpanDir: null,
      _snapFromX: null, _snapFromY: null, _snapFromW: null, _snapFromH: null
    };
  }

  function beginPress(hz) {
    state.pressId = hz.id;
    state.pressPhase = 'down';
    state.pressT = 0;
    state.pendingHit = hz;
    render.setPress(hz.id, 1);
    audio.playClickSound();
  }

  function onTouchMove(x, y) {
    if (ads.isBusy()) return;
    if (state.modal === 'rank' && rankScrollY != null) {
      var rdy = rankScrollY - y;
      if (Math.abs(rdy) >= 2) {
        rankScrollY = y;
        if (typeof wx !== 'undefined' && typeof wx.getOpenDataContext === 'function') {
          try {
            var od = wx.getOpenDataContext();
            if (od && typeof od.postMessage === 'function') {
              od.postMessage({ command: 'scroll', deltaY: rdy });
            }
          } catch (eOd) {}
        }
        if (typeof G.render === 'function') {
          try { G.render(); } catch (eRr) {}
        }
      }
      return;
    }
    if (state.polyTap || (state.drag && state.drag.kind === 'poly')) {
      if (G.polyPointerMove) G.polyPointerMove(x, y);
      return;
    }
    if ((state.screen === 'collection' || state.screen === 'levels' || state.screen === 'chapters') && G.collScrollMove(x, y)) return;
    if (state.pressId) {
      var hz = render.hitTest(x, y);
      if (!hz || hz.id !== state.pressId) {
        // cancelled press
        clearPress();
      }
      return;
    }
    if (!state.drag || state.modal || state.screen !== 'play') return;
    state.drag.pointerX = x;
    state.drag.pointerY = y;
    var pos = G.continuousCellPos(x, y, state.level);
    if (!pos) return;
    var newR = G.hystereticEnd1D(state.drag.startR, state.drag.endR, pos.fr, state.level.rows);
    var newC = G.hystereticEnd1D(state.drag.startC, state.drag.endC, pos.fc, state.level.cols);
    if (newR === state.drag.endR && newC === state.drag.endC) return;
    var oldEndR = state.drag.endR;
    var oldEndC = state.drag.endC;
    state.drag.endR = newR;
    state.drag.endC = newC;
    var nr = logic.normalizeRect(state.drag.startR, state.drag.startC, state.drag.endR, state.drag.endC);
    var rows = nr.h;
    var cols = nr.w;
    // Span change haptic: expand and retract both tap (row/col cover count)
    var prevRows = state.drag.spanRows || 1;
    var prevCols = state.drag.spanCols || 1;
    var grewRow = rows > prevRows;
    var grewCol = cols > prevCols;
    var shrunkRow = rows < prevRows;
    var shrunkCol = cols < prevCols;
    state.drag.spanRows = rows;
    state.drag.spanCols = cols;
    if (grewRow || grewCol || shrunkRow || shrunkCol) {
      state.drag.lastGrowAt = Date.now();
      var axisRow = grewRow || shrunkRow;
      var axisCol = grewCol || shrunkCol;
      state.drag.lastGrowAxis = axisRow && axisCol ? 'both' : (axisRow ? 'row' : 'col');
      // Shrink: pulse must start from the span we just left (2→1), not a spring-overshot ghost (≈3)
      if (shrunkRow || shrunkCol) {
        state.drag.lastSpanDir = (grewRow || grewCol) ? 'both' : 'shrink';
        var blSnap = render.boardLayout;
        if (blSnap && blSnap.cell) {
          var insetSnap = 3;
          var csSnap = blSnap.cell;
          var oldPr = logic.normalizeRect(state.drag.startR, state.drag.startC, oldEndR, oldEndC);
          state.drag._snapFromX = blSnap.x + oldPr.c * csSnap + insetSnap;
          state.drag._snapFromY = blSnap.y + oldPr.r * csSnap + insetSnap;
          state.drag._snapFromW = oldPr.w * csSnap - insetSnap * 2;
          state.drag._snapFromH = oldPr.h * csSnap - insetSnap * 2;
        }
      } else {
        state.drag.lastSpanDir = 'grow';
        state.drag._snapFromX = state.drag._snapFromY = null;
        state.drag._snapFromW = state.drag._snapFromH = null;
      }
      audio.feedbackDragGrow();
    }
  }

  function onTouchEnd(x, y) {
    if (rankScrollY != null) {
      rankScrollY = null;
      return;
    }
    if (ads.isBusy()) { state.drag = null; state.polyTap = null; clearPress(); G.collScrollEnd(x, y, true); return; }
    if (state.polyTap || (state.drag && state.drag.kind === 'poly')) {
      if (G.polyPointerUp) G.polyPointerUp(x, y);
      return;
    }
    if (G.collScrollEnd(x, y, false)) return;
    if (state.pressId && state.pendingHit) {
      var hz = (x != null && y != null) ? render.hitTest(x, y) : state.pendingHit;
      var ok = hz && hz.id === state.pressId;
      var hit = state.pendingHit;
      // Immediately clear pressId and pendingHit to prevent double-firing from duplicate touch/mouse events
      state.pressId = null;
      state.pendingHit = null;
      // Soft bounce then fire (ease overshoot, not a hard scale pop)
      state.pressPhase = 'bounce';
      state.pressT = 0;
      // keep current pressed scale; updatePress eases toward overshoot → 1
      if (ok && hit.id.indexOf('privacy_') === 0) {
        clearPress();
        handleHit(hit);
      } else if (ok) {
        setTimeout(function () {
          clearPress();
          handleHit(hit);
        }, Math.round(PRESS_BOUNCE_MS * 1000));
      } else {
        clearPress();
      }
      return;
    }
    if (!state.drag) return;
    var drag = state.drag;
    state.drag = null;
    var endR = drag.endR;
    var endC = drag.endC;
    var releasePos = (x != null && y != null && state.level)
      ? G.continuousCellPos(x, y, state.level)
      : null;
    if (!releasePos && drag.pointerX != null && state.level) {
      releasePos = G.continuousCellPos(drag.pointerX, drag.pointerY, state.level);
    }
    if (releasePos && state.level) {
      // Re-resolve with hysteresis, then retract if only the outer near-edge was grazed
      endR = G.hystereticEnd1D(drag.startR, endR, releasePos.fr, state.level.rows);
      endC = G.hystereticEnd1D(drag.startC, endC, releasePos.fc, state.level.cols);
      endR = G.releaseRetract1D(drag.startR, endR, releasePos.fr);
      endC = G.releaseRetract1D(drag.startC, endC, releasePos.fc);
    }
    G.placeRect(logic.normalizeRect(drag.startR, drag.startC, endR, endC));
  }

  /** Dispatch a tapped hit zone to the handler its scene registered (G.hitHandlers[id]). */
  function handleHit(hz) {
    var id = hz.id;
    if (Object.prototype.hasOwnProperty.call(G.hitHandlers, id)) G.hitHandlers[id](hz);
  }


  function touchXY(t) {
    return {
      x: t.clientX != null ? t.clientX : (t.x != null ? t.x : 0),
      y: t.clientY != null ? t.clientY : (t.y != null ? t.y : 0)
    };
  }

  function bindInput() {
    if (typeof wx !== 'undefined' && wx.onTouchStart) {
      wx.onTouchStart(function (e) {
        var t = e.touches && e.touches[0];
        if (!t) return;
        var p = touchXY(t);
        onTouchStart(p.x, p.y);
      });
      wx.onTouchMove(function (e) {
        var t = e.touches && e.touches[0];
        if (!t) return;
        var p = touchXY(t);
        onTouchMove(p.x, p.y);
      });
      wx.onTouchEnd(function (e) {
        var t = e.changedTouches && e.changedTouches[0];
        if (t) {
          var p = touchXY(t);
          onTouchEnd(p.x, p.y);
        } else {
          onTouchEnd();
        }
      });
      wx.onTouchCancel(function () {
        state.drag = null;
        state.polyTap = null;
        G.collScrollEnd(null, null, true);
        clearPress();
      });
      return; // WeChat handles touch directly via wx.onTouch*; do not duplicate-bind on canvas
    }
    if (typeof canvas.addEventListener === 'function') {
      var suppressMouseUntil = 0;
      function localPoint(clientX, clientY) {
        if (canvas.getBoundingClientRect) {
          var rect = canvas.getBoundingClientRect();
          var rw = rect.width || canvas.clientWidth || 1;
          var rh = rect.height || canvas.clientHeight || 1;
          var lw = (render && render.W) || rw;
          var lh = (render && render.H) || rh;
          return { x: (clientX - rect.left) * (lw / rw), y: (clientY - rect.top) * (lh / rh) };
        }
        return { x: clientX, y: clientY };
      }
      canvas.addEventListener('mousedown', function (e) {
        if (Date.now() < suppressMouseUntil) return;
        var p = localPoint(e.clientX, e.clientY);
        onTouchStart(p.x, p.y);
      });
      canvas.addEventListener('mousemove', function (e) {
        if (!e.buttons || Date.now() < suppressMouseUntil) return;
        var p = localPoint(e.clientX, e.clientY);
        onTouchMove(p.x, p.y);
      });
      canvas.addEventListener('mouseup', function (e) {
        if (Date.now() < suppressMouseUntil) return;
        var p = localPoint(e.clientX, e.clientY);
        onTouchEnd(p.x, p.y);
      });
      canvas.addEventListener('touchstart', function (e) {
        if (!e.touches || !e.touches[0]) return;
        suppressMouseUntil = Date.now() + 800;
        if (e.cancelable) e.preventDefault();
        var p = localPoint(e.touches[0].clientX, e.touches[0].clientY);
        onTouchStart(p.x, p.y);
      }, { passive: false });
      canvas.addEventListener('touchmove', function (e) {
        if (!e.touches || !e.touches[0]) return;
        suppressMouseUntil = Date.now() + 800;
        if (e.cancelable) e.preventDefault();
        var p = localPoint(e.touches[0].clientX, e.touches[0].clientY);
        onTouchMove(p.x, p.y);
      }, { passive: false });
      canvas.addEventListener('touchend', function (e) {
        suppressMouseUntil = Date.now() + 800;
        var t = (e.changedTouches && e.changedTouches[0]) || null;
        if (!t) { onTouchEnd(); return; }
        var p = localPoint(t.clientX, t.clientY);
        onTouchEnd(p.x, p.y);
      });
      canvas.addEventListener('touchcancel', function () {
        state.drag = null;
        state.polyTap = null;
        clearPress();
      });
    }
  }

  G.bindInput = bindInput;
  G.clearPress = clearPress;
};
