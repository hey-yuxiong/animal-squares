/**
 * Regression for the locked 异形拼块 list.
 * These are the only playable poly levels. catalogPolyLevels() is a dev search, not the campaign.
 * Missing-cell boards are not implemented and are not covered here.
 *
 * Run: node js/core/polyomino.test.js
 */
var assert = require('assert');
var poly = require('./polyomino.js');
var variants = require('./variants.js');

var errors = [];
function check(name, fn) {
  try {
    fn();
    console.log('PASS', name);
  } catch (e) {
    errors.push(name + ': ' + (e && e.message ? e.message : e));
    console.error('FAIL', name + ': ' + (e && e.message ? e.message : e));
  }
}

function sigCells(level, piece) {
  return poly.polyCells(piece).map(function (c) { return c.r * level.cols + c.c; }).sort(function (a, b) { return a - b; }).join(',');
}
function coverSig(level, pieces) {
  return pieces.map(function (p) { return p.shape + ':' + sigCells(level, p); }).sort().join(';');
}
function normSig(cells) {
  var turned = poly.rotateCells(cells, 0);
  return turned.map(function (p) { return p[0] + ',' + p[1]; }).sort().join('|');
}

check('inventory is a fixed list inside the poly mode only', function () {
  var n = poly.polySampleCount();
  assert.ok(n >= 10 && n <= 60, 'count ' + n);
  assert.strictEqual(poly.POLY_LEVELS.length, n);
  var ids = {};
  poly.POLY_LEVELS.forEach(function (level, i) {
    assert.strictEqual(level.id, 'poly-' + (i + 1));
    assert.ok(!ids[level.id]);
    ids[level.id] = 1;
    assert.ok(level.cols >= level.rows);
  });
  assert.strictEqual(poly.polySample(0).id, 'poly-1');
  assert.strictEqual(poly.polySample(n).id, 'poly-1');
  assert.ok(variants.VARIANT_ORDER.indexOf('poly') < 0);
});

check('poly stays out of the main-line special rotation', function () {
  assert.ok(variants.VARIANT_ORDER.indexOf('poly') < 0);
  assert.strictEqual(variants.variantForIndex(12), 'big');
  assert.ok(variants.VARIANT_INFO.poly);
});

check('L4 cannot be flipped into its mirror; T4 and L3 mirrors are rotations', function () {
  var l4 = poly.SHAPES.L4.cells;
  var mirror = l4.map(function (p) { return [p[0], -p[1]]; });
  var mirrorSig = normSig(mirror);
  var rotSigs = [0, 1, 2, 3].map(function (r) { return normSig(poly.rotateCells(l4, r)); });
  assert.ok(rotSigs.indexOf(mirrorSig) < 0, 'L4 mirror leaked into rotations');
  ['T4', 'L3'].forEach(function (shape) {
    var cells = poly.SHAPES[shape].cells;
    var flipped = normSig(cells.map(function (p) { return [p[0], -p[1]]; }));
    var found = [0, 1, 2, 3].some(function (r) { return normSig(poly.rotateCells(cells, r)) === flipped; });
    assert.ok(found, shape + ' mirror should be a rotation');
  });
});

check('rotation is 4-step and rot 4 matches rot 0', function () {
  ['L3', 'L4', 'T4'].forEach(function (shape) {
    var cells = poly.SHAPES[shape].cells;
    assert.strictEqual(normSig(poly.rotateCells(cells, 4)), normSig(poly.rotateCells(cells, 0)));
    assert.strictEqual(normSig(poly.rotateCells(cells, -1)), normSig(poly.rotateCells(cells, 3)));
  });
});

