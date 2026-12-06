/**
 * 零后端双人接力残局 3 模式 × 5 场景全矩阵回归测试门禁
 * 运行方式：node scripts/test-relay-matrix.js
 */
'use strict';

var assert = require('assert');
var mem = {};
var lastShared = null;
var cloudSyncHistory = [];

global.wx = {
  getStorageSync: function (k) { return mem[k]; },
  setStorageSync: function (k, v) { mem[k] = v; },
  removeStorageSync: function (k) { delete mem[k]; },
  shareAppMessage: function (opt) { lastShared = opt; },
  setUserCloudStorage: function (opt) {
    cloudSyncHistory.push(opt && opt.KVDataList ? opt.KVDataList : []);
  }
};

var logic = require('../js/core/index.js');
var levels = require('../js/core/levels.js');
var relay = require('../js/scenes/meta/relay.js');
var dailyInstall = require('../js/scenes/daily.js');
var polyInstall = require('../js/scenes/poly.js');
var today = logic.dailyKey();

function makeG(uid, cleared, nick) {
  mem['animal_squares_relay_uid_v1'] = uid;
  var G = {
    state: {
      mode: 'main',
      screen: 'welcome',
      placed: [],
      history: [],
      polyTray: [],
      wallet: { cleared: cleared, hints: 2, hintBank: 0 }
    },
    wallet: { cleared: cleared, hints: 2, hintBank: 0 },
    starsRec: { s: {} },
    dailyRec: { streak: 0, best: 0, lastKey: null, history: [], runRewards: [] },
    dailyCache: { key: null },
    mascot: { nickName: nick || '玩家' },
    hitHandlers: {},
    MODAL_PREFIX: {},
    beginTransition: function (o) { if (o && o.apply) o.apply(); },
    cloneLevel: function (l) { return JSON.parse(JSON.stringify(l)); },
    clonePlacedList: function (l) { return JSON.parse(JSON.stringify(l || [])); },
    destroyUserInfoBtn: function () {},
    openModal: function (m) { G.state.modal = m; },
    render: { stopParade: function () {}, showToast: function () {}, spawnConfetti: function () {} },
    resetPlayStats: function () {},
    showWelcome: function () { G.state.screen = 'welcome'; },
    loadPuzzle: function (idx, opts) {
      var lvl = levels.makeLevelForIndex(idx);
      G.state.mode = 'main';
      G.state.puzzleIndex = idx;
      G.state.level = lvl;
      G.state.placed = [];
      G.state.melted = {};
      G.state.nextId = 1;
      G.state.solved = false;
      G.state.replay = !!(opts && opts.replay);
      G.state.screen = 'play';
    }
  };
  dailyInstall(G);
  polyInstall(G);
  relay.install(G);
  return G;
}

function getLastDailyBest() {
  if (!cloudSyncHistory.length) return null;
  var last = cloudSyncHistory[cloudSyncHistory.length - 1];
  for (var i = 0; i < last.length; i++) {
    if (last[i].key === 'daily_best') return JSON.parse(last[i].value);
  }
  return null;
}

// 1. 主线 0..119 关 100% 确定性
for (var i = 0; i < 120; i++) {
  var a = levels.makeLevelForIndex(i);
  var b = levels.makeLevelForIndex(i);
  assert.strictEqual(JSON.stringify(a.clues), JSON.stringify(b.clues), 'Main level ' + i + ' not deterministic');
}

// 2. 异形模式全闭环：A 放 1 块 -> shareRelay -> B 打开必须回填拼块（修复 polyValidate 参数反写）-> B 补完发回 -> A 还原完整 3D 异形盘
var GA_poly = makeG('sidA_poly', 3, '异形A😀🐾');
var polyLvl = logic.polySample(0);
var polyTray = logic.polyMakeTray(polyLvl);
var ps0 = polyLvl.solution[0];
GA_poly.state.mode = 'poly';
GA_poly.state.polyIndex = 0;
GA_poly.state.level = polyLvl;
GA_poly.state.placed = [{
  uid: polyTray[0].uid, shape: polyTray[0].shape, rot: ps0.rot, r: ps0.r, c: ps0.c,
  colorIndex: 3, animalIndex: 6, id: 1
}];
GA_poly.state.polyTray = polyTray.slice(1);
lastShared = null;
relay.shareRelay(GA_poly);
assert(lastShared && lastShared.query.indexOf('m=poly') >= 0, 'Poly shareRelay failed');
var polyShareQuery = lastShared.query;

