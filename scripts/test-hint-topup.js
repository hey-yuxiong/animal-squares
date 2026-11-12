/** 提示补给两阶段 + 服务器日历日防改日期刷领。
 *  Run: node scripts/test-hint-topup.js */
var assert = require('assert');
var path = require('path');
var passed = 0;
function t(name, fn) { fn(); passed++; console.log('  ✓ ' + name); }

var DAY = 86400000;
var realNow = Date.now;
var nowMs = Date.UTC(2026, 10, 2, 2, 0, 0); // 2026-11-02 10:00 北京
Date.now = function () { return nowMs; };

/** Fake HTTPS Date sync: wx.request returns header.Date = serverMs (or fails). */
var syncServerMs = null; // null → request fail; number → success
var syncFailAll = false;

function makeWx(adMode) {
  var store = {};
  var ad = null;
  var wx = {
    getStorageSync: function (k) { return store.hasOwnProperty(k) ? store[k] : ''; },
    setStorageSync: function (k, v) { store[k] = JSON.parse(JSON.stringify(v)); },
    request: function (opts) {
      setTimeout(function () {
        if (syncFailAll || syncServerMs == null) {
          if (opts.fail) opts.fail({ errMsg: 'fail' });
          return;
        }
        if (opts.success) {
          opts.success({
            statusCode: 200,
            header: { Date: new Date(syncServerMs).toUTCString() },
            data: ''
          });
        }
      }, 0);
    }
  };
  if (adMode) {
    wx.createRewardedVideoAd = function () {
      ad = { mode: adMode.mode || 'ok', shows: 0, closeCb: null, errCb: null,
        onLoad: function () {}, onError: function (f) { this.errCb = f; },
        onClose: function (f) { this.closeCb = f; },
        show: function () {
          var self = this; self.shows++;
          if (self.mode === 'fail') return Promise.reject({ errCode: 1004, errMsg: 'no fill' });
          return Promise.resolve().then(function () {
            setTimeout(function () { self.closeCb({ isEnded: self.mode === 'ok' }); }, 0);
          });
        },
        load: function () { return this.mode === 'fail' ? Promise.reject({ errCode: 1004 }) : Promise.resolve(); } };
      return ad;
    };
  }
  return { wx: wx, store: store, ad: function () { return ad; } };
}

function clearJsCache() {
  Object.keys(require.cache).forEach(function (k) {
    if (k.indexOf(path.join(__dirname, '..', 'js')) === 0) delete require.cache[k];
  });
}

function fresh(adUnit, adMode, preStore, opts) {
  opts = opts || {};
  var w = makeWx(adMode);
  if (preStore) for (var k in preStore) w.store[k] = preStore[k];
  global.wx = w.wx;
  clearJsCache();
  var serverTime = require('../js/platform/server-time.js');
  serverTime._resetForTests();
  // Default: sync succeeds at current nowMs (trusted server = local test clock).
  if (opts.syncServerMs !== undefined) syncServerMs = opts.syncServerMs;
  else if (syncServerMs == null && !opts.leaveSync) syncServerMs = nowMs;
  if (opts.syncFailAll) syncFailAll = true;
  else if (!opts.leaveSyncFail) syncFailAll = false;

  if (opts.preState) {
    // Write persisted server-time before install/load.
    w.store.animal_squares_server_time_v1 = opts.preState;
  }

  serverTime.install();
  var ads = require('../js/platform/ads.js');
  ads.CONFIG.REWARDED_AD_UNIT_ID = adUnit || '';
  ads.CONFIG.ENABLE_INTERSTITIAL = false;
  ads.init({});
  var toasts = [];
  var wallet = { hints: 0, cleared: 10 };
  var G = { state: { modal: 'hint', drag: null }, wallet: wallet, hitHandlers: {},
    openModal: function (m) { G.state.modal = m; }, closeModal: function () { G.state.modal = null; },
    render: { showToast: function (m) { toasts.push(m); } } };
  require('../js/scenes/hints.js')(G);
  return { G: G, wallet: wallet, toasts: toasts, wx: w, ads: ads, serverTime: serverTime };
}

function tap(g, id) { g.G.hitHandlers[id](); }
function ui(g) { return g.G.rewardUi(); }

/** Wait until serverTime has finished its in-flight sync (or timeout). */
function waitSync(g, cb) {
  // install() already kicked sync; call sync again to queue behind it.
  g.serverTime.sync(function () { setTimeout(cb, 0); });
}

var tests = [];
function at(name, fn) { tests.push({ name: name, fn: fn }); }

at('阶段一：空提示时可「今日免费领取」，领后 +1 并持久化', function (done) {
  var g = fresh('');
  waitSync(g, function () {
    var u = ui(g);
    assert.strictEqual(u.kind, 'free'); assert.strictEqual(u.enabled, true);
    assert.strictEqual(u.label, '今日免费领取'); assert.strictEqual(u.id, 'hint_free'); assert.ok(!u.icon);
    tap(g, 'hint_free');
    assert.strictEqual(g.wallet.hints, 1);
    assert.strictEqual(g.toasts.pop(), '已领取 1 次提示');
    var rec = g.wx.store.animal_squares_hint_topup_v1;
    assert.deepStrictEqual(rec, { v: 1, day: '20261102', free: 1 });
    var st = g.wx.store.animal_squares_server_time_v1;
    assert.strictEqual(st.lastClaimServerDay, '20261102');
    assert.strictEqual(st.provisional, false);
    done();
  });
});

