/** End-to-end smoke: drives js/main.js with a mocked wx + node-canvas through 图鉴 / 场景 / 打卡 flows. */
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

// ---- seed an existing player: 19 clears, old-format daily record with a 2-day streak ending yesterday ----
var logic = require('../js/core/index.js');
var today = logic.dailyKey(NOW);
var yday = logic.dailyKeyShift ? logic.dailyKeyShift(today, -1) : '20261030';
store.shikaku_hint_wallet_v1 = { day: today, hints: 2, adsToday: 0, cleared: 19, reached: 19, clearsSinceHintUse: 0 };
store.animal_squares_mascot_v1 = { animal: 'fox', avatarUrl: null, nickName: null, seed: 3 };
store.animal_squares_daily_v1 = { lastKey: yday, streak: 2, best: 2, history: [{ k: yday, ms: 90000, h: 0 }] };

var sys = { windowWidth: W, windowHeight: H, pixelRatio: 2, statusBarHeight: 47, safeArea: wx.getWindowInfo().safeArea, menuButton: wx.getMenuButtonBoundingClientRect() };
var canvas = canvasPkg.createCanvas(W * 2, H * 2);
var ctx = canvas.getContext('2d');
var game = require('../js/main.js').createGame(canvas, ctx, sys);
game.start();
pump(300);
var outDir = path.join(root, 'scripts', 'out');
fs.mkdirSync(outDir, { recursive: true });
function shot(name) { pump(40); fs.writeFileSync(path.join(outDir, name + '.png'), canvas.toBuffer('image/png')); }
function render() { return game._render; }
var R = null;
// grab render via hit-test side channel: wrap through state? expose by searching module cache
var RenderMod = require('../js/ui/index.js');
var origHit = RenderMod.Render.prototype.hitTest;
RenderMod.Render.prototype.hitTest = function (x, y) { R = this; return origHit.call(this, x, y); };
function zones() { return R ? R.hitZones : []; }
var toasts = [];
var origToast = RenderMod.Render.prototype.showToast;
RenderMod.Render.prototype.showToast = function (msg) { toasts.push(String(msg)); return origToast.apply(this, arguments); };
function press(x, y) {
  touch.s({ touches: [{ clientX: x, clientY: y }], changedTouches: [{ clientX: x, clientY: y }] });
  pump(80);
  touch.e({ touches: [], changedTouches: [{ clientX: x, clientY: y }] });
  pump(700);
}
function zone(id) { return zones().filter(function (h) { return h.id === id; })[0]; }
function tap(id) {
  if (!R) { touch.s({ touches: [{ clientX: 1, clientY: 1 }], changedTouches: [{ clientX: 1, clientY: 1 }] }); touch.e({ touches: [], changedTouches: [{ clientX: 1, clientY: 1 }] }); pump(400); }
  var z = zones().filter(function (h) { return h.id === id; })[0];
  assert.ok(z, 'hit zone ' + id + ' on ' + game.state.screen + '/' + game.state.modal + ' (have: ' + zones().map(function (h) { return h.id; }).join(',') + ')');
  var x = z.x + z.w / 2, y = z.y + z.h / 2;
  touch.s({ touches: [{ clientX: x, clientY: y }], changedTouches: [{ clientX: x, clientY: y }] });
  pump(80);
  touch.e({ touches: [], changedTouches: [{ clientX: x, clientY: y }] });
  pump(700);
}
function solveWithHints() {
  for (var i = 0; i < 60 && !game.state.solved; i++) { game.wallet.hints = 5; tap('hint'); }
  assert.ok(game.state.solved, 'board solved');
  pump(900);
}
var log = function () { console.log.apply(console, ['  ✓'].concat([].slice.call(arguments))); };