var GB_poly = makeG('sidB_poly', 5, '好友B');
GB_poly.handleRelayLaunch(polyShareQuery);
assert.strictEqual(GB_poly.state.mode, 'poly', 'B should enter poly mode');
assert.strictEqual(GB_poly.state.placed.length, 1, 'B poly board MUST restore A placed piece (not blank!)');
assert.strictEqual(GB_poly.state.placed[0].animalIndex, 6, 'Poly animalIndex binding failed');
assert.strictEqual(GB_poly.state.placed[0].colorIndex, 3, 'Poly colorIndex binding failed');
assert.strictEqual(GB_poly.state.placed[0].relayOwner, 'A', 'Poly relayOwner should be A');
assert.strictEqual(GB_poly.state.polyTray.length, polyTray.length - 1, 'Poly remaining tray mismatch');

// B 拆掉 -> 重置应恢复 A 初始异形残局
GB_poly.state.placed = [];
GB_poly.state.polyTray = polyTray.slice();
GB_poly.resetRelayToInitial();
assert.strictEqual(GB_poly.state.placed.length, 1, 'Poly resetRelayToInitial failed');

// B 补完发回贺卡 -> A 点开还原完整异形棋盘
GB_poly.state.placed = polyLvl.solution.map(function (s, idx) {
  return { uid: polyTray[idx].uid, shape: s.shape, rot: s.rot, r: s.r, c: s.c, colorIndex: idx, animalIndex: idx, id: idx + 1, relayOwner: idx === 0 ? 'A' : null };
});
relay.completeRelayLevel(GB_poly);
relay.shareRelayDone(GB_poly);
var polyDoneQuery = lastShared.query;
assert(polyDoneQuery.indexOf('as=sidA_poly') >= 0, 'Poly done query missing as');

mem['animal_squares_relay_uid_v1'] = 'sidA_poly';
delete mem['animal_squares_poly_progress_v1'];
GA_poly.resetRelayDedupe();
GA_poly.handleRelayLaunch(polyDoneQuery);
assert.strictEqual(GA_poly.state.mode, 'poly');
assert.strictEqual(GA_poly.state.solved, true);
assert.strictEqual(GA_poly.state.placed.length, polyLvl.solution.length);
assert.strictEqual(GA_poly.state.polyTray.length, 0);
assert.strictEqual(GA_poly.state.relayDoneNotice.unlockedNext, true, 'Poly relay_done should unlock next poly puzzle');
assert.strictEqual(GA_poly.getPolyProgress(), 1, 'Poly progress should advance to index 1');
// 模拟 A 回首页再点异形拼块 -> 必须进入第 2 题 (index 1)，不再退回第 1 题空盘
GA_poly.hitHandlers.welcome_poly();
assert.strictEqual(GA_poly.state.mode, 'poly');
assert.strictEqual(GA_poly.state.polyIndex, 1, 'Re-entering poly from home must open next puzzle (index 1)');
// 模拟 A 再次点击当初自己发出的异形第 1 题残局卡 -> 已完成闭环，必须直接进入完成后的完整 3D 棋盘
GA_poly.resetRelayDedupe();
GA_poly.handleRelayLaunch(polyShareQuery);
assert.strictEqual(GA_poly.state.mode, 'poly');
assert.strictEqual(GA_poly.state.polyIndex, 0);
assert.strictEqual(GA_poly.state.solved, true, 'Re-opening own completed poly relay card must show solved board');
assert.strictEqual(GA_poly.state.placed.length, polyLvl.solution.length);
assert.strictEqual(GA_poly.state.polyTray.length, 0);

// 3. A 多卡交叉点击精准路由（未完成态）：A 发异形卡1 -> 切主线发闯关卡2 -> A 点异形卡1 必须切回异形残局；点闯关卡2 必须切回闯关
delete mem['animal_squares_poly_progress_v1'];
var GA_multi = makeG('sidA_multi', 2, '多卡A');
GA_multi.state.mode = 'poly';
GA_multi.state.polyIndex = 0;
GA_multi.state.level = polyLvl;
GA_multi.state.placed = [{
  uid: polyTray[0].uid, shape: polyTray[0].shape, rot: ps0.rot, r: ps0.r, c: ps0.c,
  colorIndex: 2, animalIndex: 4, id: 1
}];
relay.shareRelay(GA_multi);
var card1Poly = lastShared.query;

