/**
 * Comprehensive English i18n + YouTube Playables Host Adapter + Wide-Stage regression test.
 * Run: node scripts/test-i18n-en.js
 */
'use strict';

var assert = require('assert');
var passed = 0;

function t(name, fn) {
  fn();
  passed++;
  console.log('  ✓ ' + name);
}

var HAS_CJK = /[\u4e00-\u9fff]/;

function assertNoCjk(i18n, samples, label) {
  var leaked = [];
  for (var i = 0; i < samples.length; i++) {
    var src = samples[i];
    var out = i18n.tr(src);
    if (HAS_CJK.test(out)) {
      leaked.push(src + ' => ' + out);
    }
  }
  assert.strictEqual(leaked.length, 0, label + ' had untranslated CJK:\n  ' + leaked.join('\n  '));
}

// 1. Test i18n English completeness across all core tables & dynamic templates
t('i18n translates all 16 animals, facts, chapters, variants, polyomino levels, checkin, rollcall & HUD with 0 CJK leaks', function () {
  var i18n = require('../js/platform/i18n.js');
  var meta = require('../js/core/meta.js');
  var variants = require('../js/core/variants.js');
  var polyData = require('../js/core/poly-levels-data.js');
  var checkin = require('../js/core/checkin.js');
  var daily = require('../js/core/daily.js');
  var scoring = require('../js/core/scoring.js');
  var board = require('../js/core/board.js');

  i18n.setLang('en', false);
  assert.strictEqual(i18n.isEn(), true);

  var samples = [
    '动物方格', '森林冒险开启中...', '开始闯关', '经典矩形 · 轻松益智',
    '异形闯关', '七巧拼贴 · 进阶挑战', '进阶', '今日挑战 · 12月19日',
    '4×4 · 简单 · 每天一题，全国同题', '4×4 · 简单 · 已完成', '连续 5 天',
    '去挑战', '继续', '🎁 签到', '设置', '背景音乐', '音效', '震动', '关闭',
    '动物图鉴', '已收集 6 / 16', '闪光 2/16', '再通关 4 关，解锁下一位伙伴',
    '第 1 关', '第 25 关', '第 1 章', '本章 18 / 60', '重玩可以刷新星星',
    '彩点 = 特别关 · 重玩不影响闯关进度', '限时 01:25', '红心 3/3', '6 格 · 松手验证',
    '4 格 ✓', '过关', '新纪录！星星更多啦', '最佳成绩 1分12秒', '失误 2 · 用时 00:45 · 用了提示',
    '库存 5 / 5', '再过 2 关 +1', '提示 +1', '📺 看视频领 2 次提示', '继续下一关',
    '🐾 下一位神秘伙伴 (4/5)', '📺 看视频加速+2', '看视频开宝箱',
    '🎁 七日签到豪礼', '今日可领第 2 天奖励 · 明日登录更丰厚！', '今日已签到！明天回来领第 3 天奖励',
    '📺 看视频双倍领取', '直接领取今日奖励', '👑 第 7 天终极大奖',
    '按住数字 4，框出 2×2 矩形', '拖动框出含数字 6 的 2×3 矩形',
    '🦉 猫头鹰提示：数字是 6，当前框了 4 格哦', '🦉 猫头鹰：注意「冰格关」规则哦',
    '特别关 · 限时挑战 · 90 秒', '特别关 · 精准挑战 · 3 颗红心',
    '场景 · 草原', '新场景 · 海洋 · 新难度 中等',
    '动物图鉴开放啦：已结识 4 位小伙伴',
    '今日 6×6 棋盘较大 · 建议先热身',
    '已用时 00:35 · 点继续后再计',
    '最长连续 7 天 · 明天 0 点上新题',
    '💡 我的提示（3 / 5）',
    '📺 看视频 +2次提示',
    '💡 提示不足',
    '遇到难解的瓶颈啦？别着急',
    '自己再想想',
    '知道了，自己拼',
    '📺 看视频开百宝箱',
    '不限时继续 (得2星)',
    '差一点就零失误通关啦',
    '看视频补充 2 颗红心继续挑战！',
    '📺 看视频 +2颗红心',
    '自由模式继续 (得2星)',
    '连击 ×2', '漂亮 ×3', '超棒 ×4', '神速 ×5',
    '按住拖到上方数字 4', '拼好了', '每块都盖住了自己的数字', '棋盘已经铺满',
    '💡 已精准拼入 1 块骨牌', '已全部拼完啦～', '已存入背包，助你轻松通关',
    '提示已满，+3 已存入提示银行(消耗后自动补满)', '提示+2(溢出+1存入提示银行)',
    '今日提示 3', '每日免费 1 次，每过 5 关 +1', '最多可存 5 次',
    '棋盘不会被锁定，可以继续自己解', '每过 5 关也会送 1 次提示',
    '使用提示', '再试试', '自己再试试', '不限时继续', '自由模式继续',
    '别放弃，就差一点啦', '当前关卡即将解开，退出将重置进度',
    '看视频立即获得 2 次提示，助你轻松过关！', '📺 看视频 +2次提示并继续', '仍要退出',
    '从容不迫', '边缘归位', '波浪跃动', '浮木平整', '夜行洞察', '荷叶指引',
    '好奇探索', '破冰先锋', '温暖抱抱', '优雅单足', '王者全景', '威猛破局', '远眺高瞻',
    '🦉 猫头鹰轻眨眼：这里似乎有冲突哦',
    '拼块 1/50', '再拼一次', '再领 2 次提示',
    '今日 9×10 · 困难 棋盘较大',
    '今日 9×10 · 困难 棋盘较大 · 建议先热身',
    '先练第 1 关热身',
    '先随便玩玩',
    '按住数字 3 向右拖拽，框出 3×1 矩形',
    '按住数字 4 向右下拖拽，框出 2×2 矩形',
    '按住数字 6 向下拖拽，框出 1×6 矩形',
    '按住数字 2 向左拖拽，框出 2×1 矩形',
    '按住数字 3 向上拖拽，框出 1×3 矩形',
    '按住数字 4 向左下拖拽，框出 2×2 矩形',
    '按住数字 4 向右上拖拽，框出 2×2 矩形',
    '按住数字 4 向左上拖拽，框出 2×2 矩形'
  ];

  // All 16 animals + facts
  Object.keys(meta.ANIMAL_CN).forEach(function (k) {
    samples.push(meta.ANIMAL_CN[k]);
    samples.push(meta.ANIMAL_FACT[k]);
    samples.push(meta.ANIMAL_CN[k] + ' · 你的伙伴');
    samples.push(meta.ANIMAL_CN[k] + ' 来陪你闯关啦');
    samples.push('发现闪光' + meta.ANIMAL_CN[k]);
  });

  // All chapters
  if (Array.isArray(meta.SCENES)) {
    meta.SCENES.forEach(function (sc) { if (sc && sc.name) samples.push(sc.name); });
  }

  // All variants
  ['bigblock', 'stone', 'timed', 'arrow', 'seed', 'ice', 'cutout', 'strip', 'lock', 'mystery', 'precision', 'poly'].forEach(function (id) {
    var r = variants.ruleFor(id);
    if (r) {
      if (r.tag) samples.push(r.tag);
      if (r.title) samples.push(r.title);
      if (r.lines) r.lines.forEach(function (l) { samples.push(l); });
    }
  });

  // All 50 polyomino level names & difficulties
  polyData.forEach(function (lv) {
    if (lv.name) samples.push(lv.name);
    if (lv.diff) samples.push(lv.diff);
  });

  // All 7 check-in days
  checkin.REWARDS.forEach(function (rw) {
    samples.push(rw.label);
    samples.push(rw.short);
    samples.push(rw.desc);
    if (rw.badge) samples.push(rw.badge);
  });

  // Daily dates & durations
  samples.push(daily.dailyLabel('20261219'));
  samples.push(daily.formatDurationCn(45000));
  samples.push(daily.formatDurationCn(125000));
  samples.push(daily.formatDurationCn(3725000));

  // All 21 rollcall templates
  var rcSamples = [
    '把 2 只狐狸框在同一块',
    '所有熊猫都在同一块',
    '考拉所在的块正好 4 格',
    '企鹅所在的块是正方形',
    '水獭所在的块是长条',
    '浣熊和猫头鹰在同一块',
    '青蛙和小狮不在同一块',
    '每只小虎各在不同的块',
    '伙伴所在的块正好 6 格',
    '伙伴和火烈鸟在同一块',
    '伙伴所在的块是最大的',
    '刺猬和袋鼠同块，且是正方形',
    '长颈鹿和海豚同块，且正好 6 格',
    '两只乌龟同块，熊猫单独一块',
    '两只狐狸同块，且是长条',
    '考拉和企鹅分开，考拉块是正方形',
    '水獭块是正方形，浣熊块是长条',
    '猫头鹰和青蛙同块，两只小狮也同块',
    '伙伴块最大，且没有别的动物',
    '伙伴和火烈鸟同块，刺猬不在这块',
    '伙伴块正好 4 格，海豚不在这块'
  ];
  samples = samples.concat(rcSamples);

  assertNoCjk(i18n, samples, 'English dictionary & templates');

  // Verify Chinese mode is an exact zero-change passthrough
  i18n.setLang('zh', false);
  assert.strictEqual(i18n.tr('动物方格'), '动物方格');
  assert.strictEqual(i18n.tr('第 1 关'), '第 1 关');
});