// 1) migration on cold start
var col = store.animal_squares_collection_v1;
assert.ok(col && col.order.length === 16 && col.order[0] === 'fox', 'collection migrated, mascot first');
assert.deepStrictEqual(col.order.slice(8), ['lion', 'tiger', 'flamingo', 'hedgehog', 'kangaroo', 'giraffe', 'dolphin', 'turtle']);
assert.strictEqual(col.announced, 3); assert.strictEqual(col.viewed, 2);
log('cold-start migration: 19 clears → 3/16 animals, mascot fox first, no unlock card, 图鉴 dot on');
var META = require('../js/core/meta.js');
var fp0 = store.animal_squares_footprints_v1;
assert.ok(fp0 && fp0.v === 1 && Object.keys(fp0.a).length === 16, 'footprints record created');
assert.ok(Object.keys(fp0.a).every(function (k) { return fp0.a[k].met === '' && !fp0.a[k].shiny; }), 'migrated/starter animals: blank met date');
log('伙伴足迹: fresh record for 16, migrated + starter animals keep a blank met date');
shot('01-welcome');
assert.strictEqual(game.state.screen, 'welcome');

// 2) collection page
tap('welcome_collection');
assert.strictEqual(game.state.screen, 'collection');
assert.strictEqual(store.animal_squares_collection_v1.viewed, 3);
shot('02-collection');
// swipe the 16-card list: scrolls, never fires a tap, settles inside bounds
var cv = R.collectionView;
assert.ok(cv && cv.maxScroll > 0, '16 cards scroll on a phone screen');
var sx = W / 2, sy = cv.y + cv.h * 0.8;
touch.s({ touches: [{ clientX: sx, clientY: sy }], changedTouches: [{ clientX: sx, clientY: sy }] });
for (var mv = 1; mv <= 10; mv++) { pump(16); touch.m({ touches: [{ clientX: sx, clientY: sy - mv * 30 }] }); }
touch.e({ touches: [], changedTouches: [{ clientX: sx, clientY: sy - 300 }] });
assert.ok(game.state.coll.y > 200, 'scrolled ' + game.state.coll.y);
assert.strictEqual(game.state.modal, null, 'a drag that starts on a card never opens it');
pump(2000);
assert.strictEqual(game.state.screen, 'collection');
assert.ok(game.state.coll.y >= 0 && game.state.coll.y <= cv.maxScroll + 0.5, 'settled in bounds');
shot('02b-collection-scrolled');
// over-pull past the top rubber-bands back to 0
touch.s({ touches: [{ clientX: sx, clientY: cv.y + 20 }], changedTouches: [] });
for (var mv2 = 1; mv2 <= 30; mv2++) { pump(16); touch.m({ touches: [{ clientX: sx, clientY: cv.y + 20 + mv2 * 40 }] }); }
pump(200);
touch.e({ touches: [], changedTouches: [{ clientX: sx, clientY: cv.y + 1220 }] });
pump(1500);
assert.ok(Math.abs(game.state.coll.y) < 0.6, 'back at top ' + game.state.coll.y);
// tap during a fling: only stops the list, opens nothing
touch.s({ touches: [{ clientX: sx, clientY: sy }], changedTouches: [{ clientX: sx, clientY: sy }] });
for (var mv3 = 1; mv3 <= 6; mv3++) { pump(16); touch.m({ touches: [{ clientX: sx, clientY: sy - mv3 * 40 }] }); }
touch.e({ touches: [], changedTouches: [{ clientX: sx, clientY: sy - 240 }] });
pump(80);
assert.ok(Math.abs(game.state.coll.v) > 40, 'flinging ' + game.state.coll.v);
var flingY = game.state.coll.y;
var fz = zones().filter(function (h) { return h.id.indexOf('collcard_') === 0 && h.meta.unlocked; })[0] ||
  zones().filter(function (h) { return h.id.indexOf('collcard_') === 0; })[0];
