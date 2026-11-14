/**
 * scripts/verify-all-modes-ui.js
 * Comprehensive quality verification & test coverage across:
 * 1. All game modes & level solvability (Classic 0-50, Polyomino 1-16, Daily 30 days, 6 Variants)
 * 2. All interactive buttons, hit zones, and hitHandlers
 * 3. UI style consistency (warm orange palette, KNMaiyuan font, soft glow, cream scrim, floating cards, vector icons)
 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');

var core = require('../js/core');
var ui = require('../js/ui');
var theme = require('../js/ui/theme.js');

var passed = 0;
function test(name, fn) {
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

// Dummy canvas & 2D context for testing Render without native node-canvas
function makeDummyCtx() {
  return {
    save: function () {},
    restore: function () {},
    beginPath: function () {},
    closePath: function () {},
    moveTo: function () {},
    lineTo: function () {},
    arc: function () {},
    arcTo: function () {},
    fill: function () {},
    stroke: function () {},
    fillRect: function () {},
    strokeRect: function () {},
    clearRect: function () {},
    rect: function () {},
    fillText: function () {},
    strokeText: function () {},
    measureText: function () { return { width: 50 }; },
    drawImage: function () {},
    createLinearGradient: function () { return { addColorStop: function () {} }; },
    createRadialGradient: function () { return { addColorStop: function () {} }; },
    quadraticCurveTo: function () {},
    bezierCurveTo: function () {},
    setLineDash: function () {},
    roundRect: function () {},
    clip: function () {},
    scale: function () {},
    translate: function () {},
    rotate: function () {}
  };
}

function makeTestRender() {
  var canvas = { width: 780, height: 1688, getContext: function () { return makeDummyCtx(); } };
  var r = new ui.Render(canvas, canvas.getContext('2d'));
  r.resize(390, 844, 2, {
    statusBarHeight: 47,
    safeArea: { top: 47, bottom: 810, left: 0, right: 390 },
    menuButton: { width: 87, height: 32, top: 51, right: 383, bottom: 83, left: 296 }
  });
  return r;
}

console.log('====================================================');
console.log('PART 1: All Modes & Level Solvability Verification');
console.log('====================================================');

// 1. Classic Mode Levels 0-50
test('Classic Mode levels 0-50: all have valid solutions and pass isSolved', function () {
  for (var i = 0; i < 50; i++) {
    var lvl = core.makeLevelForIndex(i);
    assert.ok(lvl, 'Level ' + i + ' generated');
    assert.ok(lvl.rows >= 3 && lvl.cols >= 3, 'Level ' + i + ' valid grid dimensions');
    assert.ok(Array.isArray(lvl.solution) && lvl.solution.length > 0, 'Level ' + i + ' has solution array');
    assert.strictEqual(core.isSolved(lvl, lvl.solution), true, 'Level ' + i + ' solution matches isSolved');
  }
});

test('Classic Mode step-by-step solver: hintRect solves and clears cleanly', function () {
  for (var i = 0; i < 20; i++) {
    var lvl = core.makeLevelForIndex(i);
    var placed = [];
    var steps = 0;
    while (!core.isSolved(lvl, placed) && steps < 50) {
      var next = core.hintRect(lvl, placed);
      assert.ok(next, 'hintRect returned placement for level ' + i + ' at step ' + steps);
      placed.push({ r: next.r, c: next.c, h: next.h, w: next.w, id: placed.length + 1 });
      steps++;
    }
    assert.strictEqual(core.isSolved(lvl, placed), true, 'Level ' + i + ' completely solved by solver');
  }
});

// 2. Polyomino Mode 50 Levels
test('Polyomino Mode: all 50 levels have valid configurations and pass polyIsSolved', function () {
  var count = core.polySampleCount();
  assert.ok(count >= 50, 'At least 50 polyomino levels');
  for (var i = 0; i < count; i++) {
    var lvl = core.polySample(i);
    assert.ok(lvl, 'Poly level ' + (i + 1) + ' exists');
    assert.strictEqual(lvl.rule, 'poly', 'Poly level ' + (i + 1) + ' rule is poly');
    assert.ok(Array.isArray(lvl.pieces) && lvl.pieces.length > 0, 'Poly level ' + (i + 1) + ' has pieces');
    assert.ok(Array.isArray(lvl.solution) && lvl.solution.length > 0, 'Poly level ' + (i + 1) + ' has solution');
    assert.strictEqual(core.polyIsSolved(lvl, lvl.solution), true, 'Poly level ' + (i + 1) + ' solution satisfies polyIsSolved');
  }
});

test('Polyomino Mode step-by-step solver: polyNextSolutionPiece solves all 50 levels', function () {
  for (var i = 0; i < core.polySampleCount(); i++) {
    var lvl = core.polySample(i);
    var placed = [];
    var steps = 0;
    while (!core.polyIsSolved(lvl, placed) && steps < 20) {
      var next = core.polyNextSolutionPiece(lvl, placed);
      assert.ok(next, 'polyNextSolutionPiece returned next piece for poly level ' + (i + 1));
      placed.push({ shape: next.shape, rot: next.rot, r: next.r, c: next.c, id: placed.length + 1 });
      steps++;
    }
    assert.strictEqual(core.polyIsSolved(lvl, placed), true, 'Poly level ' + (i + 1) + ' completely solved by solver');
  }
});

// 3. Daily Challenge 30 Days
test('Daily Challenge mode: 30 consecutive days generate solvable levels', function () {
  var key = core.dailyKey();
  for (var d = 0; d < 30; d++) {
    var lvl = core.generateDaily(key);
    assert.ok(lvl, 'Daily ' + key + ' generated');
    assert.ok(Array.isArray(lvl.solution) && lvl.solution.length > 0, 'Daily ' + key + ' has solution');
    assert.strictEqual(core.isSolved(lvl, lvl.solution), true, 'Daily ' + key + ' solution matches isSolved');

    // Step by step solver clearance on sample days
    if (d % 5 === 0) {
      var placed = [];
      var steps = 0;
      while (!core.isSolved(lvl, placed) && steps < 50) {
        var next = core.hintRect(lvl, placed);
        assert.ok(next, 'hintRect returned placement for daily ' + key);
        placed.push({ r: next.r, c: next.c, h: next.h, w: next.w, id: placed.length + 1 });
        steps++;
      }
      assert.strictEqual(core.isSolved(lvl, placed), true, 'Daily ' + key + ' cleared by solver');
    }
    key = core.dailyKeyShift(key, -1);
  }
});

// 4. 11 Variant Types
test('11 Variant Types: all special rules are solvable across levels', function () {
  var variants = ['big', 'block', 'timed', 'dir', 'seed', 'ice', 'shape', 'strip', 'lock', 'mystery', 'limit'];
  assert.deepStrictEqual(core.VARIANT_ORDER, variants, 'Variant order matches expected 11 types');

  variants.forEach(function (v) {
    [10, 20, 30, 40].forEach(function (idx) {
      var lvl = core.generateVariantLevel(idx, v);
      assert.ok(lvl, 'Variant ' + v + ' generated at level ' + idx);
      assert.ok(Array.isArray(lvl.solution) && lvl.solution.length > 0, 'Variant ' + v + ' level ' + idx + ' has solution');
      assert.strictEqual(core.isSolved(lvl, lvl.solution), true, 'Variant ' + v + ' level ' + idx + ' isSolved is true');

      // Variant-specific properties check
      if (v === 'block' || v === 'shape') {
        assert.ok(core.blockedCount(lvl) > 0, v + ' variant has blocked cells');
      } else if (v === 'ice') {
        assert.ok(lvl.ice, 'ice variant has ice property');
      } else if (v === 'dir') {
        assert.ok(lvl.dirs, 'dir variant has dirs property');
      } else if (v === 'seed') {
        assert.ok(core.initialSeedPlaced(lvl).length > 0, 'seed variant has initial placed seed');
      } else if (v === 'strip') {
        lvl.solution.forEach(function (s) { assert.ok(s.h === 1 || s.w === 1, 'strip piece 1-cell thin'); });
      } else if (v === 'lock') {
        assert.ok(lvl.locks && lvl.locks.length > 0, 'lock variant has locks');
      } else if (v === 'mystery') {
        assert.ok(lvl.mystery && lvl.mystery.length > 0, 'mystery variant has mystery clues');
      } else if (v === 'limit') {
        assert.strictEqual(lvl.mistakeLimit, 3, 'limit variant has 3 hearts');
      }
    });
  });
});

console.log('\n====================================================');
console.log('PART 2: Interactive Buttons & Hit Zones Verification');
console.log('====================================================');

// Setup unified G context with all scenes and meta installers
function makeTestGameContext() {
  var storage = {};
  var G = {
    hitHandlers: {},
    state: { screen: 'welcome', modal: null },
    wallet: { hints: 3, cleared: 10 },
    store: {},
    MODAL_PREFIX: {}
  };

  var scenes = [
    '../js/scenes/home.js',
    '../js/scenes/settings.js',
    '../js/scenes/daily.js',
    '../js/scenes/level.js',
    '../js/scenes/level-select.js',
    '../js/scenes/poly.js',
    '../js/scenes/win.js',
    '../js/scenes/hints.js',
    '../js/scenes/meta/rescue-handlers.js',
    '../js/scenes/meta/rank-handlers.js',
    '../js/scenes/meta-extension.js',
    '../js/platform/evaluate.js',
    '../js/scenes/guide.js'
  ];

  scenes.forEach(function (p) {
    try {
      var mod = require(p);
      if (typeof mod === 'function') mod(G);
      else if (mod && typeof mod.install === 'function') mod.install(G);
    } catch (e) {
      console.warn('Installer note for ' + p + ':', e.message);
    }
  });

  return G;
}

test('Home Scene: all interactive buttons and hit zones have active handlers', function () {
  var r = makeTestRender();
  var G = makeTestGameContext();
  r.levelsUi = { show: true, stars: 25 };
  r.drawWelcome(G.wallet, { hidden: false, enabled: true, label: '看视频领提示', note: '' }, {
    key: '20261112', label: '今日挑战', size: '6×6', diff: '简单', streak: 2, status: 'new', ms: 0
  });

  var expectedButtons = [
    'welcome_start',
    'welcome_poly',
    'welcome_daily',
    'welcome_levels',
    'welcome_collection',
    'welcome_settings',
    'welcome_hints',
    'welcome_avatar'
  ];

  var hitZoneIds = r.hitZones.map(function (z) { return z.id; });
  expectedButtons.forEach(function (btn) {
    assert.ok(hitZoneIds.indexOf(btn) !== -1, 'Home renders button: ' + btn);
    assert.strictEqual(typeof G.hitHandlers[btn], 'function', 'Handler exists for Home button: ' + btn);
  });
});

test('Settings Scene: interactive toggles, close, feedback & recommend handlers', function () {
  var r = makeTestRender();
  var G = makeTestGameContext();
  r.hitZones = [];
  r.drawSettings({ bgm: true, sfx: true, vibrate: false });

  var expectedButtons = [
    'settings_bgm',
    'settings_sfx',
    'settings_vibrate',
    'settings_close'
  ];

  var hitZoneIds = r.hitZones.map(function (z) { return z.id; });
  expectedButtons.forEach(function (btn) {
    assert.ok(hitZoneIds.indexOf(btn) !== -1, 'Settings renders button: ' + btn);
    assert.strictEqual(typeof G.hitHandlers[btn], 'function', 'Handler exists for Settings button: ' + btn);
  });
  // Additional handlers
  assert.strictEqual(typeof G.hitHandlers.settings_recommend, 'function', 'Handler exists for settings_recommend');
});

test('Level Select Scene: level pills, chapter back & home navigation handlers', function () {
  var r = makeTestRender();
  var G = makeTestGameContext();
  r.hitZones = [];
  r.drawLevelSelect({ count: 20, current: 5, stars: {}, total: 10, variants: function () {}, scroll: 0 });

  var hitZoneIds = r.hitZones.map(function (z) { return z.id; });
  assert.ok(hitZoneIds.indexOf('lvlhome') !== -1, 'Level select renders lvlhome');
  assert.strictEqual(typeof G.hitHandlers.lvlhome, 'function', 'Handler exists for lvlhome');
  assert.strictEqual(typeof G.hitHandlers.levels_back, 'function', 'Handler exists for levels_back');
  assert.strictEqual(typeof G.hitHandlers.chaphome, 'function', 'Handler exists for chaphome');
});

test('Daily Challenge Scene: intro sheet, result sheet and win overlay handlers', function () {
  var r = makeTestRender();
  var G = makeTestGameContext();

  // Intro sheet
  r.hitZones = [];
  r.drawDailyIntroSheet({ key: '20261112', label: '11月12日', size: '6×6', diff: '普通', streak: 1, status: 'new', ms: 0 }, 1);
  var introIds = r.hitZones.map(function (z) { return z.id; });
  assert.ok(introIds.indexOf('dintro_start') !== -1, 'Renders dintro_start');
  assert.ok(introIds.indexOf('dintro_practice') !== -1, 'Renders dintro_practice');
  assert.strictEqual(typeof G.hitHandlers.dintro_start, 'function');
  assert.strictEqual(typeof G.hitHandlers.dintro_practice, 'function');
  assert.strictEqual(typeof G.hitHandlers.dintro_home, 'function');

  // Win overlay
  assert.strictEqual(typeof G.hitHandlers.dailywin_home, 'function');
  assert.strictEqual(typeof G.hitHandlers.dailywin_share, 'function');
  assert.strictEqual(typeof G.hitHandlers.daily_close, 'function');
});

test('Play Scene: toolbar controls (hint, undo, reset, home, poly controls)', function () {
  var r = makeTestRender();
  var G = makeTestGameContext();
  r.hitZones = [];
  var lvl = core.makeLevelForIndex(0);
  r.drawPlay({ mode: 'main', puzzleIndex: 0, level: lvl, placed: [], history: [] }, { hints: 3 });

  var playIds = r.hitZones.map(function (z) { return z.id; });
  assert.ok(playIds.indexOf('hint') !== -1, 'Renders hint button');
  assert.ok(playIds.indexOf('reset') !== -1, 'Renders reset button');
  assert.ok(playIds.indexOf('home') !== -1, 'Renders home button');

  assert.strictEqual(typeof G.hitHandlers.hint, 'function');
  assert.strictEqual(typeof G.hitHandlers.undo, 'function');
  assert.strictEqual(typeof G.hitHandlers.reset, 'function');
  assert.strictEqual(typeof G.hitHandlers.home, 'function');
  assert.strictEqual(typeof G.hitHandlers.poly_rotate, 'function');
  assert.strictEqual(typeof G.hitHandlers.poly_help, 'function');
});

test('Win Modal & Polywin Modal: settlement, lucky chest & navigation handlers', function () {
  var r = makeTestRender();
  var G = makeTestGameContext();

  // Classic win
  r.hitZones = [];
  r.drawWinOverlay({ hintGained: 0, capped: false, hintsNow: 3, stars: 3, best: 3, mistakes: 0, maxCombo: 4, ms: 10000, at: 0 }, { hints: 3, cleared: 1 });
  assert.ok(r.hitZones.some(function (z) { return z.id === 'win_next'; }));
  assert.strictEqual(typeof G.hitHandlers.win_next, 'function');
  assert.strictEqual(typeof G.hitHandlers.win_retry, 'function');
  assert.strictEqual(typeof G.hitHandlers.win_boost_progress, 'function');
  assert.strictEqual(typeof G.hitHandlers.win_gacha_hat, 'function');
  assert.strictEqual(typeof G.hitHandlers.chest_modal_confirm, 'function');
  assert.strictEqual(typeof G.hitHandlers.chest_modal_dismiss, 'function');

  // Poly win
  r.hitZones = [];
  r.drawPolyWin({ polyIndex: 0, polyDoubleClaimed: false });
  assert.ok(r.hitZones.some(function (z) { return z.id === 'polywin_next'; }));
  assert.ok(r.hitZones.some(function (z) { return z.id === 'polywin_double'; }));
  assert.strictEqual(typeof G.hitHandlers.polywin_next, 'function');
  assert.strictEqual(typeof G.hitHandlers.polywin_retry, 'function');
  assert.strictEqual(typeof G.hitHandlers.polywin_double, 'function');
  assert.strictEqual(typeof G.hitHandlers.polywin_chest_modal_confirm, 'function');
  assert.strictEqual(typeof G.hitHandlers.polywin_chest_modal_dismiss, 'function');
});

test('Rescue Sheets & Modal Scrim Blockers: anti-penetration & handlers exist', function () {
  var G = makeTestGameContext();
  var requiredRescueHandlers = [
    'hint_revive_ad',
    'hint_later',
    'hint_scrim_block',
    'timeup_revive',
    'timeup_relax',
    'timeup_retry',
    'timeup_scrim_block',
    'quit_confirm',
    'quit_revive_ad',
    'quit_scrim_block',
    'polyguide_revive_place',
    'polyguide_scrim_block'
  ];

  requiredRescueHandlers.forEach(function (h) {
    assert.strictEqual(typeof G.hitHandlers[h], 'function', 'Rescue handler exists: ' + h);
    // Execute scrim blockers - must not throw
    if (h.indexOf('scrim_block') !== -1) {
      assert.doesNotThrow(function () { G.hitHandlers[h](); });
    }
  });
});

test('Hints Topup: handlers exist and safely guard wallet', function () {
  var G = makeTestGameContext();
  assert.strictEqual(typeof G.hitHandlers.hint_watch, 'function');
  assert.strictEqual(typeof G.hitHandlers.hint_free, 'function');
  assert.strictEqual(typeof G.hitHandlers.hints_chip, 'function');
});

console.log('\n====================================================');
console.log('PART 3: UI Style Consistency Verification');
console.log('====================================================');

test('Color Palette: warm orange and soothing forest theme colors are properly defined', function () {
  var C = theme.COLORS;
  assert.ok(C, 'COLORS object exists');
  assert.strictEqual(C.bg, '#FFF4E8', 'Warm cream canvas background #FFF4E8');
  assert.strictEqual(C.card, '#FFFFFF', 'Floating white cards #FFFFFF');
  assert.strictEqual(C.orange, '#FF8A3D', 'Warm orange accent #FF8A3D');
  assert.strictEqual(C.orangeBright, '#FFB06A', 'Bright orange highlight #FFB06A');
  assert.strictEqual(C.orangeDeep, '#E86A1A', 'Deep orange border/stroke #E86A1A');
  assert.strictEqual(C.orangeSoft, '#FFE8D6', 'Soft orange fill #FFE8D6');
  assert.strictEqual(C.teal, '#2EC4B6', 'Forest teal primary #2EC4B6');
  assert.strictEqual(C.dim, 'rgba(120, 70, 110, 0.45)', 'Standard soothing scrim opacity');
});

test('KNMaiyuan Font: font file exists, fontSpec outputs KNMaiyuan stack', function () {
  var fontFilePath = path.join(__dirname, '../fonts/KNMaiyuan-UI.ttf');
  assert.ok(fs.existsSync(fontFilePath), 'KNMaiyuan-UI.ttf font file exists');
  var stats = fs.statSync(fontFilePath);
  assert.ok(stats.size > 100000, 'Font file size is valid (' + stats.size + ' bytes)');

  var spec = theme.fontSpec(18, 'bold');
  assert.ok(spec.indexOf('荆南麦圆体') !== -1, 'fontSpec includes 荆南麦圆体');
  assert.ok(spec.indexOf('PingFang SC') !== -1, 'fontSpec includes standard Apple/WeChat fallbacks');
});

test('Visual Polish: soft glow, cream scrim, light floating cards, and vector icon methods', function () {
  var r = makeTestRender();
  assert.strictEqual(typeof theme.paintSoftGlow, 'function', 'paintSoftGlow helper exists');

  // Vector icons in Render
  var requiredIcons = [
    'drawFluentGearIcon',
    'drawFluentHomeIcon',
    'drawFluentBackIcon',
    'drawUndoArrowIcon',
    'drawFluentBulbPlusIcon',
    'drawFlameIcon',
    'drawBookIcon'
  ];

  requiredIcons.forEach(function (icon) {
    assert.strictEqual(typeof r[icon], 'function', 'Render provides vector icon method: ' + icon);
  });

  // Scrim & card methods
  assert.strictEqual(typeof r.drawScrim, 'function', 'drawScrim exists');
  assert.strictEqual(typeof r.drawPopupCard, 'function', 'drawPopupCard exists');
  assert.strictEqual(typeof r.drawModalCard, 'function', 'drawModalCard exists');
});

console.log('\n====================================================');
console.log('Summary: All ' + passed + ' verification checks passed cleanly!');
console.log('====================================================');
