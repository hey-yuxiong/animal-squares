/**
 * 点名任务 tests: schedule, determinism, achievability on the real boards (levels 1–220),
 * per-template evaluation (vs an independent reference), star cap, save round-trip.
 * Usage: node scripts/test-rollcall.js
 */
var assert = require('assert');
var RC = require('../js/core/rollcall.js');
var logic = require('../js/core/index.js');
var gen = require('../js/core/generator.js');
var solver = require('../js/core/solver.js');
var rngMod = require('../js/core/rng.js');

var passed = 0;
function t(name, fn) { fn(); passed++; console.log('  ✓ ' + name); }

var LAST = 220;
var built = {};
function levelAt(i) {
  if (!(i in built)) built[i] = RC.rollcallLevelForIndex(i, function (rng) { return gen.generateLevel(i, { rng: rng }); });
  return built[i];
}
function sameRect(a, b) { return a.r === b.r && a.c === b.c && a.h === b.h && a.w === b.w; }
function keyOf(rects) { return rects.map(function (q) { return [q.r, q.c, q.h, q.w].join(','); }).sort().join('|'); }

t('schedule: no tasks on 新手 L1–6, 喘息关, 特别关; singles before L20, combos from L20', function () {
  for (var i = 0; i < 6; i++) assert.strictEqual(RC.isRollcallIndex(i), false, 'L' + (i + 1));
  var single = 0, combo = 0;
  for (i = 0; i < LAST; i++) {
    var on = RC.isRollcallIndex(i);
    if (logic.variantForIndex(i)) assert.ok(!on, '特别关 L' + (i + 1) + ' has no task');
    if (i >= 5 && (i + 1) % 5 === 0) assert.ok(!on, '喘息关 L' + (i + 1) + ' has no task');
    if (!on) { assert.strictEqual(levelAt(i), null); continue; }
    var lv = levelAt(i);
    if (!lv.rollcall) continue;
    if (i + 1 < RC.ROLLCALL_COMBO_LEVEL) assert.strictEqual(lv.rollcall.task.tier, 'single', 'L' + (i + 1));
    if (lv.rollcall.task.tier === 'combo') combo++; else single++;
  }
  assert.ok(combo >= 20 && single >= 15, 'mix single ' + single + ' combo ' + combo);
});

t('determinism: the same level index always builds the same board + task + tokens', function () {
  var sampleLv = null;
  [6, 7, 13, 19, 21, 33, 58, 101, 199].forEach(function (i) {
    if (!RC.isRollcallIndex(i)) return;
    var a = levelAt(i), b = RC.rollcallLevelForIndex(i, function (rng) { return gen.generateLevel(i, { rng: rng }); });
    assert.deepStrictEqual(b.clues, a.clues, 'clues L' + (i + 1));
    assert.deepStrictEqual(b.solution, a.solution);
    assert.deepStrictEqual(JSON.stringify(b.rollcall), JSON.stringify(a.rollcall));
    if (!sampleLv) sampleLv = a;
  });
  var lv = JSON.parse(JSON.stringify(sampleLv));
  var pool = ['fox', 'panda', 'koala', 'penguin', 'otter'];
  var n1 = JSON.stringify(RC.resolveNames(lv, pool, 'fox').names);
  var n2 = JSON.stringify(RC.resolveNames(lv, pool, 'fox').names);
  assert.strictEqual(n1, n2, 'names stable for the same pool');
});

