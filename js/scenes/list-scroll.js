/**
 * Shared vertical list scroll (图鉴 + 选关): rubber band, tap slop, fling.
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */

module.exports = function install(G) {
  var render = G.render, state = G.state;

  /* ---- 图鉴 list scroll (drag + inertia + rubber band). Cards have no tap targets,
   * the only button (home) sits outside the list, so scrolling never fires a tap. ---- */
  var COLL_RUBBER = 0.35;
  var COLL_TAP_SLOP = 8;      // px: more movement than this = scroll, never a tap
  var COLL_FLING_STOP = 40;   // px/s: touching a list moving faster only stops it
  function collScrollStart(x, y) {
    var v = render.collectionView;
    if (!v || y < v.y || y > v.y + v.h) return;
    var c = state.coll || (state.coll = { y: 0, v: 0, drag: null, focus: null });
    var max = v.maxScroll || 0;
    var moving = Math.abs(c.v) > COLL_FLING_STOP || c.y < -0.5 || c.y > max + 0.5;
    c.focus = null;
    c.v = 0;
    c.drag = { startX: x, startY: y, startScroll: c.y, lastY: y, lastT: Date.now(), moved: false, wasFling: moving };
  }
  function collScrollMove(x, y) {
    var c = state.coll, d = c && c.drag;
    if (!d) return false;
    if (!d.moved) {
      var mdx = x - d.startX, mdy = y - d.startY;
      if (mdx * mdx + mdy * mdy < COLL_TAP_SLOP * COLL_TAP_SLOP) return true;
      d.moved = true;
      d.startY = y; // start following from here (no jump by the slop distance)
      d.startScroll = c.y;
      d.lastY = y;
      d.lastT = Date.now();
    }
    var max = (render.collectionView && render.collectionView.maxScroll) || 0;
    if (!max && c.y === 0) return true; // nothing to scroll (tall screen)
    var raw = d.startScroll - (y - d.startY);
    if (raw < 0) raw = raw * COLL_RUBBER;
    else if (raw > max) raw = max + (raw - max) * COLL_RUBBER;
    var now = Date.now();
    var dt = Math.max(1, now - d.lastT) / 1000;
    var inst = -(y - d.lastY) / dt;
    c.v = c.v * 0.35 + inst * 0.65;
    d.lastY = y;
    d.lastT = now;
    c.y = raw;
    return true;
  }
  function collScrollEnd(x, y, cancelled) {
    var c = state.coll, d = c && c.drag;
    if (!d) return false;
    c.drag = null;
    if (!d.moved) {
      c.v = 0;
      // A clean tap (still finger, list at rest) on a card opens it; tapping a fling only stops it
      if (!cancelled && !d.wasFling && (state.screen === 'collection' || state.screen === 'levels' || state.screen === 'chapters') && !state.modal && !state.transition) {
        var hz = render.hitTest(d.startX, d.startY);
        if (hz && hz.id.indexOf('collcard_') === 0) G.tapCollectionCard(hz);
        else if (hz && hz.id.indexOf('lvl_') === 0) G.tapLevelTile(hz);
        else if (hz && hz.id.indexOf('chap_') === 0) G.tapChapterCard(hz);
      }
      return true;
    }
    if (Date.now() - d.lastT > 90) c.v = 0; // finger rested before lifting → no fling
    c.v = Math.max(-2600, Math.min(2600, c.v));
    return true;
  }
  function updateCollScroll(dt) {
    var c = state.coll;
    if ((state.screen !== 'collection' && state.screen !== 'levels' && state.screen !== 'chapters') || !c) return;
    var view = render.collectionView;
    if (!view) return;
    var max = view.maxScroll || 0;
    if (c.focus != null && !c.drag) {
      var row = Math.floor(c.focus / (view.perRow || 2));
      var target = view.inner + row * view.rowStride - (view.h - view.cellH) / 2;
      c.y = Math.max(0, Math.min(max, target));
      c.focus = null;
      c.v = 0;
      return;
    }
    if (c.drag) return;
    if (Math.abs(c.v) > 4) {
      c.y += c.v * dt;
      c.v *= Math.exp(-4.2 * dt);
      if (c.y < 0 || c.y > max) c.v *= Math.exp(-28 * dt); // hit an edge: bleed speed into the rubber band
    } else c.v = 0;
    var bound = c.y < 0 ? 0 : (c.y > max ? max : null);
    if (bound != null && Math.abs(c.v) < 60) {
      c.v = 0;
      c.y += (bound - c.y) * Math.min(1, dt * 14);
      if (Math.abs(bound - c.y) < 0.5) c.y = bound;
    }
  }

  function collScrollWheel(deltaY) {
    if ((state.screen !== 'collection' && state.screen !== 'levels' && state.screen !== 'chapters') || state.modal || state.transition) return false;
    var view = render.collectionView;
    if (!view || !(view.maxScroll > 0)) return false;
    var c = state.coll || (state.coll = { y: 0, v: 0, drag: null, focus: null });
    c.focus = null;
    c.v = 0;
    c.y = Math.max(0, Math.min(view.maxScroll, c.y + deltaY));
    return true;
  }

  G.collScrollEnd = collScrollEnd;
  G.collScrollMove = collScrollMove;
  G.collScrollStart = collScrollStart;
  G.collScrollWheel = collScrollWheel;
  G.updateCollScroll = updateCollScroll;
};
