/**
 * 留存增长模块（七日签到 + 添加到我的小程序 + We分析埋点）自动化回归测试
 * 运行：node scripts/test-growth.js
 */
var assert = require('assert');

var mem = {};
global.localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
  setItem: function (k, v) { mem[k] = String(v); },
  removeItem: function (k) { delete mem[k]; }
};

var checkin = require('../js/core/checkin.js');
var analytics = require('../js/platform/analytics.js');

// 1. 七日签到完整周期 + 同日防刷 + 防回拨时间 + 满7天新轮回
mem = {};
checkin.resetCache();
assert.strictEqual(checkin.canClaimToday('20261206'), true);
var d1 = checkin.claimToday(1, '20261206');
assert.strictEqual(d1.ok, true);
assert.strictEqual(d1.day, 1);
assert.strictEqual(d1.hints, 1);
assert.strictEqual(checkin.canClaimToday('20261206'), false, '同日不可重复领');
assert.strictEqual(checkin.claimToday(2, '20261206').ok, false);
assert.strictEqual(checkin.canClaimToday('20261205'), false, '回拨时间不可重领');

// 次日双倍领取（第2天：亲密度+3×2=6，提示+2×2=4）
assert.strictEqual(checkin.canClaimToday('20261207'), true);
var d2 = checkin.claimToday(2, '20261207');
assert.strictEqual(d2.ok, true);
assert.strictEqual(d2.day, 2);
assert.strictEqual(d2.hints, 4);
assert.strictEqual(d2.affinity, 6);

// 连续领完第 3~7 天，第 8 天自动回到第 1 天新循环
for (var k = 3; k <= 7; k++) {
  var dk = '202612' + (k + 5 < 10 ? '0' : '') + (k + 5);
  var res = checkin.claimToday(1, dk);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.day, k);
}
var d8 = checkin.claimToday(1, '20261213');
assert.strictEqual(d8.ok, true);
assert.strictEqual(d8.day, 1, '满7天次日开启新循环');

// 2. 「添加到我的小程序」一次性轻引导
assert.strictEqual(checkin.shouldShowFavGuide(0), false);
assert.strictEqual(checkin.shouldShowFavGuide(2), false);
assert.strictEqual(checkin.shouldShowFavGuide(3), true);
checkin.markFavGuideShown();
assert.strictEqual(checkin.shouldShowFavGuide(3), false, '展示一次后永久不再弹');
assert.strictEqual(checkin.shouldShowFavGuide(20), false);

// 3. We分析埋点：无 wx 静默空实现，有 wx 精准上报
assert.strictEqual(analytics.trackLevelStart('main', 4), false);
var events = [];
global.wx = {
  reportEvent: function (id, payload) { events.push({ id: id, payload: payload }); }
};
assert.strictEqual(analytics.trackLevelStart('main', 4), true);
assert.strictEqual(analytics.trackLevelClear('main', 4, 3, 42500, 1), true);
assert.strictEqual(analytics.trackAdEvent('rewarded', 'checkin_double', 'reward'), true);
assert.strictEqual(analytics.trackRetentionAction('favorite_guide_show', 3), true);
assert.strictEqual(events.length, 4);
assert.strictEqual(events[1].id, 'level_clear');
assert.strictEqual(events[1].payload.duration_sec, 43);
assert.strictEqual(events[2].payload.scene, 'checkin_double');

console.log('ALL_GROWTH_TESTS_PASSED');
