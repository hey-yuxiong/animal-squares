/**
 * 异形拼块 board layer, tray and win card (Render mixin).
 * Rectangle drag-select drawing stays in level-view.js.
 */
var logic = require('../core/index.js');
var Render = require('../ui/renderer.js').Render;
var COLORS = require('../ui/theme.js').COLORS;
var dragFill = require('../ui/theme.js').dragFill;
var fontSpec = require('../ui/theme.js').fontSpec;
var TYPE = require('../ui/theme.js').TYPE;
var fuseEase = require('../ui/theme.js').fuseEase;
var hexRgba = require('../ui/theme.js').hexRgba;

function cellKey(r, c) { return r + ',' + c; }

/** Clockwise outer loops of a polyomino, in cell-edge coordinates. */
function polyLoops(cells) {
  var set = {};
  var i, r, c, edges, loops, used, k, loop, cur, guard, nxt, parts;
  for (i = 0; i < cells.length; i++) set[cellKey(cells[i].r, cells[i].c)] = 1;
  function has(rr, cc) { return set[cellKey(rr, cc)]; }
  edges = {};
  function add(x1, y1, x2, y2) { edges[x1 + ',' + y1] = [x2, y2]; }
  for (i = 0; i < cells.length; i++) {
    r = cells[i].r;
    c = cells[i].c;
    if (!has(r - 1, c)) add(c, r, c + 1, r);
    if (!has(r, c + 1)) add(c + 1, r, c + 1, r + 1);
    if (!has(r + 1, c)) add(c + 1, r + 1, c, r + 1);
    if (!has(r, c - 1)) add(c, r + 1, c, r);
  }
  loops = [];
  used = {};
  for (k in edges) {
    if (!edges.hasOwnProperty(k) || used[k]) continue;
    loop = [];
    cur = k;
    guard = 0;
    while (cur && !used[cur] && edges[cur] && guard++ < 80) {
      used[cur] = 1;
      parts = cur.split(',');
      loop.push([+parts[0], +parts[1]]);
      nxt = edges[cur];
      cur = nxt[0] + ',' + nxt[1];
      if (cur === k) break;
    }
    if (loop.length >= 4) loops.push(simplifyLoop(loop));
  }
  return loops;
}

function simplifyLoop(loop) {
  var n = loop.length;
  var out = [];
  var i, prev, cur, next, dx1, dy1, dx2, dy2;
  for (i = 0; i < n; i++) {
    prev = loop[(i - 1 + n) % n];
    cur = loop[i];
    next = loop[(i + 1) % n];
    dx1 = cur[0] - prev[0];
    dy1 = cur[1] - prev[1];
    dx2 = next[0] - cur[0];
    dy2 = next[1] - cur[1];
    if (dx1 * dy2 - dy1 * dx2 !== 0) out.push(cur);
  }
  return out.length >= 4 ? out : loop;
}

function insetLoop(loop, inset) {
  var n = loop.length;
  var out = [];
  var i, prev, cur, next, dx1, dy1, dx2, dy2, len1, len2;
  for (i = 0; i < n; i++) {
    prev = loop[(i - 1 + n) % n];
    cur = loop[i];
    next = loop[(i + 1) % n];
    dx1 = cur[0] - prev[0];
    dy1 = cur[1] - prev[1];
    dx2 = next[0] - cur[0];
    dy2 = next[1] - cur[1];
    len1 = Math.abs(dx1) + Math.abs(dy1) || 1;
    len2 = Math.abs(dx2) + Math.abs(dy2) || 1;
    // Inward for a clockwise loop in y-down space.
    out.push([
      cur[0] + (-dy1 / len1 + -dy2 / len2) * inset,
      cur[1] + (dx1 / len1 + dx2 / len2) * inset
    ]);
  }
  return out;
}

/**
 * One connected cover, same inset / radius / stroke language as a mainline rectangle.
 * `cells` use the same grid as originX/originY.
 */
