/**
 * 特别关 variants (big / block / timed / dir / seed / ice / shape / strip / lock / mystery / limit):
 * schedule, rules and generators.
 * (Split out of the former js/logic.js — pure, no wx / canvas unless noted.)
 */
var buildLevel = require('./board.js').buildLevel;
var SIZE_TIERS = require('./difficulty.js').SIZE_TIERS;
var diffLabel = require('./difficulty.js').diffLabel;
var difficultyForIndex = require('./difficulty.js').difficultyForIndex;
var genOptsFor = require('./difficulty.js').genOptsFor;
var tierForIndex = require('./difficulty.js').tierForIndex;
var generateLevelInner = require('./generator.js').generateLevelInner;
var mergeSmallPieces = require('./generator.js').mergeSmallPieces;
var partitionRegion = require('./generator.js').partitionRegion;
var placeClues = require('./generator.js').placeClues;
var scoreDeduction = require('./generator.js').scoreDeduction;
var scorePartition = require('./generator.js').scorePartition;
var getRng = require('./rng.js').getRng;
var hashString = require('./rng.js').hashString;
var mulberry32 = require('./rng.js').mulberry32;
var randInt = require('./rng.js').randInt;
var rnd = require('./rng.js').rnd;
var setRng = require('./rng.js').setRng;
var shuffle = require('./rng.js').shuffle;
var analyzeClues = require('./solver.js').analyzeClues;

/* ---- 关卡变体 (special-rule levels) ----
 * Cadence: from level 3 onward, at least 1 special-rule board in every 3 consecutive levels
 * (slots 3, 6, 9, 11, 13, 16, 19, 22, 24, 27, 29, then 32, 34, 37, 39, … skipping breathers
 * at 10, 15, 20, 25, … and keeping level 13 = 'big').
 * Early showcase introduces all 11 rules across the first 29 levels; from level 32 onward
 * rotates through VARIANT_ORDER (11 rules).
 * 异形拼块 (`poly`) is a separate sample mode, not a slot in VARIANT_ORDER. See js/core/polyomino.js.
 */
var VARIANT_FIRST_LEVEL = 3;
var VARIANT_EVERY = 3;
var VARIANT_ORDER = ['big', 'block', 'timed', 'dir', 'seed', 'ice', 'shape', 'strip', 'lock', 'mystery', 'limit'];
var EARLY_VARIANTS = {
  3: 'ice',
  6: 'shape',
  9: 'block',
  11: 'strip',
  13: 'big',
  16: 'seed',
  19: 'dir',
  22: 'lock',
  24: 'timed',
  27: 'mystery',
  29: 'limit'
};
var VARIANT_INFO = {
  big:     { tag: '2×2+', title: '大方块关', body: ['这一关每个方块都至少 2×2', '细长条不算哦，想想怎么拼成方块'] },
  block:   { tag: '障碍', title: '障碍格关', body: ['灰色石头格不能被框进方块', '绕开石头，把其他格子分完'] },
  timed:   { tag: '限时', title: '限时挑战', body: ['在倒计时结束前完成就好', '超时也没关系，可以再试或不限时继续'] },
  dir:     { tag: '方向', title: '方向格关', body: ['格子上的箭头限定方块方向', '横箭头只能横条，竖箭头只能竖条'] },
  seed:    { tag: '种子', title: '种子格关', body: ['有些方块已经放好了，拆不掉', '绕着它们继续把棋盘分完'] },
  ice:     { tag: '冰格', title: '冰格关', body: ['结冰的格子要先点一下解冻', '解冻后就能像普通格子一样框进方块'] },
  shape:   { tag: '异形', title: '异形棋盘', body: ['棋盘边角或中间有空缺区', '绕开空缺，把剩下的格子分完'] },
  strip:   { tag: '长条', title: '细长条关', body: ['这一关只能框出 1 格宽的长条', '2×2 以上的大方块不算哦'] },
  lock:    { tag: '锁格', title: '锁格关', body: ['带锁的格子暂时不能框选', '先在它上下左右放好方块即可解锁'] },
  mystery: { tag: '盲盒', title: '问号盲盒', body: ['问号格藏着隐藏的面积数字', '先解开周围方块，就能反推出它的大小'] },
  limit:   { tag: '精准', title: '精准挑战', body: ['这一关只有 3 颗红心容错', '零失误一口气铺满超有成就感！'] },
  // Sample mode only — not part of VARIANT_ORDER. Entry is the home 「异形闯关」 button.
  poly:    { tag: '拼块', title: '异形闯关', body: ['托盘里是 L 形和 T 形', '点中后再点一次，或点底栏旋转', '按住拖到棋盘上，盖住一个数字', '数字要等于格数，铺满就过关'] }
};

