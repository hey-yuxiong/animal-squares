/**
 * Automated tests for Animal Park & Settlement Boost/Gacha features
 */

var assert = require('assert');

var passed = 0;
function t(name, fn) {
  try {
    fn();
    console.log('  ✓ ' + name);
    passed++;
  } catch (err) {
    console.error('  ✗ ' + name);
    console.error(err);
    process.exit(1);
  }
}

function makeWxMock() {
  var storage = {};
  var toasts = [];
  return {
    storage: storage,
    toasts: toasts,
    wx: {
      getStorageSync: function (k) { return storage[k]; },
      setStorageSync: function (k, v) { storage[k] = v; },
      showToast: function (o) { toasts.push(o); }
    }
  };
}

var boost = require('../js/scenes/boost.js');
var metaExt = require('../js/scenes/meta-extension.js');

// Test 1: Settlement Animal Progress Calculation & Anti-Reset
t('boost.getNextAnimalProgress accurately calculates remaining clears and next animal', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  // Cleared 0, bonus 0: next is 3rd animal (threshold 10)
  var p0 = boost.getNextAnimalProgress(0);
  assert.strictEqual(p0.isMax, false);
  assert.strictEqual(p0.current, 0);
  assert.strictEqual(p0.total, 10);
  assert.strictEqual(p0.canBoost, true);

  // Cleared 6, bonus 0: current is 6/10 (koala)
  var p6 = boost.getNextAnimalProgress(6);
  assert.strictEqual(p6.current, 6);
  assert.strictEqual(p6.animalKey, 'koala');

  // Add boost +2: cleared 6, bonus 2 => MUST be 8/10 (koala), NOT 0/10!
  boost.addBoostedBonus(2);
  var p6Boost2 = boost.getNextAnimalProgress(6);
  assert.strictEqual(p6Boost2.current, 8, '6/10 + 2 must become 8/10');
  assert.strictEqual(p6Boost2.animalKey, 'koala', 'still koala until 10 clears');

  // Add boost +2 more (total 4 bonus): cleared 6 + 4 = 10 => unlocks koala and legitimately advances to penguin 0/10
  boost.addBoostedBonus(2);
  var p6Boost4 = boost.getNextAnimalProgress(6);
  assert.strictEqual(p6Boost4.current, 0, '10 clears unlocks koala, next starts at 0');
  assert.strictEqual(p6Boost4.animalKey, 'penguin', 'advances to next animal');

  // Cleared 140: all 16 animals unlocked
  var pMax = boost.getNextAnimalProgress(140);
  assert.strictEqual(pMax.isMax, true);
});

// Test 3: Lucky Chest Adaptive Rewards & Anti-Abuse
t('boost.openLuckyChest rolls high-value perks and applies them instantly', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var G = {
    wallet: { hints: 1, cleared: 5 }
  };

  var res = boost.openLuckyChest(G, G.wallet, 5);
  assert.ok(res.reward, 'received reward');
  assert.ok(res.reward.name, 'reward has display name');
  assert.ok(res.reward.desc, 'reward has description');

  // Verify adaptive rewards: early stage boosts collection
  var earlyRewards = boost.getAdaptiveChestRewards(5, 1);
  var boostItem = earlyRewards.find(function (r) { return r.id === 'boost_2'; });
  assert.strictEqual(boostItem.weight, 50, 'early stage gives 50% boost weight');

  // Verify hints cap strictly clamped to 5
  boost.addHintsToWallet(10, G, G.wallet);
  assert.strictEqual(G.wallet.hints, 5, 'hints strictly capped at 5');

  // Verify hints pool becomes 0% when hints are full
  var fullRewards = boost.getAdaptiveChestRewards(5, 5);
  var hint2Item = fullRewards.find(function (r) { return r.id === 'hints_2'; });
  var hint1Item = fullRewards.find(function (r) { return r.id === 'hints_1'; });
  assert.strictEqual(hint2Item.weight, 0, 'hints_2 is 0% when full');
  assert.strictEqual(hint1Item.weight, 0, 'hints_1 is 0% when full');

  // Verify single-clear claim lock
  assert.strictEqual(boost.isChestClaimedForClear(5), true, 'level 5 chest is claimed');
});

// Test 4: Meta extension installer & hit handlers
t('metaExtension installer wraps Render methods and hooks boost/gacha hit handlers', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var G = {
    wallet: { cleared: 7 },
    hitHandlers: {}
  };

  metaExt.install(G);
  assert.strictEqual(typeof G.hitHandlers.win_boost_progress, 'function');
  assert.strictEqual(typeof G.hitHandlers.win_gacha_hat, 'function');

  // Test trigger win_boost_progress: accelerates collection without skipping levels and shows modal
  G.hitHandlers.win_boost_progress();
  assert.strictEqual(G.wallet.cleared, 7, 'wallet.cleared stays 7 (no puzzle level is skipped)');
  assert.strictEqual(boost.getBoostedBonus(), 2, 'boost bonus incremented by +2');
  var boostModal = boost.getActiveChestReward();
  assert.ok(boostModal, 'boost reward modal activated');
  assert.ok(boostModal.name.includes('伙伴亲密度'), 'boost modal shows boost name');
  G.hitHandlers.chest_modal_confirm();
  assert.strictEqual(boost.getActiveChestReward(), null, 'boost modal cleanly dismissed');

  // Test trigger win_gacha_hat: opens chest and activates native celebration modal
  assert.strictEqual(boost.isChestClaimedForClear(7), false);
  G.hitHandlers.win_gacha_hat();
  var activeModal = boost.getActiveChestReward();
  assert.ok(activeModal, 'reward modal activated');
  assert.strictEqual(boost.isChestClaimedForClear(7), true, 'marked as claimed');

  // Test modal dismiss
  assert.strictEqual(typeof G.hitHandlers.chest_modal_confirm, 'function');
  G.hitHandlers.chest_modal_confirm();
  assert.strictEqual(boost.getActiveChestReward(), null, 'reward modal cleanly dismissed');

  // Test repeated click on same level clear: blocked by single-clear lock
  G.hitHandlers.win_gacha_hat();
  assert.strictEqual(boost.getActiveChestReward(), null, 'repeat click does not reopen modal');

  // Test 5: Verify immediate companion unlock popup when boost reaches 10
  var col = { order: ['fox', 'panda', 'koala', 'penguin'], announced: 2, viewed: 2 };
  var mockNextCalled = false;
  var state = { screen: 'win', modal: null, unlockName: null };
  var gameInst = {
    wallet: { cleared: 8 },
    state: state,
    collection: col,
    openModal: function (m) { state.modal = m; },
    closeModal: function () { state.modal = null; },
    hitHandlers: {
      win_next: function () { mockNextCalled = true; }
    }
  };

  metaExt.install(gameInst);
  // Cleared 8 + bonus 0 = 8.
  // Now user clicks win_boost_progress: bonus +2 => total 10 => unlocks koala!
  gameInst.hitHandlers.win_boost_progress();
  assert.strictEqual(boost.getActiveChestReward() !== null, true, 'reward celebration is open');

  // Dismissing reward celebration should immediately trigger unlock popup without waiting for next level!
  gameInst.hitHandlers.chest_modal_confirm();
  assert.strictEqual(state.modal, 'unlock', 'unlock modal immediately popped up');
  assert.strictEqual(state.unlockName, 'koala', 'unlocked animal is koala');

  // Tapping unlock_ok in win screen smoothly advances to next level
  assert.strictEqual(typeof gameInst.hitHandlers.unlock_ok, 'function');
  gameInst.hitHandlers.unlock_ok();
  assert.strictEqual(mockNextCalled, true, 'smoothly advanced to next level on unlock_ok');
});

// Test 5: Canvas renderers for 3D/solid badge and consistent unopened/opened chest buttons
t('boost drawing functions render bold badges and unified unopened/opened chest icons', function () {
  var dummyCtx = {
    save: function () {},
    restore: function () {},
    translate: function () {},
    rotate: function () {},
    beginPath: function () {},
    closePath: function () {},
    moveTo: function () {},
    lineTo: function () {},
    arc: function () {},
    arcTo: function () {},
    rect: function () {},
    fillRect: function () {},
    strokeRect: function () {},
    fill: function () {},
    stroke: function () {},
    clip: function () {},
    fillText: function () {},
    measureText: function () { return { width: 40 }; },
    createLinearGradient: function () {
      return { addColorStop: function () {} };
    },
    createRadialGradient: function () {
      return { addColorStop: function () {} };
    },
    quadraticCurveTo: function () {},
    bezierCurveTo: function () {}
  };

  // 1. Both unopened and opened chest buttons use the unified solid vector icon
  boost.drawChestButtonIcon(dummyCtx, 100, 100, 16, false);
  boost.drawChestButtonIcon(dummyCtx, 100, 100, 16, true);
  boost.drawOpenedGiftIcon(dummyCtx, 100, 100, 16);

  // 2. Both unopened and opened states in win boost card
  var rect = { x: 20, y: 100, w: 300, h: 200 };
  var resUnclaimed = boost.drawWinBoostInside(dummyCtx, rect, 220, 10, 390, 844);
  assert.strictEqual(resUnclaimed.gachaBtn.disabled, false);

  boost.markChestClaimedForClear(10);
  var resClaimed = boost.drawWinBoostInside(dummyCtx, rect, 220, 10, 390, 844);
  assert.strictEqual(resClaimed.gachaBtn.disabled, true);

  // 3. High-contrast reward modal renders all perk subjects with bold badges
  var rewards = [
    { id: 'shield', name: '🛡️ 连胜守护盾', desc: '守护三星' },
    { id: 'boost_direct', name: '🐾 伙伴亲密度 +2', desc: '亲密度升级' },
    { id: 'hint', name: '💡 提示锦囊 +2', desc: '增加提示' },
    { id: 'auto_place', name: '⚡ 闪电开局', desc: '自动放置' }
  ];

  rewards.forEach(function (r) {
    var modalRes = boost.drawChestRewardModal(dummyCtx, r, 390, 844);
    assert.ok(modalRes.confirmBtn, 'modal button rendered');
    assert.ok(modalRes.modalRect, 'modal card rendered');
  });
});

// Test 6: Polyomino mode lucky chest (Plan A)
t('poly mode lucky chest provides customized reward pool and integrates with metaExtension', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  // 1. Rewards pool strictly excludes shield and auto_place
  var rewardsNormal = boost.getPolyChestRewards(0, 2);
  assert.strictEqual(rewardsNormal.some(function (r) { return r.id === 'shield' || r.id === 'auto_place'; }), false, 'no shield or auto_place');
  assert.strictEqual(rewardsNormal.some(function (r) { return r.id === 'boost_2'; }), true, 'includes companion boost');
  assert.strictEqual(rewardsNormal.some(function (r) { return r.id === 'hints_2'; }), true, 'includes hints_2');

  // When hints are full (5), 100% drops companion boost
  var rewardsFull = boost.getPolyChestRewards(0, 5);
  assert.strictEqual(rewardsFull.length, 1);
  assert.strictEqual(rewardsFull[0].id, 'boost_2');
  assert.strictEqual(rewardsFull[0].weight, 100);

  // 2. Open poly chest and verify claim lock
  var G = {
    wallet: { hints: 2 },
    state: { screen: 'polywin', polyIndex: 1, polyDoubleClaimed: false }
  };
  assert.strictEqual(boost.isPolyChestClaimed(1), false);
  var res = boost.openPolyLuckyChest(G, G.wallet, 1);
  assert.ok(res.reward);
  assert.strictEqual(boost.isPolyChestClaimed(1), true, 'marked as claimed');
  assert.ok(boost.getActiveChestReward(), 'reward modal active');
  boost.clearActiveChestReward();

  // 3. Poly win render wrapper upgrades button label to 🎁 幸运百宝箱
  var mockRender = {
    ctx: {},
    W: 390,
    H: 844,
    drawPolyWin: function (st) {
      this.drawModalCard('拼好了', ['说明'], [
        { id: 'polywin_double', label: '再领 2 次提示', style: 'orange' },
        { id: 'polywin_next', label: '继续下一关', style: 'orangeSoft' }
      ]);
    },
    drawModalCard: function (title, lines, buttons) {
      this.capturedButtons = buttons;
    }
  };

  metaExt.setFriendRankEnabled(true);
  metaExt.attachRenderExtensions(mockRender);
  // Unclaimed poly level 2
  mockRender.drawPolyWin({ polyIndex: 2, polyDoubleClaimed: false });
  var doubleBtn = mockRender.capturedButtons.find(function (b) { return b.id === 'polywin_double'; });
  assert.strictEqual(doubleBtn.label, '🎁 幸运百宝箱', 'label upgraded to 🎁 幸运百宝箱');

  // Claimed poly level 1
  mockRender.drawPolyWin({ polyIndex: 1, polyDoubleClaimed: true });
  var claimedBtn = mockRender.capturedButtons.find(function (b) { return b.id === 'polywin_double'; });
  assert.strictEqual(claimedBtn.label, '已开启', 'label updated to 已开启');

  // 4. Hit handler polywin_double triggers chest and unlock flow
  var col = { order: ['fox', 'panda', 'koala'], announced: 2, viewed: 2 };
  var nextCalled = false;
  var polyState = { screen: 'polywin', polyIndex: 3, polyDoubleClaimed: false, modal: null };
  var polyGame = {
    wallet: { cleared: 8, hints: 5 }, // hints full => 100% boost_2
    state: polyState,
    collection: col,
    openModal: function (m) { polyState.modal = m; },
    closeModal: function () { polyState.modal = null; },
    hitHandlers: {
      polywin_next: function () { nextCalled = true; }
    }
  };

  metaExt.install(polyGame);
  polyGame.hitHandlers.polywin_double();
  assert.ok(boost.getActiveChestReward(), 'reward celebration opened');
  assert.strictEqual(polyState.polyDoubleClaimed, true);

  // Confirming celebration modal immediately triggers new animal unlock
  polyGame.hitHandlers.polywin_chest_modal_confirm();
  assert.strictEqual(polyState.modal, 'unlock', 'new animal unlock popped up in poly mode');
  assert.strictEqual(polyState.unlockName, 'koala');

  // Tapping unlock_ok calls polywin_next
  polyGame.hitHandlers.unlock_ok();
  assert.strictEqual(nextCalled, true, 'polywin_next smoothly called on unlock_ok');
});