Render.prototype._paintPolyCover = function (cells, originX, originY, cs, fill, stroke, sw) {
  if (!cells || !cells.length || cs < 2) return;
  var ctx = this.ctx;
  // 内缩与圆角严格对齐底层小格子，确保异形覆盖块四角严丝合缝盖住底格不露白角
  var inset = cs >= 44 ? 1.6 : 1.1;
  var tileR = Math.max(4, Math.min(8, cs * 0.16));
  var loops = polyLoops(cells);
  var li, loop, pts, n, i, rad, len, p0, p1;
  ctx.beginPath();
  for (li = 0; li < loops.length; li++) {
    loop = [];
    for (i = 0; i < loops[li].length; i++) {
      loop.push([originX + loops[li][i][0] * cs, originY + loops[li][i][1] * cs]);
    }
    pts = insetLoop(loop, inset);
    n = pts.length;
    rad = tileR;
    for (i = 0; i < n; i++) {
      len = Math.abs(pts[(i + 1) % n][0] - pts[i][0]) + Math.abs(pts[(i + 1) % n][1] - pts[i][1]);
      if (len / 2 < rad) rad = Math.max(2, len / 2);
    }
    p0 = pts[0];
    p1 = pts[1];
    ctx.moveTo((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
    for (i = 1; i <= n; i++) {
      ctx.arcTo(pts[i % n][0], pts[i % n][1], pts[(i + 1) % n][0], pts[(i + 1) % n][1], rad);
    }
    ctx.closePath();
  }
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke && sw) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = sw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
};

/** Animal on the host cell, using the same centering as a mainline block. */
Render.prototype._drawPolyAnimal = function (cells, originX, originY, cs, animalIndex) {
  if (animalIndex == null) return;
  var host = logic.polyHostCell(cells);
  if (!host) return;
  var inset = Math.max(1, Math.min(3, cs * 0.08));
  var side = cs - inset * 2;
  this._drawAnimalInRect(
    { animalIndex: animalIndex, w: 2, h: 2 },
    originX + host.c * cs + inset,
    originY + host.r * cs + inset,
    side, side, cs
  );
};

Render.prototype.drawPolyLayer = function (level, placed, drag, hint) {
  var ctx = this.ctx;
  var bl = this.boardLayout;
  if (!bl) return;
  var cs = bl.cell;
  var self = this;
  ctx.save();
  ctx.beginPath();
  ctx.rect(bl.x, bl.y, bl.w, bl.h);
  ctx.clip();

  var i, piece, cells, past, born, age, settleU, strokeCol, strokeW;
  var now = Date.now();
  var SETTLE_MS = 240;
  for (i = 0; i < (placed || []).length; i++) {
    piece = placed[i];
    cells = logic.polyCells(piece);
    past = logic.PASTELS[(piece.colorIndex || 0) % logic.PASTELS.length];
    born = piece.bornAt || 0;
    age = born ? (now - born) : 9999;
    settleU = age >= SETTLE_MS ? 1 : fuseEase(age / SETTLE_MS);
    strokeW = 2.2 - 0.95 * settleU;
    strokeCol = settleU >= 1
      ? hexRgba('#9B7BFF', 0.22)
      : hexRgba(settleU < 0.55 ? '#2EC4B6' : '#9B7BFF', 0.34 * (1 - settleU) + 0.22 * settleU);
    if (settleU < 0.999) {
      ctx.save();
      ctx.globalAlpha = 0.28 * (1 - settleU);
      this._paintPolyCover(cells, bl.x, bl.y, cs, dragFill(true, 0.5), null, 0);
      ctx.restore();
    }
    this._paintPolyCover(cells, bl.x, bl.y, cs, past, strokeCol, strokeW);
    this._drawPolyAnimal(cells, bl.x, bl.y, cs, piece.animalIndex);
  }

  if (hint && hint.cells && hint.cells.length && !(drag && drag.kind === 'poly')) {
    this._paintPolyCover(hint.cells, bl.x, bl.y, cs, dragFill(true, 0.42), COLORS.tealDeep, 2);
    if (hint.clue != null && hint.clueAt) {
      ctx.fillStyle = COLORS.tealDeep;
      ctx.font = fontSpec(cs * 0.38, '700');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(hint.clue), bl.x + (hint.clueAt.c + 0.5) * cs, bl.y + (hint.clueAt.r + 0.5) * cs + 1);
    }
  }

  if (drag && drag.kind === 'poly') {
    var anchor = logic.polyAnchorAt(level, drag, drag.pointerX, drag.pointerY, bl);
    var ghost = {
      shape: drag.shape,
      rot: drag.rot || 0,
      r: anchor ? anchor.r : 0,
      c: anchor ? anchor.c : 0
    };
    var gCells = logic.polyCells(ghost);
    var onBoard = [];
    for (i = 0; i < gCells.length; i++) {
      if (gCells[i].r >= 0 && gCells[i].c >= 0 && gCells[i].r < level.rows && gCells[i].c < level.cols) onBoard.push(gCells[i]);
    }
    var ok = !!(anchor && logic.polyValidate(level, ghost, placed || []).ok);
    var fill = dragFill(ok, 0.42);
    var stroke = ok ? '#2EC4B6' : '#FF5A5F';
    if (anchor && onBoard.length) this._paintPolyCover(onBoard, bl.x, bl.y, cs, fill, hexRgba(stroke, 0.55), 1.5);
    if (onBoard.length) {
      var host = logic.polyHostCell(onBoard);
      ctx.fillStyle = ok ? COLORS.tealDeep : COLORS.danger;
      ctx.font = fontSpec(cs * 0.38, '700');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(logic.shapeSize(drag.shape)), bl.x + (host.c + 0.5) * cs, bl.y + (host.r + 0.5) * cs + 1);
    }
  }

  if (this.flashBad && this.flashBad.poly && Date.now() < this.flashUntil) {
    var fCells = this.flashBad.cells || [];
    ctx.save();
    ctx.globalAlpha = 0.85;
    self._paintPolyCover(fCells, bl.x, bl.y, cs, 'rgba(209,52,56,0.28)', COLORS.danger, 1.5);
    ctx.restore();
  } else if (this.flashBad && this.flashBad.poly) {
    this.flashBad = null;
  }
  ctx.restore();
};