var mainLvl2 = levels.makeLevelForIndex(2);
GA_multi.loadPuzzle(2);
GA_multi.state.placed = [{
  r: mainLvl2.solution[0].r, c: mainLvl2.solution[0].c, w: mainLvl2.solution[0].w, h: mainLvl2.solution[0].h,
  colorIndex: 1, animalIndex: 5, id: 1
}];
relay.shareRelay(GA_multi);
var card2Main = lastShared.query;

// 当前在普通第 3 关，A 点击第 1 张异形残局卡 -> 必须切回异形第 1 题且保留拼块
GA_multi.resetRelayDedupe();
GA_multi.handleRelayLaunch(card1Poly);
assert.strictEqual(GA_multi.state.mode, 'poly', 'Clicking own poly card must switch back to poly mode');
assert.strictEqual(GA_multi.state.polyIndex, 0);
assert.strictEqual(GA_multi.state.placed.length, 1, 'Own poly card should restore placed piece');
assert.strictEqual(GA_multi.state.isRelayMode, false, 'Own card must not enter helper relay mode');

// 再点击第 2 张普通闯关卡 -> 必须切回主线第 3 关且保留拼块
GA_multi.resetRelayDedupe();
GA_multi.handleRelayLaunch(card2Main);
assert.strictEqual(GA_multi.state.mode, 'main', 'Clicking own main card must switch back to main mode');
assert.strictEqual(GA_multi.state.puzzleIndex, 2);
assert.strictEqual(GA_multi.state.placed.length, 1);

// 4. 每日挑战单一真相源：首次验收三处用时一致；二次收到不同用时贺卡绝不覆盖云端榜
cloudSyncHistory = [];
var GA_daily = makeG('sidA_daily', 5, '每日A');
GA_daily.handleRelayLaunch({
  from: 'relay_done', m: 'daily', id: today, a: '每日A', b: '好友B1',
  as: 'sidA_daily', bs: 'sidB1', ms: '62000', ac: '2', bc: '5', fix: '0'
});
var firstBest = getLastDailyBest();
assert.strictEqual(firstBest.ms, 62000, 'First cloud daily_best should be 62000');
assert.strictEqual(firstBest.relay, 1);
assert.strictEqual(GA_daily.state.dailyResult.ms, 62000);
assert.strictEqual(GA_daily.state.relayDoneNotice.totalMs, 62000);

// 再次收到另一位好友 B2 的不同用时贺卡 (99000ms) -> 绝不能覆盖云端或本地，三处严格锁死 62000ms
var prevCloudCount = cloudSyncHistory.length;
GA_daily.resetRelayDedupe();
GA_daily.handleRelayLaunch({
  from: 'relay_done', m: 'daily', id: today, a: '每日A', b: '好友B2',
  as: 'sidA_daily', bs: 'sidB2', ms: '99000', ac: '2', bc: '5', fix: '0'
});
assert.strictEqual(cloudSyncHistory.length, prevCloudCount, 'Duplicate daily relay_done must NOT overwrite cloud leaderboard');
assert.strictEqual(GA_daily.state.dailyResult.ms, 62000, 'dailyResult must stay locked at 62000');
assert.strictEqual(GA_daily.state.relayDoneNotice.totalMs, 62000, 'Notice display time must align with locked 62000');

// 5. 群聊第三方 C 只读围观 + A 主线 2 星 + 每日 3 天连胜奖励 + B 空盘续玩
var GC = makeG('sidC_spec', 0, '群友C');
GC.handleRelayLaunch({
  from: 'relay_done', m: 'main', id: '2', a: '多卡A', b: '好友B',
  as: 'sidA_multi', bs: 'sidB', ms: '45000', ac: '1', bc: '4', fix: '0'
});
assert.strictEqual(GC.state.relayDoneNotice.isSpectator, true);
assert.strictEqual(GC.wallet.cleared, 0);
assert.strictEqual(Object.keys(GC.starsRec.s).length, 0);

