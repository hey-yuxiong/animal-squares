/**
 * 异形拼块 (polyomino cover) — sample mode, separate from the main-line rectangle drag.
 *
 * v1 rule (cover-complete + area clue, same spirit as 数字 = 面积):
 *   - The tray holds fixed L / T pieces. Rotate in 90° steps. No flip.
 *   - A piece may be placed only if it lies on the board, does not overlap,
 *     and covers exactly one clue whose value equals the piece's cell count.
 *   - Win when every cell is covered (which forces every clue to be used).
 *   - Samples are hand-locked and checked unique under that rule.
 *   - They do not stack blocked / dir / seed / ice, and they are not in VARIANT_ORDER.
 *
 * Animal-identity clues are intentionally not enforced yet. `clueHooks` is reserved
 * so a later pass can require a named animal on the clue cell without changing placement.
 */
var SHAPES = {
  // L tromino. Mirrors are rotations, so one shape is enough.
  L3: { family: 'L', cells: [[0, 0], [1, 0], [1, 1]] },
  // L tetromino, one chirality. The mirror is J4 and is not in the v1 samples.
  L4: { family: 'L', cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
  // T tetromino. Mirrors are rotations.
  T4: { family: 'T', cells: [[0, 0], [0, 1], [0, 2], [1, 1]] }
};

function shapeCells(shape) {
  var spec = SHAPES[shape];
  if (!spec) return [];
  return spec.cells;
}

function shapeSize(shape) {
  return shapeCells(shape).length;
}

function shapeFamily(shape) {
  return (SHAPES[shape] && SHAPES[shape].family) || '?';
}

/** Rotate local cells `rot` times clockwise and shift so min row/col is 0. */
function rotateCells(cells, rot) {
  var turns = ((rot % 4) + 4) % 4;
  var cur = cells;
  var k, i, r, c, nr, nc, minR, minC, next;
  for (k = 0; k < turns; k++) {
    next = [];
    for (i = 0; i < cur.length; i++) {
      r = cur[i][0];
      c = cur[i][1];
      nr = c;
      nc = -r;
      next.push([nr, nc]);
    }
    cur = next;
  }
  minR = 1e9;
  minC = 1e9;
  for (i = 0; i < cur.length; i++) {
    if (cur[i][0] < minR) minR = cur[i][0];
    if (cur[i][1] < minC) minC = cur[i][1];
  }
  next = [];
  for (i = 0; i < cur.length; i++) next.push([cur[i][0] - minR, cur[i][1] - minC]);
  return next;
}

function polyLocalCells(piece) {
  return rotateCells(shapeCells(piece.shape), piece.rot || 0);
}

function polyCells(piece) {
  var local = polyLocalCells(piece);
  var out = [];
  var i;
  for (i = 0; i < local.length; i++) {
    out.push({ r: local[i][0] + piece.r, c: local[i][1] + piece.c });
  }
  return out;
}

/** Occupied cell nearest the piece centroid. Stickers sit on this cell's center. */
function polyHostCell(cells) {
  if (!cells || !cells.length) return null;
  var sr = 0, sc = 0, i, d, best, bestD;
  for (i = 0; i < cells.length; i++) { sr += cells[i].r; sc += cells[i].c; }
  sr /= cells.length;
  sc /= cells.length;
  best = cells[0];
  bestD = 1e9;
  for (i = 0; i < cells.length; i++) {
    d = (cells[i].r - sr) * (cells[i].r - sr) + (cells[i].c - sc) * (cells[i].c - sc);
    if (d < bestD - 1e-9 || (Math.abs(d - bestD) < 1e-9 && (cells[i].r < best.r || (cells[i].r === best.r && cells[i].c < best.c)))) {
      bestD = d;
      best = cells[i];
    }
  }
  return { r: best.r, c: best.c };
}

function cellKey(r, c) { return r + ',' + c; }

function polyFindAt(placed, r, c) {
  var key = cellKey(r, c);
  var i, j, cells;
  for (i = (placed ? placed.length : 0) - 1; i >= 0; i--) {
    cells = polyCells(placed[i]);
    for (j = 0; j < cells.length; j++) {
      if (cellKey(cells[j].r, cells[j].c) === key) return i;
    }
  }
  return -1;
}

function occupiedMap(placed) {
  var map = {};
  var i, j, cells;
  for (i = 0; i < placed.length; i++) {
    cells = polyCells(placed[i]);
    for (j = 0; j < cells.length; j++) map[cellKey(cells[j].r, cells[j].c)] = true;
  }
  return map;
}

/**
 * Placement check for one polyomino.
 * `piece` is { shape, rot, r, c } with (r, c) the anchor of the normalized rotation.
 */
function polyValidate(level, piece, placed) {
  if (!level || !piece || !SHAPES[piece.shape]) return { ok: false, reason: '放不下' };
  var cells = polyCells(piece);
  var n = cells.length;
  var i, cell, v, clues = 0, clueVal = null;
  var occ = occupiedMap(placed || []);
  for (i = 0; i < n; i++) {
    cell = cells[i];
    if (cell.r < 0 || cell.c < 0 || cell.r >= level.rows || cell.c >= level.cols) {
      return { ok: false, reason: '放不下' };
    }
    if (occ[cellKey(cell.r, cell.c)]) return { ok: false, reason: '放不下' };
    v = level.clues[cell.r][cell.c];
    if (v != null) {
      clues++;
      clueVal = v;
    }
  }
  if (clues === 0) return { ok: false, reason: '要盖住一个数字' };
  if (clues > 1) return { ok: false, reason: '只能盖一个数字' };
  if (clueVal !== n) return { ok: false, reason: '数字要等于格数' };
  return { ok: true };
}

function polyIsSolved(level, placed) {
  if (!level || level.rule !== 'poly') return false;
  var total = level.rows * level.cols;
  var seen = {};
  var count = 0;
  var i, j, cells, key, others;
  if (!placed || !placed.length) return false;
  for (i = 0; i < placed.length; i++) {
    others = [];
    for (j = 0; j < placed.length; j++) if (j !== i) others.push(placed[j]);
    if (!polyValidate(level, placed[i], others).ok) return false;
    cells = polyCells(placed[i]);
    for (j = 0; j < cells.length; j++) {
      key = cellKey(cells[j].r, cells[j].c);
      if (seen[key]) return false;
      seen[key] = true;
      count++;
    }
  }
  if (count !== total) return false;
  // Every authored clue must sit under some piece (already implied by full cover).
  var r, c;
  for (r = 0; r < level.rows; r++) {
    for (c = 0; c < level.cols; c++) {
      if (level.clues[r][c] != null && !seen[cellKey(r, c)]) return false;
    }
  }
  return true;
}

function placementsFor(shape, rows, cols, allowedRot) {
  var list = [];
  var seen = {};
  var rot, local, i, maxR, maxC, r, c, abs, sig, cells, k;
  for (rot = 0; rot < 4; rot++) {
    if (allowedRot && !allowedRot[rot]) continue;
    local = rotateCells(shapeCells(shape), rot);
    maxR = 0;
    maxC = 0;
    for (i = 0; i < local.length; i++) {
      if (local[i][0] > maxR) maxR = local[i][0];
      if (local[i][1] > maxC) maxC = local[i][1];
    }
    for (r = 0; r <= rows - (maxR + 1); r++) {
      for (c = 0; c <= cols - (maxC + 1); c++) {
        cells = [];
        sig = [];
        for (i = 0; i < local.length; i++) {
          cells.push({ r: local[i][0] + r, c: local[i][1] + c });
          sig.push((local[i][0] + r) * cols + (local[i][1] + c));
        }
        sig.sort(function (a, b) { return a - b; });
        k = sig.join(',');
        if (seen[k]) continue;
        seen[k] = 1;
        abs = { shape: shape, rot: rot, r: r, c: c, cells: cells, key: shape + ':' + k };
        list.push(abs);
      }
    }
  }
  return list;
}

/**
 * Count distinct full covers of `clues` by the multiset `pieceNames`.
 * `onlyRot0` restricts every piece to its canonical orientation (used to prove a sample needs a turn).
 * Returns { count, example } where example is one list of placements (capped at the first found).
 */
function countCovers(rows, cols, pieceNames, clues, onlyRot0) {
  var allowed = onlyRot0 ? { 0: true } : null;
  var cache = {};
  function optsFor(shape) {
    if (!cache[shape]) cache[shape] = placementsFor(shape, rows, cols, allowed);
    return cache[shape];
  }
  var pieces = pieceNames.slice().sort();
  var total = rows * cols;
  var clueAt = {};
  var ci;
  for (ci = 0; ci < clues.length; ci++) clueAt[cellKey(clues[ci].r, clues[ci].c)] = ci;
  var count = 0;
  var example = null;
  var stack = [];

  function rec(i, occ, used) {
    if (count > 1 && example) return;
    if (i === pieces.length) {
      var n = 0;
      var kk;
      for (kk in occ) if (occ.hasOwnProperty(kk)) n++;
      if (n !== total) return;
      count++;
      if (!example) {
        example = stack.map(function (p) {
          return { shape: p.shape, rot: p.rot, r: p.r, c: p.c };
        });
      }
      return;
    }
    var shape = pieces[i];
    var opts = optsFor(shape);
    var minK = (i > 0 && pieces[i - 1] === shape) ? (stack[i - 1]._k + 1) : 0;
    var k, opt, j, cell, bit, clash, clueI, ck, nextOcc, nextUsed;
    for (k = minK; k < opts.length; k++) {
      opt = opts[k];
      clash = false;
      clueI = -1;
      for (j = 0; j < opt.cells.length; j++) {
        cell = opt.cells[j];
        ck = cellKey(cell.r, cell.c);
        if (occ[ck]) { clash = true; break; }
        if (clueAt.hasOwnProperty(ck)) {
          if (clueI >= 0) { clash = true; break; }
          clueI = clueAt[ck];
        }
      }
      if (clash || clueI < 0) continue;
      if (used[clueI]) continue;
      if (clues[clueI].v !== opt.cells.length) continue;
      nextOcc = {};
      for (bit in occ) if (occ.hasOwnProperty(bit)) nextOcc[bit] = true;
      for (j = 0; j < opt.cells.length; j++) nextOcc[cellKey(opt.cells[j].r, opt.cells[j].c)] = true;
      nextUsed = used.slice();
      nextUsed[clueI] = 1;
      opt._k = k;
      stack[i] = opt;
      rec(i + 1, nextOcc, nextUsed);
      if (count > 1 && example) return;
    }
  }

  rec(0, {}, clues.map(function () { return 0; }));
  return { count: count, example: example };
}

function clueOnPiece(placement, rows, cols) {
  // Top-most, then left-most cell. Stable and usually not a shared corner guess.
  var best = placement.cells[0];
  var i, cell;
  for (i = 1; i < placement.cells.length; i++) {
    cell = placement.cells[i];
    if (cell.r < best.r || (cell.r === best.r && cell.c < best.c)) best = cell;
  }
  return { r: best.r, c: best.c, v: placement.cells.length, shape: placement.shape };
}

function sortedPieceCells(placement) {
  return placement.cells.slice().sort(function (a, b) {
    return a.r - b.r || a.c - b.c;
  });
}

/**
 * Search a piece multiset for one full cover whose clues make a unique solution.
 * Clues start at each piece's top-left cell, then move one clue at a time.
 * opts.requireTurn (default true): the cover must be impossible if rotation is forbidden.
 * This is a dev search. Playable levels are the locked POLY_LEVELS table, not this function.
 */
function discoverLevel(rows, cols, pieceNames, limitTilings, opts) {
  opts = opts || {};
  var requireTurn = opts.requireTurn !== false;
  var total = rows * cols;
  var sum = 0;
  var i;
  for (i = 0; i < pieceNames.length; i++) sum += shapeSize(pieceNames[i]);
  if (sum !== total) return null;
  var pieces = pieceNames.slice().sort();
  var cache = {};
  function optsFor(shape) {
    if (!cache[shape]) cache[shape] = placementsFor(shape, rows, cols, null);
    return cache[shape];
  }
  var found = [];
  var stack = [];
  var cap = limitTilings || 24;

  function rec(i, occ) {
    if (found.length >= cap) return;
    if (i === pieces.length) {
      found.push(stack.map(function (p) {
        return { shape: p.shape, rot: p.rot, r: p.r, c: p.c, cells: p.cells };
      }));
      return;
    }
    var shape = pieces[i];
    var options = optsFor(shape);
    var minK = (i > 0 && pieces[i - 1] === shape) ? (stack[i - 1]._k + 1) : 0;
    var k, opt, j, clash, next, ck;
    for (k = minK; k < options.length; k++) {
      opt = options[k];
      clash = false;
      for (j = 0; j < opt.cells.length; j++) {
        ck = cellKey(opt.cells[j].r, opt.cells[j].c);
        if (occ[ck]) { clash = true; break; }
      }
      if (clash) continue;
      next = {};
      for (ck in occ) if (occ.hasOwnProperty(ck)) next[ck] = true;
      for (j = 0; j < opt.cells.length; j++) next[cellKey(opt.cells[j].r, opt.cells[j].c)] = true;
      opt._k = k;
      stack[i] = opt;
      rec(i + 1, next);
      if (found.length >= cap) return;
    }
  }
  rec(0, {});

  function clueAt(cell, size) { return { r: cell.r, c: cell.c, v: size }; }

  function accept(clues) {
    var free = countCovers(rows, cols, pieceNames, clues, false);
    if (free.count !== 1 || !free.example) return null;
    if (requireTurn && countCovers(rows, cols, pieceNames, clues, true).count !== 0) return null;
    var rank = { L3: 0, L4: 1, T4: 2 };
    var ordered = pieceNames.slice().sort(function (a, b) { return (rank[a] - rank[b]) || (a < b ? -1 : 1); });
    return {
      rows: rows,
      cols: cols,
      pieces: ordered.map(function (s) { return { shape: s }; }),
      solution: free.example,
      clueCells: clues.map(function (q) { return { r: q.r, c: q.c, v: q.v }; })
    };
  }

  var t, pi, ci;
  for (t = 0; t < found.length; t++) {
    var tiling = found[t];
    var locals = tiling.map(sortedPieceCells);
    var base = locals.map(function (cells) { return clueAt(cells[0], cells.length); });
    var hit = accept(base);
    if (hit) return hit;
    if (opts.varyClues === false) continue;
    for (pi = 0; pi < locals.length; pi++) {
      for (ci = 1; ci < locals[pi].length; ci++) {
        var alt = base.map(function (q) { return { r: q.r, c: q.c, v: q.v }; });
        alt[pi] = clueAt(locals[pi][ci], locals[pi].length);
        hit = accept(alt);
        if (hit) return hit;
      }
    }
  }
  return null;
}

/** Dev-only: fixed, reproducible candidate list. Not used by the running game. */
function catalogPolyLevels(maxLevels) {
  var shapes = ['L3', 'L4', 'T4'];
  var sets = [];
  function rec(start, acc) {
    if (acc.length >= 3) sets.push(acc.slice());
    if (acc.length >= 6) return;
    var i;
    for (i = start; i < shapes.length; i++) {
      acc.push(shapes[i]);
      rec(i, acc);
      acc.pop();
    }
  }
  rec(0, []);
  var found = [];
  var seen = {};
  var s, area, r, c, key, level, names;
  for (s = 0; s < sets.length; s++) {
    names = sets[s];
    area = 0;
    for (r = 0; r < names.length; r++) area += shapeSize(names[r]);
    for (r = 3; r <= 6; r++) {
      if (area % r) continue;
      c = area / r;
      if (c < 3 || c > 8 || c < r) continue;
      key = r + 'x' + c + ':' + names.join('+');
      if (seen[key]) continue;
      level = discoverLevel(r, c, names, 8, { requireTurn: true });
      if (!level) continue;
      seen[key] = 1;
      found.push(level);
    }
  }
  found.sort(function (a, b) {
    var ap = a.pieces.length, bp = b.pieces.length;
    var aa = a.rows * a.cols, ba = b.rows * b.cols;
    if (ap !== bp) return ap - bp;
    if (aa !== ba) return aa - ba;
    if (a.cols !== b.cols) return a.cols - b.cols;
    return a.rows - b.rows;
  });
  if (maxLevels && found.length > maxLevels) found.length = maxLevels;
  return found;
}

/**
 * Tray geometry shared by layout and drawing so the board reserves the same band.
 * Up to six pieces stay on one row; the slot shrinks to fit the width.
 */
function polyTrayMetrics(pieceCount, width) {
  var n = Math.max(0, pieceCount | 0);
  var pad = 16;
  var gap = 8;
  var inner = Math.max(160, Math.min(width || 375, 480) - pad * 2);
  var slot = 52;
  var cols = Math.max(1, n || 1);
  if (n > 0) {
    var fit = Math.floor((inner - gap * (n - 1)) / n);
    if (fit >= 44) slot = Math.min(52, fit);
    else if (fit >= 36) slot = fit;
    else {
      cols = Math.max(1, Math.floor((inner + gap) / (44 + gap)));
      slot = 44;
    }
  }
  var rows = Math.max(1, Math.ceil((n || 1) / cols));
  return {
    slot: slot,
    gap: gap,
    pad: pad,
    cols: cols,
    rows: rows,
    height: 28 + rows * (slot + 18)
  };
}

/**
 * Locked playable list (2026-11-07). Sixteen landscape covers, easiest first.
 * Each one is unique under the area-clue rule and impossible without a 90° turn.
 * Built by catalog search, then frozen here so a session always plays the same boards.
 * They live only in the 异形拼块 mode (home button → 下一题). Not in VARIANT_ORDER.
 * Regenerate candidates with `node js/core/polyomino.js --catalog`, then re-lock and retest.
 */
var POLY_LEVELS = (function () {
  try {
    var data = require('./poly-levels-data.js');
    if (Array.isArray(data) && data.length >= 50) return data;
  } catch (e) {}
  return [
  {
    id: 'poly-1',
    name: '入门',
    diff: '简单',
    rows: 3,
    cols: 4,
    pieces: [
      {
        shape: 'L4'
      },
      {
        shape: 'T4'
      },
      {
        shape: 'T4'
      }
    ],
    solution: [
      {
        shape: 'L4',
        rot: 1,
        r: 0,
        c: 0
      },
      {
        shape: 'T4',
        rot: 1,
        r: 0,
        c: 2
      },
      {
        shape: 'T4',
        rot: 2,
        r: 1,
        c: 0
      }
    ],
    clueCells: [
      {
        r: 0,
        c: 0,
        v: 4
      },
      {
        r: 0,
        c: 3,
        v: 4
      },
      {
        r: 1,
        c: 1,
        v: 4
      }
    ]
  },
  {
    id: 'poly-2',
    name: '简单',
    diff: '简单',
    rows: 3,
    cols: 4,
    pieces: [
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      }
    ],
    solution: [
      {
        shape: 'L3',
        rot: 0,
        r: 1,
        c: 0
      },
      {
        shape: 'L3',
        rot: 0,
        r: 1,
        c: 2
      },
      {
        shape: 'L3',
        rot: 2,
        r: 0,
        c: 0
      },
      {
        shape: 'L3',
        rot: 2,
        r: 0,
        c: 2
      }
    ],
    clueCells: [
      {
        r: 1,
        c: 0,
        v: 3
      },
      {
        r: 1,
        c: 2,
        v: 3
      },
      {
        r: 0,
        c: 0,
        v: 3
      },
      {
        r: 0,
        c: 2,
        v: 3
      }
    ]
  },
  {
    id: 'poly-3',
    name: '简单',
    diff: '简单',
    rows: 3,
    cols: 5,
    pieces: [
      {
        shape: 'L3'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'T4'
      }
    ],
    solution: [
      {
        shape: 'L3',
        rot: 0,
        r: 0,
        c: 1
      },
      {
        shape: 'L4',
        rot: 0,
        r: 0,
        c: 0
      },
      {
        shape: 'L4',
        rot: 3,
        r: 1,
        c: 2
      },
      {
        shape: 'T4',
        rot: 0,
        r: 0,
        c: 2
      }
    ],
    clueCells: [
      {
        r: 0,
        c: 1,
        v: 3
      },
      {
        r: 0,
        c: 0,
        v: 4
      },
      {
        r: 1,
        c: 4,
        v: 4
      },
      {
        r: 0,
        c: 2,
        v: 4
      }
    ]
  },
  {
    id: 'poly-4',
    name: '简单',
    diff: '简单',
    rows: 4,
    cols: 4,
    pieces: [
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      }
    ],
    solution: [
      {
        shape: 'L4',
        rot: 0,
        r: 0,
        c: 0
      },
      {
        shape: 'L4',
        rot: 1,
        r: 0,
        c: 1
      },
      {
        shape: 'L4',
        rot: 2,
        r: 1,
        c: 2
      },
      {
        shape: 'L4',
        rot: 3,
        r: 2,
        c: 0
      }
    ],
    clueCells: [
      {
        r: 0,
        c: 0,
        v: 4
      },
      {
        r: 0,
        c: 1,
        v: 4
      },
      {
        r: 1,
        c: 2,
        v: 4
      },
      {
        r: 2,
        c: 2,
        v: 4
      }
    ]
  },
  {
    id: 'poly-5',
    name: '简单',
    diff: '简单',
    rows: 4,
    cols: 4,
    pieces: [
      {
        shape: 'T4'
      },
      {
        shape: 'T4'
      },
      {
        shape: 'T4'
      },
      {
        shape: 'T4'
      }
    ],
    solution: [
      {
        shape: 'T4',
        rot: 0,
        r: 0,
        c: 0
      },
      {
        shape: 'T4',
        rot: 1,
        r: 0,
        c: 2
      },
      {
        shape: 'T4',
        rot: 2,
        r: 2,
        c: 1
      },
      {
        shape: 'T4',
        rot: 3,
        r: 1,
        c: 0
      }
    ],
    clueCells: [
      {
        r: 0,
        c: 0,
        v: 4
      },
      {
        r: 0,
        c: 3,
        v: 4
      },
      {
        r: 2,
        c: 2,
        v: 4
      },
      {
        r: 1,
        c: 0,
        v: 4
      }
    ]
  },
  {
    id: 'poly-6',
    name: '中等',
    diff: '中等',
    rows: 4,
    cols: 4,
    pieces: [
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L4'
      }
    ],
    solution: [
      {
        shape: 'L3',
        rot: 0,
        r: 1,
        c: 1
      },
      {
        shape: 'L3',
        rot: 0,
        r: 2,
        c: 0
      },
      {
        shape: 'L3',
        rot: 3,
        r: 0,
        c: 2
      },
      {
        shape: 'L3',
        rot: 3,
        r: 2,
        c: 2
      },
      {
        shape: 'L4',
        rot: 1,
        r: 0,
        c: 0
      }
    ],
    clueCells: [
      {
        r: 1,
        c: 1,
        v: 3
      },
      {
        r: 2,
        c: 0,
        v: 3
      },
      {
        r: 0,
        c: 3,
        v: 3
      },
      {
        r: 2,
        c: 3,
        v: 3
      },
      {
        r: 0,
        c: 0,
        v: 4
      }
    ]
  },
  {
    id: 'poly-7',
    name: '中等',
    diff: '中等',
    rows: 3,
    cols: 6,
    pieces: [
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      }
    ],
    solution: [
      {
        shape: 'L3',
        rot: 0,
        r: 0,
        c: 1
      },
      {
        shape: 'L3',
        rot: 2,
        r: 0,
        c: 2
      },
      {
        shape: 'L4',
        rot: 0,
        r: 0,
        c: 0
      },
      {
        shape: 'L4',
        rot: 2,
        r: 0,
        c: 4
      },
      {
        shape: 'L4',
        rot: 3,
        r: 1,
        c: 2
      }
    ],
    clueCells: [
      {
        r: 0,
        c: 1,
        v: 3
      },
      {
        r: 0,
        c: 2,
        v: 3
      },
      {
        r: 0,
        c: 0,
        v: 4
      },
      {
        r: 0,
        c: 4,
        v: 4
      },
      {
        r: 1,
        c: 4,
        v: 4
      }
    ]
  },
  {
    id: 'poly-8',
    name: '中等',
    diff: '中等',
    rows: 3,
    cols: 6,
    pieces: [
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'T4'
      }
    ],
    solution: [
      {
        shape: 'L3',
        rot: 0,
        r: 1,
        c: 0
      },
      {
        shape: 'L3',
        rot: 3,
        r: 0,
        c: 2
      },
      {
        shape: 'L4',
        rot: 2,
        r: 0,
        c: 4
      },
      {
        shape: 'L4',
        rot: 3,
        r: 1,
        c: 2
      },
      {
        shape: 'T4',
        rot: 0,
        r: 0,
        c: 0
      }
    ],
    clueCells: [
      {
        r: 1,
        c: 0,
        v: 3
      },
      {
        r: 0,
        c: 3,
        v: 3
      },
      {
        r: 0,
        c: 4,
        v: 4
      },
      {
        r: 1,
        c: 4,
        v: 4
      },
      {
        r: 0,
        c: 0,
        v: 4
      }
    ]
  },
  {
    id: 'poly-9',
    name: '中等',
    diff: '中等',
    rows: 3,
    cols: 6,
    pieces: [
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'T4'
      },
      {
        shape: 'T4'
      }
    ],
    solution: [
      {
        shape: 'L3',
        rot: 0,
        r: 0,
        c: 2
      },
      {
        shape: 'L3',
        rot: 1,
        r: 0,
        c: 0
      },
      {
        shape: 'L4',
        rot: 3,
        r: 1,
        c: 3
      },
      {
        shape: 'T4',
        rot: 0,
        r: 0,
        c: 3
      },
      {
        shape: 'T4',
        rot: 2,
        r: 1,
        c: 0
      }
    ],
    clueCells: [
      {
        r: 0,
        c: 2,
        v: 3
      },
      {
        r: 0,
        c: 0,
        v: 3
      },
      {
        r: 1,
        c: 5,
        v: 4
      },
      {
        r: 0,
        c: 3,
        v: 4
      },
      {
        r: 1,
        c: 1,
        v: 4
      }
    ]
  },
  {
    id: 'poly-10',
    name: '中等',
    diff: '中等',
    rows: 4,
    cols: 5,
    pieces: [
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'T4'
      },
      {
        shape: 'T4'
      }
    ],
    solution: [
      {
        shape: 'L4',
        rot: 0,
        r: 1,
        c: 0
      },
      {
        shape: 'L4',
        rot: 0,
        r: 1,
        c: 2
      },
      {
        shape: 'L4',
        rot: 2,
        r: 0,
        c: 0
      },
      {
        shape: 'T4',
        rot: 0,
        r: 0,
        c: 2
      },
      {
        shape: 'T4',
        rot: 1,
        r: 1,
        c: 3
      }
    ],
    clueCells: [
      {
        r: 1,
        c: 0,
        v: 4
      },
      {
        r: 1,
        c: 2,
        v: 4
      },
      {
        r: 0,
        c: 0,
        v: 4
      },
      {
        r: 0,
        c: 2,
        v: 4
      },
      {
        r: 1,
        c: 4,
        v: 4
      }
    ]
  },
  {
    id: 'poly-11',
    name: '较难',
    diff: '较难',
    rows: 4,
    cols: 5,
    pieces: [
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      }
    ],
    solution: [
      {
        shape: 'L3',
        rot: 0,
        r: 0,
        c: 0
      },
      {
        shape: 'L3',
        rot: 0,
        r: 2,
        c: 0
      },
      {
        shape: 'L3',
        rot: 2,
        r: 0,
        c: 1
      },
      {
        shape: 'L3',
        rot: 2,
        r: 0,
        c: 3
      },
      {
        shape: 'L4',
        rot: 3,
        r: 1,
        c: 1
      },
      {
        shape: 'L4',
        rot: 3,
        r: 2,
        c: 2
      }
    ],
    clueCells: [
      {
        r: 0,
        c: 0,
        v: 3
      },
      {
        r: 2,
        c: 0,
        v: 3
      },
      {
        r: 0,
        c: 1,
        v: 3
      },
      {
        r: 0,
        c: 3,
        v: 3
      },
      {
        r: 1,
        c: 3,
        v: 4
      },
      {
        r: 2,
        c: 4,
        v: 4
      }
    ]
  },
  {
    id: 'poly-12',
    name: '较难',
    diff: '较难',
    rows: 4,
    cols: 5,
    pieces: [
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'T4'
      }
    ],
    solution: [
      {
        shape: 'L3',
        rot: 0,
        r: 0,
        c: 2
      },
      {
        shape: 'L3',
        rot: 0,
        r: 1,
        c: 1
      },
      {
        shape: 'L3',
        rot: 0,
        r: 2,
        c: 0
      },
      {
        shape: 'L3',
        rot: 1,
        r: 0,
        c: 0
      },
      {
        shape: 'L4',
        rot: 2,
        r: 0,
        c: 3
      },
      {
        shape: 'T4',
        rot: 2,
        r: 2,
        c: 2
      }
    ],
    clueCells: [
      {
        r: 0,
        c: 2,
        v: 3
      },
      {
        r: 1,
        c: 1,
        v: 3
      },
      {
        r: 2,
        c: 0,
        v: 3
      },
      {
        r: 0,
        c: 0,
        v: 3
      },
      {
        r: 0,
        c: 3,
        v: 4
      },
      {
        r: 2,
        c: 3,
        v: 4
      }
    ]
  },
  {
    id: 'poly-13',
    name: '较难',
    diff: '较难',
    rows: 4,
    cols: 5,
    pieces: [
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'T4'
      },
      {
        shape: 'T4'
      }
    ],
    solution: [
      {
        shape: 'L3',
        rot: 0,
        r: 0,
        c: 0
      },
      {
        shape: 'L3',
        rot: 0,
        r: 2,
        c: 0
      },
      {
        shape: 'L3',
        rot: 0,
        r: 2,
        c: 3
      },
      {
        shape: 'L3',
        rot: 2,
        r: 2,
        c: 1
      },
      {
        shape: 'T4',
        rot: 0,
        r: 0,
        c: 1
      },
      {
        shape: 'T4',
        rot: 1,
        r: 0,
        c: 3
      }
    ],
    clueCells: [
      {
        r: 0,
        c: 0,
        v: 3
      },
      {
        r: 2,
        c: 0,
        v: 3
      },
      {
        r: 2,
        c: 3,
        v: 3
      },
      {
        r: 2,
        c: 1,
        v: 3
      },
      {
        r: 0,
        c: 1,
        v: 4
      },
      {
        r: 0,
        c: 4,
        v: 4
      }
    ]
  },
  {
    id: 'poly-14',
    name: '较难',
    diff: '较难',
    rows: 3,
    cols: 7,
    pieces: [
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L3'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'T4'
      },
      {
        shape: 'T4'
      }
    ],
    solution: [
      {
        shape: 'L3',
        rot: 0,
        r: 0,
        c: 3
      },
      {
        shape: 'L3',
        rot: 0,
        r: 1,
        c: 0
      },
      {
        shape: 'L3',
        rot: 0,
        r: 1,
        c: 2
      },
      {
        shape: 'L4',
        rot: 3,
        r: 1,
        c: 4
      },
      {
        shape: 'T4',
        rot: 0,
        r: 0,
        c: 0
      },
      {
        shape: 'T4',
        rot: 0,
        r: 0,
        c: 4
      }
    ],
    clueCells: [
      {
        r: 0,
        c: 3,
        v: 3
      },
      {
        r: 1,
        c: 0,
        v: 3
      },
      {
        r: 1,
        c: 2,
        v: 3
      },
      {
        r: 1,
        c: 6,
        v: 4
      },
      {
        r: 0,
        c: 0,
        v: 4
      },
      {
        r: 0,
        c: 4,
        v: 4
      }
    ]
  },
  {
    id: 'poly-15',
    name: '较难',
    diff: '较难',
    rows: 4,
    cols: 6,
    pieces: [
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'T4'
      },
      {
        shape: 'T4'
      }
    ],
    solution: [
      {
        shape: 'L4',
        rot: 0,
        r: 0,
        c: 0
      },
      {
        shape: 'L4',
        rot: 1,
        r: 0,
        c: 1
      },
      {
        shape: 'L4',
        rot: 2,
        r: 0,
        c: 4
      },
      {
        shape: 'L4',
        rot: 3,
        r: 2,
        c: 0
      },
      {
        shape: 'T4',
        rot: 0,
        r: 1,
        c: 2
      },
      {
        shape: 'T4',
        rot: 2,
        r: 2,
        c: 3
      }
    ],
    clueCells: [
      {
        r: 0,
        c: 0,
        v: 4
      },
      {
        r: 0,
        c: 1,
        v: 4
      },
      {
        r: 0,
        c: 4,
        v: 4
      },
      {
        r: 2,
        c: 2,
        v: 4
      },
      {
        r: 1,
        c: 2,
        v: 4
      },
      {
        r: 2,
        c: 4,
        v: 4
      }
    ]
  },
  {
    id: 'poly-16',
    name: '较难',
    diff: '较难',
    rows: 4,
    cols: 6,
    pieces: [
      {
        shape: 'L4'
      },
      {
        shape: 'L4'
      },
      {
        shape: 'T4'
      },
      {
        shape: 'T4'
      },
      {
        shape: 'T4'
      },
      {
        shape: 'T4'
      }
    ],
    solution: [
      {
        shape: 'L4',
        rot: 0,
        r: 1,
        c: 0
      },
      {
        shape: 'L4',
        rot: 0,
        r: 1,
        c: 3
      },
      {
        shape: 'T4',
        rot: 0,
        r: 0,
        c: 0
      },
      {
        shape: 'T4',
        rot: 0,
        r: 0,
        c: 3
      },
      {
        shape: 'T4',
        rot: 1,
        r: 1,
        c: 1
      },
      {
        shape: 'T4',
        rot: 1,
        r: 1,
        c: 4
      }
    ],
    clueCells: [
      {
        r: 1,
        c: 0,
        v: 4
      },
      {
        r: 1,
        c: 3,
        v: 4
      },
      {
        r: 0,
        c: 0,
        v: 4
      },
      {
        r: 0,
        c: 3,
        v: 4
      },
      {
        r: 1,
        c: 2,
        v: 4
      },
      {
        r: 1,
        c: 5,
        v: 4
      }
    ]
  }
  ];
})();

