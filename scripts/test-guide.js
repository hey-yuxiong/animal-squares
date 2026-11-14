/**
 * Automated test suite for classic level user guide (开始闯关新手引导)
 */

var assert = require('assert');

var passed = 0;
function t(name, fn) {
  try {
    fn();
    console.log('  ✓ ' + name);
    passed++;
  } catch (err) {
    console.error('  ✗ ' + name);
    console.error(err);
    process.exit(1);
  }
}

function makeWxMock() {
  var storage = {};
  return {
    storage: storage,
    wx: {
      getStorageSync: function (k) { return storage[k]; },
      setStorageSync: function (k, v) { storage[k] = v; }
    }
  };
}

function loadGuide() {
  delete require.cache[require.resolve('../js/scenes/guide.js')];
  return require('../js/scenes/guide.js');
}

// Test 1: shouldShowGuide conditions
t('shouldShowGuide correctly validates level 0, empty board, and no drag', function () {
  var env = makeWxMock();
  global.wx = env.wx;
  var guide = loadGuide();

  // Basic Level 0: should show
  var state = {
    puzzleIndex: 0,
    level: { rows: 4, cols: 4, rule: null },
    placed: [],
    drag: null
  };
  assert.strictEqual(guide.shouldShowGuide(state), true, 'shows on level 0 initially');

  // When user is dragging: should hide
  state.drag = { w: 1, h: 1, active: true };
  assert.strictEqual(guide.shouldShowGuide(state), false, 'hides while dragging');
  state.drag = null;

  // When a piece has been placed: should hide
  state.placed = [{ r: 0, c: 0, w: 2, h: 2 }];
  assert.strictEqual(guide.shouldShowGuide(state), false, 'hides when piece is placed');
  state.placed = [];

  // When in poly variant mode: should hide (poly has its own guide)
  state.level.rule = 'poly';
  assert.strictEqual(guide.shouldShowGuide(state), false, 'hides in poly mode');
  state.level.rule = null;

  // When level is not 0 (e.g. level 1, 2, ...): should hide in main mode
  state.puzzleIndex = 1;
  assert.strictEqual(guide.shouldShowGuide(state), false, 'hides on non-zero levels');
  state.puzzleIndex = 0;

  // Daily mode: hides while dailyintro modal covers the board, shows once dismissed
  state.mode = 'daily';
  state.modal = 'dailyintro';
  assert.strictEqual(guide.shouldShowGuide(state), false, 'hides while modal is open over daily board');
  state.modal = null;
  assert.strictEqual(guide.shouldShowGuide(state), true, 'shows on daily board for unguided player');
  state.mode = 'main';

  // When marked as completed in storage: should hide
  env.storage[guide.STORAGE_KEY_GUIDED] = true;
  assert.strictEqual(guide.shouldShowGuide(state), false, 'hides when guided flag is true in storage');
});

// Test 1b: Dynamic daily target selection avoids hardcoded 2x2 / 4 mismatch
t('pickGuideTarget and render use real clue number, corner, and w×h dimensions in daily mode', function () {
  var env = makeWxMock();
  global.wx = env.wx;
  var guide = loadGuide();

  var calls = [];
  var mockCtx = {
    save: function () {}, restore: function () {}, beginPath: function () {},
    arc: function () {}, fill: function () {}, stroke: function () {},
    moveTo: function () {}, lineTo: function () {}, closePath: function () {},
    setLineDash: function () {},
    measureText: function (txt) { return { width: String(txt).length * 10 }; },
    fillText: function (txt) { calls.push('fillText:' + txt); }
  };
  var Render = function () {
    this.ctx = mockCtx;
    this.W = 375;
    this.H = 667;
    this.boardLayout = {
      x: 20, y: 150, w: 320, h: 320, cell: 40,
      headerTop: 40, headerH: 58, levelTagY: 138, levelTagH: 34
    };
  };
  Render.prototype.fillRound = function () {};
  Render.prototype.roundRect = function () {};
  guide.attachToRender(Render);

  // 8x8-like puzzle: first piece has interior clue (hard to guide), second piece is 3x1 with clue at right corner
  var dailyLevel = {
    rows: 8,
    cols: 8,
    clues: [
      [null, null, null, null, null, null, null, null],
      [null, 6, null, null, null, null, null, 3]
    ],
    solution: [
      { r: 0, c: 0, w: 3, h: 2 },
      { r: 1, c: 5, w: 3, h: 1 }
    ]
  };
  var r = new Render();
  r.drawClassicInteractiveGuide({
    mode: 'daily',
    modal: null,
    puzzleIndex: 0,
    level: dailyLevel,
    placed: [],
    drag: null
  });
  assert.ok(
    calls.some(function (c) { return c.indexOf('按住数字 3 向左拖拽，框出 3×1 矩形') !== -1; }),
    'renders exact daily clue (3), direction (向左), and size (3×1) instead of hardcoded 4 / 2×2: ' + JSON.stringify(calls)
  );
});