Render.prototype.drawPolyTray = function (state) {
  var ctx = this.ctx;
  var W = this.W;
  var bl = this.boardLayout;
  var level = state.level;
  if (!bl || !level || !bl.trayMetrics) return;
  var m = bl.trayMetrics;
  var tray = state.polyTray || [];
  var x0 = Math.max(m.pad, (W - (m.cols * m.slot + (m.cols - 1) * m.gap)) / 2);
  var y0 = bl.trayY + 4;
  ctx.save();
  ctx.font = fontSpec(TYPE.micro, '700');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLORS.inkMuted;
  ctx.fillText('拖到数字上', m.pad, bl.trayY + 2);
  var help = '怎么玩';
  var helpW = ctx.measureText(help).width + 16;
  var helpX = W - m.pad - helpW;
  this.fillRound(helpX, bl.trayY, helpW, 18, 9, COLORS.purpleSoft, hexRgba(COLORS.purple, 0.45), 1);
  ctx.fillStyle = COLORS.purpleDeep;
  ctx.textAlign = 'center';
  ctx.fillText(help, helpX + helpW / 2, bl.trayY + 2);
  this.addHit('poly_help', helpX, bl.trayY - 4, helpW, 26);
  var i, piece, col, row, sx, sy, local, maxR, maxC, k, ox, oy, past, label;
  var dragging = state.drag && state.drag.kind === 'poly' ? state.drag.uid : null;
  for (i = 0; i < tray.length; i++) {
    piece = tray[i];
    col = i % m.cols;
    row = Math.floor(i / m.cols);
    sx = x0 + col * (m.slot + m.gap);
    sy = y0 + 16 + row * (m.slot + 18);
    var selected = state.polySelected === piece.uid;
    this.fillRound(sx, sy, m.slot, m.slot, 14, selected ? COLORS.orangeSoft : 'rgba(255,255,255,0.92)',
      selected ? COLORS.orange : hexRgba(COLORS.orange, 0.35), selected ? 2 : 1.25);
    local = logic.polyCells({ shape: piece.shape, rot: piece.rot || 0, r: 0, c: 0 });
    maxR = 0;
    maxC = 0;
    for (k = 0; k < local.length; k++) {
      if (local[k].r > maxR) maxR = local[k].r;
      if (local[k].c > maxC) maxC = local[k].c;
    }
    var mini = Math.max(8, Math.floor((m.slot - 18) / Math.max(maxR + 1, maxC + 1, 1)));
    var gridW = (maxC + 1) * mini;
    var gridH = (maxR + 1) * mini;
    var labelBand = 14;
    ox = sx + (m.slot - gridW) / 2;
    oy = sy + (m.slot - labelBand - gridH) / 2;
    past = logic.PASTELS[(piece.colorIndex || 0) % logic.PASTELS.length];
    ctx.save();
    if (dragging === piece.uid) ctx.globalAlpha = 0.35;
    this._paintPolyCover(local, ox, oy, mini, past, hexRgba('#9B7BFF', 0.28), 1.25);
    ctx.restore();
    label = logic.shapeFamily(piece.shape) + logic.shapeSize(piece.shape);
    ctx.font = fontSpec(TYPE.micro, '700');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = COLORS.orangeDeep;
    ctx.fillText(label, sx + m.slot / 2, sy + m.slot - 3);
    this.addHit('poly_piece_' + i, sx, sy, m.slot, m.slot, { index: i });
  }
  ctx.restore();
};