mem['animal_squares_relay_uid_v1'] = 'sidA_multi';
GA_multi.resetRelayDedupe();
GA_multi.handleRelayLaunch({
  from: 'relay_done', m: 'main', id: '2', a: '多卡A', b: '好友B',
  as: 'sidA_multi', bs: 'sidB', ms: '45000', ac: '1', bc: '4', fix: '0'
});
assert.strictEqual(GA_multi.wallet.cleared, 3);
assert.strictEqual(GA_multi.starsRec.s['2'], 2);

var GStreak = makeG('sidS', 10, '连胜A');
var parts = logic.dailyKeyParts(today);
var prev1 = new Date((parts.day - 1) * 86400000);
var prevKey = prev1.getUTCFullYear() + String(prev1.getUTCMonth() + 1).padStart(2, '0') + String(prev1.getUTCDate()).padStart(2, '0');
GStreak.dailyRec = { lastKey: prevKey, streak: 2, best: 2, history: [{ k: prevKey, ms: 30000, h: 0 }], runRewards: [] };
var hintsBefore = GStreak.wallet.hints;
GStreak.handleRelayLaunch({
  from: 'relay_done', m: 'daily', id: today, a: '连胜A', b: '好友B',
  as: 'sidS', bs: 'sidB', ms: '55000', ac: '2', bc: '4', fix: '0'
});
assert(GStreak.wallet.hints > hintsBefore && GStreak.state.relayDoneNotice.streakRewardText, '3-day streak reward should be granted');

// 6. 终审收尾回归：B 拆块->撤销->再拆不虚高 fix；relay_onboard 期间 resumeRelayClock 不提前跑表；异形 50 题二周目不误报解锁
var GB_fix = makeG('sidB_fix', 5, '纠错B');
var lvlFix = levels.makeLevelForIndex(1);
var encFix = relay.encodeRelayPlaced([{ r: lvlFix.solution[0].r, c: lvlFix.solution[0].c, w: lvlFix.solution[0].w, h: lvlFix.solution[0].h, animalIndex: 2, colorIndex: 1 }]);
GB_fix.handleRelayLaunch({ from: 'relay', v: '2', m: 'main', id: '1', a: '玩家A', s: 'sidA_fix', t: '5000', p: encFix });
// 模拟拆了又撤、撤了又拆触发 3 次 onRemovePlacedInRelay
GB_fix.onRemovePlacedInRelay(GB_fix.state.placed[0]);
GB_fix.onRemovePlacedInRelay(GB_fix.state.placed[0]);
GB_fix.onRemovePlacedInRelay(GB_fix.state.placed[0]);
// 最终全由 B 重新铺满（A 初始只有 1 块，真实纠错数必须为 1，而不是 3）
GB_fix.state.placed = lvlFix.solution.map(function (r, idx) {
  return { r: r.r, c: r.c, w: r.w, h: r.h, colorIndex: idx, animalIndex: idx, id: idx + 1, relayOwner: null };
});
relay.completeRelayLevel(GB_fix);
assert.strictEqual(GB_fix.state.relayWinResult.fix, 1, 'Actual fix count must be 1, not inflated to 3');

// relay_onboard 期间调用 resumeRelayClock，startedAt 必须保持 0
var GB_new = makeG('sidB_new', 0, '新手B');
GB_new.handleRelayLaunch({ from: 'relay', v: '2', m: 'daily', id: today, a: '玩家A', s: 'sidA_new', t: '8000', p: '' });
assert.strictEqual(GB_new.state.modal, 'relay_onboard');
assert.strictEqual(GB_new.state.relayInfo.startedAt, 0);
GB_new.resumeRelayClock();
assert.strictEqual(GB_new.state.relayInfo.startedAt, 0, 'resumeRelayClock must not start clock while relay_onboard is open');

// 异形 50 题全通二周目：收到第 1 题贺卡不误报解锁下一题
var GA_poly2 = makeG('sidA_poly2', 10, '二周目A');
mem['animal_squares_poly_progress_v1'] = { cleared: logic.polySampleCount(), updatedAt: Date.now() };
GA_poly2.handleRelayLaunch({
  from: 'relay_done', m: 'poly', id: '0', a: '二周目A', b: '好友B',
  as: 'sidA_poly2', bs: 'sidB_p2', ms: '25000', ac: '1', bc: '2', fix: '0'
});
assert.strictEqual(GA_poly2.state.relayDoneNotice.unlockedNext, false, 'Second-lap poly clear must NOT claim unlockedNext');

console.log('ALL_RELAY_MATRIX_TESTS_PASSED');
