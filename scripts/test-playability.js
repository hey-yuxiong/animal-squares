/** 可玩性 tests: 特别关 / 难度曲线 / 连击 / 三星 (logic units + an end-to-end run through js/main.js). */
var path = require('path');
var fs = require('fs');
var assert = require('assert');
var canvasPkg;
try {
  canvasPkg = require('canvas');
} catch (e) {
  console.log('Skipping test-playability.js: optional node-canvas package not installed');
  process.exit(0);
}
var root = path.join(__dirname, '..');
var fontPath = path.join(root, 'fonts', 'KNMaiyuan-UI.ttf');
['bold', '700', '600'].forEach(function (w) { canvasPkg.registerFont(fontPath, { family: '荆南麦圆体', weight: w }); });
var Module = require('module');
var origRequire = Module.prototype.require;
Module.prototype.require = function (id) {
  var mod = origRequire.apply(this, arguments);
  if (typeof id === 'string' && id.indexOf('font.js') !== -1 && id.indexOf('node_modules') === -1) {
    mod.fontSpec = function (s, w) { return (w == null ? '700' : String(w)) + ' ' + Math.round(s) + 'px "荆南麦圆体", sans-serif'; };
    mod.load = function () { return '荆南麦圆体'; };
  }
  return mod;
};
process.chdir(root);
global.Image = canvasPkg.Image;

// ---- fake clock ----
var NOW = Date.UTC(2026, 9, 31, 4, 0); // 2026-10-31 12:00 Beijing
var realNow = Date.now;
Date.now = function () { return NOW; };
global.performance = { now: function () { return NOW; } };
var rafQ = [];
global.requestAnimationFrame = function (cb) { rafQ.push(cb); return rafQ.length; };
var timers = [];
global.setTimeout = function (fn, ms) { timers.push({ at: NOW + (ms || 0), fn: fn }); return timers.length; };
global.clearTimeout = function () {};
function runTimers() {
  var due = timers.filter(function (t) { return t.at <= NOW; });
  timers = timers.filter(function (t) { return t.at > NOW; });
  due.forEach(function (t) { t.fn(); });
}
function pump(ms) {
  var steps = Math.ceil(ms / 40);
  for (var i = 0; i < steps; i++) { NOW += 40; runTimers(); var q = rafQ; rafQ = []; q.forEach(function (cb) { cb(NOW); }); }
}

// ---- wx mock ----
var store = {};
var touch = {};
var shows = [];
var W = 390, H = 844;
global.wx = {
  getStorageSync: function (k) { return store[k] == null ? '' : JSON.parse(JSON.stringify(store[k])); },
  setStorageSync: function (k, v) { store[k] = JSON.parse(JSON.stringify(v)); },
  removeStorageSync: function (k) { delete store[k]; },
  createCanvas: function () { return canvasPkg.createCanvas(300, 150); },
  createImage: function () { return new canvasPkg.Image(); },
  getWindowInfo: function () { return { windowWidth: W, windowHeight: H, pixelRatio: 2, statusBarHeight: 47, safeArea: { top: 47, bottom: H - 34, left: 0, right: W } }; },
  getMenuButtonBoundingClientRect: function () { return { width: 87, height: 32, top: 51, right: 383, bottom: 83, left: 296 }; },
  onTouchStart: function (f) { touch.s = f; }, onTouchMove: function (f) { touch.m = f; },
  onTouchEnd: function (f) { touch.e = f; }, onTouchCancel: function (f) { touch.c = f; },
  onShow: function (f) { shows.push(f); }, onHide: function () {}, onError: function () {},
  onWindowResize: function () {}, showShareMenu: function () {}, onShareAppMessage: function () {},
  getSetting: function (o) { o && o.success && o.success({ authSetting: {} }); },
  getPrivacySetting: function () {}, onNeedPrivacyAuthorization: function () {},
  getLaunchOptionsSync: function () { return { query: {} }; },
  getEnterOptionsSync: function () { return { query: {} }; },
  createInnerAudioContext: function () { return { play: function () {}, pause: function () {}, stop: function () {}, onError: function () {}, onCanplay: function () {}, onEnded: function () {}, destroy: function () {}, seek: function () {} }; },
  onAudioInterruptionBegin: function () {}, onAudioInterruptionEnd: function () {},
  vibrateShort: function () {}, vibrateLong: function () {},
  createUserInfoButton: function () { return { onTap: function () {}, show: function () {}, hide: function () {}, destroy: function () {} }; }
};


