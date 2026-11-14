/**
 * Uniqueness solver: candidate rects, propagation, solution counting, clue analysis.
 * (Split out of the former js/logic.js — pure, no wx / canvas unless noted.)
 */
/* ---- Tiny Shikaku solver used to measure / filter puzzles ---- */

/** Candidate rectangles per clue (area matches, inside board, no other clue inside). */
function buildCandidates(rows, cols, clues, rule) {
  var skip = rule && rule.skip, big = !!(rule && rule.big), strip = !!(rule && rule.strip), dirs = rule && rule.dirs, wild = rule && rule.wild;
  var list = [], r, c, i;
  var pre = [];   // prefix sums of clue count for O(1) "clues in rect"
  for (r = 0; r <= rows; r++) { pre[r] = []; for (c = 0; c <= cols; c++) pre[r][c] = 0; }
  for (r = 0; r < rows; r++)
    for (c = 0; c < cols; c++) {
      pre[r + 1][c + 1] = pre[r][c + 1] + pre[r + 1][c] - pre[r][c] + (clues[r][c] != null ? 1 : 0);
      if (clues[r][c] != null) list.push({ r: r, c: c, v: clues[r][c] });
    }
  var cands = [];
  for (i = 0; i < list.length; i++) {
    var cl = list[i], out = [];
    var isWild = !!(wild && wild[cl.r * cols + cl.c]);
    var maxH = isWild ? rows : cl.v;
    for (var h = 1; h <= maxH; h++) {
      if (!isWild && (cl.v % h)) continue;
      var wMin = isWild ? 1 : (cl.v / h);
      var wMax = isWild ? cols : wMin;
      for (var w = wMin; w <= wMax; w++) {
        if (h > rows || w > cols) continue;
        if (big && (h < 2 || w < 2)) continue;
        if (strip && h > 1 && w > 1) continue;
        if (isWild && rule.maxWildArea && h * w > rule.maxWildArea) continue;
        for (var r0 = Math.max(0, cl.r - h + 1); r0 <= cl.r && r0 + h <= rows; r0++)
          for (var c0 = Math.max(0, cl.c - w + 1); c0 <= cl.c && c0 + w <= cols; c0++) {
            var cnt = pre[r0 + h][c0 + w] - pre[r0][c0 + w] - pre[r0 + h][c0] + pre[r0][c0];
            if (cnt !== 1) continue;
            var cellsIdx = [], hitSkip = false, badDir = false;
            for (var rr = r0; rr < r0 + h && !hitSkip && !badDir; rr++)
              for (var cc = c0; cc < c0 + w; cc++) {
                var idx = rr * cols + cc;
                if (skip && skip[idx]) { hitSkip = true; break; }
                if (dirs && dirs[idx]) {
                  if (dirs[idx] === 'h' && h !== 1) { badDir = true; break; }
                  if (dirs[idx] === 'v' && w !== 1) { badDir = true; break; }
                }
                cellsIdx.push(idx);
              }
            if (!hitSkip && !badDir) out.push(cellsIdx);
          }
      }
    }
    cands.push(out);
  }
  return { clues: list, cands: cands };
}

/** Logical propagation in place. Returns { ok, rounds, done }. */
function propagate(alive, total, skip) {
  var n = alive.length, rounds = 0, i, j, k, cell;
  while (true) {
    var changed = false;
    var owner = [];
    for (k = 0; k < total; k++) owner[k] = -1;
    // Cells shared by every candidate of a clue belong to that clue.
    for (i = 0; i < n; i++) {
      var A = alive[i];
      if (!A.length) return { ok: false, rounds: rounds, done: false };
      var cnt = {};
      for (j = 0; j < A.length; j++)
        for (k = 0; k < A[j].length; k++) cnt[A[j][k]] = (cnt[A[j][k]] || 0) + 1;
      for (var key in cnt) if (cnt.hasOwnProperty(key) && cnt[key] === A.length) {
        cell = +key;
        if (owner[cell] !== -1 && owner[cell] !== i) return { ok: false, rounds: rounds, done: false };
        owner[cell] = i;
      }
    }
    // Drop candidates that touch cells owned by another clue.
    for (i = 0; i < n; i++) {
      var keep = [];
      for (j = 0; j < alive[i].length; j++) {
        var cs = alive[i][j], bad = false;
        for (k = 0; k < cs.length; k++) if (owner[cs[k]] !== -1 && owner[cs[k]] !== i) { bad = true; break; }
        if (!bad) keep.push(cs);
      }
      if (keep.length !== alive[i].length) { alive[i] = keep; changed = true; }
      if (!keep.length) return { ok: false, rounds: rounds, done: false };
    }
    // A cell reachable by only one clue forces that clue to cover it.
    var who = [];
    for (k = 0; k < total; k++) who[k] = -1;
    for (i = 0; i < n; i++)
      for (j = 0; j < alive[i].length; j++)
        for (k = 0; k < alive[i][j].length; k++) {
          cell = alive[i][j][k];
          if (who[cell] === -1) who[cell] = i;
          else if (who[cell] !== i) who[cell] = -2;
        }
    for (cell = 0; cell < total; cell++) {
      if (who[cell] === -1) { if (skip && skip[cell]) continue; return { ok: false, rounds: rounds, done: false }; }
      if (who[cell] >= 0) {
        i = who[cell];
        var f = [];
        for (j = 0; j < alive[i].length; j++) if (alive[i][j].indexOf(cell) >= 0) f.push(alive[i][j]);
        if (f.length !== alive[i].length) { alive[i] = f; changed = true; }
      }
    }
    if (!changed) break;
    rounds++;
    if (rounds > 200) break;
  }
  var done = true;
  for (i = 0; i < n; i++) if (alive[i].length !== 1) { done = false; break; }
  return { ok: true, rounds: rounds, done: done };
}