function variantForIndex(index) {
  var L = (index | 0) + 1;
  if (L < VARIANT_FIRST_LEVEL) return null;
  if (L <= 29) return EARLY_VARIANTS[L] || null;
  if (L < 32) return null;
  var mod5 = L % 5;
  if (mod5 !== 2 && mod5 !== 4) return null;
  var slot = Math.floor((L - 32) / 5) * 2 + (mod5 === 4 ? 1 : 0);
  return VARIANT_ORDER[slot % VARIANT_ORDER.length];
}

/** Allowed mistakes for 精准挑战 (3 hearts). */
function mistakeLimitFor() {
  return 3;
}

/** Seconds for a 限时 level: 60s up to 7×7, then +1s per extra cell, rounded to 5s. */
function timeLimitFor(rows, cols) {
  var extra = Math.max(0, rows * cols - 49);
  return 60 + Math.round(extra / 5) * 5;
}

/**
 * Solver / uniqueness rule bag for a level.
 * dirs: sparse map cellIndex → 'h'|'v'
 *   'h' ⇒ any covering rect must have height === 1
 *   'v' ⇒ any covering rect must have width === 1
 * (1×1 satisfies both.)
 */
function ruleFor(level) {
  if (!level) return null;
  var rule = { big: level.rule === 'big', strip: level.rule === 'strip', skip: null, dirs: null, wild: null };
  if (level.blocked && level.blocked.length) {
    rule.skip = [];
    for (var i = 0; i < level.blocked.length; i++) rule.skip[level.blocked[i].r * level.cols + level.blocked[i].c] = true;
  }
  if (level.dirs && level.dirs.length) {
    rule.dirs = [];
    for (var j = 0; j < level.dirs.length; j++) {
      var d = level.dirs[j];
      if (!d || (d.d !== 'h' && d.d !== 'v')) continue;
      rule.dirs[d.r * level.cols + d.c] = d.d;
    }
  }
  if (level.rule === 'mystery' && level.mystery && level.mystery.length) {
    rule.wild = [];
    for (var m = 0; m < level.mystery.length; m++) {
      rule.wild[level.mystery[m].r * level.cols + level.mystery[m].c] = true;
    }
    rule.maxWildArea = Math.min(level.rows * level.cols, 20);
  }
  return rule;
}

/** Partition where every piece has both sides >= 2 (for the 2×2+ rule). */
function partitionBig(r, c, h, w, maxArea, depth) {
  var area = h * w;
  var canH = h >= 4, canW = w >= 4;
  if ((!canH && !canW) || depth > 12 || (area <= maxArea && rnd() < 0.42)) return [{ r: r, c: c, h: h, w: w }];
  var splitH = canH && (!canW || h > w || (h === w && rnd() < 0.5));
  if (splitH) {
    var cut = randInt(2, h - 2);
    return partitionBig(r, c, cut, w, maxArea, depth + 1).concat(partitionBig(r + cut, c, h - cut, w, maxArea, depth + 1));
  }
  var cw = randInt(2, w - 2);
  return partitionBig(r, c, h, cw, maxArea, depth + 1).concat(partitionBig(r, c + cw, h, w - cw, maxArea, depth + 1));
}

function softCfgFor(index, factor) {
  var cfg = difficultyForIndex(index);
  var d = cfg.d * factor;
  var tier = SIZE_TIERS[tierForIndex(index)];
  return { rows: cfg.rows, cols: cfg.cols, d: d, diff: diffLabel(d, false), breather: false,
    opts: genOptsFor(cfg.rows, cfg.cols, tier.maxArea, d) };
}

function generateVariantLevel(index, rule) {
  var prevRng = getRng();
  setRng(mulberry32(hashString('animal-squares-variant-v1:' + index + ':' + rule)));
  try {
    var lvl = null;
    for (var tries = 0; tries < 6 && !lvl; tries++) {
      if (rule === 'big') lvl = genBigLevel(index);
      else if (rule === 'block') lvl = genBlockLevel(index);
      else if (rule === 'dir') lvl = genDirLevel(index);
      else if (rule === 'seed') lvl = genSeedLevel(index);
      else if (rule === 'ice') lvl = genIceLevel(index);
      else if (rule === 'shape') lvl = genShapeLevel(index);
      else if (rule === 'strip') lvl = genStripLevel(index);
      else if (rule === 'lock') lvl = genLockLevel(index);
      else if (rule === 'mystery') lvl = genMysteryLevel(index);
      else if (rule === 'limit') lvl = genLimitLevel(index);
      else lvl = genTimedLevel(index);
    }
    if (!lvl) lvl = generateLevelInner(difficultyForIndex(index));   // safety net: plain level
    return lvl;
  } finally {
    setRng(prevRng);
  }
}