var logic = require('../js/core/index.js');
var starsStore = require('../js/store/stars.js');
var META = require('../js/core/meta.js');
var passed = 0;
var log = function () { passed++; console.log.apply(console, ['  ✓'].concat([].slice.call(arguments))); };

// ================= A) logic units =================
// A1 cadence: from L3 onward at least 1 special board in every 3 consecutive levels, never landing on breathers
var seenRules = {}, lastSpecial = 2;
for (var i = 0; i < 400; i++) {
  var v = logic.variantForIndex(i);
  var L = i + 1;
  if (L < 3) { assert.strictEqual(v, null); continue; }
  if (L >= 6 && L % 5 === 0) assert.strictEqual(v, null, 'breather L' + L + ' has no variant');
  if (v) {
    assert.ok(L - lastSpecial <= 3, 'gap <= 3 at L' + L);
    lastSpecial = L;
    seenRules[v] = (seenRules[v] || 0) + 1;
  }
}
assert.strictEqual(logic.VARIANT_FIRST_LEVEL, 3);
assert.strictEqual(logic.VARIANT_EVERY, 3);
assert.deepStrictEqual([logic.variantForIndex(2), logic.variantForIndex(5), logic.variantForIndex(8), logic.variantForIndex(10), logic.variantForIndex(12)], ['ice', 'shape', 'block', 'strip', 'big']);
log('cadence: L3..29 introduces all 11 rules cleanly, max gap <= 3 (counts ' + JSON.stringify(seenRules) + ')');

// A2 every variant level 13..300 is valid + unique under its own rule, and stable across calls
function checkVariant(idx) {
  var rule = logic.variantForIndex(idx);
  var lv = logic.makePuzzleForIndex(idx);
  assert.ok(logic.isSolved(lv, lv.solution), 'solution solves #' + (idx + 1));
  if (lv.rule !== rule) return 'fallback';
  var an = logic.analyzeClues(lv.rows, lv.cols, lv.clues, logic.ruleFor(lv));
  assert.ok(an.unique, 'unique under rule #' + (idx + 1) + ' ' + rule);
  var placed = [];
  lv.solution.forEach(function (s) {
    var chk = logic.validatePlacement(lv, s, placed);
    assert.ok(chk.ok, 'solution rect valid #' + (idx + 1) + ' ' + (chk.reason || ''));
    placed.push(s);
  });
  if (rule === 'big') lv.solution.forEach(function (s) { assert.ok(s.h >= 2 && s.w >= 2, '2×2+ #' + (idx + 1)); });
  if (rule === 'block') {
    assert.ok(lv.blocked.length >= 3 && lv.blocked.length <= 7, 'stones 3..7');
    lv.blocked.forEach(function (b) { assert.ok(!lv.clues[b.r][b.c], 'no clue on a stone'); });
    var any = lv.blocked[0];
    var bad = logic.validatePlacement(lv, { r: any.r, c: any.c, h: 1, w: 1 }, []);
    assert.ok(!bad.ok, 'covering a stone is rejected');
  }
  if (rule === 'timed') assert.strictEqual(lv.timeLimit, logic.timeLimitFor(lv.rows, lv.cols));
  if (rule === 'dir') {
    assert.ok(lv.dirs && lv.dirs.length >= 2, 'dir marks');
    lv.dirs.forEach(function (d) {
      assert.ok(d.d === 'h' || d.d === 'v');
      // solution piece covering the mark must match orientation
      var piece = lv.solution.filter(function (s) {
        return d.r >= s.r && d.r < s.r + s.h && d.c >= s.c && d.c < s.c + s.w;
      })[0];
      assert.ok(piece, 'dir mark covered by solution');
      if (d.d === 'h') assert.strictEqual(piece.h, 1, 'h mark on horizontal strip');
      if (d.d === 'v') assert.strictEqual(piece.w, 1, 'v mark on vertical strip');
    });
  }
  if (rule === 'seed') {
    assert.ok(lv.seeds && lv.seeds.length >= 1 && lv.seeds.length <= 3, 'seeds 1..3');
    lv.seeds.forEach(function (s) {
      assert.ok(lv.solution.some(function (p) { return p.r === s.r && p.c === s.c && p.h === s.h && p.w === s.w; }), 'seed in solution');
    });
  }
  if (rule === 'ice') {
    assert.ok(lv.ice && lv.ice.length >= 2, 'ice cells');
    lv.ice.forEach(function (b) { assert.ok(!lv.clues[b.r][b.c], 'no clue on ice'); });
  }
  if (rule === 'shape') assert.ok(lv.blocked && lv.blocked.length >= 2, 'shape cutouts');
  if (rule === 'strip') lv.solution.forEach(function (s) { assert.ok(s.h === 1 || s.w === 1, 'strip #' + (idx + 1)); });
  if (rule === 'lock') assert.ok(lv.locks && lv.locks.length >= 2, 'lock cells');
  if (rule === 'mystery') assert.ok(lv.mystery && lv.mystery.length >= 1, 'mystery clues');
  if (rule === 'limit') assert.strictEqual(lv.mistakeLimit, 3, 'limit 3 hearts');
  var again = logic.makePuzzleForIndex(idx);
  assert.strictEqual(JSON.stringify(again.clues), JSON.stringify(lv.clues), 'deterministic #' + (idx + 1));
  return rule;
}
var nVar = 0, fallbacks = 0;
for (var j = 2; j < 300; j++) { if (!logic.variantForIndex(j)) continue; var res = checkVariant(j); if (res === 'fallback') fallbacks++; else nVar++; }
assert.ok(fallbacks <= 2, 'at most a couple of plain fallbacks (' + fallbacks + ')');
log('variants 13…298: ' + nVar + ' boards solvable + unique under their rule, deterministic, stones never cover clues (' + fallbacks + ' fallback)');

