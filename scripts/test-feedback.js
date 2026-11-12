/** Unit test: platform/feedback.js native 意见反馈 button lifecycle with a wx stub. Run: node scripts/test-feedback.js */
var assert = require('assert');
var passed = 0;
function t(name, fn) { fn(); passed++; console.log('  ✓ ' + name); }

function makeWx(opts) {
  opts = opts || {};
  var created = [];
  var wx = {};
  if (!opts.noApi) {
    wx.createFeedbackButton = function (o) {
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
    render: { feedbackRect: null, showToast: function (m) { toasts.push(m); } } };
  return { G: G, toasts: toasts };
}

function load() {
  delete require.cache[require.resolve('../js/platform/feedback.js')];
  return require('../js/platform/feedback.js');
}

t('supported: created only while settings is fully open, exactly over the row, transparent', function () {
  var w = makeWx(); global.wx = w.wx;
  var g = makeG(); load()(g.G);
  g.G.syncFeedbackButton();
  assert.strictEqual(w.created.length, 0, 'no button outside settings');
  g.G.state.modal = 'settings'; g.G.state.transition = { kind: 'sheet' };
  g.G.render.feedbackRect = { x: 40.4, y: 400.6, w: 300, h: 48 };
  g.G.syncFeedbackButton();
  assert.strictEqual(w.created.length, 0, 'not during the sheet slide');
  g.G.state.transition = null;
  g.G.syncFeedbackButton();
  assert.strictEqual(w.created.length, 1);
  var b = w.created[0];
  assert.deepStrictEqual([b.style.left, b.style.top, b.style.width, b.style.height], [40, 401, 300, 48]);
  assert.strictEqual(b.opts.type, 'text');
  assert.strictEqual(b.opts.text, '');
  assert.strictEqual(b.opts.style.backgroundColor, 'rgba(0,0,0,0)');
  assert.ok(b.shown);
  g.G.syncFeedbackButton();
  assert.strictEqual(w.created.length, 1, 'idempotent per frame');
});

t('hidden during transitions, moved on layout change, destroyed on close', function () {
  var w = makeWx(); global.wx = w.wx;
  var g = makeG(); load()(g.G);
  g.G.state.modal = 'settings';
  g.G.render.feedbackRect = { x: 20, y: 300, w: 280, h: 48 };
  g.G.syncFeedbackButton();
  var b = w.created[0];
  g.G.state.transition = { kind: 'sheet' }; g.G.syncFeedbackButton();
  assert.ok(!b.shown, 'hidden while closing sheet animates');
  g.G.state.transition = null; g.G.syncFeedbackButton();
  assert.ok(b.shown, 'shown again');
  g.G.render.feedbackRect = { x: 20, y: 330, w: 280, h: 48 }; g.G.syncFeedbackButton();
  assert.strictEqual(w.created.length, 1, 'moved, not recreated');
  assert.strictEqual(b.style.top, 330);
  g.G.state.modal = null; g.G.syncFeedbackButton();
  assert.ok(b.destroyed, 'destroyed when settings closes');
  g.G.state.modal = 'hint'; g.G.syncFeedbackButton();
  assert.strictEqual(w.created.length, 1, 'never on another modal');
  g.G.state.modal = 'settings'; g.G.syncFeedbackButton();
  assert.strictEqual(w.created.length, 2, 'fresh button on reopen');
  g.G.destroyFeedbackBtn();
  assert.ok(w.created[1].destroyed, 'resize path destroys');
});

t('canvas tap under a live native button does nothing (native layer handles it)', function () {
  var w = makeWx(); global.wx = w.wx;
  var g = makeG(); load()(g.G);
  g.G.state.modal = 'settings'; g.G.render.feedbackRect = { x: 0, y: 0, w: 100, h: 48 };
  g.G.syncFeedbackButton();
  g.G.hitHandlers.settings_feedback();
  assert.strictEqual(g.toasts.length, 0);
});

t('old base library (no API) → no native button, canvas row toasts the capsule-menu path', function () {
  var w = makeWx({ noApi: true }); global.wx = w.wx;
  var g = makeG(); load()(g.G);
  g.G.state.modal = 'settings'; g.G.render.feedbackRect = { x: 0, y: 0, w: 100, h: 48 };
  g.G.syncFeedbackButton();
  assert.strictEqual(g.G.feedbackSupported(), false);
  g.G.hitHandlers.settings_feedback();
  assert.ok(/反馈与投诉/.test(g.toasts[0]));
});

t('API returns undefined (< 2.1.2) → falls back to toast, no retry loop', function () {
  var w = makeWx({ returnsUndefined: true }); global.wx = w.wx;
  var g = makeG(); load()(g.G);
  g.G.state.modal = 'settings'; g.G.render.feedbackRect = { x: 0, y: 0, w: 100, h: 48 };
  g.G.syncFeedbackButton(); g.G.syncFeedbackButton();
  assert.ok(g.G._feedbackDiag().failed);
  g.G.hitHandlers.settings_feedback();
  assert.strictEqual(g.toasts.length, 1);
});

delete global.wx;
console.log('\n' + passed + ' tests passed');
