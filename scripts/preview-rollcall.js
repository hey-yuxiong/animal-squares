/**
 * 点名任务 previews (drives js/main.js with a mocked wx + node-canvas, like smoke-retention.js).
 *   node scripts/preview-rollcall.js            → all shots at 390×844 and 320×568
 *   node scripts/preview-rollcall.js W H shot   → one shot (intro | single | combo | win)
 * Output: scripts/out/rollcall-<shot>-<W>x<H>.png
 */
var path = require('path');
var fs = require('fs');
var root = path.join(__dirname, '..');
var argv = process.argv.slice(2);
if (argv.length < 3) {
  var cp = require('child_process');
  [[390, 844], [320, 568]].forEach(function (sz) {
    ['intro', 'single', 'combo', 'win', 'miss'].forEach(function (shot) {
      cp.execFileSync(process.execPath, [__filename, String(sz[0]), String(sz[1]), shot], { stdio: 'inherit' });
    });
  });
  process.exit(0);
}
var W = +argv[0], H = +argv[1], SHOT = argv[2];
// L7 = first task level (single, intro shows once); L41 = combo task
var LEVEL_INDEX = SHOT === 'combo' || SHOT === 'win' || SHOT === 'miss' ? 40 : 6;

var assert = require('assert');
var canvasPkg = require('canvas');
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

var NOW = Date.UTC(2026, 10, 3, 4, 0);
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

