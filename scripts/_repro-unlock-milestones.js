/** Repro: at clears 10/20 does unlock appear after finale? Also at clear 9→10 with proper announced. */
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
  for (var i = 0; i < steps; i++) { NOW += 40; runTimers(); var q = rafQ; rafQ = []; q.forEach(function (cb) { cb(NOW); }); }
}
var store = {};
var touch = {};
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

function runCase(label, startCleared, announced) {
  store = {};
  NOW = Date.UTC(2026, 9, 31, 4, 0);
  timers = []; rafQ = [];
  var today = logic.dailyKey(NOW);
  store.shikaku_hint_wallet_v1 = { day: today, hints: 5, adsToday: 0, cleared: startCleared, reached: startCleared, clearsSinceHintUse: 0 };
  store.animal_squares_mascot_v1 = { animal: 'fox', avatarUrl: null, nickName: null, seed: 3 };
  var order = meta.collectionOrder(names, 'fox');
  store.animal_squares_collection_v1 = { v: 1, order: order, announced: announced, viewed: Math.min(announced, 2) };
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
    assert.ok(z, label + ' missing ' + id + ' have=' + zones().map(function(h){return h.id;}).join(','));
    var x = z.x + z.w / 2, y = z.y + z.h / 2;
    touch.s({ touches: [{ clientX: x, clientY: y }], changedTouches: [{ clientX: x, clientY: y }] });
    pump(80);
    touch.e({ touches: [], changedTouches: [{ clientX: x, clientY: y }] });
    pump(700);
  }
  function solveWithHints() {
    for (var i = 0; i < 60 && !game.state.solved; i++) { game.wallet.hints = 5; tap('hint'); }
    assert.ok(game.state.solved, label + ' solved'); pump(900);
  }
  console.log('\n==', label, 'startCleared=', startCleared, 'announced=', announced);
  console.log(' pending before play', meta.pendingUnlocks(store.animal_squares_collection_v1, startCleared));
  tap('welcome_start');
  console.log(' play idx', game.state.puzzleIndex, 'cleared', game.wallet.cleared);
  solveWithHints();
  console.log(' after clear: screen=', game.state.screen, 'modal=', game.state.modal, 'cleared=', game.wallet.cleared);
  console.log(' pending after clear', meta.pendingUnlocks(store.animal_squares_collection_v1, game.wallet.cleared));
  console.log(' collection', JSON.stringify(store.animal_squares_collection_v1));
  if (game.state.screen === 'finale') {
    tap('finale_continue');
    console.log(' after finale_continue: screen=', game.state.screen, 'modal=', game.state.modal, 'transition=', !!game.state.transition);
    pump(800);
    console.log(' after settle: screen=', game.state.screen, 'modal=', game.state.modal, 'unlockName=', game.state.unlockName);
  } else if (game.state.screen === 'win') {
    tap('win_next');
    pump(800);
    console.log(' after win_next: screen=', game.state.screen, 'modal=', game.state.modal, 'unlockName=', game.state.unlockName);
  }
  return { screen: game.state.screen, modal: game.state.modal, unlockName: game.state.unlockName, cleared: game.wallet.cleared };
}

// Case A: approaching first unlock with proper announced=2
var a = runCase('clear-10 first unlock', 9, 2);
assert.strictEqual(a.cleared, 10);
assert.strictEqual(a.modal, 'unlock', 'clear 10 must show unlock, got ' + a.modal);

// Case B: clear 20 with announced=3
var b = runCase('clear-20 second unlock', 19, 3);
assert.strictEqual(b.cleared, 20);
assert.strictEqual(b.modal, 'unlock', 'clear 20 must show unlock, got ' + b.modal);

// Case C: cold-start migration style (announced already = unlocked) — NO pending at 9, at 10 should unlock
var c = runCase('clear-10 after migrate announced=unlocked', 9, 3); // unlocked at 9 is 2, so announced=3 is ahead?
// unlockedCount(9)=2, announced=3 means pending empty even at 10? unlockedCount(10)=3, pending = order[3..] from announced 3 → empty!
console.log('case C result', c);

console.log('\nALL CORE CASES DONE');