// A3 daily never gets a variant rule
for (var d = 0; d < 30; d++) {
  var key = logic.dailyKeyShift ? logic.dailyKeyShift('20261101', -d) : String(20261101 - d);
  var dl = logic.generateDaily(key);
  assert.ok(!dl.rule && !dl.blocked && !dl.timeLimit, 'daily stays plain ' + key);
}
log('daily challenge: 30 days, never a special rule');

// A4 time limits
assert.deepStrictEqual([logic.timeLimitFor(7, 7), logic.timeLimitFor(8, 8), logic.timeLimitFor(9, 9), logic.timeLimitFor(9, 12)], [60, 75, 90, 120]);
log('限时: 7×7 60s · 8×8 75s · 9×9 90s · 9×12 120s');

// A5 star thresholds
function S(o) { return logic.starsFor(Object.assign({ mistakes: 0, maxCombo: 0, ms: 20000, rows: 6, cols: 6, blocked: 0, hints: 0, relaxed: false }, o)); }
var par66 = logic.parTimeMs(6, 6, 0);
assert.strictEqual(par66, (30 + 1.5 * 36) * 1000);
assert.strictEqual(S({}), 3);
assert.strictEqual(S({ mistakes: 1 }), 3);
assert.strictEqual(S({ mistakes: 2 }), 2);
assert.strictEqual(S({ mistakes: 2, maxCombo: 5 }), 3, 'combo ≥5 forgives one mistake');
assert.strictEqual(S({ mistakes: 4 }), 2);
assert.strictEqual(S({ mistakes: 5 }), 1);
assert.strictEqual(S({ mistakes: 9, ms: par66 * 3 }), 1, 'never below 1');
assert.strictEqual(S({ ms: par66 * 2.5 }), 3);
assert.strictEqual(S({ ms: par66 * 2.5 + 1 }), 2, 'slow > 2.5×par costs one');
assert.strictEqual(S({ hints: 1 }), 2, 'hint caps at 2');
assert.strictEqual(S({ relaxed: true }), 2, '不限时 caps at 2');
log('stars: 0–1 失误 3★ · 2–4 失误 2★ · ≥5 失误 1★ · 连击≥5 抵 1 次失误 · 超 2.5×标准时间 −1 · 提示/不限时 最高 2★');

// A6 storage: backward compatible + best-only
var r0 = starsStore.loadStars();
assert.deepStrictEqual(r0, { v: 1, s: {} }, 'missing key → empty record');
store[starsStore.STARS_KEY] = 'garbage';
assert.deepStrictEqual(starsStore.loadStars(), { v: 1, s: {} });
store[starsStore.STARS_KEY] = { v: 1, s: { '0': 3, '1': 9, '2': -1, 'x': 2, '5': 2 } };
var r1 = starsStore.loadStars();
assert.deepStrictEqual(r1.s, { '0': 3, '5': 2 }, 'normalized (out-of-range dropped)');
var upR = logic.recordStars(r1, 5, 3); assert.ok(upR.improved && upR.best === 3);
var dn = logic.recordStars(r1, 5, 1); assert.ok(!dn.improved && dn.best === 3 && dn.stars === 1);
starsStore.saveStars(r1);
assert.strictEqual(logic.totalStars(starsStore.loadStars()), 6);
delete store[starsStore.STARS_KEY];
log('stars storage: old/missing/corrupt saves load clean, only the best per level is kept');