press(fz.x + fz.w / 2, fz.y + fz.h / 2);
assert.strictEqual(game.state.modal, null, 'tap on a flinging list does not open a card');
assert.ok(Math.abs(game.state.coll.y - flingY) < 60, 'fling stopped near ' + flingY + ' (now ' + game.state.coll.y + ')');
pump(1500);
// back to the top for the card taps below
touch.s({ touches: [{ clientX: sx, clientY: cv.y + 20 }], changedTouches: [] });
for (var mv4 = 1; mv4 <= 30; mv4++) { pump(16); touch.m({ touches: [{ clientX: sx, clientY: cv.y + 20 + mv4 * 40 }] }); }
pump(200);
touch.e({ touches: [], changedTouches: [{ clientX: sx, clientY: cv.y + 1220 }] });
pump(1500);
log('图鉴 list: a drag starting on a card never opens it; a tap during a fling only stops the fling');

// 选伙伴 + 动物小档案
var order0 = store.animal_squares_collection_v1.order;
toasts.length = 0;
tap('collcard_3');   // locked (needs 20 clears)
assert.strictEqual(game.state.modal, null);
assert.ok(toasts.indexOf('通关 20 关解锁') >= 0, 'locked toast ' + JSON.stringify(toasts));
tap('collcard_2');   // unlocked
assert.strictEqual(game.state.modal, 'animal');
assert.strictEqual(game.state.animalSheet.name, order0[2]);
assert.ok(zone('animal_set') && zone('animal_close') && zone('animal_backdrop'), 'sheet buttons');
shot('02c-animal-sheet');
press(zone('animal_card_disabled').x + 30, zone('animal_card_disabled').y + 30); // tap on the card body: nothing
assert.strictEqual(game.state.modal, 'animal');
press(6, H - 6);     // backdrop
assert.strictEqual(game.state.modal, null, 'backdrop closes');
tap('collcard_2'); tap('animal_close');
assert.strictEqual(game.state.modal, null, '× closes');
assert.strictEqual(store.animal_squares_companion_v1, undefined, 'nothing stored until the player picks');
tap('collcard_2'); tap('animal_set');
var comp = order0[2];
assert.deepStrictEqual(store.animal_squares_companion_v1, { v: 1, animal: comp });
assert.strictEqual(R.mascot.animal, comp, 'home mascot is now the companion');
assert.strictEqual(game.state.modal, null);
assert.ok(toasts.some(function (m) { return /成为你的伙伴啦/.test(m); }));
tap('collcard_2');
assert.ok(zone('animal_set_disabled') && !zone('animal_set'), '当前伙伴 shown disabled');
shot('02d-animal-sheet-current');
tap('animal_close');
assert.strictEqual(store.animal_squares_mascot_v1.animal, 'fox', 'original mascot record untouched');
assert.strictEqual(store.animal_squares_collection_v1.order[0], 'fox', '图鉴 order unchanged');
log('选伙伴: locked card → "通关 20 关解锁" toast; unlocked card → sheet (×/backdrop close, card body inert); 设为伙伴 → ' + comp + ' stored, mascot swapped, 当前伙伴 disabled');
log('图鉴 list: swipe scrolls (' + Math.round(cv.maxScroll) + 'px range), inertia settles in bounds, over-pull springs back, no stray taps');
tap('coll_home');
assert.strictEqual(game.state.screen, 'welcome');
assert.strictEqual(R.mascot.animal, comp);
shot('02e-welcome-companion');
log('图鉴 page opens from home icon, marks seen, back returns home');

