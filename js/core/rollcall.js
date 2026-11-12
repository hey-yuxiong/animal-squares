/**
 * 点名任务 (roll-call objectives) — pure rules, no wx / canvas.
 *
 * A roll-call level shows a few animal tokens sitting in board cells plus ONE extra objective
 * (「熊猫和水獭在同一块」…). Clearing the board still passes; the objective is needed for the
 * 3rd star (see scoring.starsFor `task`).
 *
 * Why the board is re-shaped: normal boards have exactly one partition, so any objective would be
 * fulfilled automatically. For a task level we move the clues of one or two neighbouring blocks so
 * the board gets a SMALL number (2–8) of full partitions, then place tokens so the objective holds in
 * one partition (the "target", stored as level.solution so hints lead there) and fails in the others.
 * Every assignment is checked by enumerating all partitions (solver.enumerateSolutions); when nothing
 * works the untouched unique board is used with no task.
 *
 * Deterministic: board + template + token cells depend only on the level index (seeded); the animal
 * NAMES are resolved from the player's 图鉴 order, so they stay the same for that player.
 */
var mulberry32 = require('./rng.js').mulberry32;
var hashString = require('./rng.js').hashString;
var enumerateSolutions = require('./solver.js').enumerateSolutions;
var ruleFor = require('./variants.js').ruleFor;
var variantForIndex = require('./variants.js').variantForIndex;
var isBreatherIndex = require('./difficulty.js').isBreatherIndex;
var ONBOARDING_LEVELS = require('./difficulty.js').ONBOARDING_LEVELS;
var ANIMAL_CN = require('./meta.js').ANIMAL_CN;
var STARTER_COUNT = require('./meta.js').STARTER_COUNT;
var UNLOCK_EVERY = require('./meta.js').UNLOCK_EVERY;

var ROLLCALL_FIRST_LEVEL = 7;     // 1-based: first level that can carry a task
var ROLLCALL_COMBO_LEVEL = 20;    // combos may appear from here
var ROLLCALL_SKIP_EVERY = 3;      // every 3rd eligible level stays a pure puzzle (L % 3 === 0)
var MAX_SOLUTIONS = 8;
var ROLLCALL_BOARD_TRIES = 4;  // seeded boards tried before giving up on a task

/* ---------------- schedule ---------------- */

/** Does main-line level `index` (0-based) carry a 点名任务? */
function isRollcallIndex(index) {
  var L = (index | 0) + 1;
  if (L < ROLLCALL_FIRST_LEVEL || index < ONBOARDING_LEVELS) return false;
  if (isBreatherIndex(index) || variantForIndex(index)) return false;
  return L % ROLLCALL_SKIP_EVERY !== 0;
}

/** 'single' | 'combo' for a task level. Gradual: singles only before 20, then a growing combo share. */
function tierForIndex(index, rng) {
  var L = (index | 0) + 1;
  if (L < ROLLCALL_COMBO_LEVEL) return 'single';
  var share = L < 35 ? 0.5 : (L < 60 ? 0.6 : 0.7);
  return rng() < share ? 'combo' : 'single';
}

/** Distinct non-伙伴 animals the player is guaranteed to have met when reaching `index`. */
function roleCapForIndex(index) {
  return Math.max(1, STARTER_COUNT + Math.floor(Math.max(0, index | 0) / UNLOCK_EVERY) - 1);
}

/** Short display name for task text: 「小水獭」→「水獭」, keeps two-char names (小狮 / 熊猫). */
function shortName(name) {
  var cn = ANIMAL_CN[name] || name || '';
  return (cn.length >= 3 && cn.charAt(0) === '小') ? cn.slice(1) : cn;
}

/* ---------------- atoms + templates ----------------
 * Token roles: 'A' 'B' 'C' = distinct animals, 'P' = 伙伴 (the player's current buddy).
 * Atoms test one partition: same / apart / size / square / strip / alone / largest.
 */
