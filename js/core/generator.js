/**
 * Board generator: partition → merge → clue placement → uniqueness/deduction scoring.
 * (Split out of the former js/logic.js — pure, no wx / canvas unless noted.)
 */
var buildLevel = require('./board.js').buildLevel;
var difficultyForIndex = require('./difficulty.js').difficultyForIndex;
var getRng = require('./rng.js').getRng;
var randInt = require('./rng.js').randInt;
var rnd = require('./rng.js').rnd;
var setRng = require('./rng.js').setRng;
var shuffle = require('./rng.js').shuffle;
var analyzeClues = require('./solver.js').analyzeClues;

function partitionRegion(r, c, h, w, opts, depth) {
  var area = h * w;
  var canSplit = depth < opts.maxDepth && area >= opts.minArea * 2 && (h >= 2 || w >= 2);
  var forceStop = area <= opts.minArea || depth >= opts.maxDepth;
  var preferStop = area <= opts.maxArea && (!canSplit || rnd() < opts.stopChance);
  if (forceStop || preferStop) return [{ r: r, c: c, h: h, w: w }];

  var splitH;
  if (h < 2) splitH = false;
  else if (w < 2) splitH = true;
  else if (h > w * 1.35) splitH = true;
  else if (w > h * 1.35) splitH = false;
  else splitH = rnd() < 0.5;

  var cut;
  if (splitH) {
    if (opts.skew > 0 && rnd() < opts.skew) {
      cut = rnd() < 0.5 ? 1 : h - 1;
      if (h >= 4 && rnd() < 0.5) cut = rnd() < 0.5 ? 2 : h - 2;
    } else cut = h >= 4 ? randInt(2, h - 2) : randInt(1, h - 1);
    if (cut * w < opts.minArea || (h - cut) * w < opts.minArea) cut = Math.max(1, Math.floor(h / 2));
    return partitionRegion(r, c, cut, w, opts, depth + 1)
      .concat(partitionRegion(r + cut, c, h - cut, w, opts, depth + 1));
  }
  if (opts.skew > 0 && rnd() < opts.skew) {
    cut = rnd() < 0.5 ? 1 : w - 1;
    if (w >= 4 && rnd() < 0.5) cut = rnd() < 0.5 ? 2 : w - 2;
  } else cut = w >= 4 ? randInt(2, w - 2) : randInt(1, w - 1);
  if (cut * h < opts.minArea || (w - cut) * h < opts.minArea) cut = Math.max(1, Math.floor(w / 2));
  return partitionRegion(r, c, h, cut, opts, depth + 1)
    .concat(partitionRegion(r, c + cut, h, w - cut, opts, depth + 1));
}

/** Merge tiny pieces (area <= 2) into an edge-sharing neighbour when the union stays a rectangle. */
function mergeSmallPieces(rects, opts, keepShare) {
  var out = rects.map(function (r) { return { r: r.r, c: r.c, h: r.h, w: r.w }; });
  var guard = 0;
  while (guard++ < 200) {
    var small = [], i, j;
    for (i = 0; i < out.length; i++) if (out[i].h * out[i].w <= 2) small.push(i);
    if (small.length <= Math.floor(out.length * keepShare)) break;
    shuffle(small);
    var merged = false;
    for (var s = 0; s < small.length && !merged; s++) {
      var a = out[small[s]];
      var cands = [];
      for (j = 0; j < out.length; j++) {
        if (j === small[s]) continue;
        var b = out[j], u = null;
        if (a.r === b.r && a.h === b.h && (a.c + a.w === b.c || b.c + b.w === a.c))
          u = { r: a.r, c: Math.min(a.c, b.c), h: a.h, w: a.w + b.w };
        else if (a.c === b.c && a.w === b.w && (a.r + a.h === b.r || b.r + b.h === a.r))
          u = { r: Math.min(a.r, b.r), c: a.c, h: a.h + b.h, w: a.w };
        if (u && u.h * u.w <= opts.maxArea) cands.push({ j: j, u: u });
      }
      if (cands.length) {
        var pick = cands[Math.floor(rnd() * cands.length)];
        var keep = [];
        for (j = 0; j < out.length; j++) if (j !== small[s] && j !== pick.j) keep.push(out[j]);
        keep.push(pick.u);
        out = keep;
        merged = true;
      }
    }
    if (!merged) break;
  }
  return out;
}