/**
 * Floating drag proxy following the pointer in hand.
 * Rendered on top of both the board and the blank tray gap with a soft drop shadow,
 * ensuring clear visual feedback across the entire drag path.
 */
Render.prototype.drawPolyFloating = function (level, drag) {
  if (!drag || drag.kind !== 'poly' || drag.pointerX == null || drag.pointerY == null) return;
  var ctx = this.ctx;
  var bl = this.boardLayout;
  if (!bl || !bl.cell) return;

  var cs = bl.cell;
  var local = logic.polyCells({ shape: drag.shape, rot: drag.rot || 0, r: 0, c: 0 });
  if (!local || !local.length) return;

  var i, sr = 0, sc = 0;
  for (i = 0; i < local.length; i++) {
    sr += local[i].r;
    sc += local[i].c;
  }
  var midR = sr / local.length;
  var midC = sc / local.length;

  var cx = drag.pointerX;
  var cy = drag.pointerY;

  var ox = cx - (midC + 0.5) * cs;
  var oy = cy - (midR + 0.5) * cs;

  var past = logic.PASTELS[(drag.colorIndex || 0) % logic.PASTELS.length];
  var anchor = logic.polyAnchorAt(level, drag, cx, cy, bl);

  ctx.save();
  // 1. Soft elevated drop shadow under the piece
  this._paintPolyCover(local, ox + 2, oy + 7, cs, 'rgba(30, 20, 10, 0.16)', null, 0);

  // 2. Translucent floating body with soft outline
  // If anchored on board, slightly more translucent so player sees grid cells underneath clearly
  ctx.globalAlpha = anchor ? 0.78 : 0.94;
  this._paintPolyCover(local, ox, oy, cs, past, hexRgba('#9B7BFF', 0.65), 2.2);

  // 3. Size badge / number in the host cell
  var host = logic.polyHostCell(local);
  if (host) {
    ctx.fillStyle = COLORS.inkBoard;
    ctx.font = fontSpec(cs * 0.44, '700');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(logic.shapeSize(drag.shape)), ox + (host.c + 0.5) * cs, oy + (host.r + 0.5) * cs + 1);
  }
  ctx.restore();
};