function genBigLevel(index) {
  var cfg = softCfgFor(index, 0.75), rows = cfg.rows, cols = cfg.cols;
  var maxArea = Math.max(9, cfg.opts.maxArea);
  var rule = { big: true, skip: null, dirs: null };
  var best = null, bestScore = -1e9;
  for (var a = 0; a < 40; a++) {
    var rects = partitionBig(0, 0, rows, cols, maxArea, 0);
    var bad = false;
    for (var i = 0; i < rects.length; i++) if (rects[i].h * rects[i].w > maxArea + 3) { bad = true; break; }
    if (bad) continue;
    for (var v = 0; v < 3; v++) {
      var spots = placeClues(rects, cfg.d);
      var lv = buildLevel(rows, cols, rects, spots, null);
      var m = analyzeClues(rows, cols, lv.clues, rule);
      if (!m.unique) continue;
      var sc = scorePartition(rects, rows, cols, cfg.opts) + scoreDeduction(m, cfg.d);
      if (sc > bestScore) { bestScore = sc; best = { rects: rects, spots: spots, m: m }; }
    }
    if (best && a >= 12) break;
  }
  if (!best) return null;
  var level = buildLevel(rows, cols, best.rects, best.spots, { diff: cfg.diff, name: '大方块' });
  level.rule = 'big';
  level.metrics = best.m;
  return level;
}

function genBlockLevel(index) {
  var cfg = softCfgFor(index, 0.8), rows = cfg.rows, cols = cfg.cols, opts = cfg.opts;
  var cells = rows * cols;
  var wantMin = cells >= 64 ? 4 : 3, wantMax = cells >= 64 ? 7 : 5;
  var best = null, bestScore = -1e9;
  for (var a = 0; a < 60; a++) {
    var rects = mergeSmallPieces(partitionRegion(0, 0, rows, cols, opts, 0), opts, Math.max(0.2, opts.keepShare));
    var small = [], i;
    for (i = 0; i < rects.length; i++) if (rects[i].h * rects[i].w <= 3) small.push(i);
    shuffle(small);
    var blockIdx = {}, nb = 0;
    for (i = 0; i < small.length && nb < wantMax; i++) {
      var ar = rects[small[i]].h * rects[small[i]].w;
      if (nb + ar > wantMax) continue;
      blockIdx[small[i]] = true; nb += ar;
    }
    if (nb < wantMin) continue;
    var keep = [], blocked = [];
    for (i = 0; i < rects.length; i++) {
      if (blockIdx[i]) { var cs = rects[i]; for (var rr = cs.r; rr < cs.r + cs.h; rr++) for (var cc = cs.c; cc < cs.c + cs.w; cc++) blocked.push({ r: rr, c: cc }); }
      else keep.push(rects[i]);
    }
    var skip = [];
    for (i = 0; i < blocked.length; i++) skip[blocked[i].r * cols + blocked[i].c] = true;
    var rule = { big: false, skip: skip, dirs: null };
    for (var v = 0; v < 3; v++) {
      var spots = placeClues(keep, cfg.d);
      var lv = buildLevel(rows, cols, keep, spots, null);
      var m = analyzeClues(rows, cols, lv.clues, rule);
      if (!m.unique) continue;
      var sc = scorePartition(keep, rows, cols, opts) + scoreDeduction(m, cfg.d);
      if (sc > bestScore) { bestScore = sc; best = { rects: keep, spots: spots, m: m, blocked: blocked }; }
    }
    if (best && a >= 16) break;
  }
  if (!best) return null;
  var level = buildLevel(rows, cols, best.rects, best.spots, { diff: cfg.diff, name: '障碍格' });
  level.rule = 'block';
  level.blocked = best.blocked;
  level.metrics = best.m;
  return level;
}

function genTimedLevel(index) {
  var cfg = softCfgFor(index, 0.6);
  var level = generateLevelInner(cfg);
  if (!level.metrics || !level.metrics.unique) return null;
  level.rule = 'timed';
  level.name = '限时';
  level.timeLimit = timeLimitFor(level.rows, level.cols);
  return level;
}

/**
 * 方向格: pick strip pieces from a unique partition and stamp one cell per strip
 * with a matching arrow. Uniqueness is re-checked under the direction constraints.
 */