at('阶段一：同一天只能领 1 次，领后显示「今日已领取，明天再来」且无视频', function (done) {
  var g = fresh('');
  waitSync(g, function () {
    tap(g, 'hint_free');
    g.wallet.hints = 0;
    var u = ui(g);
    assert.strictEqual(u.kind, 'claimed'); assert.strictEqual(u.enabled, false);
    assert.strictEqual(u.label, '今日已领取，明天再来'); assert.ok(!u.icon);
    tap(g, 'hint_free'); tap(g, 'hint_watch');
    assert.strictEqual(g.wallet.hints, 0);
    var g2 = fresh('', null, g.wx.store);
    waitSync(g2, function () {
      g2.wallet.hints = 0;
      assert.strictEqual(ui(g2).kind, 'claimed');
      done();
    });
  });
});

at('阶段一：服务器跨天（同步到新北京日）后可再领', function (done) {
  var g = fresh('');
  waitSync(g, function () {
    tap(g, 'hint_free'); g.wallet.hints = 0;
    assert.strictEqual(ui(g).kind, 'claimed');
    // Local jump alone must NOT unlock — covered in a dedicated test.
    // Successful sync to next Beijing day unlocks once.
    nowMs = Date.UTC(2026, 10, 2, 16, 0, 1); // 11-03 00:00:01 北京
    syncServerMs = nowMs;
    g.serverTime.sync(function (err) {
      assert.ok(!err);
      assert.strictEqual(g.serverTime.todayKey(), '20261103');
      assert.strictEqual(ui(g).kind, 'free');
      tap(g, 'hint_free');
      assert.strictEqual(g.wallet.hints, 1);
      assert.strictEqual(g.wx.store.animal_squares_hint_topup_v1.day, '20261103');
      nowMs = Date.UTC(2026, 10, 2, 2, 0, 0);
      syncServerMs = nowMs;
      done();
    });
  });
});

at('防刷：本地日期跳到明天但未同步 → 不重新发放', function (done) {
  var g = fresh('');
  waitSync(g, function () {
    tap(g, 'hint_free');
    g.wallet.hints = 0;
    g.toasts.length = 0;
    assert.strictEqual(ui(g).kind, 'claimed');
    var saved = nowMs;
    nowMs = saved + DAY; // phone date → tomorrow, no new sync
    // todayKey stays on last synced Beijing day
    assert.strictEqual(g.serverTime.todayKey(), '20261102');
    assert.strictEqual(ui(g).kind, 'claimed');
    tap(g, 'hint_free');
    assert.strictEqual(g.wallet.hints, 0);
    // May toast 今日已领取 or sync message — must not grant
    assert.ok(g.toasts.indexOf('已领取 1 次提示') < 0);
    nowMs = saved;
    done();
  });
});

at('防刷：同步到新服务器日后可领一次', function (done) {
  var g = fresh('');
  waitSync(g, function () {
    tap(g, 'hint_free'); g.wallet.hints = 0; g.toasts.length = 0;
    nowMs = Date.UTC(2026, 10, 3, 2, 0, 0); // local also moved
    syncServerMs = nowMs;
    g.serverTime.sync(function (err) {
      assert.ok(!err);
      assert.strictEqual(g.serverTime.todayKey(), '20261103');
      assert.strictEqual(ui(g).kind, 'free');
      tap(g, 'hint_free');
      assert.strictEqual(g.wallet.hints, 1);
      assert.strictEqual(g.wx.store.animal_squares_hint_topup_v1.free, 1);
      assert.strictEqual(g.wx.store.animal_squares_server_time_v1.lastClaimServerDay, '20261103');
      nowMs = Date.UTC(2026, 10, 2, 2, 0, 0);
      syncServerMs = nowMs;
      done();
    });
  });
});

at('防刷：本地时钟回拨不重置领取额度', function (done) {
  var g = fresh('');
  waitSync(g, function () {
    tap(g, 'hint_free');
    g.wallet.hints = 0;
    g.toasts.length = 0;
    var saved = nowMs;
    nowMs = saved - DAY; // clock back one day
    // dayForGrant floors to lastClaimServerDay → still claimed
    assert.strictEqual(ui(g).kind, 'claimed');
    tap(g, 'hint_free');
    assert.strictEqual(g.wallet.hints, 0);
    assert.ok(g.toasts.indexOf('已领取 1 次提示') < 0);
    nowMs = saved;
    done();
  });
});