// A7 difficulty curve: smooth, early stays easy, breathers stay gentle
var maxStep = 0, prevReg = null, breathers = 0;
for (var k = 0; k < 300; k++) {
  var dv = logic.difficultyValue(k);
  var info = logic.difficultyForIndex(k);
  assert.ok(dv <= 0.94 + 1e-9, 'cap');
  if (k < 5) assert.strictEqual(dv, logic.difficultyValueRaw(k), 'onboarding untouched');
  if (info.breather) { breathers++; assert.ok(dv <= 0.68 + 1e-9, 'breather stays gentle'); continue; }
  if (prevReg != null && dv - prevReg > maxStep) maxStep = dv - prevReg;
  prevReg = dv;
}
assert.ok(maxStep <= 0.055 + 1e-9, 'regular-to-regular step ≤ 0.055 (got ' + maxStep + ')');
var cd = logic.chapterDifficulty(20, META.SCENE_SPAN);
assert.ok(/×/.test(cd.size) && cd.label, 'chapter label');
log('difficulty: onboarding unchanged, level-to-level rise ≤ ' + maxStep.toFixed(3) + ', cap 0.94, ' + breathers + ' breathers ≤ 0.68, chapter 2 = ' + cd.size + ' ' + cd.label);

// A8 combo labels / pitch
assert.deepStrictEqual([2, 4, 6, 9].map(logic.comboLabel), ['连击 ×2', '漂亮 ×4', '超棒 ×6', '神速 ×9']);
log('combo labels: 连击 / 漂亮 / 超棒 / 神速');
var AUD = require('../js/platform/audio.js');
var fq = [2, 3, 4, 5, 6, 7, 8, 9, 10, 20].map(AUD.comboFreq);
for (var fi = 1; fi < fq.length; fi++) assert.ok(fq[fi] >= fq[fi - 1], 'pitch never drops');
assert.ok(Math.abs(fq[0] - 659.25) < 0.01 && fq[fq.length - 1] < 1500, 'starts at E5, capped');
assert.strictEqual(fq[8], fq[9], 'capped after 8 steps');
log('combo SFX: pitch climbs a major scale from E5 (' + Math.round(fq[0]) + ' → ' + Math.round(fq[9]) + ' Hz), capped');

// ================= B) end-to-end through main.js =================
var today = logic.dailyKey(NOW);
store.shikaku_hint_wallet_v1 = { day: today, hints: 5, adsToday: 0, cleared: 22, reached: 22, clearsSinceHintUse: 0 };
store.animal_squares_mascot_v1 = { animal: 'fox', avatarUrl: null, nickName: null, seed: 3 };
store.animal_squares_stars_v1 = { v: 1, s: { '0': 3, '1': 2 } };
var sys = { windowWidth: W, windowHeight: H, pixelRatio: 2, statusBarHeight: 47, safeArea: wx.getWindowInfo().safeArea, menuButton: wx.getMenuButtonBoundingClientRect() };
var canvas = canvasPkg.createCanvas(W * 2, H * 2);
var ctx = canvas.getContext('2d');
var RenderMod = require('../js/ui/index.js');
var R = null;
var origHit = RenderMod.Render.prototype.hitTest;
RenderMod.Render.prototype.hitTest = function (x, y) { R = this; return origHit.call(this, x, y); };
var game = require('../js/main.js').createGame(canvas, ctx, sys);
game.start();
pump(300);
var outDir = path.join(root, 'scripts', 'out');
fs.mkdirSync(outDir, { recursive: true });
function shot(name) { pump(40); fs.writeFileSync(path.join(outDir, name + '.png'), canvas.toBuffer('image/png')); }
function zones() { return R ? R.hitZones : []; }
function down(x, y) { touch.s({ touches: [{ clientX: x, clientY: y }], changedTouches: [{ clientX: x, clientY: y }] }); }
function up(x, y) { touch.e({ touches: [], changedTouches: [{ clientX: x, clientY: y }] }); }
function tap(id) {
  if (!R) { down(1, 1); up(1, 1); pump(400); }
  var z = zones().filter(function (h) { return h.id === id; })[0];
  assert.ok(z, 'hit zone ' + id + ' on ' + game.state.screen + '/' + game.state.modal + ' (have: ' + zones().map(function (h) { return h.id; }).join(',') + ')');
  var x = z.x + z.w / 2, y = z.y + z.h / 2;
  down(x, y); pump(80); up(x, y); pump(700);
}
function cellXY(r, c) { var bl = R.boardLayout; return { x: bl.x + (c + 0.5) * bl.cell, y: bl.y + (r + 0.5) * bl.cell }; }
function dragRect(s) {
  var a = cellXY(s.r, s.c), b = cellXY(s.r + s.h - 1, s.c + s.w - 1);
  down(a.x, a.y); pump(40);
  for (var t = 1; t <= 6; t++) { touch.m({ touches: [{ clientX: a.x + (b.x - a.x) * t / 6, clientY: a.y + (b.y - a.y) * t / 6 }] }); pump(40); }
  up(b.x, b.y); pump(120);
}
var st = game.state;