function pickDirMarks(rects, clues, rows, cols, want) {
  var cands = [];
  var i, rr, cc, rect;
  for (i = 0; i < rects.length; i++) {
    rect = rects[i];
    if (rect.h === 1 && rect.w >= 2) {
      var emptiesH = [];
      for (cc = rect.c; cc < rect.c + rect.w; cc++) {
        var cellH = { r: rect.r, c: cc, d: 'h', piece: i };
        if (clues[rect.r][cc] == null) emptiesH.push(cellH);
        else cands.push(cellH); // fallback pool
      }
      // prefer non-clue cells on the strip
      if (emptiesH.length) for (var eh = 0; eh < emptiesH.length; eh++) cands.push(emptiesH[eh]);
      else for (cc = rect.c; cc < rect.c + rect.w; cc++) cands.push({ r: rect.r, c: cc, d: 'h', piece: i });
    } else if (rect.w === 1 && rect.h >= 2) {
      var emptiesV = [];
      for (rr = rect.r; rr < rect.r + rect.h; rr++) {
        var cellV = { r: rr, c: rect.c, d: 'v', piece: i };
        if (clues[rr][rect.c] == null) emptiesV.push(cellV);
        else cands.push(cellV);
      }
      if (emptiesV.length) for (var ev = 0; ev < emptiesV.length; ev++) cands.push(emptiesV[ev]);
      else for (rr = rect.r; rr < rect.r + rect.h; rr++) cands.push({ r: rr, c: rect.c, d: 'v', piece: i });
    }
  }
  if (!cands.length) return null;
  shuffle(cands);
  var usedCell = {}, usedPiece = {}, out = [];
  for (i = 0; i < cands.length && out.length < want; i++) {
    var m = cands[i];
    var key = m.r + ',' + m.c;
    if (usedCell[key]) continue;
    // spread across pieces when possible
    if (usedPiece[m.piece] && out.length + 1 < want && Object.keys(usedPiece).length < want) continue;
    usedCell[key] = 1;
    usedPiece[m.piece] = 1;
    out.push({ r: m.r, c: m.c, d: m.d });
  }
  // if spreading was too strict, fill remaining
  if (out.length < Math.max(2, want - 1)) {
    for (i = 0; i < cands.length && out.length < want; i++) {
      var m2 = cands[i], key2 = m2.r + ',' + m2.c;
      if (usedCell[key2]) continue;
      usedCell[key2] = 1;
      out.push({ r: m2.r, c: m2.c, d: m2.d });
    }
  }
  return out.length ? out : null;
}

function dirsToRuleMap(dirs, cols) {
  var map = [];
  for (var i = 0; i < dirs.length; i++) map[dirs[i].r * cols + dirs[i].c] = dirs[i].d;
  return map;
}

function genDirLevel(index) {
  var cfg = softCfgFor(index, 0.75), rows = cfg.rows, cols = cfg.cols, opts = cfg.opts;
  var cells = rows * cols;
  var want = cells >= 64 ? 4 : (cells >= 36 ? 3 : 2);
  var best = null, bestScore = -1e9;
  for (var a = 0; a < 70; a++) {
    var rects = mergeSmallPieces(partitionRegion(0, 0, rows, cols, opts, 0), opts, Math.max(0.2, opts.keepShare));
    var strips = 0;
    for (var si = 0; si < rects.length; si++) {
      if ((rects[si].h === 1 && rects[si].w >= 2) || (rects[si].w === 1 && rects[si].h >= 2)) strips++;
    }
    if (strips < Math.max(2, Math.ceil(want * 0.7))) continue;
    for (var v = 0; v < 4; v++) {
      var spots = placeClues(rects, cfg.d);
      var lv = buildLevel(rows, cols, rects, spots, null);
      var dirs = pickDirMarks(rects, lv.clues, rows, cols, want);
      if (!dirs || dirs.length < Math.max(2, want - 1)) continue;
      var rule = { big: false, skip: null, dirs: dirsToRuleMap(dirs, cols) };
      var m = analyzeClues(rows, cols, lv.clues, rule);
      if (!m.unique) continue;
      var sc = scorePartition(rects, rows, cols, opts) + scoreDeduction(m, cfg.d) + dirs.length * 1.5;
      if (sc > bestScore) { bestScore = sc; best = { rects: rects, spots: spots, m: m, dirs: dirs }; }
    }
    if (best && a >= 20) break;
  }
  if (!best) return null;
  var level = buildLevel(rows, cols, best.rects, best.spots, { diff: cfg.diff, name: '方向格' });
  level.rule = 'dir';
  level.dirs = best.dirs;
  level.metrics = best.m;
  return level;
}

