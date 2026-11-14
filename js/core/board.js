/**
 * Board model: seed levels, rect geometry, placement validation, blocked cells, solved check.
 * (Split out of the former js/logic.js — pure, no wx / canvas unless noted.)
 */
var PASTELS = [
  '#F2D6C8', '#D6E5C8', '#C8D8F0', '#E8D4F0',
  '#F0E6C0', '#C8E8E0', '#F0D0D8', '#D8D0C0',
  '#C8E0F0', '#E0F0D0'
];

function buildLevel(rows, cols, rects, cluePositions, meta) {
  var clues = [];
  var r, c, i;
  for (r = 0; r < rows; r++) {
    clues[r] = [];
    for (c = 0; c < cols; c++) clues[r][c] = null;
  }
  for (i = 0; i < rects.length; i++) {
    var rect = rects[i];
    var area = rect.h * rect.w;
    var cr, cc;
    if (cluePositions && cluePositions[i]) {
      cr = cluePositions[i][0];
      cc = cluePositions[i][1];
    } else {
      cr = rect.r;
      cc = rect.c;
    }
    clues[cr][cc] = area;
  }
  return {
    rows: rows,
    cols: cols,
    clues: clues,
    solution: rects.map(function (rr) { return { r: rr.r, c: rr.c, h: rr.h, w: rr.w }; }),
    diff: (meta && meta.diff) || '简单',
    name: (meta && meta.name) || ''
  };
}

var SEED_LEVELS = [
  buildLevel(4, 4, [
    { r: 0, c: 0, h: 2, w: 2 }, { r: 0, c: 2, h: 2, w: 2 },
    { r: 2, c: 0, h: 2, w: 2 }, { r: 2, c: 2, h: 2, w: 2 }
  ], [[0, 0], [0, 3], [3, 0], [3, 3]], { diff: '简单', name: '入门' }),
  buildLevel(4, 4, [
    { r: 0, c: 0, h: 1, w: 2 }, { r: 0, c: 2, h: 3, w: 2 },
    { r: 1, c: 0, h: 2, w: 2 }, { r: 3, c: 0, h: 1, w: 4 }
  ], [[0, 0], [1, 2], [2, 0], [3, 3]], { diff: '简单', name: '混合' }),
  buildLevel(5, 5, [
    { r: 0, c: 0, h: 2, w: 2 }, { r: 0, c: 2, h: 1, w: 3 },
    { r: 1, c: 2, h: 3, w: 3 }, { r: 2, c: 0, h: 3, w: 2 },
    { r: 4, c: 2, h: 1, w: 3 }
  ], [[0, 0], [0, 4], [2, 3], [3, 0], [4, 4]], { diff: '简单', name: '五阶' }),
  buildLevel(5, 5, [
    { r: 0, c: 0, h: 1, w: 1 }, { r: 0, c: 1, h: 2, w: 4 },
    { r: 1, c: 0, h: 4, w: 1 }, { r: 2, c: 1, h: 2, w: 2 },
    { r: 2, c: 3, h: 3, w: 2 }, { r: 4, c: 1, h: 1, w: 2 }
  ], [[0, 0], [0, 3], [4, 0], [2, 1], [3, 4], [4, 2]], { diff: '中等', name: '一点' }),
  buildLevel(6, 6, [
    { r: 0, c: 0, h: 3, w: 2 }, { r: 0, c: 2, h: 2, w: 2 },
    { r: 0, c: 4, h: 2, w: 2 }, { r: 2, c: 2, h: 2, w: 4 },
    { r: 3, c: 0, h: 3, w: 2 }, { r: 4, c: 2, h: 2, w: 2 },
    { r: 4, c: 4, h: 2, w: 2 }
  ], [[1, 0], [0, 2], [0, 5], [2, 4], [5, 0], [4, 2], [5, 5]], { diff: '中等', name: '六阶' }),
  buildLevel(6, 6, [
    { r: 0, c: 0, h: 1, w: 4 }, { r: 0, c: 4, h: 3, w: 2 },
    { r: 1, c: 0, h: 2, w: 2 }, { r: 1, c: 2, h: 2, w: 2 },
    { r: 3, c: 0, h: 1, w: 6 }, { r: 4, c: 0, h: 2, w: 3 },
    { r: 4, c: 3, h: 2, w: 3 }
  ], [[0, 1], [1, 5], [2, 0], [2, 3], [3, 3], [5, 1], [5, 5]], { diff: '中等', name: '条块' }),
  buildLevel(7, 7, [
    { r: 0, c: 0, h: 2, w: 3 }, { r: 0, c: 3, h: 3, w: 2 },
    { r: 0, c: 5, h: 2, w: 2 }, { r: 2, c: 0, h: 2, w: 3 },
    { r: 2, c: 5, h: 3, w: 2 }, { r: 3, c: 3, h: 2, w: 2 },
    { r: 4, c: 0, h: 3, w: 3 }, { r: 5, c: 3, h: 2, w: 4 }
  ], [[0, 0], [1, 4], [0, 6], [3, 1], [3, 6], [3, 3], [6, 0], [6, 6]], { diff: '较难', name: '七阶' }),
  buildLevel(8, 8, [
    { r: 0, c: 0, h: 2, w: 2 }, { r: 0, c: 2, h: 1, w: 4 },
    { r: 0, c: 6, h: 4, w: 2 }, { r: 1, c: 2, h: 2, w: 2 },
    { r: 1, c: 4, h: 3, w: 2 }, { r: 2, c: 0, h: 3, w: 2 },
    { r: 3, c: 2, h: 2, w: 2 }, { r: 4, c: 4, h: 2, w: 4 },
    { r: 5, c: 0, h: 3, w: 2 }, { r: 5, c: 2, h: 2, w: 2 },
    { r: 6, c: 4, h: 2, w: 2 }, { r: 6, c: 6, h: 2, w: 2 },
    { r: 7, c: 2, h: 1, w: 2 }
  ], [[0, 0], [0, 3], [1, 7], [1, 2], [2, 5], [3, 0], [3, 2], [4, 6], [6, 0], [5, 3], [6, 4], [7, 7], [7, 2]],
    { diff: '困难', name: '挑战' })
];