t('achievable on every task board L1–' + LAST + ': target solves + meets the task; ≥1 other valid partition misses it', function () {
  var tasks = 0, eligible = 0;
  for (var i = 0; i < LAST; i++) {
    if (!RC.isRollcallIndex(i)) continue;
    eligible++;
    var lv = levelAt(i);
    assert.ok(logic.isSolved(lv, lv.solution), 'L' + (i + 1) + ' playable');
    if (!lv.rollcall) { assert.strictEqual(solver.analyzeClues(lv.rows, lv.cols, lv.clues, lv.rule).unique, true, 'fallback stays unique'); continue; }
    tasks++;
    assert.strictEqual(RC.evaluateTask(lv, lv.solution), true, 'L' + (i + 1) + ' target meets task');
    var sols = RC.solutionsOf(lv, lv.clues);
    assert.ok(sols && sols.length >= 2 && sols.length <= RC.MAX_SOLUTIONS, 'L' + (i + 1) + ' has 2..8 partitions');
    assert.strictEqual(sols.length, lv.rollcall.partitions);
    var miss = 0, hitTarget = false;
    sols.forEach(function (rects) {
      assert.ok(logic.isSolved(lv, rects), 'every partition is a legal clear');
      if (keyOf(rects) === keyOf(lv.solution)) hitTarget = true;
      if (RC.evaluateTask(lv, rects) === false) miss++;
    });
    assert.ok(hitTarget, 'target is one of the partitions');
    assert.ok(miss >= 1, 'L' + (i + 1) + ' task actually matters');
    lv.rollcall.tokens.forEach(function (tk) {
      assert.ok(lv.clues[tk.r][tk.c] == null, 'tokens never sit on a clue');
      assert.ok(!(lv.blocked || []).some(function (b) { return b.r === tk.r && b.c === tk.c; }));
    });
    assert.ok(RC.TEMPLATES.some(function (tp) { return tp.id === lv.rollcall.task.id; }));
  }
  assert.ok(tasks / eligible >= 0.9, 'task coverage ' + tasks + '/' + eligible);
});

t('role animals: never the 伙伴, distinct per role, within the animals met by that level', function () {
  var meta = require('../js/core/meta.js');
  var order = ['fox', 'panda', 'koala', 'penguin', 'otter', 'raccoon', 'owl', 'frog', 'lion', 'tiger', 'flamingo', 'hedgehog', 'kangaroo', 'giraffe', 'dolphin', 'turtle'];
  for (var i = 0; i < LAST; i++) {
    var lv = levelAt(i);
    if (!lv || !lv.rollcall) continue;
    var pool = order.slice(0, meta.unlockedCount(i, order.length));
    [pool[0], pool[1], 'turtle'].forEach(function (buddy) {
      var c = JSON.parse(JSON.stringify(lv));
      RC.resolveNames(c, pool, buddy);
      var seen = {};
      Object.keys(c.rollcall.names).forEach(function (role) {
        var nm = c.rollcall.names[role];
        assert.notStrictEqual(nm, buddy, 'L' + (i + 1) + ' role ' + role + ' is not the 伙伴');
        assert.ok(pool.indexOf(nm) >= 0, 'met animal');
        assert.ok(!seen[nm], 'L' + (i + 1) + ' roles distinct'); seen[nm] = 1;
      });
      c.rollcall.tokens.forEach(function (tk) { if (tk.role === 'P') assert.strictEqual(tk.name, buddy); });
      assert.ok(c.rollcall.text && !/[{}]/.test(c.rollcall.text), 'text filled: ' + c.rollcall.text);
    });
  }
});

// ---- independent reference evaluator ----
function refEval(tp, rows, cols, rects, tokens, n) {
  function blk(tk) { for (var i = 0; i < rects.length; i++) { var q = rects[i]; if (tk.r >= q.r && tk.r < q.r + q.h && tk.c >= q.c && tk.c < q.c + q.w) return i; } return -1; }
  return tp.atoms.every(function (a) {
    var ids = a.slice(1).map(function (k) { return blk(tokens[k]); });
    var q = rects[ids[0]], area = q ? q.h * q.w : 0;
    if (ids[0] < 0) return false;
    if (a[0] === 'same') return ids.every(function (x) { return x === ids[0]; });
    if (a[0] === 'apart') return ids.every(function (x, k) { return x >= 0 && ids.indexOf(x) === k; });
    if (a[0] === 'size') return area === n;
    if (a[0] === 'square') return q.h === q.w && area >= 4;
    if (a[0] === 'strip') return Math.min(q.h, q.w) === 1 && area >= 3;
    if (a[0] === 'alone') return tokens.every(function (tk, k) { return k === a[1] || blk(tk) !== ids[0]; });
    if (a[0] === 'largest') return rects.every(function (o, k) { return k === ids[0] || o.h * o.w < area; });
    throw new Error('atom ' + a[0]);
  });
}
function randomPartition(rng, rows, cols) {
  var out = [];
  (function cut(q) {
    var area = q.h * q.w;
    if (area <= 2 || (area <= 9 && rng() < 0.45)) { out.push(q); return; }
    var horiz = q.h > 1 && (q.w === 1 || rng() < 0.5);
    var k = 1 + Math.floor(rng() * ((horiz ? q.h : q.w) - 1));
    if (horiz) { cut({ r: q.r, c: q.c, h: k, w: q.w }); cut({ r: q.r + k, c: q.c, h: q.h - k, w: q.w }); }
    else { cut({ r: q.r, c: q.c, h: q.h, w: k }); cut({ r: q.r, c: q.c + k, h: q.h, w: q.w - k }); }
  })({ r: 0, c: 0, h: rows, w: cols });
  return out;
}