// Test 7: Verify input.js modal prefix routing for polywin chest modal
t('polywin modal prefix ensures chest_modal_confirm and dismiss pass input event filtering', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var hitZones = [];
  var mockRender = {
    ctx: {
      save: function () {}, restore: function () {}, fillRect: function () {},
      beginPath: function () {}, closePath: function () {}, moveTo: function () {}, lineTo: function () {},
      bezierCurveTo: function () {}, quadraticCurveTo: function () {},
      arc: function () {}, arcTo: function () {},
      fill: function () {}, stroke: function () {}, fillText: function () {}, measureText: function () { return { width: 50 }; },
      createLinearGradient: function () { return { addColorStop: function () {} }; }
    },
    W: 390,
    H: 844,
    addHit: function (id, x, y, w, h) {
      hitZones.push({ id: id, x: x, y: y, w: w, h: h });
    },
    drawPolyWin: function () {},
    drawModalCard: function () {}
  };

  metaExt.setFriendRankEnabled(true);
  metaExt.attachRenderExtensions(mockRender);

  // Set active chest reward
  boost.setActiveChestReward({
    id: 'boost_2',
    name: '伙伴亲密度 +2',
    desc: '测试奖励描述'
  });

  // Render poly win
  mockRender.drawPolyWin({ polyIndex: 0 });

  // Verify hit zones
  var confirmHit = hitZones.find(function (z) { return z.id === 'polywin_chest_modal_confirm'; });
  var dismissHit = hitZones.find(function (z) { return z.id === 'polywin_chest_modal_dismiss'; });
  assert.ok(confirmHit, 'polywin_chest_modal_confirm registered');
  assert.ok(dismissHit, 'polywin_chest_modal_dismiss registered');

  // Verify G.MODAL_PREFIX compatibility: input.js checks id.indexOf(G.MODAL_PREFIX['polywin']) === 0
  var modalPrefix = 'polywin_';
  assert.strictEqual(confirmHit.id.indexOf(modalPrefix), 0, 'confirm hit matches polywin_ prefix');
  assert.strictEqual(dismissHit.id.indexOf(modalPrefix), 0, 'dismiss hit matches polywin_ prefix');

  // Hit test order: confirm button must be tested before backdrop dismiss
  var lastIdx = hitZones.indexOf(confirmHit);
  var dismissIdx = hitZones.indexOf(dismissHit);
  assert.ok(lastIdx > dismissIdx, 'confirm button added after dismiss to receive touch priority');

  // Test handler execution: when no unlock is pending, confirm automatically calls polywin_next
  var renderCalled = false;
  var nextCalledOnConfirm = false;
  var dummyG = {
    state: { screen: 'play', modal: 'polywin', polyIndex: 0 },
    render: function () { renderCalled = true; },
    hitHandlers: {
      polywin_next: function () { nextCalledOnConfirm = true; }
    }
  };
  metaExt.install(dummyG);

  dummyG.hitHandlers.polywin_chest_modal_confirm();
  assert.strictEqual(boost.getActiveChestReward(), null, 'active reward cleared on confirm');
  assert.strictEqual(renderCalled, true, 'render called to refresh screen instantly');
  assert.strictEqual(nextCalledOnConfirm, true, 'polywin_next automatically called when claiming reward');
});

// Test 7: Time-Up Revive Modal & +30s Extension
t('timeup_revive adds +30s and clears timeUp status to preserve 3-star attempt', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var mockRender = {
    drawTimeUpSheet: function () {},
    drawModalCard: function (title, lines, buttons) {
      this.capturedTitle = title;
      this.capturedButtons = buttons;
    }
  };

  metaExt.setFriendRankEnabled(true);
  metaExt.attachRenderExtensions(mockRender);
  mockRender.drawTimeUpSheet();

  var reviveBtn = mockRender.capturedButtons.find(function (b) { return b.id === 'timeup_revive'; });
  assert.ok(reviveBtn, 'timeup_revive button present in time up sheet');
  assert.strictEqual(reviveBtn.label, '📺 看视频 +30秒');

  var playState = {
    targetMs: 45000,
    timeLimitMs: 45000,
    timeUp: true,
    relaxed: true,
    modal: 'timeup'
  };

  var dummyG = {
    state: playState,
    closeModal: function () { playState.modal = null; },
    hitHandlers: {}
  };

  metaExt.install(dummyG);
  dummyG.hitHandlers.timeup_revive();

  assert.strictEqual(playState.targetMs, 75000, 'targetMs extended by 30000ms (+30s)');
  assert.strictEqual(playState.timeLimitMs, 75000, 'timeLimitMs extended by 30000ms');
  assert.strictEqual(playState.timeUp, false, 'timeUp flag cleared');
  assert.strictEqual(playState.relaxed, false, 'relaxed flag reset to allow 3-star score');
  assert.strictEqual(playState.modal, null, 'timeup modal closed');
});

// Test 8: Star Milestone Chest Progression & Claim Rewards
t('star milestone chest awards rich perks at 30, 60, 100, 150 stars', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  // Mock stars with 35 stars total
  var starsObj = {
    '1': 3, '2': 3, '3': 3, '4': 3, '5': 3,
    '6': 3, '7': 3, '8': 3, '9': 3, '10': 3,
    '11': 3, '12': 2
  };

  var total = boost.getTotalStars(starsObj);
  assert.strictEqual(total, 35, 'total stars calculated correctly');

  var prog = boost.getStarMilestoneProgress(starsObj);
  assert.strictEqual(prog.total, 35);
  assert.strictEqual(prog.target, 30, 'first milestone is 30 stars');
  assert.strictEqual(prog.canClaim, true, 'can claim 30 star chest');

  var dummyG = {
    wallet: { hints: 1 },
    stars: starsObj,
    hitHandlers: {}
  };

  metaExt.install(dummyG);
  dummyG.hitHandlers.star_chest_claim();

  assert.strictEqual(dummyG.wallet.hints, 4, 'hints increased from 1 to 4 (+3 hints)');
  var active = boost.getActiveChestReward();
  assert.ok(active, 'active chest reward shown');
  assert.ok(active.name.indexOf('30★') !== -1, 'reward mentions 30★ milestone');

  // Next milestone is now 60
  var prog2 = boost.getStarMilestoneProgress(starsObj);
  assert.strictEqual(prog2.target, 60, 'advances to next target 60 stars');
  assert.strictEqual(prog2.canClaim, false, 'cannot claim 60 yet with 35 stars');

  // Verify purple capsule toast is triggered when clicking chest before milestone
  var toasted = null;
  dummyG.render = {
    showToast: function (msg, soft) {
      toasted = { msg: msg, soft: soft };
    }
  };
  dummyG.hitHandlers.star_chest_claim();
  assert.ok(toasted, 'game toast invoked');
  assert.strictEqual(toasted.msg, '集满 60 颗星即可开启！');
  assert.strictEqual(toasted.soft, true, 'soft=true activates purple capsule style');
});

// Test 9: WeChat Cloud Storage Score Sync & Friend Rank Modal
t('syncCloudScore updates cloud storage and rank modal renders cleanly', function () {
  var env = makeWxMock();
  var syncedData = null;
  env.wx.setUserCloudStorage = function (obj) {
    syncedData = obj.KVDataList;
    if (obj.success) obj.success();
  };

  global.wx = env.wx;

  // 1. Sync score test
  var res = boost.syncCloudScore(15, 42);
  assert.strictEqual(res.cleared, 15);
  assert.strictEqual(res.stars, 42);
  assert.ok(syncedData, 'cloud storage called');
  var clearedKv = syncedData.find(function (kv) { return kv.key === 'cleared'; });
  var starsKv = syncedData.find(function (kv) { return kv.key === 'stars'; });
  assert.strictEqual(clearedKv.value, '15');
  assert.strictEqual(starsKv.value, '42');

  // 2. Home Rank Button & Modal Hit Areas
  var hitZones = [];
  var mockRender = {
    ctx: {
      save: function () {}, restore: function () {}, fillRect: function () {}, strokeRect: function () {}, rect: function () {}, clip: function () {},
      beginPath: function () {}, closePath: function () {}, moveTo: function () {}, lineTo: function () {}, bezierCurveTo: function () {}, quadraticCurveTo: function () {},
      translate: function () {}, scale: function () {}, rotate: function () {},
      arc: function () {}, arcTo: function () {}, fill: function () {}, stroke: function () {},
      fillText: function () {}, measureText: function () { return { width: 50 }; },
      createLinearGradient: function () { return { addColorStop: function () {} }; }
    },
    W: 390,
    H: 844,
    insets: { top: 20 },
    cornerIconPos: function () { return { x: 18, y: 45 }; },
    drawWelcome: function () {},
    drawChapterMap: function () {},
    addHit: function (id, x, y, w, h) {
      hitZones.push({ id: id, x: x, y: y, w: w, h: h });
    }
  };

  metaExt.setFriendRankEnabled(true);
  metaExt.attachRenderExtensions(mockRender);

  // Render home screen with rank modal open
  mockRender.G = { state: { modal: 'rank', cleared: 15 }, stars: { s: { '0': 3, '1': 3 } } };
  mockRender.drawWelcome({ cleared: 15 }, {}, {});

  var rankOpenHit = hitZones.find(function (z) { return z.id === 'rank_open'; });
  var rankCloseHit = hitZones.find(function (z) { return z.id === 'rank_close'; });
  var rankCardHit = hitZones.find(function (z) { return z.id === 'rank_card_block'; });
  var rankDismissHit = hitZones.find(function (z) { return z.id === 'rank_dismiss'; });

  var rankInviteHit = hitZones.find(function (z) { return z.id === 'rank_invite'; });

  assert.ok(rankOpenHit, 'rank_open hit area registered on home screen');
  assert.strictEqual(rankOpenHit.x, 18, 'rank_open placed at left margin 18 below settings');
  assert.strictEqual(rankOpenHit.y, 45 + 40 + 36, 'rank_open vertically lowered to 121');
  assert.strictEqual(rankOpenHit.w, 114, 'rank_open width is 114 to fit 15px font');
  assert.strictEqual(rankOpenHit.h, 36, 'rank_open height is 36');
  assert.ok(rankCloseHit, 'rank_close hit area registered');
  assert.ok(rankInviteHit, 'rank_invite hit area registered for viral sharing');
  assert.ok(rankCardHit, 'rank_card_block hit area registered to prevent scrim dismissal');
  assert.ok(rankDismissHit, 'rank_dismiss hit area registered');

  // Test Chapter Map Star Milestone Chest placement (aligned with left earned stars badge)
  hitZones = [];
  mockRender.drawChapterMap({ stars: { s: { '0': 3, '1': 3, '2': 3 } } });
  var chapterChestHit = hitZones.find(function (z) { return z.id === 'star_chest_claim'; });
  assert.ok(chapterChestHit, 'star_chest_claim registered on chapter map');
  assert.strictEqual(chapterChestHit.x, 390 - 18 - 122, 'chest aligned on the right with width 122');
  assert.strictEqual(chapterChestHit.y, 45 + 78 - 16, 'chest vertically centered with left stars badge');

  // 3. Test stars data accuracy & fallback
  env.storage['animal_squares_stars_v1'] = { v: 1, s: { '0': 3, '1': 3, '2': 3, '3': 2 } };
  var starsFromStorage = boost.getTotalStars(null);
  assert.strictEqual(starsFromStorage, 11, 'fallback to storage correctly reads 11 stars');
  assert.strictEqual(boost.getTotalStars({ s: { '0': 3, '1': 3, '2': 3, '3': 3, '4': 3 } }), 15, 'direct s map reads 15 stars');
  assert.strictEqual(boost.getTotalStars(35), 35, 'direct number reads 35 stars');

  // 4. Test handlers: rank_open and rank_close
  var dummyG = {
    state: { modal: null },
    hitHandlers: {},
    render: function () {}
  };
  metaExt.install(dummyG);

  dummyG.hitHandlers.rank_open();
  assert.strictEqual(dummyG.state.modal, 'rank', 'rank modal opened on rank_open');

  dummyG.hitHandlers.rank_close();
  assert.strictEqual(dummyG.state.modal, null, 'rank modal closed on rank_close');

  // Test rank_invite viral sharing with custom promotional card
  var lastSharePayload = null;
  global.wx = global.wx || {};
  global.wx.shareAppMessage = function (payload) { lastSharePayload = payload; };
  dummyG.hitHandlers.rank_invite();
  assert.ok(lastSharePayload, 'rank_invite invokes wx.shareAppMessage');
  assert.strictEqual(lastSharePayload.imageUrl, 'images/share/share-default.jpg', 'rank_invite uses dedicated 5:4 promo card');
  assert.ok(lastSharePayload.title.includes('动物方块'), 'rank_invite title contains game name');

  // 5. Test Vector Trophy Icon rendering
  assert.strictEqual(typeof boost.drawTrophyIcon, 'function', 'drawTrophyIcon is exported');
  assert.doesNotThrow(function () {
    boost.drawTrophyIcon(mockRender.ctx, 50, 50, 20);
  }, 'drawTrophyIcon renders cleanly without error');

  // 6. Test activeG fallback when renderer has no .G property (real runtime engine architecture)
  hitZones = [];
  delete mockRender.G;
  dummyG.state.modal = 'rank';
  mockRender.drawWelcome({ cleared: 15 }, {}, {});
  assert.ok(hitZones.find(function (z) { return z.id === 'rank_close'; }), 'rank_close registered via activeG fallback');
  assert.ok(hitZones.find(function (z) { return z.id === 'rank_card_block'; }), 'rank_card_block registered via activeG fallback');
});

// Test 10: Zero Hints Watch Video Rescue
t('zero hints rescue grants +2 hints cleanly to wallet without silent consumption', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var mockRender = {
    drawHintSheet: function () {},
    drawModalCard: function (title, lines, buttons) {
      this.capturedTitle = title;
      this.capturedButtons = buttons;
    }
  };

  metaExt.setFriendRankEnabled(true);
  metaExt.attachRenderExtensions(mockRender);
  mockRender.drawHintSheet('empty', { hints: 0 }, {});

  assert.strictEqual(mockRender.capturedTitle, '💡 提示不足');
  var reviveAdBtn = mockRender.capturedButtons.find(function (b) { return b.id === 'hint_revive_ad'; });
  assert.ok(reviveAdBtn, 'hint_revive_ad button exists');
  assert.strictEqual(reviveAdBtn.label, '📺 看视频 +2次提示');

  var hintTriggered = false;
  var dummyG = {
    wallet: { hints: 0 },
    state: { screen: 'play', modal: 'hint' },
    closeModal: function () { dummyG.state.modal = null; },
    hitHandlers: {
      hint: function () { hintTriggered = true; }
    },
    render: function () {}
  };

  metaExt.install(dummyG);
  dummyG.hitHandlers.hint_revive_ad();

  assert.strictEqual(dummyG.wallet.hints, 2, 'hints restored to 2');
  assert.strictEqual(dummyG.state.modal, null, 'hint modal closed');
  assert.strictEqual(hintTriggered, false, 'no silent auto-consumption, grants full autonomy to player');
});