function cellsOf(rect) {
  var out = [];
  var r, c;
  for (r = rect.r; r < rect.r + rect.h; r++)
    for (c = rect.c; c < rect.c + rect.w; c++) out.push(r + ',' + c);
  return out;
}

function rectArea(rect) { return rect.h * rect.w; }

function normalizeRect(r1, c1, r2, c2) {
  return {
    r: Math.min(r1, r2),
    c: Math.min(c1, c2),
    h: Math.abs(r2 - r1) + 1,
    w: Math.abs(c2 - c1) + 1
  };
}

function cluesInRect(level, rect) {
  var found = [];
  var r, c;
  for (r = rect.r; r < rect.r + rect.h; r++)
    for (c = rect.c; c < rect.c + rect.w; c++) {
      var v = level.clues[r][c];
      if (v != null) found.push({ r: r, c: c, v: v });
    }
  return found;
}

function overlapsAny(rect, placed) {
  var set = {};
  var i, j, keys;
  for (i = 0; i < placed.length; i++) {
    keys = cellsOf(placed[i]);
    for (j = 0; j < keys.length; j++) set[keys[j]] = true;
  }
  keys = cellsOf(rect);
  for (j = 0; j < keys.length; j++) if (set[keys[j]]) return true;
  return false;
}

function validatePlacement(level, rect, placed, opts) {
  opts = opts || {};
  if (rect.r < 0 || rect.c < 0 || rect.r + rect.h > level.rows || rect.c + rect.w > level.cols)
    return { ok: false, reason: '超出边界' };
  if (overlapsAny(rect, placed)) return { ok: false, reason: '重叠' };
  if (rectHitsBlocked(level, rect)) return { ok: false, reason: level.rule === 'shape' ? '空缺区' : '障碍格' };
  if (rectHitsFrozen(level, rect, opts.melted)) return { ok: false, reason: '冰格未解冻' };
  if (opts.checkLocks && rectHitsLocked(level, rect, placed)) return { ok: false, reason: '需先放邻格解锁' };
  var clues = cluesInRect(level, rect);
  if (clues.length === 0) return { ok: false, reason: '无数字' };
  if (clues.length > 1) return { ok: false, reason: '数字过多' };
  if (clues[0].v !== rectArea(rect)) return { ok: false, reason: '面积不符' };
  if (level.rule === 'big' && (rect.h < 2 || rect.w < 2)) return { ok: false, reason: '至少 2×2' };
  if (level.rule === 'strip' && rect.h > 1 && rect.w > 1) return { ok: false, reason: '只能拼细长条' };
  var dirHit = rectHitsBadDir(level, rect);
  if (dirHit) return { ok: false, reason: dirHit === 'h' ? '只能横着拉' : '只能竖着拉' };
  return { ok: true };
}