at('上限：满 5 次显示「提示已满」，不领取、不消耗当天额度；4 次领后到 5 不超', function (done) {
  var g = fresh('');
  waitSync(g, function () {
    g.wallet.hints = 5;
    var u = ui(g);
    assert.strictEqual(u.kind, 'full'); assert.strictEqual(u.enabled, false); assert.strictEqual(u.label, '提示已满 5 次');
    tap(g, 'hint_free');
    assert.strictEqual(g.wallet.hints, 5);
    assert.ok(!g.wx.store.animal_squares_hint_topup_v1, 'quota untouched');
    g.wallet.hints = 4; tap(g, 'hint_free');
    assert.strictEqual(g.wallet.hints, 5);
    done();
  });
});

at('不与分享挂钩：hints 模块没有任何 share 奖励入口', function (done) {
  var src = require('fs').readFileSync(path.join(__dirname, '..', 'js', 'scenes', 'hints.js'), 'utf8');
  assert.ok(!/share/i.test(src));
  var g = fresh('');
  waitSync(g, function () {
    assert.ok(!Object.keys(g.G.hitHandlers).some(function (k) { return /share/.test(k); }));
    done();
  });
});

at('阶段二：每天第 1 次免费（不播广告），之后「看视频领 1 次提示」，看完 +1、可反复', function (done) {
  var g = fresh('adunit-test', { mode: 'ok' });
  waitSync(g, function () {
    assert.strictEqual(ui(g).kind, 'free');
    tap(g, 'hint_free');
    assert.strictEqual(g.wallet.hints, 1);
    assert.strictEqual(g.wx.ad().shows, 0, 'free claim never plays an ad');
    g.wallet.hints = 0;
    var u = ui(g);
    assert.strictEqual(u.kind, 'video'); assert.strictEqual(u.enabled, true);
    assert.strictEqual(u.label, '看视频领 1 次提示'); assert.strictEqual(u.icon, 'play'); assert.strictEqual(u.id, 'hint_watch');
    tap(g, 'hint_watch');
    setTimeout(function () {
      assert.strictEqual(g.wallet.hints, 1);
      assert.strictEqual(g.toasts.pop(), '获得 1 次提示');
      var n = 0;
      (function again() {
        if (n === 12) {
          assert.strictEqual(g.wallet.hints, 5, 'never above cap');
          assert.strictEqual(ui(g).kind, 'full');
          return done();
        }
        if (g.wallet.hints >= 5) g.wallet.hints = 4;
        n++;
        assert.strictEqual(ui(g).enabled, true, 'still offered #' + n);
        tap(g, 'hint_watch');
        setTimeout(again, 5);
      })();
    }, 10);
  });
});

at('阶段二：提前关闭视频不发奖励、不弹提示', function (done) {
  var g = fresh('adunit-test', { mode: 'early' });
  waitSync(g, function () {
    tap(g, 'hint_free'); g.wallet.hints = 0; g.toasts.length = 0;
    tap(g, 'hint_watch');
    assert.strictEqual(g.ads.isBusy(), true, 'ad in progress → play clock / 限时 paused (level.js gates on ads.isBusy)');
    setTimeout(function () {
      assert.strictEqual(g.wallet.hints, 0);
      assert.deepStrictEqual(g.toasts, []);
      assert.strictEqual(g.ads.isBusy(), false);
      done();
    }, 20);
  });
});

at('阶段二：广告拉取失败 → 轻提示、不发奖励、按钮短暂置灰', function (done) {
  var g = fresh('adunit-test', { mode: 'fail' });
  waitSync(g, function () {
    tap(g, 'hint_free'); g.wallet.hints = 0; g.toasts.length = 0;
    tap(g, 'hint_watch');
    setTimeout(function () {
      assert.strictEqual(g.wallet.hints, 0);
      assert.deepStrictEqual(g.toasts, ['视频暂时没准备好，稍后再试']);
      assert.strictEqual(g.ads.isBusy(), false);
      var u = ui(g);
      assert.strictEqual(u.enabled, false); assert.strictEqual(u.label, '视频准备中，稍后再试');
      done();
    }, 20);
  });
});

at('阶段二但旧版微信无 createRewardedVideoAd → 退回「今日已领取」，不出坏按钮', function (done) {
  var g = fresh('adunit-test', null);
  waitSync(g, function () {
    tap(g, 'hint_free'); g.wallet.hints = 0;
    var u = ui(g);
    assert.strictEqual(u.kind, 'claimed'); assert.strictEqual(u.enabled, false);
    done();
  });
});

(function run(i) {
  if (i >= tests.length) {
    Date.now = realNow;
    console.log('test-hint-topup: ' + passed + ' passed');
    process.exit(0);
  }
  var tc = tests[i];
  // reset clock baseline between tests
  nowMs = Date.UTC(2026, 10, 2, 2, 0, 0);
  syncServerMs = nowMs;
  syncFailAll = false;
  var timer = setTimeout(function () { console.error('TIMEOUT ' + tc.name); process.exit(1); }, 5000);
  try {
    tc.fn(function () { clearTimeout(timer); passed++; console.log('  ✓ ' + tc.name); run(i + 1); });
  } catch (e) { console.error('✗ ' + tc.name); console.error(e); process.exit(1); }
})(0);
process.on('uncaughtException', function (e) { console.error(e); process.exit(1); });