// Test 11: Classic Mode In-Play Quit/Abandon Rescue
t('in-play home click intercepts quit and offers rescue modal', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var homeExited = false;
  var dummyG = {
    wallet: { hints: 0 },
    state: {
      screen: 'play',
      won: false,
      placed: [{ r: 0, c: 0, w: 2, h: 2 }],
      modal: null
    },
    MODAL_PREFIX: {},
    openModal: function (m) { dummyG.state.modal = m; },
    closeModal: function () { dummyG.state.modal = null; },
    hitHandlers: {
      home: function () { homeExited = true; },
      hint: function () {}
    },
    render: function () {}
  };

  metaExt.install(dummyG);

  // Tapping home when there is progress should intercept quit
  dummyG.hitHandlers.home();
  assert.strictEqual(dummyG.state.modal, 'quit_rescue', 'quit intercepted and quit_rescue modal shown');
  assert.strictEqual(homeExited, false, 'did not quit immediately');
  assert.strictEqual(dummyG.MODAL_PREFIX['quit_rescue'], 'quit_', 'modal prefix registered');

  // If user chooses quit_confirm, exit proceeds
  dummyG.hitHandlers.quit_confirm();
  assert.strictEqual(homeExited, true, 'quit confirmed and exited');

  // If user chooses quit_revive_ad, grants hints and stays in game
  homeExited = false;
  dummyG.state.modal = 'quit_rescue';
  dummyG.hitHandlers.quit_revive_ad();
  assert.strictEqual(dummyG.wallet.hints, 2, 'granted +2 hints on quit revive');
  assert.strictEqual(dummyG.state.modal, null, 'quit modal closed');
  assert.strictEqual(homeExited, false, 'player stays in game');
});

// Test 12: Polyomino Mode Revive Place Piece
t('polyomino mode rescue accurately auto-places 1 solution piece', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var mockRender = {
    drawPolyGuide: function () {},
    drawModalCard: function (title, lines, buttons) {
      this.capturedTitle = title;
      this.capturedButtons = buttons;
    }
  };

  metaExt.setFriendRankEnabled(true);
  metaExt.attachRenderExtensions(mockRender);
  mockRender.drawPolyGuide();

  assert.strictEqual(mockRender.capturedTitle, '🧩 异形拼图灵感');
  var placeBtn = mockRender.capturedButtons.find(function (b) { return b.id === 'polyguide_revive_place'; });
  assert.ok(placeBtn, 'polyguide_revive_place button present in guide sheet');

  // Test auto-place handler
  var polyCore = require('../js/core/polyomino.js');
  var sample = polyCore.polySample(0);

  var polyState = {
    screen: 'poly',
    polyIndex: 0,
    placed: [],
    polyTray: [
      { id: 'p0', shape: 'L4' },
      { id: 'p1', shape: 'T4' },
      { id: 'p2', shape: 'T4' }
    ],
    modal: 'polyguide',
    won: false
  };

  var dummyG = {
    state: polyState,
    closeModal: function () { polyState.modal = null; },
    openModal: function (m) { polyState.modal = m; },
    hitHandlers: {},
    render: function () {}
  };

  metaExt.install(dummyG);
  dummyG.hitHandlers.polyguide_revive_place();

  assert.strictEqual(polyState.placed.length, 1, '1 piece placed on board');
  assert.strictEqual(polyState.placed[0].shape, 'L4', 'placed correct L4 piece');
  assert.strictEqual(polyState.polyTray.length, 2, 'removed piece from tray');
  assert.strictEqual(polyState.modal, null, 'polyguide modal closed');
});

t('modal scrim click blockers prevent click penetration across all rescue modals', function () {
  var hits = [];
  var mockRender = {
    prototype: {
      W: 375,
      H: 667,
      addHit: function (id, x, y, w, h) {
        hits.push({ id: id, x: x, y: y, w: w, h: h });
      },
      drawModalCard: function () {},
      drawTimeUpSheet: function () {},
      drawHintSheet: function () {},
      drawPolyGuide: function () {},
      drawPlay: function () {}
    }
  };

  metaExt.setFriendRankEnabled(true);
  metaExt.attachRenderExtensions(mockRender);

  // 1. TimeUp sheet scrim blocker
  hits = [];
  mockRender.prototype.drawTimeUpSheet();
  var timeupScrim = hits.find(function (h) { return h.id === 'timeup_scrim_block'; });
  assert.ok(timeupScrim, 'timeup_scrim_block registered');
  assert.strictEqual(timeupScrim.w, 375);
  assert.strictEqual(timeupScrim.h, 667);

  // 2. Hint sheet scrim blocker
  hits = [];
  mockRender.prototype.drawHintSheet();
  var hintScrim = hits.find(function (h) { return h.id === 'hint_scrim_block'; });
  assert.ok(hintScrim, 'hint_scrim_block registered');
  assert.strictEqual(hintScrim.w, 375);
  assert.strictEqual(hintScrim.h, 667);

  // 3. Poly guide scrim blocker
  hits = [];
  mockRender.prototype.drawPolyGuide();
  var polyScrim = hits.find(function (h) { return h.id === 'polyguide_scrim_block'; });
  assert.ok(polyScrim, 'polyguide_scrim_block registered');
  assert.strictEqual(polyScrim.w, 375);
  assert.strictEqual(polyScrim.h, 667);

  // 4. Quit rescue scrim blocker
  hits = [];
  mockRender.prototype.drawPlay({ screen: 'play', modal: 'quit_rescue' }, {});
  var quitScrim = hits.find(function (h) { return h.id === 'quit_scrim_block'; });
  assert.ok(quitScrim, 'quit_scrim_block registered');
  assert.strictEqual(quitScrim.w, 375);
  assert.strictEqual(quitScrim.h, 667);

  // 5. Blocker hit handlers safely absorb clicks & quit scrim dismisses modal
  var dummyG = { state: { modal: 'quit_rescue' }, hitHandlers: {}, MODAL_PREFIX: {}, render: function () {} };
  metaExt.install(dummyG);
  assert.strictEqual(typeof dummyG.hitHandlers.timeup_scrim_block, 'function');
  assert.strictEqual(typeof dummyG.hitHandlers.hint_scrim_block, 'function');
  assert.strictEqual(typeof dummyG.hitHandlers.polyguide_scrim_block, 'function');
  assert.strictEqual(typeof dummyG.hitHandlers.quit_scrim_block, 'function');

  // Calling quit_scrim_block dismisses modal to resume play cleanly
  dummyG.hitHandlers.quit_scrim_block();
  assert.strictEqual(dummyG.state.modal, null, 'quit_scrim_block successfully closes modal to resume playing');
});

// Test 14: Native Component Singleton Protection (prevents insertTextView:fail already exist)
t('native component singleton reuses existing button and guards against duplicate creation', function () {
  var createCount = 0;
  var mockWx = {
    createUserInfoButton: function (opts) {
      createCount++;
      return {
        style: { left: opts.style.left, top: opts.style.top },
        destroy: function () {}
      };
    }
  };
  global.wx = mockWx;

  delete require.cache[require.resolve('../js/scenes/meta-extension.js')];
  var metaExt = require('../js/scenes/meta-extension.js');

  var btn1 = wx.createUserInfoButton({ style: { left: 10, top: 20 } });
  assert.strictEqual(createCount, 1);
  assert.strictEqual(btn1.style.left, 10);

  // Calling createUserInfoButton a second time should reuse existing instance and update style
  var btn2 = wx.createUserInfoButton({ style: { left: 50, top: 60 } });
  assert.strictEqual(createCount, 1, 'underlying native create was NOT called a second time');
  assert.strictEqual(btn2.style.left, 50, 'style updated on existing button');
  assert.strictEqual(btn1, btn2, 'reused the same button reference');

  // After destroying, creating should call native create again cleanly
  btn2.destroy();
  assert.strictEqual(wx.__lastUserInfoButton, null);
  var btn3 = wx.createUserInfoButton({ style: { left: 100, top: 120 } });
  assert.strictEqual(createCount, 2);
  assert.strictEqual(btn3.style.left, 100);
});

// Test 15: Friend Rank toggle (enableFriendRank=false) suppresses home button & hit zone
t('enableFriendRank flag cleanly controls home friend rank pill and hit zone', function () {
  var renderExt = require('../js/scenes/meta/render-extension.js');
  
  // Set to false (standalone ICP filing in progress)
  renderExt.setFriendRankEnabled(false);
  assert.strictEqual(renderExt.isFriendRankEnabled(), false);

  var hitZones = [];
  var dummyTarget = {
    drawWelcome: function () {},
    addHit: function (id, x, y, w, h) {
      hitZones.push({ id: id, x: x, y: y, w: w, h: h });
    },
    cornerIconPos: function () { return { x: 50, y: 50 }; },
    ctx: {
      save: function () {},
      restore: function () {},
      translate: function () {},
      rotate: function () {},
      beginPath: function () {},
      closePath: function () {},
      moveTo: function () {},
      lineTo: function () {},
      arc: function () {},
      arcTo: function () {},
      rect: function () {},
      roundRect: function () {},
      fillRect: function () {},
      strokeRect: function () {},
      fill: function () {},
      stroke: function () {},
      clip: function () {},
      fillText: function () {},
      measureText: function () { return { width: 40 }; },
      createLinearGradient: function () { return { addColorStop: function () {} }; },
      createRadialGradient: function () { return { addColorStop: function () {} }; },
      quadraticCurveTo: function () {},
      bezierCurveTo: function () {}
    },
    W: 375,
    H: 667
  };

  renderExt.attachRenderExtensions(dummyTarget);

  // Render home with friend rank disabled
  dummyTarget.drawWelcome({}, {}, {});
  assert.strictEqual(hitZones.length, 0, 'no hit zone added when friend rank is disabled');

  // Dynamically enable
  renderExt.setFriendRankEnabled(true);
  assert.strictEqual(renderExt.isFriendRankEnabled(), true);
  dummyTarget.drawWelcome({}, {}, {});
  assert.strictEqual(hitZones.length, 1, 'hit zone registered when enabled');
  assert.strictEqual(hitZones[0].id, 'rank_open');

  // Re-disable to maintain safe default for current release
  renderExt.setFriendRankEnabled(false);
});

// Test 16: Star milestone chest max-claim behavior triggers purple toast
t('star chest max-claimed state triggers max-complete purple toast', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var rankHandlers = require('../js/scenes/meta/rank-handlers.js');
  var boost = require('../js/scenes/boost.js');

  // Mock full completion: all milestones claimed
  boost.setStorage(boost.STORAGE_KEY_STAR_CHEST, [30, 60, 100, 150]);
  var fullStarsObj = { '1': 3, '2': 3, '3': 3, '4': 3, '5': 3 };
  for (var k = 1; k <= 60; k++) fullStarsObj[String(k)] = 3;

  var prog = boost.getStarMilestoneProgress(fullStarsObj);
  assert.strictEqual(prog.isMax, true);

  var toasted = null;
  var dummyG = {
    stars: fullStarsObj,
    hitHandlers: {},
    render: {
      showToast: function (msg, soft) {
        toasted = { msg: msg, soft: soft };
      }
    }
  };

  rankHandlers.registerRankHandlers(dummyG);
  dummyG.hitHandlers.star_chest_claim();

  assert.ok(toasted, 'toast was called');
  assert.strictEqual(toasted.msg, '已领完所有星级宝箱！');
  assert.strictEqual(toasted.soft, true, 'uses purple capsule style (soft=true)');
});

// Test 17: Storage backward compatibility with JSON string values
t('getStorage safely deserializes JSON strings from localStorage / wx', function () {
  var boost = require('../js/scenes/boost.js');
  
  // Simulate an environment where storage stored a JSON string
  global.localStorage = {
    _data: {},
    getItem: function (k) { return this._data[k] || null; },
    setItem: function (k, v) { this._data[k] = String(v); }
  };

  boost.setStorage(boost.STORAGE_KEY_STAR_CHEST, [30, 60]);
  var claimed = boost.getClaimedStarMilestones();
  assert.ok(Array.isArray(claimed));
  assert.strictEqual(claimed.length, 2);
  assert.strictEqual(claimed[0], 30);
  assert.strictEqual(claimed[1], 60);
});

// Test 18: Chest modal dismiss and in-play quit confirm interactions
t('chest modal dismiss and in-play quit confirm interactions behave correctly', function () {
  var rescueHandlers = require('../js/scenes/meta/rescue-handlers.js');
  var boost = require('../js/scenes/boost.js');
  var dummyG = {
    state: { screen: 'play', modal: 'quit', paused: true },
    hitHandlers: {
      home: function () {}
    },
    closeModal: function () {
      this.state.modal = null;
    }
  };

  rescueHandlers.registerRescueHandlers(dummyG);

  // 1. chest_modal_dismiss cleanly closes reward modal
  boost.setActiveChestReward({ id: 'hint', name: '💡 提示锦囊 +2' });
  assert.ok(boost.getActiveChestReward() !== null);
  assert.ok(typeof dummyG.hitHandlers.chest_modal_dismiss === 'function');
  dummyG.hitHandlers.chest_modal_dismiss();
  assert.strictEqual(boost.getActiveChestReward(), null, 'active reward cleared on dismiss');

  // 2. quit_confirm cleanly closes quit modal and triggers navigation
  var homeCalled = false;
  dummyG.origHome = function () { homeCalled = true; };
  dummyG.hitHandlers.home = function () {
    // intercepted
    dummyG.state.modal = 'quit';
  };
  assert.ok(typeof dummyG.hitHandlers.quit_confirm === 'function');
  dummyG.hitHandlers.quit_confirm();
  assert.strictEqual(dummyG.state.modal, null);
});

// Test 19: Pure Single-Player Hint Shortage Modal (Friend Ask Removed)
t('renderExtension: pure single-player hint sheet without friend ask button', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var metaExt = require('../js/scenes/meta/index.js');

  var capturedCard = null;
  var mockRender = {
    ctx: env.ctx,
    W: 375,
    H: 667,
    insets: { top: 20 },
    drawHintSheet: function () {},
    drawWin: function () {},
    addHit: function () {},
    drawModalCard: function (title, lines, buttons) {
      capturedCard = { title: title, lines: lines, buttons: buttons };
    }
  };

  metaExt.attachRenderExtensions(mockRender);

  // 1. Test drawHintSheet contains ONLY video reward and rethink buttons
  mockRender.drawHintSheet('play', { hints: 0 });
  assert.ok(capturedCard, 'modal card rendered');
  assert.strictEqual(capturedCard.title, '💡 提示不足');
  var friendBtn = capturedCard.buttons.find(function (b) { return b.id === 'hint_ask_friend'; });
  assert.strictEqual(friendBtn, undefined, 'hint_ask_friend button is completely removed');
  var videoBtn = capturedCard.buttons.find(function (b) { return b.id === 'hint_revive_ad'; });
  var laterBtn = capturedCard.buttons.find(function (b) { return b.id === 'hint_later'; });
  assert.ok(videoBtn, 'watch video +2 hints button present');
  assert.strictEqual(videoBtn.style, 'orange', 'video reward is primary action');
  assert.ok(laterBtn, 'think later button present');
});