var TEMPLATES = [
  // ---- 单项 ----
  { id: 'two_same',    tier: 'single', roles: ['A', 'A'],      atoms: [['same', 0, 1]],               text: '把 2 只{A}框在同一块' },
  { id: 'three_same',  tier: 'single', roles: ['A', 'A', 'A'], atoms: [['same', 0, 1, 2]],            text: '所有{A}都在同一块' },
  { id: 'size',        tier: 'single', roles: ['A'],           atoms: [['size', 0]],                  text: '{A}所在的块正好 {n} 格' },
  { id: 'square',      tier: 'single', roles: ['A'],           atoms: [['square', 0]],                text: '{A}所在的块是正方形' },
  { id: 'strip',       tier: 'single', roles: ['A'],           atoms: [['strip', 0]],                 text: '{A}所在的块是长条' },
  { id: 'pair',        tier: 'single', roles: ['A', 'B'],      atoms: [['same', 0, 1]],               text: '{A}和{B}在同一块' },
  { id: 'apart',       tier: 'single', roles: ['A', 'B'],      atoms: [['apart', 0, 1]],              text: '{A}和{B}不在同一块' },
  { id: 'each_apart',  tier: 'single', roles: ['A', 'A', 'A'], atoms: [['apart', 0, 1, 2]],           text: '每只{A}各在不同的块' },
  { id: 'comp_size',   tier: 'single', roles: ['P'],           atoms: [['size', 0]],                  text: '伙伴所在的块正好 {n} 格' },
  { id: 'comp_with',   tier: 'single', roles: ['P', 'A'],      atoms: [['same', 0, 1]],               text: '伙伴和{A}在同一块' },
  { id: 'comp_largest', tier: 'single', roles: ['P'],          atoms: [['largest', 0]],               text: '伙伴所在的块是最大的' },
  // ---- 组合（两个条件都要满足）----
  { id: 'pair_square',  tier: 'combo', roles: ['A', 'B'],      atoms: [['same', 0, 1], ['square', 0]], text: '{A}和{B}同块，且是正方形' },
  { id: 'pair_size',    tier: 'combo', roles: ['A', 'B'],      atoms: [['same', 0, 1], ['size', 0]],   text: '{A}和{B}同块，且正好 {n} 格' },
  { id: 'two_alone',    tier: 'combo', roles: ['A', 'A', 'B'], atoms: [['same', 0, 1], ['alone', 2]],  text: '两只{A}同块，{B}单独一块' },
  { id: 'two_strip',    tier: 'combo', roles: ['A', 'A'],      atoms: [['same', 0, 1], ['strip', 0]],  text: '两只{A}同块，且是长条' },
  { id: 'apart_square', tier: 'combo', roles: ['A', 'B'],      atoms: [['apart', 0, 1], ['square', 0]], text: '{A}和{B}分开，{A}块是正方形' },
  { id: 'square_strip', tier: 'combo', roles: ['A', 'B'],      atoms: [['square', 0], ['strip', 1]],   text: '{A}块是正方形，{B}块是长条' },
  { id: 'two_pairs',    tier: 'combo', roles: ['A', 'B', 'C', 'C'], atoms: [['same', 0, 1], ['same', 2, 3]], text: '{A}和{B}同块，两只{C}也同块' },
  { id: 'comp_largest_alone', tier: 'combo', roles: ['P', 'A'], atoms: [['largest', 0], ['alone', 0]], text: '伙伴块最大，且没有别的动物' },
  { id: 'comp_with_not', tier: 'combo', roles: ['P', 'A', 'B'], atoms: [['same', 0, 1], ['apart', 0, 2]], text: '伙伴和{A}同块，{B}不在这块' },
  { id: 'comp_size_apart', tier: 'combo', roles: ['P', 'A'],   atoms: [['size', 0], ['apart', 0, 1]],  text: '伙伴块正好 {n} 格，{A}不在这块' }
];
var TEMPLATE_BY_ID = {};
TEMPLATES.forEach(function (t) { TEMPLATE_BY_ID[t.id] = t; });

function distinctRoles(t) {
  var seen = {}, n = 0;
  t.roles.forEach(function (r) { if (r !== 'P' && !seen[r]) { seen[r] = 1; n++; } });
  return n;
}

/* ---------------- partition helpers ---------------- */