/**
 * 种子格: unique plain board, then lock 1–3 solution rects as pre-placed seeds.
 * Solver uniqueness is the normal unique partition (seeds are forced pieces of it).
 */
function genSeedLevel(index) {
  var cfg = softCfgFor(index, 0.7);
  var best = null, bestScore = -1e9;
  for (var a = 0; a < 40; a++) {
    var level = generateLevelInner(cfg);
    if (!level.metrics || !level.metrics.unique) continue;
    var rects = level.solution.slice();
    // Prefer mid-size pieces so the locked seeds feel helpful, not the whole board
    var ranked = [];
    for (var i = 0; i < rects.length; i++) {
      var ar = rects[i].h * rects[i].w;
      if (ar < 2 || ar > Math.max(8, Math.floor(level.rows * level.cols * 0.28))) continue;
      ranked.push({ i: i, ar: ar, k: rnd() });
    }
    if (ranked.length < 1) continue;
    ranked.sort(function (a, b) { return (a.ar - b.ar) || (a.k - b.k); });
    var want = level.rows * level.cols >= 49 ? 3 : (level.rows * level.cols >= 25 ? 2 : 1);
    want = Math.min(want, ranked.length, Math.max(1, Math.floor(rects.length / 3)));
    shuffle(ranked);
    var seeds = [];
    for (var s = 0; s < ranked.length && seeds.length < want; s++) {
      var rc = rects[ranked[s].i];
      seeds.push({ r: rc.r, c: rc.c, h: rc.h, w: rc.w });
    }
    if (!seeds.length) continue;
    var sc = scorePartition(rects, level.rows, level.cols, cfg.opts) + scoreDeduction(level.metrics, cfg.d);
    if (sc > bestScore) { bestScore = sc; best = { level: level, seeds: seeds }; }
    if (best && a >= 12) break;
  }
  if (!best) return null;
  var out = best.level;
  out.rule = 'seed';
  out.name = '种子格';
  out.seeds = best.seeds;
  return out;
}

/**
 * 冰格 (adapted): frozen cells start blocked until the player taps to melt them
 * (undo-free). After melting they play as normal cells. True double-cover would
 * fight the partition model, so melt-then-cover is the chosen mechanic.
 */
function genIceLevel(index) {
  var cfg = softCfgFor(index, 0.7);
  var best = null, bestScore = -1e9;
  for (var a = 0; a < 40; a++) {
    var level = generateLevelInner(cfg);
    if (!level.metrics || !level.metrics.unique) continue;
    var cells = [];
    var r, c;
    for (r = 0; r < level.rows; r++)
      for (c = 0; c < level.cols; c++) {
        if (level.clues[r][c] != null) continue; // keep clue homes clear so melting stays obvious
        cells.push({ r: r, c: c, k: rnd() });
      }
    if (cells.length < 2) continue;
    cells.sort(function (a, b) { return a.k - b.k; });
    var total = level.rows * level.cols;
    var want = total >= 64 ? 5 : (total >= 36 ? 4 : 3);
    want = Math.min(want, Math.max(2, Math.floor(cells.length * 0.22)));
    var ice = [];
    for (var i = 0; i < want; i++) ice.push({ r: cells[i].r, c: cells[i].c });
    var sc = scorePartition(level.solution, level.rows, level.cols, cfg.opts) + scoreDeduction(level.metrics, cfg.d);
    if (sc > bestScore) { bestScore = sc; best = { level: level, ice: ice }; }
    if (best && a >= 12) break;
  }
  if (!best) return null;
  var out = best.level;
  out.rule = 'ice';
  out.name = '冰格';
  out.ice = best.ice;
  return out;
}