// Test 20: Clean Win Modal without rescue mode contamination
t('renderExtension: standard clean win modal rendering without rescue mode banner', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var metaExt = require('../js/scenes/meta/index.js');

  var origPopupCalled = false;
  var dummyCtx = {
    save: function () {},
    restore: function () {},
    translate: function () {},
    rotate: function () {},
    beginPath: function () {},
    closePath: function () {},
    moveTo: function () {},
    lineTo: function () {},
    arc: function () {},
    arcTo: function () {},
    rect: function () {},
    fillRect: function () {},
    strokeRect: function () {},
    fill: function () {},
    stroke: function () {},
    clip: function () {},
    fillText: function () {},
    measureText: function () { return { width: 40 }; },
    createLinearGradient: function () { return { addColorStop: function () {} }; },
    createRadialGradient: function () { return { addColorStop: function () {} }; },
    quadraticCurveTo: function () {},
    bezierCurveTo: function () {}
  };
  var mockRender = {
    ctx: dummyCtx,
    W: 375,
    H: 667,
    insets: { top: 20 },
    drawPopupCard: function () { origPopupCalled = true; },
    drawWin: function () { this.drawPopupCard(); },
    addHit: function () {}
  };

  metaExt.attachRenderExtensions(mockRender);
  mockRender.drawWin({ screen: 'win' }, { cleared: 5 });
  assert.strictEqual(origPopupCalled, true, 'standard popup card rendered normally');
});

// Test 21: In-play Home navigation returns to home normally
t('inPlay: home click navigates back without rescue sandbox interruption', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var rescueHandlers = require('../js/scenes/meta/rescue-handlers.js');

  var homeTarget = null;
  var mockG = {
    state: {
      screen: 'play',
      placed: []
    },
    hitHandlers: {
      home: function () { homeTarget = 'welcome'; }
    },
    render: function () {}
  };

  rescueHandlers.registerRescueHandlers(mockG);
  mockG.hitHandlers.home();
  assert.strictEqual(homeTarget, 'welcome', 'home click proceeds to normal destination');
});

// Test 22: Polyomino mode "Hint" button directly auto-places tray piece into board
t('poly mode hint click: directly places tray piece into board instead of showing text toast', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var rescueHandlers = require('../js/scenes/meta/rescue-handlers.js');
  var polyCore = require('../js/core/polyomino.js');

  var sample = polyCore.polySample(0);
  var initialTray = [
    { id: 'p1', shape: 'L4' },
    { id: 'p2', shape: 'T4' },
    { id: 'p3', shape: 'T4' }
  ];

  var mockG = {
    state: {
      screen: 'play',
      polyIndex: 0,
      level: sample,
      placed: [],
      polyTray: initialTray.slice()
    },
    wallet: { hints: 2 },
    MODAL_PREFIX: {},
    openModal: function (m) { this.state.modal = m; },
    closeModal: function () { this.state.modal = null; },
    renderer: {
      toastText: null,
      showToast: function (txt) { this.toastText = txt; }
    },
    hitHandlers: {
      hint: function () {}
    },
    render: function () {}
  };

  rescueHandlers.registerRescueHandlers(mockG);

  // 1. First hint click: deducts 1 hint, takes matching L4 from tray and auto-places to board
  mockG.hitHandlers.hint();
  assert.strictEqual(mockG.wallet.hints, 1, 'hints deducted by 1 (2 -> 1)');
  assert.strictEqual(mockG.state.placed.length, 1, '1 piece accurately placed on board');
  assert.strictEqual(mockG.state.placed[0].shape, 'L4');
  assert.strictEqual(mockG.state.placed[0].r, 0);
  assert.strictEqual(mockG.state.placed[0].c, 0);
  assert.strictEqual(mockG.state.polyTray.length, 2, 'tray reduced from 3 to 2 pieces');
  assert.ok(mockG.renderer.toastText.includes('已精准拼入'), 'purple toast confirms direct piece placement');

  // 2. Second hint click: places T4 piece
  mockG.hitHandlers.hint();
  assert.strictEqual(mockG.wallet.hints, 0, 'hints deducted to 0');
  assert.strictEqual(mockG.state.placed.length, 2, '2 pieces now on board');
  assert.strictEqual(mockG.state.polyTray.length, 1);

  // 3. Third hint click with 0 hints: opens standard hint modal without locking game
  mockG.hitHandlers.hint();
  assert.strictEqual(mockG.state.modal, 'hint', 'opens standard hint modal when hints = 0');
  assert.strictEqual(mockG.state.placed.length, 2, 'no piece placed when out of hints');
  assert.strictEqual(mockG.MODAL_PREFIX['hint'], 'hint_', 'hint modal prefix registered for input filtering');

  // 4. Tap "think later" dismisses modal cleanly
  mockG.hitHandlers.hint_later();
  assert.strictEqual(mockG.state.modal, null, 'hint_later dismisses modal');

  // 5. Tap hint again with 0 hints and click scrim backdrop
  mockG.hitHandlers.hint();
  assert.strictEqual(mockG.state.modal, 'hint');
  mockG.hitHandlers.hint_scrim_block();
  assert.strictEqual(mockG.state.modal, null, 'hint_scrim_block safely dismisses modal');

  // 6. Watch video ad via hint_revive_ad grants 2 hints cleanly without silent auto-placement
  mockG.hitHandlers.hint();
  assert.strictEqual(mockG.state.modal, 'hint');
  mockG.hitHandlers.hint_revive_ad();
  assert.strictEqual(mockG.wallet.hints, 2, 'hints increased by 2 cleanly to match reward description');
  assert.strictEqual(mockG.state.placed.length, 2, 'no piece consumed or auto-placed prematurely');
  assert.strictEqual(mockG.state.modal, null, 'hint modal closed');

  // Player then manually taps hint button to place the 3rd piece
  mockG.hitHandlers.hint();
  assert.strictEqual(mockG.wallet.hints, 1, 'hint deducted by 1 on explicit player tap');
  assert.strictEqual(mockG.state.placed.length, 3, '3 pieces on board after deliberate hint execution');
  assert.strictEqual(mockG.state.won, true, 'level solved after placing all 3 pieces');
  assert.strictEqual(mockG.state.modal, 'polywin', 'transitions from hint modal to polywin victory modal');
});

// Test 23: Polyomino level 2 (poly-2) intelligent rotation & top-clue auto placement
t('poly mode level 2: hint auto-rotates L3 piece (rot: 2) to cover top row clue first', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var rescueHandlers = require('../js/scenes/meta/rescue-handlers.js');
  var polyCore = require('../js/core/polyomino.js');

  var sample = polyCore.polySample(1); // poly-2 is index 1
  assert.strictEqual(sample.id, 'poly-2');

  // Initial tray has 4 L3 pieces, default rot: 0
  var initialTray = [
    { uid: 'u1', shape: 'L3', rot: 0, colorIndex: 0, animalIndex: 0 },
    { uid: 'u2', shape: 'L3', rot: 0, colorIndex: 1, animalIndex: 1 },
    { uid: 'u3', shape: 'L3', rot: 0, colorIndex: 2, animalIndex: 2 },
    { uid: 'u4', shape: 'L3', rot: 0, colorIndex: 3, animalIndex: 3 }
  ];

  var mockG = {
    state: {
      screen: 'play',
      polyIndex: 1,
      level: sample,
      placed: [],
      polyTray: initialTray.slice(),
      polySelected: 'u1'
    },
    wallet: { hints: 4 },
    renderer: {
      toastText: null,
      showToast: function (txt) { this.toastText = txt; }
    },
    hitHandlers: {
      hint: function () {}
    },
    openModal: function (m) { this.state.modal = m; },
    render: function () {}
  };

  rescueHandlers.registerRescueHandlers(mockG);

  // First hint: must target top-left clue (0, 0), requiring rot: 2 (rotated 180 degrees)
  mockG.hitHandlers.hint();
  assert.strictEqual(mockG.state.placed.length, 1, '1st piece placed');
  var p1 = mockG.state.placed[0];
  assert.strictEqual(p1.r, 0, 'placed on row 0');
  assert.strictEqual(p1.c, 0, 'placed on col 0');
  assert.strictEqual(p1.rot, 2, 'auto-rotated to rot: 2 to cover clue at (0, 0)');
  assert.strictEqual(p1.uid, 'u1', 'preserved uid from tray');
  assert.strictEqual(mockG.state.polyTray.length, 3, 'tray now has 3 pieces');
  assert.strictEqual(mockG.state.polySelected, 'u2', 'tray selected advanced to next piece');

  // Second hint: must target top-right clue (0, 2), requiring rot: 2
  mockG.hitHandlers.hint();
  assert.strictEqual(mockG.state.placed.length, 2, '2nd piece placed');
  var p2 = mockG.state.placed[1];
  assert.strictEqual(p2.r, 0);
  assert.strictEqual(p2.c, 2);
  assert.strictEqual(p2.rot, 2, 'auto-rotated to rot: 2 to cover clue at (0, 2)');

  // Third hint: targets bottom clue (1, 0), rot: 0
  mockG.hitHandlers.hint();
  assert.strictEqual(mockG.state.placed.length, 3, '3rd piece placed');
  var p3 = mockG.state.placed[2];
  assert.strictEqual(p3.r, 1);
  assert.strictEqual(p3.c, 0);
  assert.strictEqual(p3.rot, 0);

  // Fourth hint: targets bottom clue (1, 2), rot: 0 -> completes level!
  mockG.hitHandlers.hint();
  assert.strictEqual(mockG.state.placed.length, 4, 'all 4 pieces placed');
  assert.strictEqual(mockG.state.won, true, 'level won flag set');
  assert.strictEqual(mockG.state.modal, 'polywin', 'triggers polywin modal');
  assert.strictEqual(mockG.state.polyTray.length, 0, 'tray is empty');
});

// Test 24: 异形骨牌入槽果冻微缩放与微触感震动反馈
t('polyomino piece snap-in jelly spring scaling and haptic vibration feedback', function () {
  var audio = require('../js/platform/audio.js');
  var vibrateCalls = [];
  var origVibrate = audio.vibrateShort;
  audio.vibrateShort = function (type) {
    vibrateCalls.push(type);
  };

  var Render = require('../js/ui/renderer.js').Render;
  var renderExt = require('../js/scenes/meta/render-extension.js');
  renderExt.attachRenderExtensions(Render);

  var mockCtx = {
    save: function () { this._saved = (this._saved || 0) + 1; },
    restore: function () { this._restored = (this._restored || 0) + 1; },
    translate: function (x, y) { this._lastTranslate = [x, y]; },
    scale: function (sx, sy) { this._lastScale = [sx, sy]; },
    beginPath: function () {},
    closePath: function () {},
    moveTo: function () {},
    lineTo: function () {},
    arcTo: function () {},
    fill: function () {},
    stroke: function () {}
  };

  var inst = {
    ctx: mockCtx,
    drawPolyLayer: Render.prototype.drawPolyLayer,
    _paintPolyCover: function () {},
    _drawPolyAnimal: function () {}
  };

  // 模拟第一帧：放入一块全新骨牌
  var piece = { uid: 'snap_1', shape: 'L3', rot: 0, r: 0, c: 0 };
  inst.drawPolyLayer(null, [piece]);

  assert.strictEqual(vibrateCalls.length >= 1, true, 'vibrateShort called on piece snap');
  assert.strictEqual(vibrateCalls[0], 'light', 'vibrateShort light mode');
  assert.ok(piece.bornAt > 0, 'bornAt timestamp attached');

  // 恢复 mock
  audio.vibrateShort = origVibrate;
});

// Test 25: 骨牌旋转与撤销微触感震动 (覆盖底栏旋转与托盘点选旋转双路径)
t('polyomino rotation and undo haptic light vibration feedback', function () {
  var audio = require('../js/platform/audio.js');
  var vibrateTypes = [];
  var clickCount = 0;
  var origVibrate = audio.vibrateShort;
  var origClick = audio.playClickSound;
  audio.vibrateShort = function (t) { vibrateTypes.push(t); };
  audio.playClickSound = function () { clickCount++; };

  var trayPiece = { uid: 'tray_p0', shape: 'L3', rot: 0 };
  var mockG = {
    state: {
      screen: 'poly',
      polyTray: [trayPiece],
      polySelected: 'tray_p0'
    },
    hitHandlers: {
      poly_rotate: function () {
        trayPiece.rot = (trayPiece.rot + 1) & 3;
        return 'rotated';
      },
      undo: function () { return 'undone'; }
    },
    polyPointerUp: function () {
      // 模拟托盘中点选拼块旋转
      trayPiece.rot = (trayPiece.rot + 1) & 3;
    }
  };

  var rescueHandlers = require('../js/scenes/meta/rescue-handlers.js');
  rescueHandlers.registerRescueHandlers(mockG);

  // 1. 途径 A：点击底栏“旋转”按钮
  mockG.hitHandlers.poly_rotate();
  assert.strictEqual(vibrateTypes[vibrateTypes.length - 1], 'light', 'bottom rotate triggered light vibration');
  assert.strictEqual(clickCount >= 1, true, 'playClickSound triggered on rotate');

  // 2. 途径 B：点击托盘里的拼块旋转 (触发 polyPointerUp)
  var prevVibrates = vibrateTypes.length;
  mockG.polyPointerUp();
  assert.strictEqual(vibrateTypes.length > prevVibrates, true, 'tray piece tap triggered light vibration via polyPointerUp');
  assert.strictEqual(vibrateTypes[vibrateTypes.length - 1], 'light', 'tray tap light vibration mode');

  // 3. 撤销按钮微触感
  mockG.hitHandlers.undo();
  assert.strictEqual(vibrateTypes[vibrateTypes.length - 1], 'light', 'undo triggered light vibration');

  audio.vibrateShort = origVibrate;
  audio.playClickSound = origClick;
});

// Test 26: 通关音画波浪联动与 900ms 凝视沉淀期延时机制
t('polyomino victory wave 900ms contemplation delay and musical arpeggio linkage', function (done) {
  var audio = require('../js/platform/audio.js');
  var winSoundPlayed = false;
  var origWinSound = audio.playWinSound;
  audio.playWinSound = function () { winSoundPlayed = true; };

  var modalOpened = null;
  var mockG = {
    state: { screen: 'poly', won: true },
    openModal: function (m) { modalOpened = m; },
    render: function () {}
  };

  var renderExt = require('../js/scenes/meta/render-extension.js');
  renderExt.setActiveG(mockG);

  // 触发 polywin
  mockG.openModal('polywin');

  assert.strictEqual(winSoundPlayed, true, 'playWinSound triggered immediately');
  assert.ok(mockG.state.polyWaveStart > 0, 'polyWaveStart timestamp recorded');
  assert.strictEqual(modalOpened, null, 'polywin modal delayed during contemplation phase');

  // 恢复
  audio.playWinSound = origWinSound;
});