/** Partition view: rects + cell → block index (−1 = stone / uncovered). */
function partitionView(rows, cols, rects) {
  var at = [], i, r, c;
  for (i = 0; i < rows * cols; i++) at[i] = -1;
  for (i = 0; i < rects.length; i++) {
    var q = rects[i];
    for (r = q.r; r < q.r + q.h; r++) for (c = q.c; c < q.c + q.w; c++) at[r * cols + c] = i;
  }
  return { rects: rects, at: at, cols: cols };
}

function cellsToRect(cells, cols) {
  var r0 = 1e9, c0 = 1e9, r1 = -1, c1 = -1;
  for (var k = 0; k < cells.length; k++) {
    var r = Math.floor(cells[k] / cols), c = cells[k] % cols;
    if (r < r0) r0 = r; if (c < c0) c0 = c; if (r > r1) r1 = r; if (c > c1) c1 = c;
  }
  return { r: r0, c: c0, h: r1 - r0 + 1, w: c1 - c0 + 1 };
}

function blockOf(view, tok) { return view.at[tok.r * view.cols + tok.c]; }

/** Evaluate one atom; `n` is the template's number parameter (size atoms). */
function evalAtom(atom, view, tokens, n) {
  var kind = atom[0], i, b0 = blockOf(view, tokens[atom[1]]);
  if (b0 < 0) return false;
  var rect = view.rects[b0], area = rect.h * rect.w;
  switch (kind) {
    case 'same':
      for (i = 2; i < atom.length; i++) if (blockOf(view, tokens[atom[i]]) !== b0) return false;
      return true;
    case 'apart':
      var seen = {};
      for (i = 1; i < atom.length; i++) { var b = blockOf(view, tokens[atom[i]]); if (b < 0 || seen[b]) return false; seen[b] = 1; }
      return true;
    case 'size': return area === n;
    case 'square': return rect.h === rect.w && area >= 4;
    case 'strip': return Math.min(rect.h, rect.w) === 1 && area >= 3;
    case 'alone':
      for (i = 0; i < tokens.length; i++) if (i !== atom[1] && blockOf(view, tokens[i]) === b0) return false;
      return true;
    case 'largest':
      for (i = 0; i < view.rects.length; i++) if (i !== b0 && view.rects[i].h * view.rects[i].w >= area) return false;
      return true;
  }
  return false;
}

/**
 * Does the placed partition fulfil the task? `placed` = list of {r,c,h,w}; tokens / task from
 * level.rollcall. Returns true / false (null when the level has no task).
 */
function evaluateTask(level, placed) {
  var rc = level && level.rollcall;
  if (!rc || !rc.task) return null;
  var t = TEMPLATE_BY_ID[rc.task.id];
  if (!t) return null;
  var view = partitionView(level.rows, level.cols, placed || []);
  for (var i = 0; i < t.atoms.length; i++) if (!evalAtom(t.atoms[i], view, rc.tokens, rc.task.n)) return false;
  return true;
}

/* ---------------- ambiguity (a few valid partitions) ---------------- */

function shuffleWith(arr, rng) {
  for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
  return arr;
}

function cloneClues(clues) { return clues.map(function (row) { return row.slice(); }); }

function inRect(q, r, c) { return r >= q.r && r < q.r + q.h && c >= q.c && c < q.c + q.w; }

function clueIn(clues, q) {
  for (var r = q.r; r < q.r + q.h; r++) for (var c = q.c; c < q.c + q.w; c++) if (clues[r][c] != null) return [r, c];
  return null;
}

/** Ways to cut rect U into two rects (straight cuts). */
function twoCuts(U) {
  var out = [], k;
  for (k = 1; k < U.h; k++) out.push([{ r: U.r, c: U.c, h: k, w: U.w }, { r: U.r + k, c: U.c, h: U.h - k, w: U.w }]);
  for (k = 1; k < U.w; k++) out.push([{ r: U.r, c: U.c, h: U.h, w: k }, { r: U.r, c: U.c + k, h: U.h, w: U.w - k }]);
  return out;
}