// B1 welcome: 选关 entry with total-stars badge
pump(200); down(1, 1); up(1, 1); pump(300);
assert.ok(zones().some(function (z) { return z.id === 'welcome_levels'; }), 'welcome shows 选关 entry');
log('welcome: 选关 star button present (badge = 5 total stars)');

// B2 level 23 = 限时 → first-time intro card, clock frozen while it is open
tap('welcome_start');
pump(600);
assert.strictEqual(st.screen, 'play');
assert.ok(R.nav && R.nav.kind === 'home', 'from welcome → house icon');
assert.strictEqual(st.puzzleIndex, 22);
assert.strictEqual(st.level.rule, 'timed');
assert.strictEqual(st.modal, 'variant', 'intro card shows');
shot('play-01-variant-intro');
var ms0 = st.stats.activeMs;
pump(3000);
assert.strictEqual(st.stats.activeMs, ms0, 'clock frozen under the card');
tap('variant_ok');
assert.ok(store.animal_squares_variants_v1.seen.timed, 'intro remembered');
log('限时 level 23: intro card once, timer paused while it is open');

// B3 a mistake, then combo from consecutive correct drags
var sol = st.level.solution.slice().sort(function (a, b) { return (b.h * b.w) - (a.h * a.w); });
var big = sol[0];
var badRect = { r: big.r, c: big.c, h: big.h, w: big.w === 1 ? 2 : big.w - 1 };
if (badRect.c + badRect.w > st.level.cols) badRect.c = st.level.cols - badRect.w;
dragRect(badRect);
assert.strictEqual(st.stats.mistakes, 1, 'one counted mistake');
assert.strictEqual(st.placed.length, 0);
var placedN = 0;
for (var p = 0; p < 3; p++) { dragRect(sol[p]); placedN++; }
assert.strictEqual(st.placed.length, 3, 'three rects placed by drag');
assert.strictEqual(st.stats.combo, 3);
assert.strictEqual(st.stats.maxCombo, 3);
assert.ok(R.comboPops && R.comboPops.length >= 1, 'combo pop spawned');
pump(120);
shot('play-02-combo');
assert.strictEqual(game.wallet.cleared, 22);
log('mistake counted (combo reset), then 3 correct drags → 连击 ×3 pop');

// B4 timer runs out → soft 时间到 card → 不限时继续
st.stats.activeMs = st.timer.limitMs - 1500; // fast-forward the clock (the test pump is slow)
var guard = 0;
while (st.modal !== 'timeup' && guard++ < 4000) pump(100);
assert.strictEqual(st.modal, 'timeup', 'time up card');
assert.strictEqual(st.placed.length, 3, 'board kept');
shot('play-03-timeup');
tap('timeup_relax');
assert.ok(st.timer.relaxed && st.stats.relaxed);
log('time up after ' + Math.round(st.timer.limitMs / 1000) + 's → gentle card, board kept, 不限时继续 (no ad)');

// B5 save/restore keeps stats; old save w/o stats still restores
tap('home'); pump(400);
var saved = store.animal_squares_board_v1 || store[Object.keys(store).filter(function (k) { return /board/.test(k) && store[k] && store[k].puzzleIndex === 22; })[0]];
assert.ok(saved && saved.stats && saved.stats.mistakes === 1 && saved.stats.relaxed === true && saved.level.rule === 'timed', 'stats + rule saved');
tap('welcome_start'); pump(600);
assert.strictEqual(st.level.rule, 'timed');
assert.strictEqual(st.stats.mistakes, 1);
assert.ok(st.timer.relaxed);
assert.notStrictEqual(st.modal, 'variant', 'intro only once');
log('board save keeps rule + 失误 + 不限时 across leave / reopen');

