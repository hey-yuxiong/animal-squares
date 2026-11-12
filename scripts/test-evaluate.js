/**
 * Unit test: platform/evaluate.js WeChat recommendation component integration & lifecycle.
 * Run: node scripts/test-evaluate.js
 */
var assert = require('assert');
var passed = 0;
function t(name, fn) { fn(); passed++; console.log('  ✓ ' + name); }

function makeWxStub(options) {
  options = options || {};
  var storage = {};
  var pageManagerInstances = [];
  var toasts = [];

  var wx = {
    getStorageSync: function (k) { return storage[k]; },
    setStorageSync: function (k, v) { storage[k] = v; },
    getSystemInfoSync: function () { return { platform: options.platform || 'ios' }; },
    showToast: function (o) { toasts.push(o); }
  };

  if (!options.noApi) {
    wx.createPageManager = function () {
      var pm = {
        loadedWith: null,
        shownWith: null,
        handlers: {},
        load: function (opts) { this.loadedWith = opts; },
        show: function (opts) { this.shownWith = opts; if (this.handlers['show']) this.handlers['show'](); },
        on: function (event, cb) { this.handlers[event] = cb; },
        triggerDestroy: function (res) { if (this.handlers['destroy']) this.handlers['destroy'](res); },
        triggerError: function (err) { if (this.handlers['error']) this.handlers['error'](err); }
      };
      pageManagerInstances.push(pm);
      return pm;
    };
  }

  return { wx: wx, storage: storage, instances: pageManagerInstances, toasts: toasts };
}

function loadEvaluate() {
  delete require.cache[require.resolve('../js/platform/evaluate.js')];
  return require('../js/platform/evaluate.js');
}

// Test 1: unsupported environment (e.g. Node / Browser without wx)
t('degrades safely when wx.createPageManager is not present', function () {
  global.wx = undefined;
  var evaluate = loadEvaluate();
  assert.strictEqual(evaluate.isSupported(), false);
  assert.strictEqual(evaluate.showRecommend(), false);
  assert.strictEqual(evaluate.maybePromptMilestone(10), false);
  assert.strictEqual(evaluate.openManualRecommend(), false);
});

// Test 1b: devtools simulator protection (prevents Unexpected end of JSON input)
t('disables PageManager on devtools simulator to prevent JSON.parse crash', function () {
  var env = makeWxStub({ platform: 'devtools' });
  global.wx = env.wx;
  var evaluate = loadEvaluate();
  assert.strictEqual(evaluate.isSupported(), false);
  assert.strictEqual(evaluate.maybePromptMilestone(10), false);
  evaluate.openManualRecommend();
  assert.strictEqual(env.toasts.length, 1);
  assert.strictEqual(env.toasts[0].title, '开发者工具不支持推荐组件，请在真机预览');
});

// Test 2: manual click fallback to toast when createPageManager is absent but wx.showToast exists
t('manual click shows toast fallback when createPageManager is missing', function () {
  var env = makeWxStub({ noApi: true });
  global.wx = env.wx;
  var evaluate = loadEvaluate();
  assert.strictEqual(evaluate.isSupported(), false);
  evaluate.openManualRecommend();
  assert.strictEqual(env.toasts.length, 1);
  assert.strictEqual(env.toasts[0].title, '点右上角···推荐给好友');
});

// Test 3: supported environment initialization and openlink preloading
t('creates PageManager and preloads the official openlink', function () {
  var env = makeWxStub();
  global.wx = env.wx;
  var evaluate = loadEvaluate();
  assert.strictEqual(evaluate.isSupported(), true);
  var pm = evaluate.init();
  assert.ok(pm, 'PageManager instance created');
  assert.strictEqual(env.instances.length, 1);
  assert.strictEqual(pm.loadedWith.openlink, evaluate.RECOMMEND_OPENLINK);
});

// Test 4: milestone frequency capping and storage
t('maybePromptMilestone only prompts when cleared >= 10, exactly once in lifetime', function (done) {
  var env = makeWxStub();
  global.wx = env.wx;
  var evaluate = loadEvaluate();

  // Level < 10: no prompt
  assert.strictEqual(evaluate.maybePromptMilestone(5), false);
  assert.strictEqual(env.storage[evaluate.STORAGE_KEY_PROMPTED], undefined);

  // Level >= 10: prompts and marks storage
  assert.strictEqual(evaluate.maybePromptMilestone(10), true);
  assert.strictEqual(env.storage[evaluate.STORAGE_KEY_PROMPTED], true);

  // Subsequent milestones (e.g. 20, 30): capped, does not prompt again
  assert.strictEqual(evaluate.maybePromptMilestone(20), false);
  assert.strictEqual(evaluate.maybePromptMilestone(30), false);
});

// Test 5: destroy event captures isRecommended into storage
t('records isRecommended status when user recommends the game', function () {
  var env = makeWxStub();
  global.wx = env.wx;
  var evaluate = loadEvaluate();
  var pm = evaluate.init();

  pm.triggerDestroy({ isRecommended: true });
  assert.strictEqual(env.storage[evaluate.STORAGE_KEY_RECOMMENDED], true);
});

// Test 6: installer wraps hitHandlers.finale_continue and settings_recommend
t('installer integrates with G context and wraps finale_continue', function () {
  var env = makeWxStub();
  global.wx = env.wx;
  var evaluate = loadEvaluate();

  var finaleContinued = false;
  var G = {
    hitHandlers: {
      finale_continue: function () {
        finaleContinued = true;
      }
    },
    wallet: {
      cleared: 10
    }
  };

  evaluate(G);
  assert.ok(G.evaluate, 'G.evaluate attached');
  assert.strictEqual(typeof G.hitHandlers.settings_recommend, 'function');

  // Trigger finale_continue
  G.hitHandlers.finale_continue();
  assert.strictEqual(finaleContinued, true, 'original finale_continue executed');
  assert.strictEqual(env.storage[evaluate.STORAGE_KEY_PROMPTED], true, 'milestone prompted on finale continue');

  // Trigger settings_recommend
  G.hitHandlers.settings_recommend();
  assert.strictEqual(env.instances.length > 0, true, 'PageManager created');
  assert.strictEqual(env.instances[0].shownWith.openlink, evaluate.RECOMMEND_OPENLINK, 'PageManager.show called');
});

console.log('\nAll evaluate tests passed successfully (' + passed + ' tests)!');