// Test 27: 连续多关卡通关音画波浪与沉淀期重置保证
t('polyomino victory wave resets cleanly across consecutive levels', function () {
  var audio = require('../js/platform/audio.js');
  var playWinCount = 0;
  var origWinSound = audio.playWinSound;
  audio.playWinSound = function () { playWinCount++; };

  var modalOpened = null;
  var mockG = {
    state: { screen: 'poly', polyIndex: 0, won: true },
    openModal: function (m) { modalOpened = m; },
    render: function () {}
  };

  var renderExt = require('../js/scenes/meta/render-extension.js');
  renderExt.setActiveG(mockG);

  // 1. 关卡 1 通关
  mockG.openModal('polywin');
  assert.strictEqual(playWinCount, 1, 'win sound played for level 1');
  assert.strictEqual(modalOpened, null, 'level 1 modal delayed');
  assert.strictEqual(mockG.state._inPolyWaveDelay, true, 'wave delay flag active');

  // 模拟关卡 1 定时器 1.0 秒结束
  mockG.state._inPolyWaveDelay = false;
  mockG.state.polyWaveStart = 0;
  modalOpened = 'polywin';

  // 2. 玩家点击下一关进入关卡 2
  modalOpened = null;
  mockG.state.polyIndex = 1;
  mockG.state.won = false;

  // 3. 关卡 2 通关：必须再次成功触发波浪与沉淀期！绝不能跳过！
  mockG.state.won = true;
  mockG.openModal('polywin');
  assert.strictEqual(playWinCount, 2, 'win sound MUST be played for level 2 as well');
  assert.strictEqual(modalOpened, null, 'level 2 modal MUST be delayed by wave period');
  assert.strictEqual(mockG.state._inPolyWaveDelay, true, 'wave delay flag active for level 2');

  audio.playWinSound = origWinSound;
});

// Test 28: 经典模式通关 G.checkWin 拦截与 900ms 凝视波浪沉淀期
t('classic mode victory G.checkWin 900ms contemplation delay and board animal wave jumping', function () {
  var audio = require('../js/platform/audio.js');
  var playWinCount = 0;
  var origWinSound = audio.playWinSound;
  audio.playWinSound = function () { playWinCount++; };

  var checkWinCalled = false;
  var confettiSpawned = 0;
  var transforms = [];
  var mockRender = {
    ctx: {
      save: function () { transforms.push('save'); },
      restore: function () { transforms.push('restore'); },
      translate: function (x, y) { transforms.push('translate: ' + Math.round(x) + ' ' + Math.round(y)); },
      scale: function (sx, sy) { transforms.push('scale: ' + sx.toFixed(2)); }
    },
    drawWinOverlay: function () {},
    drawPopupCard: function () {},
    spawnConfetti: function () { confettiSpawned++; },
    drawBoard: function () {},
    _drawAnimalInRect: function () { transforms.push('drawn'); }
  };

  var renderExt = require('../js/scenes/meta/render-extension.js');
  renderExt.attachRenderExtensions(mockRender);

  var mockG = {
    state: {
      screen: 'play',
      puzzleIndex: 0,
      won: false,
      level: { rows: 2, cols: 2, clues: [[4, null], [null, null]], solution: [{ r: 0, c: 0, w: 2, h: 2 }] },
      placed: [{ r: 0, c: 0, w: 2, h: 2 }]
    },
    renderer: mockRender,
    render: function () {},
    checkWin: function () { checkWinCalled = true; mockG.state.won = true; }
  };
  mockRender.G = mockG;
  renderExt.setActiveG(mockG);

  // 1. 经典关卡放置完成触发 checkWin：进入 900ms 凝视沉淀期
  mockG.checkWin();
  assert.strictEqual(playWinCount, 1, 'win sound played for classic mode');
  assert.ok(mockG.state.classicWaveStart > 0, 'classicWaveStart timestamp initialized');
  assert.strictEqual(mockG.state._inClassicWaveDelay, true, 'classic wave delay flag active');
  assert.strictEqual(checkWinCalled, false, 'original checkWin intercepted during contemplation period');

  // 2. 测试棋盘动物贴纸 _drawAnimalInRect 在波浪期的对角线跳动变换
  transforms = [];
  mockG.state.classicWaveStart = Date.now() - 100;
  mockRender._drawAnimalInRect({ r: 0, c: 0, w: 2, h: 2 }, 100, 100, 60, 60, 30);
  assert.ok(transforms.indexOf('save') >= 0, 'ctx.save called during wave jumping');
  assert.ok(transforms.some(function (t) { return t.indexOf('scale: 1.') >= 0; }), 'scale applied for wave bounce');
  assert.ok(transforms.indexOf('restore') >= 0, 'ctx.restore called cleanly');

  // 3. 模拟下一关重置
  mockG.state.puzzleIndex = 1;
  mockG.state.won = false;
  mockRender.drawBoard({}, [], null, {});
  assert.strictEqual(mockG.state.classicWaveStart, 0, 'classicWaveStart reset cleanly for next level');

  audio.playWinSound = origWinSound;
});

// Test 29: 异形模式通关波浪期解除棋盘 clip 边界限制
t('polyomino victory wave disables clip restriction to allow jumping beyond board boundary', function () {
  var renderExt = require('../js/scenes/meta/render-extension.js');
  var clipCalled = false;
  var mockRender = {
    ctx: {
      save: function () {},
      restore: function () {},
      beginPath: function () {},
      rect: function () {},
      clip: function () { clipCalled = true; }
    },
    drawPolyLayer: function () {
      // 内部会调用 this.ctx.clip()
      this.ctx.clip();
    }
  };

  renderExt.attachRenderExtensions(mockRender);

  var mockG = {
    state: { screen: 'poly', polyIndex: 0, polyWaveStart: Date.now() - 100 },
    render: function () {}
  };
  mockRender.G = mockG;
  renderExt.setActiveG(mockG);

  // 在波浪期间调用 drawPolyLayer，验证原有的 clip() 不会被执行（已置为空函数，方块边界能跳出棋盘外）
  mockRender.drawPolyLayer(null, [{ r: 0, c: 0, shape: 'L3' }]);
  assert.strictEqual(clipCalled, false, 'board clipping is cleanly disabled during victory wave, allowing pieces to jump out');
});

// Test 30: 启动失败防护与 0ms 极速首帧秒开验证
t('launch guard: game.js registers top-level error catcher, provides instant first frame splash, and open-data avoids eager coldboot fetch', function () {
  var fs = require('fs');
  var gameSrc = fs.readFileSync(__dirname + '/../game.js', 'utf8');
  var openDataSrc = fs.readFileSync(__dirname + '/../open-data/index.js', 'utf8');

  // 1. game.js 顶层全局未捕获异常与 Promise 拒绝拦截
  assert(gameSrc.indexOf('Launch Guard') !== -1, 'game.js includes top-level Launch Guard');
  assert(gameSrc.indexOf('wx.onError') !== -1, 'game.js registers wx.onError early');
  assert(gameSrc.indexOf('wx.onUnhandledRejection') !== -1, 'game.js registers wx.onUnhandledRejection early');

  // 2. 0ms 极速首帧闪屏绘制
  assert(gameSrc.indexOf('#FFFDF8') !== -1, 'game.js draws cream-yellow first frame splash');
  assert(gameSrc.indexOf('动物方块') !== -1, 'game.js renders title in splash frame');
  assert(gameSrc.indexOf('__fastSplashDone') !== -1, 'game.js marks fast splash done flag');

  // 3. open-data 杜绝冷启动顶层自执行请求云存储抢占网络/CPU
  assert(openDataSrc.indexOf('try {\n  fetchFriendData();\n} catch (e) {}') === -1, 'open-data does not eagerly fetch at cold boot root scope');
  assert(openDataSrc.indexOf("data.command === 'preload'") !== -1, 'open-data cleanly supports post-launch preload');
});

// Test 31: 验证异形模式 (state.mode === 'poly') 下提示按钮扣减道具且精准且可见地填入棋盘
t('poly mode (state.mode === poly) hint button deducts wallet hint and visibly & logically fills board', function () {
  var env = makeWxMock();
  global.wx = env.wx;

  var rescueHandlers = require('../js/scenes/meta/rescue-handlers.js');
  var polyCore = require('../js/core/polyomino.js');
  var Render = require('../js/ui/renderer.js').Render;
  var renderExt = require('../js/scenes/meta/render-extension.js');
  renderExt.attachRenderExtensions(Render);

  var audio = require('../js/platform/audio.js');
  var soundPlayed = false;
  var hapticPlayed = false;
  var origPlaceSound = audio.playPlaceSound;
  var origVibrate = audio.vibrateShort;
  audio.playPlaceSound = function () { soundPlayed = true; };
  audio.vibrateShort = function (type) { if (type === 'light') hapticPlayed = true; };

  var sample = polyCore.polySample(0); // 3x4: L4, T4, T4
  var initialTray = [
    { uid: 'u_l4', id: 'u_l4', shape: 'L4', rot: 0, colorIndex: 0, animalIndex: 1 },
    { uid: 'u_t4_1', id: 'u_t4_1', shape: 'T4', rot: 0, colorIndex: 1, animalIndex: 2 },
    { uid: 'u_t4_2', id: 'u_t4_2', shape: 'T4', rot: 0, colorIndex: 2, animalIndex: 3 }
  ];

  var renderCalls = 0;
  var paintedCellCount = 0;

  var mockRenderer = {
    toastText: null,
    showToast: function (txt) { this.toastText = txt; },
    boardLayout: { x: 20, y: 100, w: 320, h: 240, cell: 80 },
    ctx: {
      save: function () {},
      restore: function () {},
      beginPath: function () {},
      closePath: function () {},
      clip: function () {},
      rect: function () {},
      fillRect: function () {},
      strokeRect: function () {},
      fillText: function () {},
      measureText: function () { return { width: 10 }; },
      globalAlpha: 1
    },
    drawPolyLayer: Render.prototype.drawPolyLayer,
    _paintPolyCover: function (cells) {
      paintedCellCount += (cells || []).length;
    },
    _drawPolyAnimal: function () {}
  };

  var mockG = {
    state: {
      mode: 'poly',
      screen: 'play',
      polyIndex: 0,
      level: sample,
      placed: [],
      polyTray: initialTray.slice(),
      polySelected: null
    },
    wallet: { hints: 3 },
    renderer: mockRenderer,
    hitHandlers: {
      hint: function () { throw new Error('Unwrapped origHintHandler should not be called in poly mode'); }
    },
    openModal: function (m) { this.state.modal = m; },
    closeModal: function () { this.state.modal = null; },
    render: function () {
      renderCalls++;
      // 触发真实渲染逻辑
      mockRenderer.drawPolyLayer(this.state.level, this.state.placed, null, this.state.polyHint);
    }
  };

  mockRenderer.G = mockG;
  renderExt.setActiveG(mockG);
  rescueHandlers.registerRescueHandlers(mockG);

  // 1. 点击第 1 次提示：扣减 1 次提示
  mockG.hitHandlers.hint();
  assert.strictEqual(mockG.wallet.hints, 2, 'wallet hint deducted by 1 (3 -> 2)');
  assert.strictEqual(mockG.state.placed.length, 1, '1 piece logically placed in state.placed');
  assert.strictEqual(mockG.state.polyTray.length, 2, 'polyTray reduced from 3 to 2 pieces');
  assert.strictEqual(mockG.state.placed[0].uid, 'u_l4', 'tray piece u_l4 selected and placed');
  assert.strictEqual(mockG.state.placed[0].shape, 'L4', 'placed piece shape is L4');
  assert.strictEqual(mockG.state.placed[0].rot, 1, 'auto-rotated to solution rot: 1');
  assert.strictEqual(mockG.state.placed[0].r, 0, 'placed at solution r: 0');
  assert.strictEqual(mockG.state.placed[0].c, 0, 'placed at solution c: 0');

  // 逻辑验证：验证该图块符合关卡合法摆放约束，且覆盖相应线索
  var val1 = polyCore.polyValidate(sample, mockG.state.placed[0], []);
  assert.strictEqual(val1.ok, true, 'placed piece passes polyValidate: ' + (val1.reason || ''));

  // 视觉绘制验证：G.render 被调用，且 drawPolyLayer 成功将 4 个骨牌单元格绘制到棋盘上（主图层与果冻缓动微光）
  assert.ok(renderCalls >= 1, 'G.render() was called to trigger visual refresh');
  assert.ok(paintedCellCount >= 4, 'cells visibly painted on board canvas');
  assert.ok(mockRenderer.toastText && mockRenderer.toastText.includes('已精准拼入'), 'feedback toast confirmed');
  assert.strictEqual(soundPlayed, true, 'playPlaceSound played');
  assert.strictEqual(hapticPlayed, true, 'vibrateShort light haptic played');

  // 2. 点击第 2 次提示：放入第 2 块 T4
  soundPlayed = false;
  paintedCellCount = 0;
  mockG.hitHandlers.hint();
  assert.strictEqual(mockG.wallet.hints, 1, 'wallet hint deducted to 1');
  assert.strictEqual(mockG.state.placed.length, 2, '2 pieces now on board');
  assert.strictEqual(mockG.state.polyTray.length, 1, 'polyTray reduced to 1 piece');
  assert.ok(paintedCellCount >= 8, 'both pieces visibly painted on board');

  // 3. 点击第 3 次提示：放入第 3 块 T4，棋盘全部填满，判定通关
  soundPlayed = false;
  paintedCellCount = 0;
  mockG.hitHandlers.hint();
  assert.strictEqual(mockG.wallet.hints, 0, 'wallet hint deducted to 0');
  assert.strictEqual(mockG.state.placed.length, 3, 'all 3 pieces logically placed on board');
  assert.strictEqual(mockG.state.polyTray.length, 0, 'polyTray completely emptied');
  assert.ok(paintedCellCount >= 12, 'all pieces visibly painted on 3x4 board');
  assert.strictEqual(polyCore.polyIsSolved(sample, mockG.state.placed), true, 'polyIsSolved returns true');
  assert.strictEqual(mockG.state.won, true, 'state.won is set to true');
  assert.ok(mockG.state.modal === 'polywin' || mockG.state._inPolyWaveDelay, 'modal transitions to polywin (or enters contemplation wave)');

  // 4. 恢复 mock 函数
  audio.playPlaceSound = origPlaceSound;
  audio.vibrateShort = origVibrate;
});