function countSolutions(alive, total, limit, budget, skip) {
  if (budget.left-- <= 0) return limit;   // give up → treat as ambiguous
  var p = propagate(alive, total, skip);
  if (!p.ok) return 0;
  if (p.done) return 1;
  var bi = -1, bl = 1e9, i;
  for (i = 0; i < alive.length; i++) if (alive[i].length > 1 && alive[i].length < bl) { bl = alive[i].length; bi = i; }
  var found = 0;
  for (var j = 0; j < alive[bi].length && found < limit; j++) {
    var copy = alive.slice();
    copy[bi] = [alive[bi][j]];
    found += countSolutions(copy, total, limit - found, budget, skip);
  }
  return found;
}

/**
 * Deduction metrics for a clue grid:
 *  forced = share of clues with exactly one candidate at the start (trivial starts)
 *  rounds = propagation passes a simple solver needs
 *  logic  = solvable by propagation alone; unique = exactly one solution.
 */
function analyzeClues(rows, cols, clues, rule) {
  var b = buildCandidates(rows, cols, clues, rule);
  var skip = rule && rule.skip;
  var n = b.clues.length, forced = 0, sumC = 0, i;
  for (i = 0; i < n; i++) { if (b.cands[i].length === 1) forced++; sumC += b.cands[i].length; }
  var alive = b.cands.slice();
  var p = propagate(alive, rows * cols, skip);
  var sols = p.ok ? (p.done ? 1 : countSolutions(alive, rows * cols, 2, { left: 400 }, skip)) : 0;
  return {
    clues: n,
    forced: n ? forced / n : 0,
    avgCands: n ? sumC / n : 0,
    rounds: p.rounds,
    logic: p.ok && p.done,
    unique: sols === 1
  };
}

/**
 * Every full partition of a clue grid (点名任务 needs to know them all).
 * Returns { clues, sols, complete }: sols[k][i] = cell-index list covered by clue i in
 * solution k; complete = false when `limit` or the search budget was hit.
 */
function enumerateSolutions(rows, cols, clues, rule, limit, budgetN) {
  var b = buildCandidates(rows, cols, clues, rule);
  var skip = rule && rule.skip;
  var total = rows * cols, sols = [], budget = { left: budgetN || 600 }, complete = true;
  limit = limit || 16;
  function walk(alive) {
    if (sols.length >= limit) { complete = false; return; }
    if (budget.left-- <= 0) { complete = false; return; }
    var p = propagate(alive, total, skip);
    if (!p.ok) return;
    if (p.done) {
      // propagation can end "done" with overlaps only if inconsistent; verify cover
      var seen = {}, ok = true, i, k;
      for (i = 0; i < alive.length && ok; i++)
        for (k = 0; k < alive[i][0].length; k++) { var cc = alive[i][0][k]; if (seen[cc]) { ok = false; break; } seen[cc] = 1; }
      if (ok) sols.push(alive.map(function (a) { return a[0]; }));
      return;
    }
    var bi = -1, bl = 1e9;
    for (i = 0; i < alive.length; i++) if (alive[i].length > 1 && alive[i].length < bl) { bl = alive[i].length; bi = i; }
    for (var j = 0; j < alive[bi].length; j++) {
      var copy = alive.slice();
      copy[bi] = [alive[bi][j]];
      walk(copy);
      if (sols.length >= limit) { complete = false; return; }
    }
  }
  walk(b.cands.slice());
  return { clues: b.clues, sols: sols, complete: complete };
}

module.exports = {
  analyzeClues: analyzeClues,
  enumerateSolutions: enumerateSolutions
};
