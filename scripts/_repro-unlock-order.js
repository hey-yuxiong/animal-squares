/** Regression: clear → NEVER unlock before finale → continue → ONE unlock → dismiss → no reopen */
var path = require('path');
var fs = require('fs');
var assert = require('assert');
var canvasPkg = require('canvas');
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
var NOW = Date.UTC(2026, 9, 31, 4, 0);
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
  for (var i = 0; i < steps; i++) {
    NOW += 40; runTimers();
    var q = rafQ; rafQ = [];
    q.forEach(function (cb) { cb(NOW); });
  }
}
var store = {}, touch = {}, W = 390, H = 844;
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
var meta = require('../js/core/meta.js');
var RenderMod = require('../js/ui/index.js');
var names = RenderMod.ANIMAL_NAMES;
var today = logic.dailyKey(NOW);
store.shikaku_hint_wallet_v1 = { day: today, hints: 5, adsToday: 0, cleared: 19, reached: 19, clearsSinceHintUse: 0 };
store.animal_squares_mascot_v1 = { animal: 'fox', avatarUrl: null, nickName: null, seed: 3 };
store.animal_squares_collection_v1 = {
  v: 1, order: meta.collectionOrder(names, 'fox'), announced: 3, viewed: 2
};
var sys = { windowWidth: W, windowHeight: H, pixelRatio: 2, statusBarHeight: 47, safeArea: wx.getWindowInfo().safeArea, menuButton: wx.getMenuButtonBoundingClientRect() };
var canvas = canvasPkg.createCanvas(W * 2, H * 2);
var game = require('../js/main.js').createGame(canvas, canvas.getContext('2d'), sys);
game.start();
pump(300);
var R = null;
var origHit = RenderMod.Render.prototype.hitTest;
RenderMod.Render.prototype.hitTest = function (x, y) { R = this; return origHit.call(this, x, y); };
function zones() { return R ? R.hitZones : []; }
function tap(id) {
  if (!R) { touch.s({ touches: [{ clientX: 1, clientY: 1 }], changedTouches: [{ clientX: 1, clientY: 1 }] }); touch.e({ touches: [], changedTouches: [{ clientX: 1, clientY: 1 }] }); pump(400); }
  var z = zones().filter(function (h) { return h.id === id; })[0];
  assert.ok(z, 'missing ' + id + ' have=' + zones().map(function (h) { return h.id; }).join(','));
  var x = z.x + z.w / 2, y = z.y + z.h / 2;
  touch.s({ touches: [{ clientX: x, clientY: y }], changedTouches: [{ clientX: x, clientY: y }] });
  pump(80);
  touch.e({ touches: [], changedTouches: [{ clientX: x, clientY: y }] });
  pump(700);
}
function tapHintShort() {
  if (!R) { touch.s({ touches: [{ clientX: 1, clientY: 1 }], changedTouches: [{ clientX: 1, clientY: 1 }] }); touch.e({ touches: [], changedTouches: [{ clientX: 1, clientY: 1 }] }); pump(200); }
  var z = zones().filter(function (h) { return h.id === 'hint'; })[0];
  assert.ok(z, 'hint');
  var x = z.x + z.w / 2, y = z.y + z.h / 2;
  touch.s({ touches: [{ clientX: x, clientY: y }], changedTouches: [{ clientX: x, clientY: y }] });
  pump(40);
  touch.e({ touches: [], changedTouches: [{ clientX: x, clientY: y }] });
  pump(40);
}
function solveWithHints() {
  for (var i = 0; i < 80 && !game.state.solved; i++) {
    game.wallet.hints = 5;
    tapHintShort();
  }
  assert.ok(game.state.solved, 'solved');
  // Fine-grain sample the exact user flash window: still on play → finale fade
  for (var j = 0; j < 25; j++) {
    assert.notStrictEqual(game.state.modal, 'unlock', 'no unlock before finale at frame ' + j + ' screen=' + game.state.screen);
    if (game.state.screen === 'finale' && !game.state.transition) break;
    pump(40);
  }
}

var log = [];
function snap(tag) {
  log.push({ tag: tag, screen: game.state.screen, modal: game.state.modal, announced: store.animal_squares_collection_v1.announced });
  console.log(tag, 'screen=', game.state.screen, 'modal=', game.state.modal, 'announced=', store.animal_squares_collection_v1.announced);
}

tap('welcome_start');
solveWithHints();
snap('T0-just-cleared');
// Sample every frame through the 180ms gap + fade into finale (user-reported flash window)
for (var i = 0; i < 20; i++) {
  pump(40);
  snap('T-gap-' + i);
  assert.notStrictEqual(game.state.modal, 'unlock', 'MUST NOT open unlock before/during finale (gap frame ' + i + ')');
}
assert.strictEqual(game.state.screen, 'finale', 'should be on finale');
assert.strictEqual(game.state.modal, null, 'finale has no unlock modal');
assert.strictEqual(store.animal_squares_collection_v1.announced, 3, 'announced unchanged during finale');
snap('T-finale');

tap('finale_continue');
pump(200);
snap('T-after-continue');
assert.strictEqual(game.state.screen, 'play');
assert.strictEqual(game.state.modal, 'unlock', 'ONE unlock after finale continue');
assert.strictEqual(game.state.unlockName, store.animal_squares_collection_v1.order[3]);

tap('unlock_ok');
pump(400);
snap('T-after-dismiss');
assert.strictEqual(game.state.modal, null);
assert.strictEqual(store.animal_squares_collection_v1.announced, 4);
pump(800);
snap('T-settle');
assert.strictEqual(game.state.modal, null, 'MUST NOT reopen unlock after dismiss');

console.log('ORDER OK: finale first → one unlock → no reopen');
process.exit(0);