/**
 * Local swap ops: neighbouring blocks A, B whose union U is a rectangle and that can be re-cut
 * differently. Each op lists clue cells (inside A and inside B) that make BOTH cuts valid.
 */
function swapOps(rects) {
  var ops = [], i, j;
  for (i = 0; i < rects.length; i++) for (j = i + 1; j < rects.length; j++) {
    var a = rects[i], b = rects[j], U = null;
    if (a.r === b.r && a.h === b.h && (a.c + a.w === b.c || b.c + b.w === a.c)) U = { r: a.r, c: Math.min(a.c, b.c), h: a.h, w: a.w + b.w };
    else if (a.c === b.c && a.w === b.w && (a.r + a.h === b.r || b.r + b.h === a.r)) U = { r: Math.min(a.r, b.r), c: a.c, h: a.h + b.h, w: a.w };
    if (!U) continue;
    var A = a.h * a.w, B = b.h * b.w;
    twoCuts(U).forEach(function (cut) {
      var p = cut[0], q = cut[1];
      if ((p.r === a.r && p.c === a.c && p.h === a.h && p.w === a.w) || (p.r === b.r && p.c === b.c && p.h === b.h && p.w === b.w)) return;
      var pa = null, pb = null;
      if (p.h * p.w === A && q.h * q.w === B) { pa = p; pb = q; } else if (p.h * p.w === B && q.h * q.w === A) { pa = q; pb = p; }
      if (!pa) return;
      var ca = [], cb = [], r, c;
      for (r = a.r; r < a.r + a.h; r++) for (c = a.c; c < a.c + a.w; c++) if (inRect(pa, r, c)) ca.push([r, c]);
      for (r = b.r; r < b.r + b.h; r++) for (c = b.c; c < b.c + b.w; c++) if (inRect(pb, r, c)) cb.push([r, c]);
      if (ca.length && cb.length) ops.push({ i: i, j: j, ca: ca, cb: cb });
    });
  }
  return ops;
}

function solutionsOf(level, clues) {
  var en = enumerateSolutions(level.rows, level.cols, clues, ruleFor(level), MAX_SOLUTIONS + 1, 900);
  if (!en.complete || en.sols.length > MAX_SOLUTIONS) return null;
  return en.sols.map(function (sol) { return sol.map(function (cells) { return cellsToRect(cells, level.cols); }); });
}

/** Move the clues of `regions` neighbour pairs so the board has 2..MAX_SOLUTIONS partitions. */
function ambiguate(level, rng, regions) {
  var ops = shuffleWith(swapOps(level.solution), rng);
  var clues = cloneClues(level.clues), used = {}, done = 0, sols = null, tries = 0;
  for (var k = 0; k < ops.length && done < regions && tries < 24; k++) {
    var op = ops[k];
    if (used[op.i] || used[op.j]) continue;
    tries++;
    var a = level.solution[op.i], b = level.solution[op.j];
    var oa = clueIn(clues, a), ob = clueIn(clues, b);
    if (!oa || !ob) continue;
    for (var g = 0; g < 4; g++) {
      var na = op.ca[Math.floor(rng() * op.ca.length)], nb = op.cb[Math.floor(rng() * op.cb.length)];
      var trial = cloneClues(clues);
      var va = trial[oa[0]][oa[1]], vb = trial[ob[0]][ob[1]];
      trial[oa[0]][oa[1]] = null; trial[ob[0]][ob[1]] = null;
      trial[na[0]][na[1]] = va; trial[nb[0]][nb[1]] = vb;
      var s = solutionsOf(level, trial);
      if (!s || s.length < done + 2) continue;
      clues = trial; sols = s; used[op.i] = used[op.j] = 1; done++;
      break;
    }
  }
  return done ? { clues: clues, sols: sols, regions: done } : null;
}

/* ---------------- token placement ---------------- */

/**
 * Try to place tokens for template `t` so the task holds in one partition and fails in others.
 * Returns { tokens, target, n, score } or null.
 */