function materialize(spec) {
  var clues = [];
  var r, c, i;
  for (r = 0; r < spec.rows; r++) {
    clues[r] = [];
    for (c = 0; c < spec.cols; c++) clues[r][c] = null;
  }
  var clueCells = spec.clueCells || [];
  for (i = 0; i < clueCells.length; i++) {
    clues[clueCells[i].r][clueCells[i].c] = clueCells[i].v;
  }
  return {
    id: spec.id,
    rule: 'poly',
    rows: spec.rows,
    cols: spec.cols,
    clues: clues,
    pieces: spec.pieces.map(function (p) { return { shape: p.shape }; }),
    solution: (spec.solution || []).map(function (p) {
      return { shape: p.shape, rot: p.rot, r: p.r, c: p.c };
    }),
    diff: spec.diff || '简单',
    name: spec.name || '拼块',
    // Reserved: [{ r, c, animal }] checked later. v1 win ignores this.
    clueHooks: null
  };
}

function polySample(index) {
  var spec = POLY_LEVELS[(index | 0) % POLY_LEVELS.length];
  return materialize(spec);
}

function polySampleCount() { return POLY_LEVELS.length; }

function polyMakeTray(level) {
  var pieces = (level && level.pieces) || [];
  var out = [];
  var i;
  for (i = 0; i < pieces.length; i++) {
    out.push({
      uid: 'p' + i,
      shape: pieces[i].shape,
      rot: 0,
      colorIndex: i
    });
  }
  return out;
}

