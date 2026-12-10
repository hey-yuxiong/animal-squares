/** Unit test: platform/game-club.js native 游戏圈 button lifecycle with a wx stub. Run: node scripts/test-game-club.js */
var assert = require('assert');
var passed = 0;
function t(name, fn) { fn(); passed++; console.log('  ✓ ' + name); }

function makeWx(opts) {
  opts = opts || {};
  var created = [];
  var wx = {};
  if (!opts.noApi) {
    wx.createGameClubButton = function (o) {
      if (opts.returnsUndefined) return undefined;
      var b = { opts: o, style: Object.assign({}, o.style), shown: false, destroyed: false, taps: [],
        show: function () { this.shown = true; }, hide: function () { this.shown = false; },
        destroy: function () { this.destroyed = true; this.shown = false; },
        onTap: function (f) { this.taps.push(f); }, offTap: function () {} };
      created.push(b);
      return b;
    };
  }
  return { wx: wx, created: created };
}

function makeG() {
  var toasts = [];
  var G = { state: { modal: null, transition: null, screen: 'welcome' }, hitHandlers: {}, log: function () {},
    render: { gameClubRect: null, showToast: function (m) { toasts.push(m); } } };
  return { G: G, toasts: toasts };
}

function load() {
  delete require.cache[require.resolve('../js/platform/game-club.js')];
  return require('../js/platform/game-club.js');
}

t('created only on welcome with no modal, transparent over the cream icon', function () {
  var w = makeWx(); global.wx = w.wx;
  var g = makeG(); load()(g.G);
  g.G.render.gameClubRect = { x: 280.4, y: 60.6, w: 46, h: 46 };
  g.G.state.screen = 'play';
  g.G.syncGameClubButton();
  assert.strictEqual(w.created.length, 0, 'no button off welcome');
  g.G.state.screen = 'welcome'; g.G.state.modal = 'settings';
  g.G.syncGameClubButton();
  assert.strictEqual(w.created.length, 0, 'hidden under settings');
  g.G.state.modal = null; g.G.state.transition = { kind: 'fade' };
  g.G.syncGameClubButton();
  assert.strictEqual(w.created.length, 0, 'not during fade');
  g.G.state.transition = null;
  g.G.syncGameClubButton();
  assert.strictEqual(w.created.length, 1);
  var b = w.created[0];
  assert.deepStrictEqual([b.style.left, b.style.top, b.style.width, b.style.height], [280, 61, 46, 46]);
  assert.strictEqual(b.opts.type, 'text');
  assert.strictEqual(b.opts.text, '');
  assert.strictEqual(b.opts.style.backgroundColor, 'rgba(0,0,0,0)');
  assert.ok(b.shown);
  g.G.syncGameClubButton();
  assert.strictEqual(w.created.length, 1, 'idempotent per frame');
});

t('hidden during transitions, moved on layout change, destroyed when leaving welcome', function () {
  var w = makeWx(); global.wx = w.wx;
  var g = makeG(); load()(g.G);
  g.G.render.gameClubRect = { x: 200, y: 50, w: 46, h: 46 };
  g.G.syncGameClubButton();
  var b = w.created[0];
  g.G.state.transition = { kind: 'fade' }; g.G.syncGameClubButton();
  assert.ok(!b.shown, 'hidden while fading');
  g.G.state.transition = null; g.G.syncGameClubButton();
  assert.ok(b.shown, 'shown again');
  g.G.render.gameClubRect = { x: 200, y: 70, w: 46, h: 46 }; g.G.syncGameClubButton();
  assert.strictEqual(w.created.length, 1, 'moved, not recreated');
  assert.strictEqual(b.style.top, 70);
  g.G.state.screen = 'play'; g.G.syncGameClubButton();
  assert.ok(b.destroyed, 'destroyed when leaving welcome');
  g.G.state.screen = 'welcome'; g.G.syncGameClubButton();
  assert.strictEqual(w.created.length, 2, 'fresh button on return');
  g.G.destroyGameClubBtn();
  assert.ok(w.created[1].destroyed, 'resize path destroys');
});

t('canvas tap under a live native button does nothing', function () {
  var w = makeWx(); global.wx = w.wx;
  var g = makeG(); load()(g.G);
  g.G.render.gameClubRect = { x: 0, y: 0, w: 46, h: 46 };
  g.G.syncGameClubButton();
  g.G.hitHandlers.welcome_gameclub();
  assert.strictEqual(g.toasts.length, 0);
});

t('no API → toast fallback, no create', function () {
  var w = makeWx({ noApi: true }); global.wx = w.wx;
  var g = makeG(); load()(g.G);
  g.G.render.gameClubRect = { x: 0, y: 0, w: 46, h: 46 };
  g.G.syncGameClubButton();
  assert.strictEqual(g.G.gameClubSupported(), false);
  g.G.hitHandlers.welcome_gameclub();
  assert.ok(/游戏圈/.test(g.toasts[0]));
});

t('API returns undefined → fail soft, no retry loop', function () {
  var w = makeWx({ returnsUndefined: true }); global.wx = w.wx;
  var g = makeG(); load()(g.G);
  g.G.render.gameClubRect = { x: 0, y: 0, w: 46, h: 46 };
  g.G.syncGameClubButton(); g.G.syncGameClubButton();
  assert.ok(g.G._gameClubDiag().failed);
  assert.strictEqual(w.created.length, 0);
});

t('win gameclub reward stacks hints up to 99 and shows full toast at 99', function () {
  var w = makeWx(); global.wx = w.wx;
  var saved = 0;
  var g = makeG();
  g.G.wallet = { hints: 12 };
  g.G.store = { saveWallet: function () { saved++; } };
  load()(g.G);
  g.G.hitHandlers.win_gameclub();
  assert.strictEqual(g.G.wallet.hints, 13, 'hints stack past old 10 cap');
  assert.strictEqual(saved, 1, 'wallet persisted');
  assert.ok(/获赠提示 \+1/.test(g.toasts[0]));

  // At 99 cap: no silent overflow, truthful toast
  var g2 = makeG();
  g2.G.wallet = { hints: 99 };
  g2.G.store = { saveWallet: function () { saved++; } };
  load()(g2.G);
  g2.G.hitHandlers.win_gameclub();
  assert.strictEqual(g2.G.wallet.hints, 99, 'hints stay capped at 99');
  assert.ok(/已满（99）/.test(g2.toasts[0]));
});

delete global.wx;
console.log('\n' + passed + ' tests passed');