function shapeTemplate(rows, cols, kind) {
  var blocked = [], regions = [];
  var cut, hr, hc, r0, c0, rr, cc;
  if (kind === 'corners') {
    cut = (rows >= 8 && cols >= 8) ? 2 : 1;
    for (rr = 0; rr < cut; rr++) {
      for (cc = 0; cc < cut; cc++) {
        blocked.push({ r: rr, c: cc }, { r: rr, c: cols - 1 - cc },
          { r: rows - 1 - rr, c: cc }, { r: rows - 1 - rr, c: cols - 1 - cc });
      }
    }
    regions.push({ r: 0, c: cut, h: cut, w: cols - 2 * cut });
    regions.push({ r: cut, c: 0, h: rows - 2 * cut, w: cols });
    regions.push({ r: rows - cut, c: cut, h: cut, w: cols - 2 * cut });
  } else if (kind === 'courtyard') {
    hr = rows >= 6 ? 2 : 1;
    hc = cols >= 6 ? 2 : 1;
    r0 = Math.floor((rows - hr) / 2);
    c0 = Math.floor((cols - hc) / 2);
    for (rr = r0; rr < r0 + hr; rr++)
      for (cc = c0; cc < c0 + hc; cc++) blocked.push({ r: rr, c: cc });
    regions.push({ r: 0, c: 0, h: r0, w: cols });
    regions.push({ r: r0 + hr, c: 0, h: rows - (r0 + hr), w: cols });
    regions.push({ r: r0, c: 0, h: hr, w: c0 });
    regions.push({ r: r0, c: c0 + hc, h: hr, w: cols - (c0 + hc) });
  } else if (kind === 'waist') {
    hr = rows >= 8 ? 2 : 1;
    r0 = Math.floor((rows - hr) / 2);
    for (rr = r0; rr < r0 + hr; rr++) {
      blocked.push({ r: rr, c: 0 }, { r: rr, c: cols - 1 });
    }
    regions.push({ r: 0, c: 0, h: r0, w: cols });
    regions.push({ r: r0, c: 1, h: hr, w: cols - 2 });
    regions.push({ r: r0 + hr, c: 0, h: rows - (r0 + hr), w: cols });
  } else {
    cut = cols >= 6 ? 2 : 1;
    for (cc = 0; cc < cut; cc++) {
      blocked.push({ r: 0, c: cc }, { r: rows - 1, c: cols - 1 - cc });
    }
    regions.push({ r: 0, c: cut, h: 1, w: cols - cut });
    regions.push({ r: 1, c: 0, h: rows - 2, w: cols });
    regions.push({ r: rows - 1, c: 0, h: 1, w: cols - cut });
  }
  return { blocked: blocked, regions: regions, style: kind };
}

/** 异形轮廓: structured cutouts (corners / courtyard / waist / stair), checked unique under rule.skip. */
function genShapeLevel(index) {
  var cfg = softCfgFor(index, 0.72), rows = cfg.rows, cols = cfg.cols, opts = cfg.opts;
  var kinds = ['corners', 'courtyard', 'waist', 'stair'];
  var kind = kinds[(index | 0) % kinds.length];
  var best = null, bestScore = -1e9;
  for (var a = 0; a < 50; a++) {
    var tpl = shapeTemplate(rows, cols, a >= 25 ? kinds[a % kinds.length] : kind);
    var rects = [];
    for (var ri = 0; ri < tpl.regions.length; ri++) {
      var rg = tpl.regions[ri];
      if (rg.h <= 0 || rg.w <= 0) continue;
      rects = rects.concat(partitionRegion(rg.r, rg.c, rg.h, rg.w, opts, 0));
    }
    rects = mergeSmallPieces(rects, opts, Math.max(0.2, opts.keepShare));
    var skip = [];
    for (var bi = 0; bi < tpl.blocked.length; bi++) skip[tpl.blocked[bi].r * cols + tpl.blocked[bi].c] = true;
    var rule = { big: false, strip: false, skip: skip, dirs: null };
    for (var v = 0; v < 3; v++) {
      var spots = placeClues(rects, cfg.d);
      var lv = buildLevel(rows, cols, rects, spots, null);
      var m = analyzeClues(rows, cols, lv.clues, rule);
      if (!m.unique) continue;
      var sc = scorePartition(rects, rows, cols, opts) + scoreDeduction(m, cfg.d);
      if (sc > bestScore) { bestScore = sc; best = { rects: rects, spots: spots, m: m, blocked: tpl.blocked, style: tpl.style }; }
    }
    if (best && a >= 14) break;
  }
  if (!best) return null;
  var level = buildLevel(rows, cols, best.rects, best.spots, { diff: cfg.diff, name: '异形棋盘' });
  level.rule = 'shape';
  level.shapeStyle = best.style;
  level.blocked = best.blocked;
  level.metrics = best.m;
  return level;
}