/** The number sitting under a placed polyomino, or null. */
function polyCoveredClue(level, piece) {
  if (!level || !piece) return null;
  var cells = polyCells(piece);
  var i, cell, v, found = null;
  for (i = 0; i < cells.length; i++) {
    cell = cells[i];
    if (!level.clues[cell.r]) continue;
    v = level.clues[cell.r][cell.c];
    if (v != null) found = v;
  }
  return found;
}

/** Next solution piece not yet present on the board. The hint uses this, then the player still drags it. */
function polyNextSolutionPiece(level, placed) {
  if (!level || !level.solution) return null;
  var have = {};
  var i, cells, key;
  for (i = 0; i < (placed || []).length; i++) {
    cells = polyCells(placed[i]);
    key = cells.map(function (q) { return q.r * level.cols + q.c; }).sort(function (a, b) { return a - b; }).join(',');
    have[placed[i].shape + ':' + key] = (have[placed[i].shape + ':' + key] || 0) + 1;
  }
  var used = {};
  for (i = 0; i < level.solution.length; i++) {
    cells = polyCells(level.solution[i]);
    key = level.solution[i].shape + ':' + cells.map(function (q) { return q.r * level.cols + q.c; }).sort(function (a, b) { return a - b; }).join(',');
    var got = used[key] || 0;
    if ((have[key] || 0) > got) { used[key] = got + 1; continue; }
    return { shape: level.solution[i].shape, rot: level.solution[i].rot, r: level.solution[i].r, c: level.solution[i].c };
  }
  return null;
}