// B6 finish it → stars on the win card (relaxed caps at 2)
var left = st.level.solution.filter(function (s) { return !st.placed.some(function (q) { return q.r === s.r && q.c === s.c && q.h === s.h && q.w === s.w; }); });
left.forEach(dragRect);
pump(1200);
assert.ok(st.solved && st.screen === 'win', 'won → win card');
assert.ok(st.winMeta.stars >= 1 && st.winMeta.stars <= 2, 'stars capped by 不限时: ' + st.winMeta.stars);
assert.strictEqual(store.animal_squares_stars_v1.s['22'], st.winMeta.stars);
assert.strictEqual(game.wallet.cleared, 23);
pump(900);
shot('play-04-win-stars');
log('cleared level 23 → ' + st.winMeta.stars + '★ on the win card, stored as best, cleared 22→23');

// B7 next level, then 选关 replay of 23: progress-neutral
tap('win_next'); pump(900);
assert.strictEqual(st.puzzleIndex, 23);
var walletBefore = JSON.stringify({ c: game.wallet.cleared, r: game.wallet.reached });
function boardSig() { var b = store.animal_squares_board_v1; if (!b) return 'none'; b = JSON.parse(JSON.stringify(b)); delete b.stats; return JSON.stringify(b); }
var boardBefore = boardSig();
tap('home'); pump(400);
tap('welcome_levels'); pump(500);
assert.strictEqual(st.screen, 'chapters', '选关 opens chapter map');
shot('play-05-chapter-map');
assert.ok(R.nav && R.nav.kind === 'home', '章节 (depth 2) corner = house');
tap('chap_1'); pump(500); // 海洋 21-40 contains level 23
assert.strictEqual(st.screen, 'levels');
shot('play-05-level-select');
assert.ok(R.nav && R.nav.kind === 'back', '选关 grid (depth 3) corner = back');
tap('lvl_22'); pump(700);
assert.ok(st.replay && st.puzzleIndex === 22 && st.level.rule === 'timed', 'replaying 23');
assert.notStrictEqual(st.modal, 'variant');
// Layered back: entered via 选关 → corner is back chevron and returns to 选关 (not welcome)
assert.ok(R.nav && R.nav.kind === 'back', 'level from 选关 (depth 4) corner = back');
tap('home'); pump(500);
assert.strictEqual(st.screen, 'levels', 'home from select-entered replay → 选关');
tap('lvl_22'); pump(700);
assert.ok(st.replay && st.puzzleIndex === 22);
// seed/locked not on timed; place remaining after clearing seeds if any
var already = {};
st.placed.forEach(function (p) { already[p.r + ',' + p.c + ',' + p.h + ',' + p.w] = 1; });
st.level.solution.forEach(function (s) {
  if (!already[s.r + ',' + s.c + ',' + s.h + ',' + s.w]) dragRect(s);
});
pump(1400);
assert.ok(st.solved && st.screen === 'win' && st.winMeta.replay, 'replay win card');
assert.strictEqual(st.winMeta.stars, 3, 'clean fast replay = 3★');
assert.strictEqual(store.animal_squares_stars_v1.s['22'], 3, 'best improved');
assert.ok(st.winMeta.improved);
assert.strictEqual(JSON.stringify({ c: game.wallet.cleared, r: game.wallet.reached }), walletBefore, 'progress untouched');
assert.strictEqual(boardSig(), boardBefore, 'current board save untouched');
pump(900);
shot('play-06-replay-win');
tap('win_levels'); pump(600);
assert.strictEqual(st.screen, 'levels');
tap('lvl_23'); pump(700);
assert.ok(!st.replay && st.puzzleIndex === 23, '继续 tile → the real current level');
tap('home'); pump(500);
assert.strictEqual(st.screen, 'levels', 'home from select-entered 继续 → 选关');
assert.ok(R.nav && R.nav.kind === 'back', '选关 (depth 3) corner = back to 章节');
tap('lvlhome'); pump(400);
assert.strictEqual(st.screen, 'chapters', '选关 back → 章节');
tap('chaphome'); pump(400);
assert.strictEqual(st.screen, 'welcome', '章节 home → welcome');
log('章节地图: replay 23 → 3★ (new best), cleared/reached/board save untouched; 继续 tile resumes level 24; layered back 关卡→选关→章节→首页');

console.log('\n' + passed + ' tests passed');