/** Partition a rectangle into 1×N or N×1 strips bounded by maxLen. */
function partitionStrip(r, c, h, w, maxLen) {
  var cut;
  if (h === 1) {
    if (w <= maxLen) return [{ r: r, c: c, h: 1, w: w }];
    cut = randInt(2, Math.min(maxLen, w - 1));
    if (w - cut === 1 && cut > 2) cut -= 1;
    return [{ r: r, c: c, h: 1, w: cut }].concat(partitionStrip(r, c + cut, 1, w - cut, maxLen));
  }
  if (w === 1) {
    if (h <= maxLen) return [{ r: r, c: c, h: h, w: 1 }];
    cut = randInt(2, Math.min(maxLen, h - 1));
    if (h - cut === 1 && cut > 2) cut -= 1;
    return [{ r: r, c: c, h: cut, w: 1 }].concat(partitionStrip(r + cut, c, h - cut, 1, maxLen));
  }
  var splitH = h > w ? rnd() < 0.72 : (w > h ? rnd() < 0.28 : rnd() < 0.5);
  if (splitH) {
    cut = randInt(1, h - 1);
    return partitionStrip(r, c, cut, w, maxLen).concat(partitionStrip(r + cut, c, h - cut, w, maxLen));
  }
  cut = randInt(1, w - 1);
  return partitionStrip(r, c, h, cut, maxLen).concat(partitionStrip(r, c + cut, h, w - cut, maxLen));
}

/** 细长条关: every piece has height === 1 or width === 1. */
function genStripLevel(index) {
  var cfg = softCfgFor(index, 0.72), rows = cfg.rows, cols = cfg.cols;
  var maxLen = Math.max(4, Math.min(Math.max(rows, cols), Math.ceil(cfg.opts.maxArea * 0.75)));
  var rule = { big: false, strip: true, skip: null, dirs: null };
  var best = null, bestScore = -1e9;
  for (var a = 0; a < 50; a++) {
    var rects = partitionStrip(0, 0, rows, cols, maxLen);
    var ones = 0, i;
    for (i = 0; i < rects.length; i++) if (rects[i].h === 1 && rects[i].w === 1) ones++;
    if (ones > Math.max(1, Math.floor(rects.length * 0.2))) continue;
    for (var v = 0; v < 3; v++) {
      var spots = placeClues(rects, cfg.d);
      var lv = buildLevel(rows, cols, rects, spots, null);
      var m = analyzeClues(rows, cols, lv.clues, rule);
      if (!m.unique) continue;
      var sc = scorePartition(rects, rows, cols, cfg.opts) + scoreDeduction(m, cfg.d) - ones * 4;
      if (sc > bestScore) { bestScore = sc; best = { rects: rects, spots: spots, m: m }; }
    }
    if (best && a >= 14) break;
  }
  if (!best) return null;
  var level = buildLevel(rows, cols, best.rects, best.spots, { diff: cfg.diff, name: '细长条' });
  level.rule = 'strip';
  level.metrics = best.m;
  return level;
}

/** Verify every locked piece can unlock wave-by-wave via cells orthogonally adjacent to its lock. */
function locksSolvable(rects, lockByPiece) {
  var n = rects.length, unlocked = {}, queue = [], i, k;
  for (i = 0; i < n; i++) {
    if (!lockByPiece[i]) { unlocked[i] = true; queue.push(i); }
  }
  if (!queue.length) return false;
  var head = 0;
  while (head < queue.length) {
    var cur = queue[head++];
    var p = rects[cur];
    for (i = 0; i < n; i++) {
      if (unlocked[i]) continue;
      var lk = lockByPiece[i];
      var inRowBand = lk.r >= p.r && lk.r < p.r + p.h;
      var inColBand = lk.c >= p.c && lk.c < p.c + p.w;
      if ((inRowBand && (lk.c === p.c - 1 || lk.c === p.c + p.w)) ||
          (inColBand && (lk.r === p.r - 1 || lk.r === p.r + p.h))) {
        unlocked[i] = true;
        queue.push(i);
      }
    }
  }
  return queue.length === n;
}