/**
 * Snap a dragged piece so its cell centroid sits on the cell under (x, y).
 * Returns the anchor { r, c } or null when the pointer is far from the board.
 */
function polyAnchorAt(level, drag, x, y, bl) {
  if (!level || !drag || !bl || !bl.cell) return null;
  var fc = (x - bl.x) / bl.cell;
  var fr = (y - bl.y) / bl.cell;
  if (fc < -0.75 || fr < -0.75 || fc > level.cols + 0.75 || fr > level.rows + 0.75) return null;
  var local = rotateCells(shapeCells(drag.shape), drag.rot || 0);
  var i, sr = 0, sc = 0;
  for (i = 0; i < local.length; i++) { sr += local[i][0]; sc += local[i][1]; }
  var midR = sr / local.length;
  var midC = sc / local.length;
  // Cell centers sit at index+0.5. Flooring (finger - centroid) keeps the
  // piece under the finger instead of snapping one cell down-right.
  return {
    r: Math.floor(fr - midR),
    c: Math.floor(fc - midC)
  };
}

function verifySamples() {
  var errors = [];
  var i, level, clues, names, free, flat, s, cells, key, seen;
  for (i = 0; i < POLY_LEVELS.length; i++) {
    level = polySample(i);
    if (!level.solution || !level.solution.length) {
      errors.push(level.id + ' has no locked solution');
      continue;
    }
    clues = [];
    var r, c;
    for (r = 0; r < level.rows; r++) {
      for (c = 0; c < level.cols; c++) {
        if (level.clues[r][c] != null) clues.push({ r: r, c: c, v: level.clues[r][c] });
      }
    }
    names = level.pieces.map(function (p) { return p.shape; });
    if (!polyIsSolved(level, level.solution)) errors.push(level.id + ' solution does not satisfy the rule');
    free = countCovers(level.rows, level.cols, names, clues, false);
    if (free.count !== 1) errors.push(level.id + ' cover count ' + free.count + ' (want 1)');
    flat = countCovers(level.rows, level.cols, names, clues, true);
    if (flat.count !== 0) errors.push(level.id + ' is solvable without rotating');
    seen = {};
    for (s = 0; s < level.solution.length; s++) {
      cells = polyCells(level.solution[s]);
      for (c = 0; c < cells.length; c++) {
        key = cellKey(cells[c].r, cells[c].c);
        if (seen[key]) errors.push(level.id + ' solution overlaps');
        seen[key] = 1;
      }
    }
  }
  return errors;
}