// Test 2: Canvas rendering without errors
t('drawClassicInteractiveGuide renders path, ghost highlight, and pointer pill', function () {
  var env = makeWxMock();
  global.wx = env.wx;
  var guide = loadGuide();

  var calls = [];
  var mockCtx = {
    save: function () { calls.push('save'); },
    restore: function () { calls.push('restore'); },
    beginPath: function () { calls.push('beginPath'); },
    arc: function () { calls.push('arc'); },
    fill: function () { calls.push('fill'); },
    stroke: function () { calls.push('stroke'); },
    moveTo: function () { calls.push('moveTo'); },
    lineTo: function () { calls.push('lineTo'); },
    closePath: function () { calls.push('closePath'); },
    fillText: function (txt) { calls.push('fillText:' + txt); },
    setLineDash: function () { calls.push('setLineDash'); }
  };

  var Render = function () {
    this.ctx = mockCtx;
    this.W = 375;
    this.H = 667;
    this.boardLayout = {
      x: 20,
      y: 120,
      w: 335,
      h: 335,
      cell: 80,
      headerTop: 40,
      headerH: 50
    };
  };
  Render.prototype.fillRound = function (x, y, w, h) { calls.push('fillRound'); };
  Render.prototype.roundRect = function (x, y, w, h) { calls.push('roundRect'); };

  guide.attachToRender(Render);
  assert.strictEqual(typeof Render.prototype.drawClassicInteractiveGuide, 'function');

  var r = new Render();
  var state = {
    puzzleIndex: 0,
    level: {
      rows: 4,
      cols: 4,
      clues: [[4, null], [null, null]],
      solution: [{ r: 0, c: 0, w: 2, h: 2 }]
    },
    placed: [],
    drag: null
  };

  r.drawClassicInteractiveGuide(state);
  assert.ok(calls.includes('save'), 'ctx.save called');
  assert.ok(calls.includes('restore'), 'ctx.restore called');
  assert.ok(calls.some(function (c) { return c.startsWith('fillText:拖动'); }), 'rendered 拖动 pointer text');
  assert.ok(calls.some(function (c) { return c.startsWith('fillText:按住数字 4'); }), 'rendered guide tooltip');
});

// Test 3: Installer wraps win_next and finale_continue
t('install wraps hitHandlers and persists completion on win', function () {
  var env = makeWxMock();
  global.wx = env.wx;
  var guide = loadGuide();

  var nextCalled = false;
  var finaleCalled = false;
  var G = {
    hitHandlers: {
      win_next: function () { nextCalled = true; },
      finale_continue: function () { finaleCalled = true; }
    }
  };

  guide.install(G);

  // Trigger win_next
  G.hitHandlers.win_next();
  assert.strictEqual(nextCalled, true);
  assert.strictEqual(env.storage[guide.STORAGE_KEY_GUIDED], true, 'guided flag marked on win_next');

  // Reset flag
  env.storage[guide.STORAGE_KEY_GUIDED] = false;

  // Trigger finale_continue
  G.hitHandlers.finale_continue();
  assert.strictEqual(finaleCalled, true);
  assert.strictEqual(env.storage[guide.STORAGE_KEY_GUIDED], true, 'guided flag marked on finale_continue');

  // Test wx.resetClassicGuide
  wx.resetClassicGuide();
  assert.strictEqual(env.storage[guide.STORAGE_KEY_GUIDED], null, 'resetClassicGuide resets storage');
});

console.log('\nAll guide tests passed successfully (' + passed + ' tests)!');