/** 锁格关: locked cells unlock automatically when any adjacent block is placed. */
function genLockLevel(index) {
  var cfg = softCfgFor(index, 0.7), total = cfg.rows * cfg.cols;
  var want = total >= 49 ? 4 : (total >= 36 ? 3 : 2);
  var best = null, bestScore = -1e9;
  for (var a = 0; a < 40; a++) {
    var level = generateLevelInner(cfg);
    if (!level.metrics || !level.metrics.unique) continue;
    var rects = level.solution, pieceCands = [], i, j, r, c;
    for (i = 0; i < rects.length; i++) {
      var empties = [];
      for (r = rects[i].r; r < rects[i].r + rects[i].h; r++)
        for (c = rects[i].c; c < rects[i].c + rects[i].w; c++) {
          if (level.clues[r][c] != null) continue;
          // Only pick boundary cells adjacent to at least one neighboring solution block
          var touchesOther = false;
          for (j = 0; j < rects.length; j++) {
            if (j === i) continue;
            var p = rects[j];
            if ((r >= p.r && r < p.r + p.h && (c === p.c - 1 || c === p.c + p.w)) ||
                (c >= p.c && c < p.c + p.w && (r === p.r - 1 || r === p.r + p.h))) {
              touchesOther = true; break;
            }
          }
          if (touchesOther) empties.push({ r: r, c: c });
        }
      if (empties.length) pieceCands.push({ idx: i, cells: empties });
    }
    if (pieceCands.length < 2) continue;
    shuffle(pieceCands);
    var lockByPiece = {}, locks = [];
    var cap = Math.min(want, pieceCands.length - 1);
    for (i = 0; i < pieceCands.length && locks.length < cap; i++) {
      var pc = pieceCands[i];
      var pick = pc.cells[Math.floor(rnd() * pc.cells.length)];
      lockByPiece[pc.idx] = pick;
      locks.push(pick);
    }
    if (!locks.length || !locksSolvable(rects, lockByPiece)) continue;
    var sc = scorePartition(rects, level.rows, level.cols, cfg.opts) + scoreDeduction(level.metrics, cfg.d);
    if (sc > bestScore) { bestScore = sc; best = { level: level, locks: locks }; }
    if (best && a >= 12) break;
  }
  if (!best) return null;
  var out = best.level;
  out.rule = 'lock';
  out.name = '锁格';
  out.locks = best.locks;
  return out;
}

/** 问号盲盒: hide 1–2 clue values as '?' while remaining uniquely solvable even as wildcards. */
function genMysteryLevel(index) {
  var cfg = softCfgFor(index, 0.68), rows = cfg.rows, cols = cfg.cols;
  var wantMax = rows * cols >= 49 ? 2 : 1;
  var maxWildArea = Math.min(rows * cols, cfg.opts.maxArea + 2);
  var best = null, bestScore = -1e9;
  for (var a = 0; a < 36; a++) {
    var level = generateLevelInner(cfg);
    if (!level.metrics || !level.metrics.unique) continue;
    var cluePieces = [], rects = level.solution, i, r, c;
    for (i = 0; i < rects.length; i++) {
      var rc = rects[i];
      if (rc.h * rc.w < 2) continue;
      for (r = rc.r; r < rc.r + rc.h; r++)
        for (c = rc.c; c < rc.c + rc.w; c++) {
          if (level.clues[r][c] != null) cluePieces.push({ r: r, c: c, area: rc.h * rc.w });
        }
    }
    if (!cluePieces.length) continue;
    shuffle(cluePieces);
    var picked = null;
    for (var targetN = Math.min(wantMax, cluePieces.length); targetN >= 1 && !picked; targetN--) {
      for (var t = 0; t < 4; t++) {
        shuffle(cluePieces);
        var cand = cluePieces.slice(0, targetN);
        var wild = [];
        for (var ci = 0; ci < cand.length; ci++) wild[cand[ci].r * cols + cand[ci].c] = true;
        var m = analyzeClues(rows, cols, level.clues, { big: false, strip: false, skip: null, dirs: null, wild: wild, maxWildArea: maxWildArea });
        if (m.unique) { picked = cand.map(function (p) { return { r: p.r, c: p.c }; }); break; }
      }
    }
    if (!picked) continue;
    var sc = scorePartition(rects, rows, cols, cfg.opts) + scoreDeduction(level.metrics, cfg.d) + picked.length * 2;
    if (sc > bestScore) { bestScore = sc; best = { level: level, mystery: picked }; }
    if (best && a >= 10) break;
  }
  if (!best) return null;
  var out = best.level;
  out.rule = 'mystery';
  out.name = '问号盲盒';
  out.mystery = best.mystery;
  return out;
}

/** 精准挑战: 3-heart mistake budget (0 mistakes = cleanest bragging-rights clear). */
function genLimitLevel(index) {
  var cfg = softCfgFor(index, 0.72);
  var level = generateLevelInner(cfg);
  if (!level.metrics || !level.metrics.unique) return null;
  level.rule = 'limit';
  level.name = '精准挑战';
  level.mistakeLimit = mistakeLimitFor(level.rows, level.cols);
  return level;
}

module.exports = {
  variantForIndex: variantForIndex,
  VARIANT_INFO: VARIANT_INFO,
  VARIANT_FIRST_LEVEL: VARIANT_FIRST_LEVEL,
  VARIANT_EVERY: VARIANT_EVERY,
  VARIANT_ORDER: VARIANT_ORDER,
  timeLimitFor: timeLimitFor,
  mistakeLimitFor: mistakeLimitFor,
  ruleFor: ruleFor,
  generateVariantLevel: generateVariantLevel
};