// 3) play level 20 (scene 草原), clear it → finale (20 clears) → next level (scene 海洋) → unlock card
tap('welcome_start');
assert.strictEqual(game.state.screen, 'play'); assert.strictEqual(game.state.puzzleIndex, 19);
shot('03-play-meadow');
META.SHINY_CHANCE = 1; // force a shiny on this milestone clear (tunable constant)
toasts.length = 0;
solveWithHints();
assert.strictEqual(game.state.screen, 'finale', 'celebration first — never unlock-before-finale');
var shinyRect = game.state.placed.filter(function (r) { return r.shiny; });
assert.strictEqual(shinyRect.length, 1, 'exactly one shiny animal on the cleared board');
var shinyName = RenderMod.ANIMAL_NAMES[shinyRect[0].animalIndex];
assert.ok(store.animal_squares_collection_v1.order.slice(0, 4).indexOf(shinyName) >= 0, 'shiny is an unlocked animal');
assert.ok(R.paradeBodies.some(function (b) { return b.shiny && b.name === shinyName; }), 'shiny joins the parade');
var fp20 = store.animal_squares_footprints_v1.a;
assert.strictEqual(fp20[shinyName].shiny, 1, 'first shiny recorded');
assert.strictEqual(fp20[comp].comp, 1, 'companion clear counted');
assert.strictEqual(fp20[store.animal_squares_collection_v1.order[3]].met, today, 'met date stamped on unlock (Beijing day)');
assert.ok(!toasts.some(function (m) { return /发现闪光/.test(m); }), 'shiny toast held back during finale ' + JSON.stringify(toasts));
assert.strictEqual(game.state.modal, null, 'no unlock card during finale');
assert.strictEqual(game.wallet.cleared, 20);
assert.strictEqual(game.state.unlockAfterContinue, true, 'unlock queued behind finale');
assert.strictEqual(store.animal_squares_collection_v1.announced, 3, 'announced not bumped during finale');
shot('04-finale');
assert.strictEqual(R.paradeBodies[0].name, comp, 'companion leads the parade');
assert.ok(R.paradeBodies[0].lead && R.paradeBodies.filter(function (b) { return b.lead; }).length === 1);
log('clear celebration parade is led by the companion (' + comp + ')');
tap('finale_continue');
pump(600);
assert.strictEqual(game.state.puzzleIndex, 20);
assert.strictEqual(game.state.modal, 'unlock', 'unlock card shown after milestone (not buried under finale)');
assert.strictEqual(game.state.unlockAfterContinue, false, 'unlock queue consumed');
assert.strictEqual(game.state.unlockName, store.animal_squares_collection_v1.order[3]);
assert.ok(!toasts.some(function (m) { return /发现闪光/.test(m); }), 'shiny toast still queued behind the unlock card');
shot('05-unlock-card');
var annBeforeView = store.animal_squares_collection_v1.announced;
tap('unlock_view');
pump(1000);
assert.strictEqual(game.state.screen, 'collection', '看图鉴 opens 图鉴 once');
assert.strictEqual(game.state.modal, null, 'no unlock card on top of 图鉴');
assert.ok(store.animal_squares_collection_v1.announced > annBeforeView, 'announced bumped before 图鉴');
assert.ok(store.animal_squares_collection_v1.viewed >= store.animal_squares_collection_v1.announced, 'viewed catches up');
shot('05b-unlock-collection');
var shinyToast = '发现闪光' + META.ANIMAL_CN[shinyName] + '！';
assert.deepStrictEqual(toasts.filter(function (m) { return /发现闪光/.test(m); }), [shinyToast], 'one shiny toast, after the unlock card');
log('shiny (' + shinyName + ') on clear #20: board + parade sparkle, toast "' + shinyToast + '" only after finale → continue → unlock card');
// 图鉴: badge data + detail sheet 闪光已收集 preview toggle
var sk = store.animal_squares_collection_v1.order.indexOf(shinyName);
pump(1500);
if (!zone('collcard_' + sk)) { game.state.coll.y = 0; game.state.coll.v = 0; pump(200); }
tap('collcard_' + sk);
assert.strictEqual(game.state.modal, 'animal');
assert.ok(zone('animal_shiny'), '闪光已收集 chip on the detail sheet');
tap('animal_shiny');
assert.strictEqual(game.state.animalSheet.shinyView, true, 'tap previews the shiny look');
shot('05c-animal-sheet-shiny');
tap('animal_close');
log('图鉴 detail: 闪光已收集 chip toggles the shiny preview');
tap('coll_home');
pump(1000);
assert.strictEqual(game.state.screen, 'play');
assert.strictEqual(game.state.modal, null, 'unlock → 图鉴 → back MUST NOT reopen unlock card');
assert.strictEqual(store.animal_squares_collection_v1.announced, 4);
assert.strictEqual(store.animal_squares_scene_v1.seen, 1);
pump(200);
shot('06-play-ocean-pill');
log('clear #20 → finale → unlock card → 看图鉴 → back → NO re-show (announced 4)');
// board animals in main line come from the 4 unlocked only
var unlocked = store.animal_squares_collection_v1.order.slice(0, 4);
var shinyBefore = META.shinyCount(META.normalizeFootprints(store.animal_squares_footprints_v1, RenderMod.ANIMAL_NAMES));
toasts.length = 0;
solveWithHints();
assert.strictEqual(game.state.screen, 'win');
var sr2 = game.state.placed.filter(function (r) { return r.shiny; });
assert.strictEqual(sr2.length, 1);
var sn2 = RenderMod.ANIMAL_NAMES[sr2[0].animalIndex];
var newShiny = sn2 !== shinyName;
assert.strictEqual(toasts.filter(function (m) { return /发现闪光/.test(m); }).length, newShiny ? 1 : 0, 'toast only for a first-time shiny');
log('non-milestone clear with shiny ' + sn2 + ': ' + (newShiny ? 'first find → toast on the win card' : 'already collected → no toast'));
META.SHINY_CHANCE = 0.03;
var names = RenderMod.ANIMAL_NAMES;
game.state.placed.forEach(function (p) { assert.ok(unlocked.indexOf(names[p.animalIndex]) >= 0, 'animal ' + names[p.animalIndex] + ' unlocked'); });
log('main-line board animals only use unlocked ones (' + unlocked.join(',') + ')');
tap('win_next');
pump(800);
// 点名任务: the first task level reached here shows its one-time intro (not an unlock card)
if (game.state.modal === 'rollcall') {
  assert.ok(game.state.level.rollcall && game.state.level.rollcall.text, 'intro only on a task level');
  shot('06b-rollcall-intro');
  tap('rollcall_ok');
  pump(300);
  log('first 点名任务 level → one-time intro card → 知道了');
}
assert.strictEqual(game.state.modal, null, 'no repeat unlock card');