function discoverAndPrint() {
  var jobs = [
    { rows: 4, cols: 4, pieces: ['L4', 'L4', 'T4', 'T4'], id: 'poly-1', name: '入门' },
    { rows: 4, cols: 5, pieces: ['L3', 'L4', 'L4', 'T4', 'T4'], id: 'poly-2', name: '再来' },
    { rows: 3, cols: 4, pieces: ['L4', 'L4', 'T4'], id: 'poly-alt', name: '窄' },
    { rows: 5, cols: 4, pieces: ['L3', 'L3', 'L4', 'T4', 'T4'], id: 'poly-alt2', name: '高' }
  ];
  var j, found;
  for (j = 0; j < jobs.length; j++) {
    var t0 = Date.now();
    found = discoverLevel(jobs[j].rows, jobs[j].cols, jobs[j].pieces, 30);
    console.log('JOB', jobs[j].id, jobs[j].rows + 'x' + jobs[j].cols, found ? 'OK' : 'NONE', (Date.now() - t0) + 'ms');
    if (found) console.log(JSON.stringify(found, null, 2));
  }
}

if (require.main === module) {
  if (process.argv.indexOf('--catalog') >= 0) {
    var cat = catalogPolyLevels(24);
    console.log(JSON.stringify(cat, null, 2));
    console.error('catalog', cat.length);
  } else if (process.argv.indexOf('--discover') >= 0) {
    discoverAndPrint();
  } else {
    var errs = verifySamples();
    var variants = require('./variants.js');
    if (variants.VARIANT_ORDER.indexOf('poly') >= 0) errs.push('poly must stay out of VARIANT_ORDER');
    if (variants.variantForIndex(12) !== 'big') errs.push('level 13 should still be the big-block rule');
    if (!variants.VARIANT_INFO.poly) errs.push('missing poly intro copy');
    if (errs.length) {
      console.error(errs.join('\n'));
      process.exit(1);
    }
    console.log('poly samples OK (' + POLY_LEVELS.length + ')');
  }
}

module.exports = {
  SHAPES: SHAPES,
  shapeSize: shapeSize,
  shapeFamily: shapeFamily,
  rotateCells: rotateCells,
  polyCells: polyCells,
  polyHostCell: polyHostCell,
  polyLocalCells: polyLocalCells,
  polyFindAt: polyFindAt,
  polyValidate: polyValidate,
  polyIsSolved: polyIsSolved,
  countCovers: countCovers,
  discoverLevel: discoverLevel,
  catalogPolyLevels: catalogPolyLevels,
  polySample: polySample,
  polySampleCount: polySampleCount,
  polyMakeTray: polyMakeTray,
  polyNextSolutionPiece: polyNextSolutionPiece,
  polyCoveredClue: polyCoveredClue,
  polyAnchorAt: polyAnchorAt,
  polyTrayMetrics: polyTrayMetrics,
  verifySamples: verifySamples,
  POLY_LEVELS: POLY_LEVELS
};