poly.POLY_LEVELS.forEach(function (spec, index) {
  var level = poly.polySample(index);
  var names = level.pieces.map(function (p) { return p.shape; });
  var clues = [];
  var r, c;
  for (r = 0; r < level.rows; r++) {
    for (c = 0; c < level.cols; c++) {
      if (level.clues[r][c] != null) clues.push({ r: r, c: c, v: level.clues[r][c] });
    }
  }

  check(level.id + ' catalog ' + level.cols + 'x' + level.rows + ' ' + names.join('+'), function () {
    assert.strictEqual(level.rule, 'poly');
    assert.ok(!level.blocked && !level.dirs && !level.seeds && !level.ice && !level.holes);
    var area = names.reduce(function (n, s) { return n + poly.shapeSize(s); }, 0);
    assert.strictEqual(area, level.rows * level.cols);
    assert.strictEqual(clues.length, names.length);
    names.forEach(function (s) { assert.ok(poly.SHAPES[s], s); });
  });

  check(level.id + ' stored solution is a legal full cover', function () {
    var placed = [];
    level.solution.forEach(function (piece, i) {
      var one = poly.polyValidate(level, piece, placed);
      assert.strictEqual(one.ok, true, 'step ' + i + ' ' + (one.reason || ''));
      placed.push(piece);
    });
    assert.strictEqual(poly.polyIsSolved(level, placed), true);
    assert.strictEqual(poly.polyNextSolutionPiece(level, placed), null);
    var firstHint = poly.polyNextSolutionPiece(level, []);
    assert.ok(firstHint);
    assert.strictEqual(poly.polyValidate(level, firstHint, []).ok, true);
    assert.strictEqual(poly.polyCoveredClue(level, firstHint), poly.shapeSize(firstHint.shape));
    var host = poly.polyHostCell(poly.polyCells(firstHint));
    assert.ok(host);
    var onPiece = poly.polyCells(firstHint).some(function (q) { return q.r === host.r && q.c === host.c; });
    assert.strictEqual(onPiece, true);
    var rest = poly.polyNextSolutionPiece(level, [level.solution[0]]);
    assert.ok(rest);
    assert.strictEqual(poly.polyValidate(level, rest, [level.solution[0]]).ok, true);
  });

  check(level.id + ' exhaustive cover count is exactly 1 and needs a rotation', function () {
    var free = poly.countCovers(level.rows, level.cols, names, clues, false);
    var flat = poly.countCovers(level.rows, level.cols, names, clues, true);
    assert.strictEqual(free.count, 1, 'covers ' + free.count);
    assert.strictEqual(flat.count, 0, 'rot0 covers ' + flat.count);
    assert.ok(free.example);
    assert.strictEqual(poly.polyIsSolved(level, free.example), true);
    assert.strictEqual(coverSig(level, free.example), coverSig(level, level.solution));
  });

  check(level.id + ' rejects bounds, overlap, extra clue, and wrong area', function () {
    var first = level.solution[0];
    assert.strictEqual(poly.polyValidate(level, { shape: first.shape, rot: first.rot, r: -1, c: first.c }, []).ok, false);
    assert.strictEqual(poly.polyValidate(level, { shape: first.shape, rot: first.rot, r: level.rows, c: 0 }, []).ok, false);
    assert.strictEqual(poly.polyValidate(level, first, [first]).ok, false);
    var wide = {
      rule: 'poly', rows: 3, cols: 4,
      clues: [[4, null, null, null], [4, null, null, null], [null, null, null, null]]
    };
    var two = poly.polyValidate(wide, { shape: 'L4', rot: 0, r: 0, c: 0 }, []);
    assert.strictEqual(two.ok, false);
    assert.strictEqual(two.reason, '只能盖一个数字');
    var small = poly.polyValidate(level, { shape: 'L3', rot: 0, r: level.solution[0].r, c: level.solution[0].c }, []);
    if (poly.shapeSize(first.shape) !== 3) {
      assert.strictEqual(small.ok, false);
    }
    var empty = {
      rule: 'poly', rows: 4, cols: 4,
      clues: [[null, null, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, 3]]
    };
    assert.strictEqual(poly.polyValidate(empty, { shape: 'L3', rot: 0, r: 0, c: 0 }, []).reason, '要盖住一个数字');
    assert.strictEqual(poly.polyValidate(empty, { shape: 'L4', rot: 0, r: 1, c: 2 }, []).reason, '数字要等于格数');
  });
});

check('verifySamples agrees', function () {
  var errs = poly.verifySamples();
  assert.deepStrictEqual(errs, []);
});

if (errors.length) {
  console.error('\n' + errors.length + ' failed');
  process.exit(1);
}
console.log('\npolyomino regression OK (' + poly.POLY_LEVELS.length + ' levels)');