t('every template (' + RC.TEMPLATES.length + ') evaluates exactly like the reference on 400 random partitions each', function () {
  var rng = rngMod.mulberry32(12345);
  RC.TEMPLATES.forEach(function (tp) {
    var yes = 0, no = 0;
    for (var k = 0; k < 400; k++) {
      var rows = 6, cols = 6, rects = randomPartition(rng, rows, cols);
      var tokens = tp.roles.map(function (role) { return { r: Math.floor(rng() * rows), c: Math.floor(rng() * cols), role: role }; });
      var n = 1 + Math.floor(rng() * 6);
      var lv = { rows: rows, cols: cols, rollcall: { task: { id: tp.id, tier: tp.tier, n: n }, tokens: tokens } };
      var got = RC.evaluateTask(lv, rects), want = refEval(tp, rows, cols, rects, tokens, n);
      assert.strictEqual(got, want, tp.id + ' sample ' + k);
      if (got) yes++; else no++;
    }
    assert.ok(yes > 0 && no > 0, tp.id + ' reaches both outcomes (' + yes + '/' + no + ')');
  });
});

t('hand cases: pair / apart / largest (ties do not count) / alone / combo needs both', function () {
  var rects = [{ r: 0, c: 0, h: 2, w: 2 }, { r: 0, c: 2, h: 2, w: 2 }, { r: 2, c: 0, h: 1, w: 4 }];
  function lv(id, toks, n) { return { rows: 3, cols: 4, rollcall: { task: { id: id, n: n || 0 }, tokens: toks } }; }
  var A0 = { r: 0, c: 0, role: 'A' }, A1 = { r: 1, c: 1, role: 'A' }, B2 = { r: 0, c: 3, role: 'B' }, S = { r: 2, c: 3, role: 'B' };
  assert.strictEqual(RC.evaluateTask(lv('pair', [A0, { r: 1, c: 1, role: 'B' }]), rects), true);
  assert.strictEqual(RC.evaluateTask(lv('pair', [A0, B2]), rects), false);
  assert.strictEqual(RC.evaluateTask(lv('apart', [A0, B2]), rects), true);
  assert.strictEqual(RC.evaluateTask(lv('comp_largest', [{ r: 0, c: 0, role: 'P' }]), rects), false, 'tie with the other 2×2');
  assert.strictEqual(RC.evaluateTask(lv('comp_largest', [{ r: 0, c: 0, role: 'P' }]), [{ r: 0, c: 0, h: 2, w: 3 }, { r: 0, c: 3, h: 2, w: 1 }, { r: 2, c: 0, h: 1, w: 4 }]), true);
  assert.strictEqual(RC.evaluateTask(lv('two_alone', [A0, A1, B2]), rects), true);
  assert.strictEqual(RC.evaluateTask(lv('two_alone', [A0, A1, { r: 0, c: 1, role: 'B' }]), rects), false);
  assert.strictEqual(RC.evaluateTask(lv('pair_square', [A0, { r: 1, c: 1, role: 'B' }]), rects), true);
  assert.strictEqual(RC.evaluateTask(lv('pair_size', [A0, { r: 1, c: 1, role: 'B' }], 6), rects), false, 'same block but wrong size');
  assert.strictEqual(RC.evaluateTask(lv('square_strip', [A0, S]), rects), true);
  assert.strictEqual(RC.evaluateTask({ rows: 3, cols: 4 }, rects), null, 'no task → null');
});