// 2. Test Canvas context patch & word wrapping
t('patchCanvasContext translates fillText/measureText cleanly in English mode and stays no-op in Chinese', function () {
  var i18n = require('../js/platform/i18n.js');
  var drawn = [];
  var mockCtx = {
    fillText: function (txt) { drawn.push(txt); },
    strokeText: function (txt) { drawn.push('S:' + txt); },
    measureText: function (txt) { return { width: String(txt).length * 8 }; }
  };
  i18n.patchCanvasContext(mockCtx);

  i18n.setLang('en', false);
  mockCtx.fillText('开始闯关', 0, 0);
  assert.strictEqual(drawn[0], 'Play Classic');
  assert.strictEqual(mockCtx.measureText('开始闯关').width, 'Play Classic'.length * 8);

  i18n.setLang('zh', false);
  mockCtx.fillText('开始闯关', 0, 0);
  assert.strictEqual(drawn[1], '开始闯关');
});

// 3. Test YouTube Playables Host Adapter (lifecycle, cloud save, audio sync, no external network)
t('YouTube Playables adapter handles lifecycle, cloud save, audio mute, score, and language without external calls', function () {
  var calls = [];
  var savedCloud = '';
  var audioCb = null;
  global.ytgame = {
    game: {
      firstFrameReady: function () { calls.push('firstFrameReady'); },
      gameReady: function () { calls.push('gameReady'); },
      loadData: function () {
        calls.push('loadData');
        return Promise.resolve(JSON.stringify({ test_key: { lv: 7 } }));
      },
      saveData: function (s) {
        savedCloud = s;
        calls.push('saveData');
        return Promise.resolve();
      }
    },
    system: {
      isAudioEnabled: function () { return true; },
      onAudioEnabledChange: function (cb) { audioCb = cb; },
      onPause: function () {},
      onResume: function () {},
      getLanguage: function () { return 'en-US'; }
    },
    ads: {
      requestInterstitialAd: function () {
        calls.push('requestInterstitialAd');
        return Promise.resolve();
      },
      requestRewardedAd: function (rewardId) {
        calls.push('requestRewardedAd:' + rewardId);
        return Promise.resolve();
      }
    },
    engagement: {
      sendScore: function (o) {
        calls.push('sendScore:' + o.value);
        return Promise.resolve();
      }
    }
  };

  var host = require('../js/platform/host.js');
  host._refreshForTests();
  assert.strictEqual(host.name, 'youtube');
  assert.strictEqual(host.capabilities.cloudSave, true);
  assert.strictEqual(host.capabilities.externalClock, false);
  assert.strictEqual(host.capabilities.gameClub, false);
  assert.strictEqual(host.capabilities.homeBanner, false);

  // Language must resolve from ytgame.system.getLanguage()
  var resolvedLang = host.resolveLanguage();
  assert.strictEqual(resolvedLang, 'en');

  // Lifecycle & score
  host.firstFrameReady();
  host.firstFrameReady(); // idempotent
  host.gameReady();
  host.sendScore(42);
  assert.deepStrictEqual(calls.filter(function (c) { return c === 'firstFrameReady'; }).length, 1);
  assert.ok(calls.indexOf('gameReady') >= 0);
  assert.ok(calls.indexOf('sendScore:42') >= 0);

  // Cloud storage sync write + immediate flush (covers checkin + boost + storage)
  var storage = require('../js/store/storage.js');
  var checkin = require('../js/core/checkin.js');
  checkin.resetCache();
  checkin.claimToday(false);
  storage.storageSet('k1', { stars: 12 });
  assert.deepStrictEqual(storage.storageGet('k1'), { stars: 12 });
  host.flushCloudSave();
  assert.ok(savedCloud.indexOf('"stars":12') >= 0, 'cloud save flushed storage JSON');
  assert.ok(savedCloud.indexOf('animal_squares_checkin_v1') >= 0, 'cloud save includes checkin state');

  // Rewarded ad delegates to ytgame.ads.requestRewardedAd and respects boolean result
  var ads = require('../js/platform/ads.js');
  assert.strictEqual(ads.rewardedConfigured(), true, 'YouTube rewarded ad configured when SDK provides requestRewardedAd');
  assert.strictEqual(ads.rewardedStatus().ok, true);
  var rewardGrantedTrue = false;
  global.ytgame.ads.requestRewardedAd = function (id) { calls.push('requestRewardedAd:' + id); return true; };
  ads.showRewarded({ source: 'checkin_double', onReward: function () { rewardGrantedTrue = true; } });
  assert.ok(calls.indexOf('requestRewardedAd:checkin_double') >= 0, 'called ytgame.ads.requestRewardedAd');
  assert.strictEqual(rewardGrantedTrue, true, 'grants reward when requestRewardedAd resolves true');

  var rewardGrantedFalse = false;
  var rewardCancelled = false;
  global.ytgame.ads.requestRewardedAd = function (id) { calls.push('requestRewardedAd:' + id); return false; };
  ads.showRewarded({
    source: 'early_close_test',
    onReward: function () { rewardGrantedFalse = true; },
    onNotEnded: function () { rewardCancelled = true; }
  });
  assert.strictEqual(rewardGrantedFalse, false, 'MUST NOT grant reward when requestRewardedAd returns false');
  assert.strictEqual(rewardCancelled, true, 'routes early-closed rewarded ad to onNotEnded without error cooldown');
  assert.strictEqual(ads.rewardedStatus().ok, true, 'early close does not trigger error cooldown');

  // Audio mute & host pause/resume hooks
  var audio = require('../js/platform/audio.js');
  host.bindLifecycle({ onAudioChange: function (en) { audio.setHostMuted(!en); } });
  assert.strictEqual(audio.isAudioMutedByHost(), false);
  audioCb(false);
  assert.strictEqual(audio.isAudioMutedByHost(), true);
  audioCb(true);
  assert.strictEqual(audio.isAudioMutedByHost(), false);
  audio.suspendForHost();
  audio.resumeAfterHost();

  // server-time must NOT make external network calls on YouTube
  var serverTime = require('../js/platform/server-time.js');
  var syncedOk = false;
  serverTime.sync(function (err) { syncedOk = !err; });
  assert.strictEqual(syncedOk, true, 'local clock sync succeeds without external network');

  // Responsive wide stage geometry across YouTube Playables certified aspect ratios
  var Render = require('../js/ui/renderer.js').Render;
  var r = new Render({ width: 1280, height: 720 }, {
    fillText: function () {}, strokeText: function () {}, measureText: function () { return { width: 10 }; }
  });
  // Desktop 1440x1050 (tall monitor): scales up ~1.54x to fill height cleanly
  r.resize(1440, 1050, 2, { statusBarHeight: 0 });
  assert.ok(r.stageScale > 1.4 && r.stageScale < 1.65, '1440x1050 scales up cleanly (' + r.stageScale + ')');
  assert.ok(r.W * r.stageScale > 650, '1440x1050 rendered stage is wide & bold (' + Math.round(r.W * r.stageScale) + 'px)');
  assert.ok(r.stageX > 0, 'centered horizontally');

  // Desktop 1280x720 (16:9) & 900x900 (1:1) & 1280x360 (32:9) & 270x960 (9:32)
  [[1280, 720], [900, 900], [1280, 360], [270, 960]].forEach(function (dim) {
    r.resize(dim[0], dim[1], 2, { statusBarHeight: 0 });
    assert.ok(r.W >= 360, dim.join('x') + ' logical W >= 360');
    assert.ok(r.W * r.stageScale <= dim[0] + 1, dim.join('x') + ' fits viewport width');
    assert.ok(r.H * r.stageScale <= dim[1] + 1, dim.join('x') + ' fits viewport height');
  });

  // Mobile 390x844 (9:16 portrait) -> 1:1 full width (stageX === 0, stageScale === 1)
  r.resize(390, 844, 2, { statusBarHeight: 20 });
  assert.strictEqual(r.stageScale, 1);
  assert.strictEqual(r.stageX, 0);
  assert.strictEqual(r.W, 390);

  // Non-WeChat hosts (YouTube / English Web) MUST NOT auto-open 7-Day Check-In modal on Home launch
  var growthUi = require('../js/scenes/meta/growth-ui.js');
  var fakeG = { state: { screen: 'welcome', modal: null, transition: null }, wallet: { cleared: 10 } };
  growthUi.maybeAutoOpenCheckin(fakeG);
  assert.strictEqual(fakeG.state.modal, null, 'YouTube host does not auto-open check-in modal on Home');

  delete global.ytgame;
  host._refreshForTests();
  assert.strictEqual(ads.rewardedConfigured(), false, 'standalone ad-free Web hides rewarded ad buttons');
  growthUi.maybeAutoOpenCheckin(fakeG);
  assert.strictEqual(fakeG.state.modal, null, 'Web host does not auto-open check-in modal on Home');
});

console.log('\n' + passed + ' i18n/host tests passed');