/**
 * In-game contextual interactive guide on sample 0 (Plan A):
 * Pulsing glow, floating speech bubble tips, and a sliding hand gesture.
 */
Render.prototype.drawPolyInteractiveGuide = function (state) {
  var g = state.polyGuide;
  if (!g || g.stage === 'done') return;
  var bl = this.boardLayout;
  if (!bl || !bl.trayMetrics || !state.level) return;
  var m = bl.trayMetrics;
  var W = this.W;
  var cs = bl.cell;
  var ctx = this.ctx;

  var tray = state.polyTray || [];
  var targetIdx = -1;
  var i;
  for (i = 0; i < tray.length; i++) {
    if (tray[i].uid === g.targetUid) { targetIdx = i; break; }
  }
  if (targetIdx < 0) return;

  var x0 = Math.max(m.pad, (W - (m.cols * m.slot + (m.cols - 1) * m.gap)) / 2);
  var y0 = bl.trayY + 4;
  var col = targetIdx % m.cols;
  var row = Math.floor(targetIdx / m.cols);
  var sx = x0 + col * (m.slot + m.gap);
  var sy = y0 + 16 + row * (m.slot + 18);
  var slot = m.slot;

  var pulse = 0.5 + 0.5 * Math.sin(Date.now() / 200);

  if (g.stage === 'select') {
    ctx.save();
    var expand = 3 + pulse * 3;
    ctx.strokeStyle = hexRgba(COLORS.orange, 0.65 + pulse * 0.35);
    ctx.lineWidth = 2.5;
    this.roundRect(sx - expand, sy - expand, slot + expand * 2, slot + expand * 2, 16);
    ctx.stroke();

    var bw = 100, bh = 26;
    var bx = sx + slot / 2 - bw / 2;
    var by = sy - bh - 10 - pulse * 3;
    this.fillRound(bx, by, bw, bh, 13, COLORS.orangeDeep, '#fff', 1.5);
    ctx.beginPath();
    ctx.moveTo(sx + slot / 2 - 5, by + bh);
    ctx.lineTo(sx + slot / 2 + 5, by + bh);
    ctx.lineTo(sx + slot / 2, by + bh + 5);
    ctx.closePath();
    ctx.fillStyle = COLORS.orangeDeep;
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = fontSpec(TYPE.micro, '700');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('点一下选中', sx + slot / 2, by + bh / 2);
    ctx.restore();

  } else if (g.stage === 'rotate') {
    ctx.save();
    var expand = 3 + pulse * 3;
    ctx.strokeStyle = hexRgba(COLORS.teal, 0.75 + pulse * 0.25);
    ctx.lineWidth = 2.5;
    this.roundRect(sx - expand, sy - expand, slot + expand * 2, slot + expand * 2, 16);
    ctx.stroke();

    var bw = 112, bh = 26;
    var bx = sx + slot / 2 - bw / 2;
    var by = sy - bh - 10 - pulse * 3;
    this.fillRound(bx, by, bw, bh, 13, COLORS.tealDeep, '#fff', 1.5);
    ctx.beginPath();
    ctx.moveTo(sx + slot / 2 - 5, by + bh);
    ctx.lineTo(sx + slot / 2 + 5, by + bh);
    ctx.lineTo(sx + slot / 2, by + bh + 5);
    ctx.closePath();
    ctx.fillStyle = COLORS.tealDeep;
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = fontSpec(TYPE.micro, '700');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('再点一次旋转', sx + slot / 2, by + bh / 2);
    ctx.restore();

  } else if (g.stage === 'drag') {
    var targetSol = (state.level && state.level.solution && state.level.solution[0]) || { shape: 'L4', rot: 1, r: 0, c: 0 };
    var targetCells = logic.polyCells(targetSol);
    ctx.save();
    var fill = hexRgba(COLORS.tealBright, 0.22 + pulse * 0.15);
    this._paintPolyCover(targetCells, bl.x, bl.y, cs, fill, COLORS.teal, 2);

    if (state.drag && state.drag.kind === 'poly') {
      ctx.restore();
      return;
    }

    var fromX = sx + slot / 2;
    var fromY = sy + slot / 2;

    var sumR = 0, sumC = 0;
    for (var ci = 0; ci < targetCells.length; ci++) {
      sumR += targetCells[ci].r;
      sumC += targetCells[ci].c;
    }
    var midR = sumR / targetCells.length;
    var midC = sumC / targetCells.length;
    var toX = bl.x + (midC + 0.5) * cs;
    var toY = bl.y + (midR + 0.5) * cs;

    var animU = (Date.now() % 1600) / 1600;
    var curX = fromX + (toX - fromX) * animU;
    var curY = fromY + (toY - fromY) * animU;

    for (var d = 0.2; d <= 0.8; d += 0.2) {
      var dotU = (animU - d + 1) % 1;
      var dx = fromX + (toX - fromX) * dotU;
      var dy = fromY + (toY - fromY) * dotU;
      ctx.beginPath();
      ctx.arc(dx, dy, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = hexRgba(COLORS.teal, (1 - d) * 0.45);
      ctx.fill();
    }

    this.fillRound(curX - 20, curY - 20, 40, 40, 20, 'rgba(255,255,255,0.95)', COLORS.teal, 2);
    ctx.font = fontSpec(14, '700');
    ctx.fillStyle = COLORS.tealDeep;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('拖动', curX, curY + 1);

    ctx.font = fontSpec(TYPE.micro, '700');
    ctx.fillStyle = COLORS.tealDeep;
    ctx.textAlign = 'center';
    ctx.fillText('按住拖到上方数字 4', W / 2, bl.trayY - 10);
    ctx.restore();
  }
};

Render.prototype.drawPolyGuide = function () {
  var lines = [
    '1. 点按选中：点托盘中的拼块',
    '2. 旋转方向：再点同一块或点底栏旋转',
    '3. 拖入棋盘：块内格数需等于所在数字',
    '4. 铺满过关：每块独立盖住 1 个数字'
  ];
  this.drawModalCard('怎么玩', lines, [
    { id: 'polyguide_skip', label: '开始挑战', style: 'teal' }
  ]);
};

Render.prototype.drawPolyWin = function (state) {
  var ads = require('../platform/ads.js');
  var last = (state.polyIndex || 0) >= logic.polySampleCount() - 1;
  var wallet = (this.game && this.game.wallet) || state.wallet || {};
  var canDouble = !last && ads.rewardedConfigured && ads.rewardedConfigured() && ((wallet.hints || 0) < logic.HINT_CAP) && !state.polyDoubleClaimed;
  var buttons;
  if (last) {
    buttons = [
      { id: 'polywin_home', label: '回首页', style: 'orange' },
      { id: 'polywin_retry', label: '再拼一次', style: 'secondary' }
    ];
  } else if (canDouble) {
    buttons = [
      { id: 'polywin_double', label: '再领 2 次提示', style: 'orange' },
      { id: 'polywin_next', label: '继续下一关', style: 'orangeSoft' },
      { id: 'polywin_retry', label: '再拼一次', style: 'secondary' }
    ];
  } else {
    buttons = [
      { id: 'polywin_next', label: '下一关', style: 'orange' },
      { id: 'polywin_retry', label: '再拼一次', style: 'secondary' }
    ];
  }
  this.drawModalCard('拼好了', ['每块都盖住了自己的数字', '棋盘已经铺满'], buttons);
};