function coveredCount(placed) {
  var n = 0, i;
  for (i = 0; i < placed.length; i++) n += rectArea(placed[i]);
  return n;
}

function isSolved(level, placed) {
  var total = level.rows * level.cols - blockedCount(level);
  if (coveredCount(placed) !== total) return false;
  var seen = {};
  var i, j, keys;
  for (i = 0; i < placed.length; i++) {
    var others = placed.filter(function (x, idx) { return idx !== i; });
    if (!validatePlacement(level, placed[i], others).ok) return false;
    keys = cellsOf(placed[i]);
    for (j = 0; j < keys.length; j++) {
      if (seen[keys[j]]) return false;
      seen[keys[j]] = true;
    }
  }
  var count = 0;
  for (var k in seen) if (seen.hasOwnProperty(k)) count++;
  return count === total;
}

function findRectAt(placed, r, c) {
  var key = r + ',' + c;
  for (var i = placed.length - 1; i >= 0; i--)
    if (cellsOf(placed[i]).indexOf(key) >= 0) return i;
  return -1;
}

function hintRect(level, placed, opts) {
  for (var i = 0; i < level.solution.length; i++) {
    var s = level.solution[i];
    if (validatePlacement(level, s, placed, opts).ok) return { r: s.r, c: s.c, h: s.h, w: s.w };
  }
  return null;
}

function blockedSet(level) {
  if (!level || !level.blocked || !level.blocked.length) return null;
  if (level._blockedSet && level._blockedSet.n === level.blocked.length) return level._blockedSet;
  var set = { n: level.blocked.length };
  for (var i = 0; i < level.blocked.length; i++) set[level.blocked[i].r + ',' + level.blocked[i].c] = true;
  try { Object.defineProperty(level, '_blockedSet', { value: set, enumerable: false, configurable: true, writable: true }); } catch (e) {}
  return set;
}
function isBlockedCell(level, r, c) { var s = blockedSet(level); return !!(s && s[r + ',' + c]); }
function blockedCount(level) { return (level && level.blocked && level.blocked.length) || 0; }
function rectHitsBlocked(level, rect) {
  var s = blockedSet(level); if (!s) return false;
  for (var r = rect.r; r < rect.r + rect.h; r++)
    for (var c = rect.c; c < rect.c + rect.w; c++) if (s[r + ',' + c]) return true;
  return false;
}


function dirSet(level) {
  if (!level || !level.dirs || !level.dirs.length) return null;
  if (level._dirSet && level._dirSet.n === level.dirs.length) return level._dirSet;
  var set = { n: level.dirs.length };
  for (var i = 0; i < level.dirs.length; i++) {
    var d = level.dirs[i];
    if (d && (d.d === 'h' || d.d === 'v')) set[d.r + ',' + d.c] = d.d;
  }
  try { Object.defineProperty(level, '_dirSet', { value: set, enumerable: false, configurable: true, writable: true }); } catch (e) {}
  return set;
}
function dirAt(level, r, c) { var s = dirSet(level); return s ? s[r + ',' + c] || null : null; }
/** Returns 'h'/'v' if rect violates a direction cell, else null. */
function rectHitsBadDir(level, rect) {
  var s = dirSet(level); if (!s) return null;
  for (var r = rect.r; r < rect.r + rect.h; r++)
    for (var c = rect.c; c < rect.c + rect.w; c++) {
      var d = s[r + ',' + c];
      if (d === 'h' && rect.h !== 1) return 'h';
      if (d === 'v' && rect.w !== 1) return 'v';
    }
  return null;
}

function iceSet(level) {
  if (!level || !level.ice || !level.ice.length) return null;
  if (level._iceSet && level._iceSet.n === level.ice.length) return level._iceSet;
  var set = { n: level.ice.length };
  for (var i = 0; i < level.ice.length; i++) set[level.ice[i].r + ',' + level.ice[i].c] = true;
  try { Object.defineProperty(level, '_iceSet', { value: set, enumerable: false, configurable: true, writable: true }); } catch (e) {}
  return set;
}
function isIceCell(level, r, c) { var s = iceSet(level); return !!(s && s[r + ',' + c]); }
/** Frozen = ice cell not yet melted. Only enforced when `melted` is an object (play-time). */
function isFrozenCell(level, r, c, melted) {
  if (melted == null || typeof melted !== 'object') return false;
  if (!isIceCell(level, r, c)) return false;
  return !melted[r + ',' + c];
}
function rectHitsFrozen(level, rect, melted) {
  if (melted == null || typeof melted !== 'object') return false;
  for (var r = rect.r; r < rect.r + rect.h; r++)
    for (var c = rect.c; c < rect.c + rect.w; c++) if (isFrozenCell(level, r, c, melted)) return true;
  return false;
}