// Test 32: 严禁使用微信原生 wx.showToast 铁律验证
t('toast-helper strictly prohibits wx.showToast and routes to canvas soft toast', function () {
  var nativeToastCalled = false;
  global.wx = {
    showToast: function () {
      nativeToastCalled = true;
    }
  };

  var toastHelper = require('../js/scenes/meta/toast-helper.js');
  var toastReceived = null;
  var mockG = {
    render: {
      showToast: function (msg, soft, duration) {
        toastReceived = { msg: msg, soft: soft, duration: duration };
      }
    }
  };

  var res = toastHelper.showGameToast(mockG, '已补充 2 次提示！');
  assert.strictEqual(res, true, 'toast was successfully displayed');
  assert.strictEqual(toastReceived.msg, '已补充 2 次提示！');
  assert.strictEqual(toastReceived.soft, true, 'is soft purple pill bubble');
  assert.strictEqual(toastReceived.duration, 3500, 'toast duration unified to 3500ms (3.5s)');
  assert.strictEqual(nativeToastCalled, false, 'wx.showToast MUST NEVER BE CALLED!');

  var Render = require('../js/ui/renderer.js').Render;
  var rInst = Object.create(Render.prototype);
  var tBefore = Date.now();
  rInst.showToast('测试提示', true, 2600);
  assert.ok(rInst.toast.until - tBefore >= 3400 && rInst.toast.until - tBefore <= 3600, 'Render.showToast displays for 3.5s');

  // Even without G.render, it must return false rather than fallback to wx.showToast
  var noRenderG = {};
  var res2 = toastHelper.showGameToast(noRenderG, '测试');
  assert.strictEqual(res2, false, 'safely returns false when no canvas render available');
  assert.strictEqual(nativeToastCalled, false, 'wx.showToast is strictly forbidden');
});

// Test 33: 经典关卡开局 0-6 秒内自动探测边框独占数字与渲染挂载
t('classic level 0-6s fox trait automatically locks border clue and mounts to drawPlay', function () {
  var companionTraits = require('../js/scenes/meta/companion-traits.js');
  var core = require('../js/core');
  var level0 = core.SEED_LEVELS[0]; // 4x4, 4 clues at 4 corners

  var state = {
    screen: 'play',
    rows: level0.rows,
    cols: level0.cols,
    level: level0,
    placed: [],
    won: false
  };

  var mockG = {
    state: state,
    companion: { name: 'fox' }
  };

  companionTraits.onPlayEnter(mockG, state);

  // 1. 验证狐狸开局是否成功从二维数组 level.clues[r][c] 探测到边框/角落独占线索
  assert.ok(state._foxOpeningHint, 'fox opening hint is initialized');
  assert.ok(state._foxOpeningHint.startTs > 0, 'start timestamp is valid');
  assert.ok(state._foxOpeningHint.r === 0 || state._foxOpeningHint.r === 3, 'row is on border');
  assert.ok(state._foxOpeningHint.c === 0 || state._foxOpeningHint.c === 3, 'col is on border');
  assert.strictEqual(state._foxOpeningHint.val, 4, 'clue value is 4');
  assert.ok(state._companionToast && state._companionToast.includes('边框'), 'companion toast announces border lock');

  // 2. 验证 drawCompanionBadge 兼容 boardLayout 格式并绘制多层扩散柔光外晕与核心描边
  var strokeCount = 0;
  var fillCount = 0;
  var mockCtx = {
    save: function () {},
    restore: function () {},
    strokeRect: function () { strokeCount++; },
    fillRect: function () { fillCount++; },
    beginPath: function () {},
    roundRect: function () {},
    stroke: function () { strokeCount++; },
    fill: function () { fillCount++; },
    measureText: function () { return { width: 100 }; },
    fillText: function () {}
  };

  var boardLayout = { x: 40, y: 120, w: 295, h: 295, cell: 73.75 };
  companionTraits.drawCompanionBadge(mockCtx, mockG, state, boardLayout);

  assert.ok(strokeCount >= 2, 'both outer diffuse halo and core breathing stroke are rendered');
  assert.ok(fillCount >= 1, 'soft golden inner glow filled');

  // 3. 验证 8 秒时特质依然停留有效（已从原 6 秒升级为 9 秒停留），9 秒后自然退场
  var originalNow = Date.now;
  Date.now = function () { return state._foxOpeningHint.startTs + 8000; };
  strokeCount = 0;
  companionTraits.drawCompanionBadge(mockCtx, mockG, state, boardLayout);
  assert.ok(strokeCount >= 2, 'fox opening hint remains visible and active at 8 seconds');

  Date.now = function () { return state._foxOpeningHint.startTs + 9500; };
  strokeCount = 0;
  companionTraits.drawCompanionBadge(mockCtx, mockG, state, boardLayout);
  assert.strictEqual(strokeCount, 0, 'fox opening hint gracefully fades out after 9 seconds');
  Date.now = originalNow;

  // 4. 验证玩家放置方块后，开局微光温和退场
  state.placed.push({ r: 0, c: 0, w: 2, h: 2 });
  companionTraits.drawCompanionBadge(mockCtx, mockG, state, boardLayout);
  assert.strictEqual(state._foxOpeningHint, null, 'fox opening hint gracefully retires after player starts placing');
});

// Test 34: 验证经典模式过关结算“再领2次提示”点击观看广告后发奖且弹窗不自动跳转下一关
t('classic win_double claim awards +2 hints and keeps win modal open without auto-advancing', function () {
  var ads = require('../js/platform/ads.js');
  var origShowAd = ads.showRewardedAd;
  ads.showRewardedAd = function (onSuccess) {
    if (typeof onSuccess === 'function') onSuccess();
  };

  var chestHandlers = require('../js/scenes/meta/handlers/chest-handlers.js');
  var nextCalled = false;
  var renderCalled = 0;

  var mockG = {
    screen: 'win',
    state: {
      screen: 'win',
      win: { doubled: false },
      canDouble: true,
      doubleClaimed: false
    },
    wallet: { hints: 3 },
    hitHandlers: {
      win_next: function () { nextCalled = true; }
    },
    renderer: {
      toastText: null,
      showToast: function (t) { this.toastText = t; }
    },
    render: function () { renderCalled++; }
  };

  chestHandlers.registerChestHandlers(mockG);

  assert.ok(typeof mockG.hitHandlers.win_double === 'function', 'win_double handler registered');

  // 触发领取双倍提示
  mockG.hitHandlers.win_double();

  // 验证发放 2 次提示
  assert.strictEqual(mockG.wallet.hints, 5, 'hints increased by 2 (3 -> 5)');
  assert.strictEqual(mockG.state.doubleClaimed, true, 'doubleClaimed set to true');
  assert.strictEqual(mockG.state.win.doubled, true, 'win.doubled set to true');
  assert.strictEqual(mockG.state.win.doubleClaimed, true, 'win.doubleClaimed set to true');
  assert.ok(mockG.renderer.toastText && mockG.renderer.toastText.includes('2 次提示'), 'toast displays +2 hints');
  assert.ok(renderCalled >= 1, 'modal re-rendered to update button state');

  // 核心预期验证：绝对不可自动调用 win_next 跳转下一关！
  assert.strictEqual(nextCalled, false, 'win_next was NOT called; modal stays open for player to click');

  ads.showRewardedAd = origShowAd;
});

// Test 35: 验证首次进入游戏时默认伙伴为熊猫 (panda)，不触发狐狸光晕；只有当出战伙伴是狐狸时才激活机智直觉
t('default companion is panda from mascot without fox halo; fox halo only triggers when fox is active', function () {
  var companionTraits = require('../js/scenes/meta/companion-traits.js');
  var core = require('../js/core');
  var level0 = core.SEED_LEVELS[0];

  // 1. 模拟首次进入游戏：G.companion 为 { animal: 'panda' }，未特别选择伙伴
  var statePanda = {
    screen: 'play',
    rows: level0.rows,
    cols: level0.cols,
    level: level0,
    placed: []
  };
  var mockGPanda = {
    companion: { animal: 'panda', chosen: false },
    mascot: { animal: 'panda' }
  };

  assert.strictEqual(companionTraits.getActiveCompanionKey(mockGPanda), 'panda', 'active companion key resolves to panda');
  companionTraits.onPlayEnter(mockGPanda, statePanda);
  assert.strictEqual(statePanda._foxOpeningHint, undefined, 'fox opening hint is NOT triggered for panda');
  assert.strictEqual(statePanda._activeCompanionKey, 'panda', 'state._activeCompanionKey is panda');

  // 2. 模拟玩家切换出战伙伴为小狐狸 (fox)
  var stateFox = {
    screen: 'play',
    rows: level0.rows,
    cols: level0.cols,
    level: level0,
    placed: []
  };
  var mockGFox = {
    companion: { animal: 'fox', chosen: true }
  };

  assert.strictEqual(companionTraits.getActiveCompanionKey(mockGFox), 'fox', 'active companion key resolves to fox');
  companionTraits.onPlayEnter(mockGFox, stateFox);
  assert.ok(stateFox._foxOpeningHint, 'fox opening hint is properly triggered when fox is active companion');
  assert.strictEqual(stateFox._activeCompanionKey, 'fox', 'state._activeCompanionKey is fox');
});

// Test 36: 验证出战猫头鹰伙伴时，玩家划选冲突与非法放置触发夜行洞察淡紫柔光警示闭环
t('owl companion triggers night-insight purple halo warning on placement conflict', function () {
  var companionTraits = require('../js/scenes/meta/companion-traits.js');
  var core = require('../js/core');
  var level0 = core.SEED_LEVELS[0];

  // 1. 设置出战伙伴为猫头鹰 (owl)
  var state = {
    screen: 'play',
    rows: level0.rows,
    cols: level0.cols,
    level: level0,
    placed: [],
    history: []
  };

  var renderCount = 0;
  var mockG = {
    companion: { animal: 'owl' },
    state: state,
    render: function () { renderCount++; },
    placeRect: function (rect) {
      // 模拟底层校验：若面积与数字不符，校验失败返回 false
      var chk = core.validatePlacement(level0, rect, state.placed);
      if (!chk.ok) return false;
      state.placed.push(rect);
      return true;
    }
  };

  // 挂接猫头鹰冲突感知
  companionTraits.setActiveG(mockG);
  companionTraits.hookPlaceRect(mockG);

  // 验证当前出战伙伴识别为 owl
  assert.strictEqual(companionTraits.getActiveCompanionKey(mockG), 'owl', 'active companion is owl');
  companionTraits.onPlayEnter(mockG, state);
  assert.strictEqual(state._activeCompanionKey, 'owl', 'state active companion key is owl');

  // 2. 模拟玩家正常放置一个合法方块 (2x2)
  var okRect = { r: 0, c: 0, w: 2, h: 2 };
  var resOk = mockG.placeRect(okRect);
  assert.strictEqual(resOk, true, 'valid placement succeeds');
  assert.strictEqual(state._owlConflictHighlight, undefined, 'no conflict triggered for valid placement');

  // 3. 模拟玩家划选冲突方块（例如重叠已有方块或面积不符的 3x3 矩形）
  var conflictRect = { r: 0, c: 0, w: 3, h: 3 };
  var resConflict = mockG.placeRect(conflictRect);
  assert.strictEqual(resConflict, false, 'conflicting placement returns false');

  // 验证猫头鹰夜行洞察高亮和气泡生效
  assert.ok(state._owlConflictHighlight, 'owl conflict highlight data is populated');
  assert.strictEqual(state._owlConflictHighlight.r, 0);
  assert.strictEqual(state._owlConflictHighlight.c, 0);
  assert.strictEqual(state._owlConflictHighlight.w, 3);
  assert.strictEqual(state._owlConflictHighlight.h, 3);
  assert.ok(state._companionToast && state._companionToast.includes('猫头鹰'), 'toast displays owl friendly warning');
  assert.ok(renderCount >= 1, 'render triggered for immediate visual feedback');

  // 4. 验证 Canvas 绘制淡紫柔光线框
  var strokeColors = [];
  var fillColors = [];
  var mockCtx = {
    save: function () {},
    restore: function () {},
    beginPath: function () {},
    stroke: function () { strokeColors.push(this.strokeStyle); },
    fill: function () { fillColors.push(this.fillStyle); },
    strokeRect: function () { strokeColors.push(this.strokeStyle); },
    fillRect: function () { fillColors.push(this.fillStyle); },
    roundRect: function () {},
    rect: function () {},
    measureText: function () { return { width: 120 }; },
    fillText: function () {}
  };
  var boardLayout = { bx: 20, by: 100, bw: 320, cell: 44 };

  companionTraits.drawCompanionBadge(mockCtx, mockG, state, boardLayout);
  assert.ok(strokeColors.length >= 2, 'rendered both outer diffuse glow and core purple stroke');
  assert.ok(strokeColors.some(function (c) { return c && (c.includes('9B7BFF') || c.includes('B99BFF')); }), 'rendered purple strokes');
  assert.ok(fillColors.length >= 2, 'rendered soft purple inner fill and toast background');

  // 5. 验证 5 秒内高亮停留，5 秒后自然退场
  var originalNow = Date.now;
  Date.now = function () { return state._owlConflictHighlight.ts + 4600; };
  strokeColors = [];
  companionTraits.drawCompanionBadge(mockCtx, mockG, state, boardLayout);
  assert.ok(strokeColors.length >= 2, 'owl conflict highlight active at 4.6s (>= 5s)');

  Date.now = function () { return state._owlConflictHighlight.ts + 5100; };
  strokeColors = [];
  companionTraits.drawCompanionBadge(mockCtx, mockG, state, boardLayout);
  assert.strictEqual(strokeColors.length, 0, 'owl conflict highlight faded out after 5s');
  Date.now = originalNow;

  // 5b. 验证空白区（无数字）与 1x1 轻点不误报“冲突”，面积不符给出精准格数提示
  state._owlConflictHighlight = undefined;
  state._companionToast = null;
  // 1x1 误触轻点（右下空白格 1x1）静默不触发
  var strayTap = { r: 2, c: 2, w: 1, h: 1 };
  assert.strictEqual(mockG.placeRect(strayTap), false);
  assert.strictEqual(state._owlConflictHighlight, undefined, '1x1 stray tap stays silent');
  assert.strictEqual(state._companionToast, null, '1x1 stray tap produces no owl toast');

  // 第 2 关同样案例：纯空白 2 格（无数字）不标冲突紫框，且文案不误说“有冲突”
  var level1 = core.SEED_LEVELS[1];
  var stateL2 = { screen: 'play', rows: level1.rows, cols: level1.cols, level: level1, placed: [] };
  var mockGL2 = {
    companion: { animal: 'owl' },
    state: stateL2,
    render: function () {},
    placeRect: function (rect) { return core.validatePlacement(level1, rect, stateL2.placed).ok; }
  };
  companionTraits.hookPlaceRect(mockGL2);
  companionTraits.onPlayEnter(mockGL2, stateL2);
  // 找 Level 2 中两个相邻空白格
  var blankRect = null;
  for (var br = 0; br < level1.rows && !blankRect; br++) {
    for (var bc = 0; bc < level1.cols - 1 && !blankRect; bc++) {
      if (level1.clues[br][bc] == null && level1.clues[br][bc + 1] == null) blankRect = { r: br, c: bc, w: 2, h: 1 };
    }
  }
  if (!blankRect) blankRect = { r: 0, c: 0, w: 1, h: 2 };
  assert.strictEqual(mockGL2.placeRect(blankRect), false);
  assert.strictEqual(stateL2._owlConflictHighlight, null, 'blank no-clue drag does not trigger conflict box');
  assert.ok(stateL2._companionToast && stateL2._companionToast.indexOf('数字') !== -1 && stateL2._companionToast.indexOf('冲突') === -1,
    'blank no-clue drag prompts to cover a clue instead of saying conflict: ' + stateL2._companionToast);

  // 面积不符：精确指出目标数字与当前格数（level0: (0,0) 为 4，选 1x2 不够 4 格）
  state._owlConflictHighlight = undefined;
  state.placed = [];
  var mismatchRect = { r: 0, c: 0, w: 2, h: 1 };
  assert.strictEqual(mockG.placeRect(mismatchRect), false);
  assert.ok(state._companionToast && state._companionToast.indexOf('4') !== -1 && state._companionToast.indexOf('2') !== -1,
    'area mismatch gives exact clue vs current cell count: ' + state._companionToast);

  // 6. 验证出战伙伴为其他动物（如熊猫）时，非法放置不触发猫头鹰警示
  var statePanda = { screen: 'play', rows: 4, cols: 4, level: level0, placed: [] };
  var mockGPanda = {
    companion: { animal: 'panda' },
    state: statePanda,
    placeRect: function () { return false; }
  };
  companionTraits.hookPlaceRect(mockGPanda);
  companionTraits.onPlayEnter(mockGPanda, statePanda);
  mockGPanda.placeRect(conflictRect);
  assert.strictEqual(statePanda._owlConflictHighlight, undefined, 'no owl highlight triggered when companion is panda');
});