function fitTemplate(t, level, clues, sols, rng) {
  var rows = level.rows, cols = level.cols;
  var views = sols.map(function (s) { return partitionView(rows, cols, s); });
  var free = [], hot = [], i, k;
  for (i = 0; i < rows * cols; i++) {
    var r = Math.floor(i / cols), c = i % cols;
    if (clues[r][c] != null || views[0].at[i] < 0) continue;
    free.push(i);
    var b0 = views[0].rects[views[0].at[i]];
    for (k = 1; k < views.length; k++) {
      var bk = views[k].rects[views[k].at[i]];
      if (bk.r !== b0.r || bk.c !== b0.c || bk.h !== b0.h || bk.w !== b0.w) { hot.push(i); break; }
    }
  }
  if (free.length < t.roles.length || !hot.length) return null;
  var best = null;
  for (var attempt = 0; attempt < 260; attempt++) {
    var taken = {}, toks = [];
    for (k = 0; k < t.roles.length; k++) {
      var pool = (rng() < 0.7 || k === 0) ? hot : free, cell = -1;
      for (var g = 0; g < 8; g++) { var cand = pool[Math.floor(rng() * pool.length)]; if (!taken[cand]) { cell = cand; break; } }
      if (cell < 0) break;
      taken[cell] = 1;
      toks.push({ r: Math.floor(cell / cols), c: cell % cols, role: t.roles[k] });
    }
    if (toks.length !== t.roles.length) continue;
    for (var ti = 0; ti < views.length; ti++) {
      var tv = views[ti];
      var n = 0;
      var b = tv.at[toks[0].r * cols + toks[0].c];
      if (b >= 0) n = tv.rects[b].h * tv.rects[b].w;
      var ok = true;
      for (k = 0; k < t.atoms.length && ok; k++) ok = evalAtom(t.atoms[k], tv, toks, n);
      if (!ok) continue;
      var fails = 0, informative = 0;
      for (var oi = 0; oi < views.length; oi++) {
        if (oi === ti) continue;
        var all = true;
        for (k = 0; k < t.atoms.length && all; k++) all = evalAtom(t.atoms[k], views[oi], toks, n);
        if (!all) fails++;
      }
      if (!fails) continue;
      for (k = 0; k < t.atoms.length; k++) {
        for (oi = 0; oi < views.length; oi++) if (oi !== ti && !evalAtom(t.atoms[k], views[oi], toks, n)) { informative++; break; }
      }
      var score = fails * 10 + (fails === views.length - 1 ? 25 : 0) + informative * 6 + rng();
      if (!best || score > best.score) best = { tokens: toks, target: ti, n: n, score: score };
    }
    if (best && best.score >= 25 + 10 * (views.length - 1) + 6 * t.atoms.length) break;
  }
  return best;
}

/* ---------------- level decoration ---------------- */

/**
 * Turn a unique board into a roll-call level (or return it untouched with no task).
 * opts.tier: 'single' | 'combo' (opts.strict: no single fallback) · opts.roleCap: max distinct non-伙伴 animals · opts.seed
 */
function decorateLevel(level, opts) {
  opts = opts || {};
  var rng = mulberry32(hashString('animal-squares-rollcall-v1:' + (opts.seed || 0)));
  var tier = opts.tier || 'single';
  var roleCap = opts.roleCap || 1;
  var order = function (tr) {
    return shuffleWith(TEMPLATES.filter(function (t) { return t.tier === tr && distinctRoles(t) <= roleCap; }), rng);
  };
  var tiers = opts.strict ? [tier] : (tier === 'combo' ? ['combo', 'single'] : ['single']);
  for (var ti = 0; ti < tiers.length; ti++) {
    var list = order(tiers[ti]);
    var regionsList = tiers[ti] === 'combo' ? [2, 1, 1] : [1, 1];
    for (var ri = 0; ri < regionsList.length; ri++) {
      var amb = ambiguate(level, rng, regionsList[ri]);
      if (!amb) continue;
      for (var k = 0; k < list.length; k++) {
        var fit = fitTemplate(list[k], level, amb.clues, amb.sols, rng);
        if (!fit) continue;
        var out = cloneLevelShallow(level);
        out.clues = amb.clues;
        out.solution = amb.sols[fit.target].map(function (q) { return { r: q.r, c: q.c, h: q.h, w: q.w }; });
        out.rollcall = {
          v: 1,
          task: { id: list[k].id, tier: list[k].tier, n: fit.n },
          tokens: fit.tokens,
          partitions: amb.sols.length
        };
        if (out.metrics) out.metrics = null;
        return out;
      }
    }
  }
  return level;
}