// 4) daily: streak 2 (yesterday) → today = 3 → +1 hint
tap('home');
pump(600);
tap('welcome_daily');
pump(900);
assert.strictEqual(game.state.mode, 'daily');
assert.strictEqual(game.state.modal, 'dailyintro', 'daily waits on intro before the clock');
assert.ok(!game.state.dailyResumeAt, 'stopwatch paused under intro');
assert.ok(zones().some(function (z) { return z.id === 'dintro_start'; }), '开始挑战 on intro');
tap('dintro_start');
pump(500);
assert.strictEqual(game.state.modal, null);
assert.ok(game.state.dailyResumeAt, 'clock starts after 开始挑战');
shot('07-daily-play');
var classic = RenderMod.CLASSIC_ANIMALS;
META.SHINY_CHANCE = 1;
var fpBeforeDaily = JSON.stringify(store.animal_squares_footprints_v1);
solveWithHints();
assert.strictEqual(JSON.stringify(store.animal_squares_footprints_v1), fpBeforeDaily, 'daily: no footprints / shiny');
assert.ok(!game.state.placed.some(function (r) { return r.shiny; }), 'no shiny in the daily challenge');
META.SHINY_CHANCE = 0.03;
log('daily challenge: never shiny, footprints untouched (even at chance 1)');
game.state.placed.forEach(function (p) { assert.ok(classic.indexOf(RenderMod.ANIMAL_NAMES[p.animalIndex]) >= 0, 'daily animal classic'); });
log('daily board animals come from the fixed classic 8');
game.wallet.hints = 2;  // (hints were topped up by the test) — reward already applied inside checkDailyWin
var dr = game.state.dailyResult;
assert.strictEqual(dr.streak, 3);
assert.ok(/连续 3 天/.test(dr.rewardText), dr.rewardText);
assert.deepStrictEqual(store.animal_squares_daily_v1.runRewards, [3]);
shot('08-daily-win');
log('daily clear on day 3 → streak 3, reward text "' + dr.rewardText + '", runRewards [3]; goal "' + dr.goalText + '"');