// Test 37: dev test commands are isolated, do not alter normal gameplay unless invoked, and maintain state lifecycle consistency
t('dev test commands are isolated, do not alter normal gameplay unless invoked, and maintain state lifecycle consistency', function () {
  var companionTraits = require('../js/scenes/meta/companion-traits.js');
  var env = makeWxMock();
  global.wx = env.wx;

  // 1. 验证常规状态下未调用测试指令时，无任何副作用注入
  var normalState = { screen: 'home', levelIndex: 0, level: null };
  var normalG = { state: normalState, companion: { animal: 'panda' } };
  companionTraits.setActiveG(normalG);
  assert.strictEqual(normalState.screen, 'home', 'screen remains untouched before invocation');
  assert.strictEqual(normalState.level, null, 'level is null before invocation');

  // 2. 验证调用 testCompanionScenario 时的状态流转和关卡生命周期注入
  var resTurtle = companionTraits.testCompanionScenario('turtle');
  assert.ok(resTurtle.includes('turtle'), 'returned success message for turtle');
  assert.strictEqual(normalState.screen, 'play', 'screen transitioned to play');
  assert.strictEqual(normalState.levelIndex, 23, 'levelIndex correctly set to 23 (Level 24)');
  assert.strictEqual(normalState.level.timeLimit, 75, 'timed level correctly loaded');
  assert.strictEqual(normalState.won, false, 'won flag clean');
  assert.strictEqual(normalState.placed.length, 0, 'placed array empty and ready for play');

  // 3. 验证出战伙伴持久化存储已同向同步
  var saved = JSON.parse(env.wx.getStorageSync('animal_squares_companion_v1'));
  assert.strictEqual(saved.animal, 'turtle', 'storage synced to turtle');
  assert.strictEqual(saved.chosen, true);

  // 4. 验证企鹅跳至第 44 关 (index: 43) 冰格关卡
  var resPenguin = companionTraits.testCompanionScenario('penguin');
  assert.strictEqual(normalState.levelIndex, 43, 'levelIndex correctly set to 43 (Level 44)');
  assert.ok(normalState.level.ice && normalState.level.ice.length > 0, 'ice grid level correctly loaded');
});

// Test 38: in-game pure UI trait test modal and floating button interaction
t('in-game pure UI trait test modal and floating button interaction behaves cleanly', function () {
  var traitModal = require('../js/scenes/meta/trait-test-modal.js');
  // 默认生产环境关闭特质测试
  assert.strictEqual(traitModal.isTraitTestEnabled(), false, 'trait test is disabled by default');

  // 临时在测试上下文中开启以验证交互行为
  traitModal.setTraitTestEnabled(true);
  var env = makeWxMock();
  global.wx = env.wx;

  var state = { screen: 'home', modal: null, levelIndex: 0 };
  var mockG = {
    state: state,
    companion: { animal: 'panda' },
    hitHandlers: {},
    render: function () {}
  };

  traitModal.registerDevTraitHitHandlers(mockG);

  // 验证向输入系统声明了弹窗点击前缀白名单，确保 input.js 在 modal 打开时不拦截选项点击
  assert.strictEqual(mockG.MODAL_PREFIX['dev_traits'], 'dev_', 'dev_traits MODAL_PREFIX registered for input.js router');

  // 1. 点击主界面悬浮按钮 [🐾 特质测试] 唤起弹窗
  assert.strictEqual(typeof mockG.hitHandlers.dev_traits_toggle, 'function');
  mockG.hitHandlers.dev_traits_toggle();
  assert.strictEqual(state.modal, 'dev_traits', 'dev trait modal opened');

  // 2. 点击海龟选项，直接换上海龟并进入第 24 关
  mockG.hitHandlers.dev_pick_turtle();
  assert.strictEqual(state.modal, null, 'modal closed after picking turtle');
  assert.strictEqual(state.screen, 'play', 'transitioned to play');
  assert.strictEqual(state.levelIndex, 23, 'jumped to Level 24');
  assert.strictEqual(state.level.timeLimit, 75, 'turtle timed level loaded');

  // 3. 点击企鹅选项，直接换上企鹅并进入第 44 关
  mockG.hitHandlers.dev_pick_penguin();
  assert.strictEqual(state.levelIndex, 43, 'jumped to Level 44');
  assert.ok(state.level.ice && state.level.ice.length > 0, 'ice level loaded');

  // 4. 点击关闭按钮正常关闭弹窗
  mockG.hitHandlers.dev_traits_toggle();
  assert.strictEqual(state.modal, 'dev_traits');
  mockG.hitHandlers.close_dev_traits();
  assert.strictEqual(state.modal, null);

  // 验证完毕后恢复关闭状态
  traitModal.setTraitTestEnabled(false);
});

// Test 39: 验证每日挑战中途恢复（继续挑战）点击后立即关闭弹窗且绝不闪现图1开始挑战弹窗
t('daily challenge resume confirmation dismisses cleanly without flashing howto/start card', function () {
  var mockRender = {
    setTransition: function () {}
  };
  var mockState = {
    mode: 'daily',
    screen: 'play',
    modal: 'dailyintro',
    dailyIntroKind: 'resume',
    dailyAccMs: 91000,
    dailyResumeAt: 0,
    transition: { kind: 'sheet', opening: false }
  };
  var clockResumed = false;
  var progressSaved = false;

  var mockG = {
    state: mockState,
    render: mockRender,
    hitHandlers: {},
    resumeDailyClock: function () { clockResumed = true; },
    saveDailyProgress: function () { progressSaved = true; }
  };

  var dailyModule = require('../js/scenes/daily.js');
  dailyModule(mockG);

  // 模拟点击图2中的「继续」按钮 (dintro_start)
  assert.strictEqual(typeof mockG.hitHandlers.dintro_start, 'function', 'dintro_start registered');
  mockG.hitHandlers.dintro_start();

  // 1. 验证 modal 和 dailyIntroKind 立即同步重置为 null，杜绝退场帧 fallback 绘制图1
  assert.strictEqual(mockState.modal, null, 'modal instantly cleared to null');
  assert.strictEqual(mockState.dailyIntroKind, null, 'dailyIntroKind instantly cleared to null');
  assert.strictEqual(mockState.transition, null, 'sheet transition cleared');

  // 2. 验证每日挑战计时器正确恢复 (dailyResumeAt 记录当前开始时间戳)
  assert.ok(mockState.dailyResumeAt > 0, 'daily clock resumed');
});

// Test 40: 🐧 企鹅真机 state 结构（无 state.rows/cols）、跨关重置与断点续玩防重复破冰
t('penguin melts ice on real state without state.rows/cols and resets across levels', function () {
  var companionTraits = require('../js/scenes/meta/companion-traits.js');
  var core = require('../js/core');
  var iceL1 = core.generateVariantLevel(11, 'ice');
  var iceL2 = core.generateVariantLevel(43, 'ice');

  function makeMockRender(G) {
    function R() {
      this.G = G;
      this.boardLayout = { x: 40, y: 120, w: 280, h: 280, cell: 48 };
      this.ctx = {
        save: function () {}, restore: function () {}, beginPath: function () {},
        roundRect: function () {}, stroke: function () {}, fill: function () {},
        strokeRect: function () {}, fillRect: function () {},
        measureText: function () { return { width: 80 }; }, fillText: function () {}
      };
    }
    R.prototype.drawPlay = function () {};
    companionTraits.attachToRender(R);
    return new R();
  }

  // 真机 state 不携带 rows/cols 属性，仅在 level 上
  var st = {
    screen: 'play',
    mode: 'main',
    modal: null,
    level: iceL1,
    placed: [],
    melted: {}
  };
  var iceBreaks = [];
  var G = {
    companion: { animal: 'penguin' },
    state: st,
    render: { spawnIceBreak: function (r, c) { iceBreaks.push({ r: r, c: c }); } }
  };
  var rdr = makeMockRender(G);

  // 第 1 个冰格关：应自动破冰 1 格
  rdr.drawPlay(st, {});
  assert.strictEqual(Object.keys(st.melted).length, 1, 'penguin melts 1 ice cell on real state without rows/cols');
  assert.strictEqual(iceBreaks.length, 1, 'spawnIceBreak called once on level 1');

  // 切到第 2 个冰格关（模拟过关切下一关）：必须清空状态并再次破冰 1 格
  st.level = iceL2;
  st.melted = {};
  st.placed = [];
  rdr.drawPlay(st, {});
  assert.strictEqual(Object.keys(st.melted).length, 1, 'penguin also melts 1 ice cell on subsequent ice level');
  assert.strictEqual(iceBreaks.length, 2, 'spawnIceBreak called again on level 2');

  // 断点续玩已有已融化冰格或已放块时，不应额外白送融化
  companionTraits.resetCompanionState(st);
  var firstIceKey = null;
  for (var ir = 0; ir < iceL2.rows && !firstIceKey; ir++) {
    for (var ic = 0; ic < iceL2.cols && !firstIceKey; ic++) {
      if (core.isIceCell(iceL2, ir, ic)) firstIceKey = ir + ',' + ic;
    }
  }
  assert.ok(firstIceKey, 'found a real ice cell in iceL2');
  st.melted = {};
  st.melted[firstIceKey] = 12345;
  rdr.drawPlay(st, {});
  assert.strictEqual(Object.keys(st.melted).length, 1, 'penguin skips auto-melt when resuming already melted board');
});

// Test 41: 🐢 海龟跨关、限时失败 retryTimed 与棋盘重置 on.reset 的 +10s 精确语义
t('turtle applies +10s across levels and on retryTimed without double-adding on board reset', function () {
  var companionTraits = require('../js/scenes/meta/companion-traits.js');
  var installLevel = require('../js/scenes/level.js');
  var core = require('../js/core');
  var timedL1 = core.generateVariantLevel(23, 'timed');
  var timedL2 = core.generateVariantLevel(31, 'timed');
  var baseMs1 = (timedL1.timeLimit || core.timeLimitFor(timedL1.rows, timedL1.cols)) * 1000;
  var baseMs2 = (timedL2.timeLimit || core.timeLimitFor(timedL2.rows, timedL2.cols)) * 1000;

  var st = {
    screen: 'play', mode: 'main', modal: null, level: timedL1,
    placed: [], history: [], melted: {}, solved: false, nextId: 1,
    stats: null, timer: { limitMs: baseMs1, leftMs: baseMs1, relaxed: false, fired: false }
  };
  var G = {
    VARIANT_SEEN_KEY: 'v_test',
    variantSeenRec: { seen: {} },
    state: st,
    wallet: { cleared: 35, reached: 35 },
    companion: { animal: 'turtle' },
    hitHandlers: {},
    openModal: function (m) { st.modal = m; },
    closeModal: function () { st.modal = null; },
    pendingNewAnimals: function () { return []; },
    pickAnimalIndex: function () { return 0; },
    pickAnimalIndexFor: function () { return 0; },
    resolveRollcall: function () {},
    resetBoardState: function () { st.placed = []; st.history = []; st.melted = {}; },
    checkWin: function () {},
    saveBoardProgress: function () {},
    render: {
      stopParade: function () {}, showToast: function () {}, showScenePill: function () {},
      spawnComboPop: function () {}, flashInvalid: function () {}, spawnIceBreak: function () {},
      G: null
    }
  };
  G.render.G = G;
  installLevel(G);

  function R() {
    this.G = G;
    this.boardLayout = { x: 40, y: 120, w: 280, h: 280, cell: 48 };
    this.ctx = {
      save: function () {}, restore: function () {}, beginPath: function () {},
      roundRect: function () {}, stroke: function () {}, fill: function () {},
      strokeRect: function () {}, fillRect: function () {},
      measureText: function () { return { width: 80 }; }, fillText: function () {}
    };
  }
  R.prototype.drawPlay = function () {};
  companionTraits.attachToRender(R);
  var rdr = new R();

  // 1. 首次进入限时关 1 -> +10s
  rdr.drawPlay(st, G.wallet);
  assert.strictEqual(st.timer.limitMs, baseMs1 + 10000, 'turtle adds +10s on timed level 1');

  // 2. 棋盘重置 (on.reset)：时钟不重置，因此不能重复 +10s
  st.placed.push({ r: 0, c: 0, w: 1, h: 1 });
  G.hitHandlers.reset();
  rdr.drawPlay(st, G.wallet);
  assert.strictEqual(st.timer.limitMs, baseMs1 + 10000, 'board reset preserves +10s without stacking +20s');

  // 3. 限时失败点击再试一次 (timeup_retry)：时钟回到 base + 10s
  st.modal = 'timeup';
  G.hitHandlers.timeup_retry();
  rdr.drawPlay(st, G.wallet);
  assert.strictEqual(st.timer.limitMs, baseMs1 + 10000, 'retryTimed restores exactly base + 10s');
  assert.strictEqual(st.timer.leftMs, baseMs1 + 10000, 'retryTimed restores leftMs to base + 10s');

  // 4. 切换到另一道限时关 2：再次获得 +10s
  st.level = timedL2;
  st.timer = { limitMs: baseMs2, leftMs: baseMs2, relaxed: false, fired: false };
  rdr.drawPlay(st, G.wallet);
  assert.strictEqual(st.timer.limitMs, baseMs2 + 10000, 'turtle also adds +10s on timed level 2');
});