var store = {};
var touch = {};
var statusBar = H >= 800 ? 47 : 20, safeBottom = H >= 800 ? 34 : 0;
var menuTop = statusBar + 4;
global.wx = {
  getStorageSync: function (k) { return store[k] == null ? '' : JSON.parse(JSON.stringify(store[k])); },
  setStorageSync: function (k, v) { store[k] = JSON.parse(JSON.stringify(v)); },
  removeStorageSync: function (k) { delete store[k]; },
  createCanvas: function () { return canvasPkg.createCanvas(300, 150); },
  createImage: function () { return new canvasPkg.Image(); },
  getWindowInfo: function () { return { windowWidth: W, windowHeight: H, pixelRatio: 2, statusBarHeight: statusBar, safeArea: { top: statusBar, bottom: H - safeBottom, left: 0, right: W } }; },
  getMenuButtonBoundingClientRect: function () { return { width: 87, height: 32, top: menuTop, right: W - 7, bottom: menuTop + 32, left: W - 94 }; },
  onTouchStart: function (f) { touch.s = f; }, onTouchMove: function (f) { touch.m = f; },
  onTouchEnd: function (f) { touch.e = f; }, onTouchCancel: function (f) { touch.c = f; },
  onShow: function () {}, onHide: function () {}, onError: function () {},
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
var today = logic.dailyKey(NOW);
store.shikaku_hint_wallet_v1 = { day: today, hints: 3, adsToday: 0, cleared: LEVEL_INDEX, reached: LEVEL_INDEX, clearsSinceHintUse: 0 };
store.animal_squares_mascot_v1 = { animal: 'fox', avatarUrl: null, nickName: null, seed: 3 };
if (SHOT !== 'intro') store.animal_squares_variants_v1 = { seen: { rollcall: 1 } };

var RenderMod = require('../js/ui/index.js');
var R = null;
var origHit = RenderMod.Render.prototype.hitTest;
RenderMod.Render.prototype.hitTest = function (x, y) { R = this; return origHit.call(this, x, y); };
var sys = { windowWidth: W, windowHeight: H, pixelRatio: 2, statusBarHeight: statusBar, safeArea: wx.getWindowInfo().safeArea, menuButton: wx.getMenuButtonBoundingClientRect() };
var canvas = canvasPkg.createCanvas(W * 2, H * 2);
var ctx = canvas.getContext('2d');
var game = require('../js/main.js').createGame(canvas, ctx, sys);
game.start();
pump(300);
var outDir = path.join(root, 'scripts', 'out');
fs.mkdirSync(outDir, { recursive: true });
function zones() { return R ? R.hitZones : []; }
function ev(x, y) { return { touches: [{ clientX: x, clientY: y }], changedTouches: [{ clientX: x, clientY: y }] }; }
function tap(id) {
  if (!R) { touch.s(ev(1, 1)); touch.e({ touches: [], changedTouches: [{ clientX: 1, clientY: 1 }] }); pump(400); }
  var z = zones().filter(function (h) { return h.id === id; })[0];
  assert.ok(z, 'hit zone ' + id + ' on ' + game.state.screen + '/' + game.state.modal + ' (have: ' + zones().map(function (h) { return h.id; }).join(',') + ')');
  var x = z.x + z.w / 2, y = z.y + z.h / 2;
  touch.s(ev(x, y)); pump(80);
  touch.e({ touches: [], changedTouches: [{ clientX: x, clientY: y }] }); pump(700);
}
function dragRect(q) {
  var L = R.boardLayout, cs = L.cell;
  var x0 = L.x + q.c * cs + cs / 2, y0 = L.y + q.r * cs + cs / 2;
  var x1 = L.x + (q.c + q.w - 1) * cs + cs / 2, y1 = L.y + (q.r + q.h - 1) * cs + cs / 2;
  touch.s(ev(x0, y0)); pump(60);
  for (var k = 1; k <= 4; k++) { touch.m(ev(x0 + (x1 - x0) * k / 4, y0 + (y1 - y0) * k / 4)); pump(40); }
  touch.e({ touches: [], changedTouches: [{ clientX: x1, clientY: y1 }] }); pump(400);
}
function shot() {
  pump(40);
  var f = path.join(outDir, 'rollcall-' + SHOT + '-' + W + 'x' + H + '.png');
  fs.writeFileSync(f, canvas.toBuffer('image/png'));
  console.log('  ✓ ' + path.relative(root, f) + '  L' + (game.state.puzzleIndex + 1) + ' ' + (game.state.level && game.state.level.rollcall ? game.state.level.rollcall.text : '(no task)'));
}

tap('welcome_start');
pump(1200);
assert.strictEqual(game.state.screen, 'play');
assert.strictEqual(game.state.puzzleIndex, LEVEL_INDEX);
var lv = game.state.level;
assert.ok(lv.rollcall && lv.rollcall.text, 'task level');
if (SHOT === 'intro') {
  assert.strictEqual(game.state.modal, 'rollcall', 'intro card on the first task level');
  pump(600);
  shot();
} else {
  assert.strictEqual(game.state.modal, null);
  var sol = lv.solution.slice();
  if (SHOT === 'miss') {
    // another legal partition that misses the task → clears, but 2★ max
    var RC = require('../js/core/rollcall.js');
    var other = RC.solutionsOf(lv, lv.clues).filter(function (rects) { return RC.evaluateTask(lv, rects) === false; })[0];
    assert.ok(other, 'a partition that misses the task');
    other.forEach(dragRect);
    assert.ok(game.state.solved, 'still a clear');
    pump(2500);
    assert.strictEqual(game.state.screen, 'win');
    assert.strictEqual(game.state.winMeta.task, false);
    assert.strictEqual(game.state.winMeta.stars, 2);
    shot();
  } else if (SHOT === 'win') {
    sol.forEach(dragRect);
    assert.ok(game.state.solved, 'solved by drawing the target partition');
    pump(2500);
    assert.strictEqual(game.state.screen, 'win');
    assert.strictEqual(game.state.winMeta.task, true, 'task done');
    assert.strictEqual(game.state.winMeta.stars, 3);
    shot();
  } else {
    // a few blocks drawn, task line still open
    sol.slice(0, Math.min(3, sol.length - 1)).forEach(dragRect);
    pump(3200); // let the scene pill (if any) fade so the task line shows
    shot();
  }
}
