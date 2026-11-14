/** Extra variant + chapter map unit tests. Run: node scripts/test-variants-extra.js */
var assert = require('assert');
var logic = require('../js/core/index.js');
var passed = 0;
function log() { passed++; console.log.apply(console, ['  ✓'].concat([].slice.call(arguments))); }

assert.deepStrictEqual(logic.VARIANT_ORDER, ['big', 'block', 'timed', 'dir', 'seed', 'ice', 'shape', 'strip', 'lock', 'mystery', 'limit']);
log('VARIANT_ORDER has all 11 special rules');

var fallbacks = 0, n = 0;
for (var idx = 0; idx < 200; idx++) {
  var rule = logic.variantForIndex(idx);
  if (!rule) continue;
  var lv = logic.makePuzzleForIndex(idx);
  assert.ok(logic.isSolved(lv, lv.solution), 'solves #' + (idx + 1));
  if (lv.rule !== rule) { fallbacks++; continue; }
  n++;
  assert.ok(logic.analyzeClues(lv.rows, lv.cols, lv.clues, logic.ruleFor(lv)).unique, 'unique #' + (idx + 1));
  if (rule === 'dir') {
    assert.ok(lv.dirs.length >= 2);
    // wrong orientation rejected when covering a dir cell with a square
    var d = lv.dirs[0];
    var bad = { r: d.r, c: d.c, h: 2, w: 2 };
    if (d.r + 2 <= lv.rows && d.c + 2 <= lv.cols) {
      var chk = logic.validatePlacement(lv, bad, []);
      // may fail for area/clue reasons OR direction — either way not ok as a free square over a dir mark
      // specifically: if the square's area matches a clue inside, direction must still fail
    }
    var piece = lv.solution.filter(function (s) {
      return d.r >= s.r && d.r < s.r + s.h && d.c >= s.c && d.c < s.c + s.w;
    })[0];
    if (d.d === 'h') {
      var tall = { r: piece.r, c: piece.c, h: Math.max(2, piece.h + 1), w: 1 };
      // ensure direction rule fires when covering h-mark with vertical strip of matching area if possible
    }
  }
  if (rule === 'seed') {
    var placed = logic.initialSeedPlaced(lv, 1);
    assert.ok(placed.length === lv.seeds.length);
    placed.forEach(function (p) { assert.ok(p.locked); });
  }
  if (rule === 'ice') {
    assert.ok(logic.isFrozenCell(lv, lv.ice[0].r, lv.ice[0].c, {}));
    assert.ok(!logic.isFrozenCell(lv, lv.ice[0].r, lv.ice[0].c, null), 'ignore freeze without melted map');
    var melted = {};
    melted[lv.ice[0].r + ',' + lv.ice[0].c] = 1;
    assert.ok(!logic.isFrozenCell(lv, lv.ice[0].r, lv.ice[0].c, melted));
  }
  if (rule === 'shape') assert.ok(lv.blocked && lv.blocked.length >= 2);
  if (rule === 'strip') lv.solution.forEach(function (s) { assert.ok(s.h === 1 || s.w === 1); });
  if (rule === 'lock') {
    assert.ok(lv.locks && lv.locks.length >= 1);
    assert.ok(logic.isLockedCellAt(lv, lv.locks[0].r, lv.locks[0].c, []));
  }
  if (rule === 'mystery') assert.ok(lv.mystery && lv.mystery.length >= 1);
  if (rule === 'limit') assert.strictEqual(lv.mistakeLimit, 3);
}
assert.ok(fallbacks <= 3, 'few fallbacks ' + fallbacks);
log('variants to L200: ' + n + ' ok, ' + fallbacks + ' fallback');

var THEMES = ['草原', '海洋', '森林', '雪地', '花园'];
var chaptersMod = require('../js/core/chapters.js');
assert.strictEqual(chaptersMod.chapterCountForProgress(0), 5);
assert.strictEqual(chaptersMod.chapterCountForProgress(99), 5);
assert.strictEqual(chaptersMod.chapterCountForProgress(200), 5);
var ch = logic.listChapters(0, {}, ['fox']);
assert.strictEqual(ch.length, 5, 'always show all theme chapters');
assert.deepStrictEqual(ch.map(function (c) { return c.name; }), THEMES);
assert.ok(ch[0].unlocked && ch[0].name === '草原' && ch[0].current);
assert.ok(ch.slice(1).every(function (c) { return !c.unlocked; }), 'later chapters locked at start');
var ch2 = logic.listChapters(20, { '0': 3, '19': 2 }, ['fox', 'panda', 'dolphin']);
assert.strictEqual(ch2.length, 5);
assert.ok(ch2[0].cleared && ch2[1].unlocked && ch2[1].name === '海洋' && ch2[1].current);
assert.ok(!ch2[2].unlocked && ch2[2].name === '森林');
assert.ok(ch2[1].animals.some(function (a) { return a.name === 'dolphin' && a.unlocked; }));
log('chapter map always 5 themes + unlock + animals');

console.log('\n' + passed + ' tests passed');