/** Locked seed rects to pre-place at level start (distinct look, not removable). */
function initialSeedPlaced(level, nextIdStart) {
  if (!level || !level.seeds || !level.seeds.length) return [];
  var id = nextIdStart || 1;
  return level.seeds.map(function (s, i) {
    return {
      r: s.r, c: s.c, h: s.h, w: s.w,
      colorIndex: i % PASTELS.length,
      animalIndex: null,
      id: id++,
      locked: true,
      fresh: false,
      bornAt: 0
    };
  });
}

function isLockedPlaced(p) { return !!(p && p.locked); }

function lockSet(level) {
  if (!level || !level.locks || !level.locks.length) return null;
  if (level._lockSet && level._lockSet.n === level.locks.length) return level._lockSet;
  var set = { n: level.locks.length };
  for (var i = 0; i < level.locks.length; i++) set[level.locks[i].r + ',' + level.locks[i].c] = true;
  try { Object.defineProperty(level, '_lockSet', { value: set, enumerable: false, configurable: true, writable: true }); } catch (e) {}
  return set;
}
function isLockCell(level, r, c) { var s = lockSet(level); return !!(s && s[r + ',' + c]); }
function isLockUnlocked(level, r, c, placed) {
  if (!isLockCell(level, r, c)) return true;
  if (!placed || !placed.length) return false;
  for (var i = 0; i < placed.length; i++) {
    var p = placed[i];
    // Orthogonally adjacent if any cell in p is distance 1 from (r, c)
    var inRowBand = r >= p.r && r < p.r + p.h;
    var inColBand = c >= p.c && c < p.c + p.w;
    if (inRowBand && (c === p.c - 1 || c === p.c + p.w)) return true;
    if (inColBand && (r === p.r - 1 || r === p.r + p.h)) return true;
    if (inRowBand && inColBand) return true;
  }
  return false;
}
function isLockedCellAt(level, r, c, placed) {
  return isLockCell(level, r, c) && !isLockUnlocked(level, r, c, placed);
}
function rectHitsLocked(level, rect, placed) {
  if (!level || !level.locks || !level.locks.length) return false;
  for (var r = rect.r; r < rect.r + rect.h; r++)
    for (var c = rect.c; c < rect.c + rect.w; c++) if (isLockedCellAt(level, r, c, placed)) return true;
  return false;
}

function mysterySet(level) {
  if (!level || !level.mystery || !level.mystery.length) return null;
  if (level._mysterySet && level._mysterySet.n === level.mystery.length) return level._mysterySet;
  var set = { n: level.mystery.length };
  for (var i = 0; i < level.mystery.length; i++) set[level.mystery[i].r + ',' + level.mystery[i].c] = true;
  try { Object.defineProperty(level, '_mysterySet', { value: set, enumerable: false, configurable: true, writable: true }); } catch (e) {}
  return set;
}
function isMysteryCell(level, r, c) { var s = mysterySet(level); return !!(s && s[r + ',' + c]); }
function rectHasMystery(level, rect) {
  var s = mysterySet(level); if (!s) return false;
  for (var r = rect.r; r < rect.r + rect.h; r++)
    for (var c = rect.c; c < rect.c + rect.w; c++) if (s[r + ',' + c]) return true;
  return false;
}

module.exports = {
  PASTELS: PASTELS,
  SEED_LEVELS: SEED_LEVELS,
  buildLevel: buildLevel,
  cellsOf: cellsOf,
  rectArea: rectArea,
  normalizeRect: normalizeRect,
  cluesInRect: cluesInRect,
  overlapsAny: overlapsAny,
  validatePlacement: validatePlacement,
  coveredCount: coveredCount,
  isSolved: isSolved,
  findRectAt: findRectAt,
  hintRect: hintRect,
  isBlockedCell: isBlockedCell,
  blockedCount: blockedCount,
  dirAt: dirAt,
  isIceCell: isIceCell,
  isFrozenCell: isFrozenCell,
  initialSeedPlaced: initialSeedPlaced,
  isLockedPlaced: isLockedPlaced,
  isLockCell: isLockCell,
  isLockUnlocked: isLockUnlocked,
  isLockedCellAt: isLockedCellAt,
  isMysteryCell: isMysteryCell,
  rectHasMystery: rectHasMystery
};