/** Structural score, higher is better: varied clues, few tiny, d-weighted big pieces / strips. */
function scorePartition(rects, rows, cols, opts) {
  var n = rects.length;
  if (!n) return -1e9;
  var d = opts.d || 0;
  var counts = {}, distinct = 0, ones = 0, twos = 0, over = 0, big = 0, strips = 0, i, a, rc;
  for (i = 0; i < n; i++) {
    rc = rects[i];
    a = rc.h * rc.w;
    if (!counts[a]) { counts[a] = 0; distinct++; }
    counts[a]++;
    if (a === 1) ones++;
    if (a === 2) twos++;
    if (a > opts.maxArea) over++;
    if (a >= 6) big++;
    if ((rc.h === 1 || rc.w === 1) && a >= 4) strips++;
  }
  var maxSame = 0;
  for (var k in counts) if (counts.hasOwnProperty(k) && counts[k] > maxSame) maxSame = counts[k];
  var total = rows * cols;
  var avgTarget = 3.2 + (opts.maxArea - 3) * (0.42 + 0.22 * d);
  var idealPieces = total / avgTarget;
  var twoShare = twos / n;
  var score = 0;
  score += distinct * 3;
  score -= Math.max(0, twoShare - (0.15 - 0.07 * d)) * 40;
  score -= Math.max(0, maxSame / n - 0.3) * 30;
  score -= ones * 8;
  score -= over * 6;
  score -= Math.abs(n - idealPieces) * 0.8;
  score += (big / n) * 10 * d;
  score += Math.min(strips, 1 + Math.round(3 * d)) * 2.5 * d;
  return score;
}

/** Clue spots: low d keeps clues near edges (easy reads), high d pulls them inward (more overlap). */
function placeClues(rects, d) {
  return rects.map(function (rect) {
    var cells = [], rr, cc;
    for (rr = rect.r; rr < rect.r + rect.h; rr++)
      for (cc = rect.c; cc < rect.c + rect.w; cc++) cells.push([rr, cc]);
    if (cells.length === 1) return cells[0];
    function score(p) {
      return ((p[0] === rect.r || p[0] === rect.r + rect.h - 1) ? 1 : 0) +
        ((p[1] === rect.c || p[1] === rect.c + rect.w - 1) ? 1 : 0);
    }
    for (var ci = 0; ci < cells.length; ci++) cells[ci].push(ci);   // [r, c, idx]
    var ranked = cells.slice().sort(function (a, b) {
      return (score(a) - score(b)) || (a[2] - b[2]);                // explicit tie-break: stable everywhere
    }).map(function (p) { return [p[0], p[1]]; });
    var share = 0.75 - 0.35 * d;
    var pool = ranked.slice(0, Math.max(1, Math.ceil(ranked.length * share)));
    return pool[Math.floor(rnd() * pool.length)];
  });
}

function placeCluesAwayFromCorners(rects) { return placeClues(rects, 0.4); }

/** Full score using solver metrics; d steers how much deduction is wanted. */
function scoreDeduction(m, d) {
  var s = 0;
  s += m.unique ? 30 : -30;                      // unique answers keep hints honest
  var forcedTarget = 0.34 - 0.28 * d;            // ~34% trivial starts → ~6%
  s -= Math.abs(m.forced - forcedTarget) * 40;
  var roundsTarget = 2 + 6 * d;
  s -= Math.abs(Math.min(m.rounds, 12) - roundsTarget) * 1.5;
  if (!m.logic) s += d >= 0.7 ? 2 : -8;          // needs trial & error: only for top levels
  s += Math.min(m.avgCands, 6) * 1.2 * d;
  return s;
}

/**
 * generateLevel(index[, gen])
 *   gen.rng — optional seeded PRNG (function → [0,1)); default Math.random
 *   gen.cfg — optional difficulty config (same shape as difficultyForIndex) to override the index curve
 */
function generateLevel(puzzleIndex, gen) {
  gen = gen || {};
  var prevRng = getRng();
  if (typeof gen.rng === 'function') setRng(gen.rng);
  try {
    return generateLevelInner(gen.cfg || difficultyForIndex(puzzleIndex));
  } finally {
    setRng(prevRng);
  }
}

function generateLevelInner(cfg) {
  var rows = cfg.rows, cols = cfg.cols, opts = cfg.opts, d = cfg.d;
  var pool = [], attempt, i;
  for (attempt = 0; attempt < 80; attempt++) {
    var candidate = mergeSmallPieces(partitionRegion(0, 0, rows, cols, opts, 0), opts, opts.keepShare);
    pool.push({ rects: candidate, s: scorePartition(candidate, rows, cols, opts), k: attempt });
  }
  pool.sort(function (a, b) { return (b.s - a.s) || (a.k - b.k); });
  var best = null, bestScore = -1e9;
  var topK = Math.min(pool.length, 12);
  for (i = 0; i < topK; i++) {
    for (var v = 0; v < 3; v++) {
      var spots = placeClues(pool[i].rects, d);
      var lvl = buildLevel(rows, cols, pool[i].rects, spots, null);
      var m = analyzeClues(rows, cols, lvl.clues);
      var total = pool[i].s + scoreDeduction(m, d);
      if (total > bestScore) { bestScore = total; best = { rects: pool[i].rects, spots: spots, m: m }; }
    }
  }
  var level = buildLevel(rows, cols, best.rects, best.spots, { diff: cfg.diff, name: cfg.breather ? '轻松' : '随机' });
  level.metrics = best.m;
  return level;
}

module.exports = {
  generateLevel: generateLevel,
  generateLevelInner: generateLevelInner,
  mergeSmallPieces: mergeSmallPieces,
  partitionRegion: partitionRegion,
  placeClues: placeClues,
  scoreDeduction: scoreDeduction,
  scorePartition: scorePartition
};