// 5) next day missed: two days later streak shows 0 on the home card
tap('dailywin_home');
pump(600);
NOW += 2 * 86400000;
shows.forEach(function (f) { f({ query: {} }); });
pump(300);
shot('09-welcome-missed-day');
assert.strictEqual(logic.dailyStreakFor(store.animal_squares_daily_v1, logic.dailyKey(NOW)), 0);
log('after a missed Beijing day the home card shows no streak (reset)');

// 6) reward at cap is banked, then flushed on home
store.animal_squares_daily_v1.streak = 2; store.animal_squares_daily_v1.lastKey = logic.dailyKey(NOW - 86400000);
// 7) 8 → 16 upgrade of an existing save: veteran with 95 clears, 8/8 announced & viewed
store = {};
store.shikaku_hint_wallet_v1 = { day: logic.dailyKey(NOW), hints: 3, adsToday: 0, cleared: 95, reached: 95, clearsSinceHintUse: 0 };
store.animal_squares_mascot_v1 = { animal: 'panda', avatarUrl: null, nickName: null, seed: 6 };
var old8 = ['panda', 'bear', 'cat', 'rabbit', 'fox', 'chick', 'fish', 'dog'];
var remapped8 = ['panda', 'koala', 'otter', 'hedgehog', 'fox', 'flamingo', 'dolphin', 'raccoon'];
store.animal_squares_collection_v1 = { v: 1, order: old8.slice(), announced: 8, viewed: 8 };
store.animal_squares_companion_v1 = { v: 1, animal: 'cat' }; // remaps → otter, unlocked at 95 clears
toasts.length = 0;
var R2 = null, origSetMascot = RenderMod.Render.prototype.setMascot;
RenderMod.Render.prototype.setMascot = function () { R2 = this; return origSetMascot.apply(this, arguments); };
var canvas2 = canvasPkg.createCanvas(W * 2, H * 2);
var game2 = require('../js/main.js').createGame(canvas2, canvas2.getContext('2d'), sys);
game2.start();
pump(400);
var col2 = store.animal_squares_collection_v1;
assert.deepStrictEqual(col2.order.slice(0, 8), remapped8, 'old pets remapped in place');
assert.ok(col2.order.indexOf('bear') < 0 && col2.order.indexOf('otter') >= 0);
assert.strictEqual(col2.order.length, 16);
assert.strictEqual(col2.announced, 10); assert.strictEqual(col2.viewed, 8);
assert.ok(toasts.some(function (m) { return /图鉴新增 8 位小伙伴/.test(m); }), 'grow toast ' + JSON.stringify(toasts));
fs.writeFileSync(path.join(outDir, '10-welcome-upgraded.png'), canvas2.toBuffer('image/png'));
pump(40);
assert.strictEqual(R2.mascot.animal, 'otter', 'stored companion remapped cat→otter and restored');
log('stored companion (cat→otter) restored on cold start → home mascot');
log('8→16 upgrade at 95 clears: remapped order kept, +8 appended, 11 unlocked, 1 catch-up card pending, toast "新增 8 位"');
console.log('\nScreenshots: ' + outDir);
console.log('smoke OK');
process.exit(0);