// Test 42: 🦊 狐狸跳过 seed 预置块且不在首帧自清、跨关清空残留、弹窗关闭后再启动计时
t('fox handles seed levels, modal deferral, and cross-level state cleanup properly', function () {
  var companionTraits = require('../js/scenes/meta/companion-traits.js');
  var core = require('../js/core');

  function makeMockRender(G) {
    function R() {
      this.G = G;
      this.boardLayout = { x: 40, y: 120, w: 280, h: 280, cell: 48 };
      this.ctx = {
        save: function () {}, restore: function () {}, beginPath: function () {},
        roundRect: function () {}, stroke: function () {}, fill: function () {},
        strokeRect: function () {}, fillRect: function () {},
        measureText: function () { return { width: 80 }; }, fillText: function () {}
      };
    }
    R.prototype.drawPlay = function () {};
    companionTraits.attachToRender(R);
    return new R();
  }

  // 构造带预置锁块的关卡，且预置块已经覆盖左上角线索 (0,0)
  var levelSeed = {
    rows: 4, cols: 4, rule: 'seed',
    clues: [
      [4, null, null, null],
      [null, null, null, 2],
      [null, null, null, null],
      [null, null, 4, null]
    ],
    seeds: [{ r: 0, c: 0, h: 2, w: 2 }]
  };
  var seedPlaced = core.initialSeedPlaced(levelSeed, 1);
  var st = {
    screen: 'play', mode: 'daily', modal: 'dailyintro',
    level: levelSeed, placed: seedPlaced.slice()
  };
  var G = { companion: { animal: 'fox' }, state: st };
  var rdr = makeMockRender(G);

  // 1. dailyintro 弹窗未关前，狐狸不提前触发计时与光圈
  rdr.drawPlay(st, {});
  assert.strictEqual(st._foxOpeningHint || null, null, 'fox waits while dailyintro modal is open');

  // 2. 关闭弹窗后首帧绘制：跳过被 seed 覆盖的 (0,0)，选中未覆盖的线索，且不因 placed 含 locked 块而被首帧抹除
  st.modal = null;
  rdr.drawPlay(st, {});
  assert.ok(st._foxOpeningHint, 'fox hint initialized after modal dismisses');
  assert.ok(!(st._foxOpeningHint.r === 0 && st._foxOpeningHint.c === 0), 'fox skips clue already covered by seed block');
  // 再绘制一帧验证光圈仍保持显示
  rdr.drawPlay(st, {});
  assert.ok(st._foxOpeningHint, 'fox hint stays alive on seed level before player places own block');

  // 3. 玩家自己落下一块后，狐狸光圈退场
  st.placed.push({ r: 1, c: 2, w: 2, h: 1, locked: false });
  rdr.drawPlay(st, {});
  assert.strictEqual(st._foxOpeningHint, null, 'fox hint retires after player places a non-locked block');

  // 4. 在上一关提示仍激活时直接切关，应清除残留并重新锁定新关卡线索
  st.placed = seedPlaced.slice();
  companionTraits.resetCompanionState(st);
  rdr.drawPlay(st, {});
  assert.ok(st._foxOpeningHint, 'fox active again before transition');
  var prevHint = st._foxOpeningHint;
  var levelNext = core.SEED_LEVELS[0];
  st.level = levelNext;
  st.placed = [];
  rdr.drawPlay(st, {});
  assert.ok(st._foxOpeningHint && st._foxOpeningHint !== prevHint, 'fox cleanly resets and picks clue for new level');
});

// Test 43: 验证常规模式棋盘垂直居中对齐屏幕中线且上下边界安全，异形模式保底避让拼块托盘
t('computeBoardLayout centers classic board vertically on screen while preserving safe margins', function () {
  var Render = require('../js/ui/renderer.js').Render;
  require('../js/scenes/level-view.js');
  var rdr = Object.create(Render.prototype);
  rdr.W = 390;
  rdr.H = 844;
  rdr.insets = { contentTop: 44, safeBottom: 34 };

  var bl4 = rdr.computeBoardLayout({ rows: 4, cols: 4 });
  var mid4 = bl4.y + bl4.h / 2;
  assert.ok(Math.abs(mid4 - (rdr.H / 2 + 16)) <= 1, '4x4 classic board vertically balanced (+16px from mid): ' + mid4);
  assert.ok(bl4.y - bl4.boardFramePad >= bl4.levelTagY + bl4.levelTagH + bl4.gapTagBoard, '4x4 board clears levelTag');
  assert.ok(bl4.y + bl4.h + 36 <= bl4.toolbarY, '4x4 board clears lifted bottom toolbar');
  assert.strictEqual(bl4.toolbarY, rdr.H - bl4.toolbarH - rdr.insets.safeBottom - 32, 'classic/daily toolbar lifted cleanly by 32px');

  var bl5 = rdr.computeBoardLayout({ rows: 5, cols: 5 });
  var mid5 = bl5.y + bl5.h / 2;
  assert.ok(Math.abs(mid5 - (rdr.H / 2 + 16)) <= 1, '5x5 classic board vertically balanced (+16px from mid): ' + mid5);
  assert.strictEqual(bl5.toolbarY, bl4.toolbarY, 'toolbar position stays consistent across board sizes');

  var blPoly = rdr.computeBoardLayout({ rows: 4, cols: 4, rule: 'poly', pieces: ['L3', 'L3', 'L3', 'L3'] });
  assert.ok(blPoly.trayH > 0, 'poly board reserves tray height');
  assert.ok(blPoly.y + blPoly.h + blPoly.boardBottomPad + blPoly.gapBoardBot <= blPoly.trayY, 'poly board 3D lip stays safely above piece tray');
  assert.strictEqual(blPoly.toolbarY, rdr.H - blPoly.toolbarH - rdr.insets.safeBottom, 'poly toolbar stays anchored at bottom for tray room');

  // 紧凑屏 & 竖长棋盘极值检查：上下外框与立体底唇均需保持 >= 12px 安全间距
  var compact = Object.create(Render.prototype);
  compact.W = 320;
  compact.H = 568;
  compact.insets = { contentTop: 20, safeBottom: 0 };
  var blTall = compact.computeBoardLayout({ rows: 12, cols: 9 });
  assert.ok(blTall.y - blTall.boardFramePad >= blTall.levelTagY + blTall.levelTagH + blTall.gapTagBoard, '12x9 tall classic board clears levelTag on compact screen');
  assert.ok(blTall.y + blTall.h + blTall.boardBottomPad + blTall.gapBoardBot <= blTall.toolbarY, '12x9 tall classic 3D lip clears toolbar on compact screen');
  var blPolyTall = compact.computeBoardLayout({ rows: 4, cols: 6, rule: 'poly', pieces: ['L3', 'L3', 'L3', 'L3', 'L3', 'L3'] });
  assert.ok(blPolyTall.y - blPolyTall.boardFramePad >= blPolyTall.levelTagY + blPolyTall.levelTagH + blPolyTall.gapTagBoard, 'poly 4x6 board clears levelTag on compact screen');
  assert.ok(blPolyTall.y + blPolyTall.h + blPolyTall.boardBottomPad + blPolyTall.gapBoardBot <= blPolyTall.trayY, 'poly 4x6 3D lip clears tray label on compact screen');
});

// Test 44: 微信头像授权在后台关闭/返回空信息/只读原生按钮/切后台回收等场景均可靠弹出降级提示
t('user-info auth always surfaces fallback toast when WeChat avatar is unavailable', function () {
  var toasts = [];
  var nativeTapCb = null;
  var hideCbs = [];
  var createCalls = 0;
  var getUserInfoMode = 'fail';

  // 1. native-shield 封装 read-only 原生按钮对象 & onHide 销毁重建
  var prevWx = global.wx;
  global.wx = {
    createUserInfoButton: function (opts) {
      createCalls++;
      // 模拟真机原生冻结对象，直接修改属性会抛出 TypeError
      return Object.freeze({
        style: { left: opts.style.left, top: opts.style.top },
        show: function () {},
        hide: function () {},
        onTap: function (cb) { nativeTapCb = cb; },
        destroy: function () {}
      });
    },
    getUserInfo: function (opts) {
      if (getUserInfoMode === 'fail' && opts.fail) {
        opts.fail({ errMsg: 'getUserInfo:fail scope unauthorized', errno: 1025 });
      } else if (getUserInfoMode === 'empty' && opts.success) {
        opts.success({ userInfo: { avatarUrl: '', nickName: '' } });
      }
    },
    onHide: function (cb) { hideCbs.push(cb); }
  };

  delete require.cache[require.resolve('../js/scenes/meta/native-shield.js')];
  var nativeShield = require('../js/scenes/meta/native-shield.js');
  nativeShield.patchNativeComponentSingleton();

  delete require.cache[require.resolve('../js/platform/user-info.js')];
  var installUserInfo = require('../js/platform/user-info.js');

  function makeMockG() {
    toasts = [];
    return {
      state: { screen: 'welcome', modal: null, transition: null },
      mascot: { animal: 'panda', avatarUrl: '', nickName: '' },
      mascotView: function () { return this.mascot; },
      beginTransition: function () {},
      closeModal: function () {},
      render: {
        W: 390, H: 844,
        welcomeAvatarRect: { x: 140, y: 180, w: 110, h: 90 },
        showToast: function (msg) { toasts.push(msg); },
        setMascot: function () {}
      }
    };
  }

  var G1 = makeMockG();
  installUserInfo(G1);
  G1.syncMascotAuthButton(false);
  assert.ok(G1.userInfoButton, 'frozen native UserInfoButton wrapped without throwing');
  assert.strictEqual(createCalls, 1);

  // 场景 A: onTap 返回 :ok 但无 userInfo，且 wx.getUserInfo fail → 弹出降级提示
  nativeTapCb({ errMsg: 'getUserInfo:ok' });
  assert.strictEqual(toasts[toasts.length - 1], '暂时无法获取头像，先用漂亮脸蛋');

  // 场景 B: onTap 返回无 avatarUrl 的空 userInfo → 弹出降级提示
  nativeTapCb({ errMsg: 'getUserInfo:ok', userInfo: { avatarUrl: '', nickName: '' } });
  assert.strictEqual(toasts[toasts.length - 1], '暂时无法获取头像，先用漂亮脸蛋');

  // 场景 C: onTap 返回空对象或 errno → 弹出降级提示
  nativeTapCb({});
  assert.strictEqual(toasts[toasts.length - 1], '暂时无法获取头像，先用漂亮脸蛋');
  nativeTapCb({ errno: 1025 });
  assert.strictEqual(toasts[toasts.length - 1], '暂时无法获取头像，先用漂亮脸蛋');

  // 场景 D: 切后台触发 native-shield onHide 销毁按钮，回到前台 syncMascotAuthButton 能识别已销毁并重建
  hideCbs.forEach(function (fn) { fn(); });
  G1.syncMascotAuthButton(false);
  assert.strictEqual(createCalls, 2, 'recreates UserInfoButton after onHide teardown');

  // 场景 E: createUserInfoButton 创建时直接抛异常被盾吞掉返回 null → 点击 welcome_avatar 仍兜底弹提示
  G1.destroyUserInfoBtn();
  global.wx = {
    createUserInfoButton: function () { throw new Error('disabled in console'); }
  };
  delete require.cache[require.resolve('../js/scenes/meta/native-shield.js')];
  require('../js/scenes/meta/native-shield.js').patchNativeComponentSingleton();
  toasts = [];
  G1.requestAvatarAuthorize();
  assert.strictEqual(G1.userInfoButton, null);
  assert.strictEqual(toasts[toasts.length - 1], '暂时无法获取头像，先用漂亮脸蛋');

  global.wx = prevWx;
});

t('TapTap banner and interstitial preload & scene visibility gating work cleanly', function () {
  var prevWx = global.wx;
  var prevTap = global.tap;
  var created = { rewarded: 0, interstitial: 0, banner: 0 };
  var bannerState = { shown: 0, hidden: 0, destroyed: 0, loadCb: null, resizeCb: null, opts: null };
  var fakeBanner = {
    style: { left: 0, top: 0, width: 351, height: 98 },
    onLoad: function (fn) { bannerState.loadCb = fn; },
    onError: function () {},
    onResize: function (fn) { bannerState.resizeCb = fn; },
    show: function () {
      bannerState.shown += 1;
      return {
        then: function (fn) { fn(); return { catch: function () {} }; }
      };
    },
    hide: function () { bannerState.hidden += 1; },
    destroy: function () { bannerState.destroyed += 1; }
  };

  delete global.wx;
  global.tap = {
    getSystemInfoSync: function () { return { screenWidth: 375, screenHeight: 667, safeArea: { bottom: 667 } }; },
    createRewardedVideoAd: function (opts) {
      created.rewarded += 1;
      assert.strictEqual(opts.adUnitId, '1054324');
      return { onLoad: function () {}, onError: function () {}, onClose: function () {}, load: function () { return Promise.resolve(); } };
    },
    createInterstitialAd: function (opts) {
      created.interstitial += 1;
      assert.strictEqual(opts.adUnitId, '1054324');
      return { onLoad: function () {}, onError: function () {}, onClose: function () {}, load: function () { return Promise.resolve(); } };
    },
    createBannerAd: function (opts) {
      created.banner += 1;
      bannerState.opts = opts;
      return fakeBanner;
    }
  };

  delete require.cache[require.resolve('../js/platform/ads.js')];
  var ads = require('../js/platform/ads.js');
  ads.init({});
  assert.strictEqual(created.rewarded, 1);
  assert.strictEqual(created.interstitial, 1);
  assert.strictEqual(ads.CONFIG.INTERSTITIAL_COOLDOWN_MS, 120000);
  assert.strictEqual(ads.CONFIG.ENABLE_BANNER, false);

  // Disabled by default while TapTap H5 returns adShow:fail 暂不支持
  ads.syncBanner({ screen: 'welcome', blocked: false });
  assert.strictEqual(created.banner, 0);
  assert.strictEqual(ads.bannerBottomInset(), 0);

  // When enabled, Banner creates, reserves inset, and hides on play/modal
  ads.CONFIG.ENABLE_BANNER = true;
  ads.syncBanner({ screen: 'welcome', blocked: false });
  assert.strictEqual(created.banner, 1);
  assert.strictEqual(bannerState.opts.adUnitId, '1054324');
  assert.strictEqual(bannerState.opts.adIntervals, 30);
  if (bannerState.loadCb) bannerState.loadCb();
  if (bannerState.resizeCb) bannerState.resizeCb({ width: 351, height: 96 });
  assert.ok(ads.bannerBottomInset() >= 96, 'banner reserves bottom inset once loaded and resized');

  // Entering play hides banner and clears inset
  ads.syncBanner({ screen: 'play', blocked: false });
  assert.strictEqual(bannerState.hidden, 1);
  assert.strictEqual(ads.bannerBottomInset(), 0);

  // Returning to welcome with modal blocked keeps banner hidden
  ads.syncBanner({ screen: 'welcome', blocked: true });
  assert.strictEqual(ads.bannerBottomInset(), 0);

  ads.destroyBanner();
  assert.strictEqual(bannerState.destroyed, 1);

  if (prevWx !== undefined) global.wx = prevWx; else delete global.wx;
  if (prevTap !== undefined) global.tap = prevTap; else delete global.tap;
});

console.log('\nAll meta extension tests passed successfully (' + passed + ' tests)!');