t('stars: missing the task caps at 2★, meeting it / no task changes nothing; best is kept', function () {
  var base = { mistakes: 0, maxCombo: 0, ms: 20000, rows: 6, cols: 6, blocked: 0, hints: 0, relaxed: false };
  assert.strictEqual(logic.starsFor(base), 3);
  assert.strictEqual(logic.starsFor(Object.assign({ task: null }, base)), 3);
  assert.strictEqual(logic.starsFor(Object.assign({ task: true }, base)), 3);
  assert.strictEqual(logic.starsFor(Object.assign({ task: false }, base)), 2);
  assert.strictEqual(logic.starsFor(Object.assign({}, base, { mistakes: 6, task: false })), 1);
  var rec = { s: {} };
  logic.recordStars(rec, 30, 3);
  var r2 = logic.recordStars(rec, 30, 2);
  assert.strictEqual(logic.starsForLevel(rec, 30), 3, 'earned stars never drop');
  assert.strictEqual(r2.improved, false);
});

t('save round-trip keeps the task (board-progress cloneLevel)', function () {
  var api = {};
  var install = require('../js/store/board-progress.js');
  var G = { state: {}, logic: logic };
  try { install(G); } catch (e) { /* install may need more of G; cloneLevel is defined before any use */ }
  api.cloneLevel = G.cloneLevel;
  assert.ok(api.cloneLevel, 'cloneLevel reachable');
  var rcIdx = 13;
  while (rcIdx < LAST && (!RC.isRollcallIndex(rcIdx) || !levelAt(rcIdx))) rcIdx++;
  var lv = JSON.parse(JSON.stringify(levelAt(rcIdx)));
  RC.resolveNames(lv, ['fox', 'panda', 'koala', 'penguin'], 'fox');
  var c = api.cloneLevel(JSON.parse(JSON.stringify(lv)));
  assert.strictEqual(c.rollcall.text, lv.rollcall.text);
  assert.deepStrictEqual(c.rollcall.tokens, lv.rollcall.tokens.map(function (x) { return { r: x.r, c: x.c, role: x.role, name: x.name }; }));
  assert.strictEqual(RC.evaluateTask(c, lv.solution), true);
  var plain = api.cloneLevel({ rows: 2, cols: 2, clues: [[4, null], [null, null]], solution: [{ r: 0, c: 0, h: 2, w: 2 }] });
  assert.strictEqual(plain.rollcall, null, 'non-task levels stay task-free');
});

t('text fits at 320pt: every template with the longest names fits the task pill at ≥ 11px (TYPE.caption − 3)', function () {
  var canvasPkg;
  try {
    canvasPkg = require('canvas');
  } catch (e) {
    console.log('    (skipped optional font measure test: node-canvas not installed)');
    return;
  }
  var meta = require('../js/core/meta.js');
  var path = require('path');
  canvasPkg.registerFont(path.join(__dirname, '../fonts/KNMaiyuan-UI.ttf'), { family: '荆南麦圆体', weight: '700' });
  var ctx = canvasPkg.createCanvas(10, 10).getContext('2d');
  function wAt(px, s) { ctx.font = '700 ' + px + 'px "荆南麦圆体", sans-serif'; return ctx.measureText(s).width; }
  // same geometry as Render.drawRollcallLine at W = 320
  var W = 320, maxW = Math.min(W - 32, 420), chipW = Math.ceil(wAt(12, '点名')) + 14, discR = 8;
  var textMax = maxW - 5 - chipW - 7 - discR * 2 - 7 - 12;
  var names = Object.keys(meta.ANIMAL_CN).sort(function (a, b) { return wAt(14, RC.shortName(b)) - wAt(14, RC.shortName(a)); });
  var widest = 0;
  RC.TEMPLATES.forEach(function (tp) {
    var txt = RC.taskText({ task: { id: tp.id, n: 12 }, names: { A: names[0], B: names[1], C: names[2] } });
    var w = wAt(11, txt);
    widest = Math.max(widest, w);
    assert.ok(w <= textMax, tp.id + ': ' + txt + ' ' + w.toFixed(0) + 'px > ' + textMax.toFixed(0) + 'px');
  });
  // win card line (popupWidth at 320 = 262, minus 40 padding, minus disc)
  var winMax = Math.min(300, Math.round(W * 0.82), W - 56) - 40 - 22;
  assert.ok(wAt(11, '点名任务未完成 · 重玩可拿第 3 星') <= winMax, 'win line fits');
});

console.log('test-rollcall: ' + passed + ' passed');