function cloneLevelShallow(level) {
  var out = {};
  for (var k in level) if (level.hasOwnProperty(k)) out[k] = level[k];
  return out;
}

/** Wrap makePuzzleForIndex-style generation for main-line level `index` (seeded board). */
function rollcallLevelForIndex(index, generate) {
  if (!isRollcallIndex(index)) return null;
  var rng = mulberry32(hashString('animal-squares-rollcall-tier-v1:' + index));
  var tier = tierForIndex(index, rng), first = null;
  // A few seeded boards: the first one that can carry a verified task wins (still deterministic).
  // Pass 1 keeps the scheduled tier on every board; pass 2 (combo only) lets a single task in.
  var boards = [];
  var passes = tier === 'combo' ? ['combo', 'single'] : ['single'];
  for (var p = 0; p < passes.length; p++) {
    for (var b = 0; b < ROLLCALL_BOARD_TRIES; b++) {
      if (!(b in boards)) boards[b] = generate(mulberry32(hashString('animal-squares-rollcall-board-v1:' + index + (b ? ':' + b : ''))));
      var base = boards[b];
      if (!base || !base.solution) continue;
      if (!first) first = base;
      var out = decorateLevel(base, { tier: passes[p], strict: true, roleCap: roleCapForIndex(index), seed: 'L' + index + ':' + b + (p ? ':s' : '') });
      if (out.rollcall) return out;
    }
  }
  return first;
}

/* ---------------- names / text ---------------- */

/**
 * Resolve token roles to animal names. `pool` = names the player has met (图鉴 order), `buddy`
 * = the player's current 伙伴 (passed in by the scene layer; board + task never depend on it).
 * Role animals never use the buddy. Deterministic for a given pool.
 */
function resolveNames(level, pool, buddy) {
  var rc = level && level.rollcall;
  if (!rc) return null;
  var cands = (pool || []).filter(function (n) { return n !== buddy; });
  if (!cands.length) cands = (pool || []).slice();
  var rng = mulberry32(hashString('animal-squares-rollcall-names-v1:' + JSON.stringify(rc.tokens.map(function (t) { return [t.r, t.c]; }))));
  var picks = shuffleWith(cands.slice(), rng), map = {}, used = 0;
  rc.tokens.forEach(function (t) {
    if (t.role !== 'P' && !map[t.role]) { map[t.role] = picks[used % picks.length]; used++; }
  });
  var pName = buddy || picks[used % picks.length];
  rc.tokens.forEach(function (t) { t.name = t.role === 'P' ? pName : map[t.role]; });
  rc.names = map;
  rc.text = taskText(rc);
  return rc;
}

function taskText(rc) {
  var t = TEMPLATE_BY_ID[rc.task.id];
  if (!t) return '';
  var names = rc.names || {};
  return t.text.replace(/\{([ABC])\}/g, function (m, k) { return shortName(names[k]); }).replace('{n}', String(rc.task.n));
}

module.exports = {
  ROLLCALL_FIRST_LEVEL: ROLLCALL_FIRST_LEVEL,
  ROLLCALL_COMBO_LEVEL: ROLLCALL_COMBO_LEVEL,
  MAX_SOLUTIONS: MAX_SOLUTIONS,
  TEMPLATES: TEMPLATES,
  isRollcallIndex: isRollcallIndex,
  roleCapForIndex: roleCapForIndex,
  decorateLevel: decorateLevel,
  rollcallLevelForIndex: rollcallLevelForIndex,
  evaluateTask: evaluateTask,
  resolveNames: resolveNames,
  taskText: taskText,
  shortName: shortName,
  partitionView: partitionView,
  evalAtom: evalAtom,
  solutionsOf: solutionsOf
};
