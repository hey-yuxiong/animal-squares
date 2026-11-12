/** Unit test: scenes/nav.js parent table, depth, and the depth-based home/back icon rule. Run: node scripts/test-nav.js */
var assert = require('assert');
var nav = require('../js/scenes/nav.js');
var passed = 0;
function t(name, fn) { fn(); passed++; console.log('  ✓ ' + name); }
function nb(page, state) { var b = nav.getNavButton(page, state); return [b.kind, b.depth, b.target].join('|'); }

t('depth: welcome = 1, chapters = 2, levels = 3, play from levels = 4', function () {
  assert.strictEqual(nav.getDepth('welcome', {}), 1);
  assert.strictEqual(nav.getDepth('chapters', {}), 2);
  assert.strictEqual(nav.getDepth('levels', {}), 3);
  assert.strictEqual(nav.getDepth('play', { playReturn: 'levels' }), 4);
  assert.strictEqual(nav.getDepth('collection', { collectionReturn: 'play', level: {}, playReturn: 'levels' }), 5);
});
t('depth 2 (章节 / 图鉴 from home / 设置 / 每日介绍) → house, target 首页', function () {
  assert.strictEqual(nb('chapters', {}), 'home|2|welcome');
  assert.strictEqual(nb('collection', { collectionReturn: 'welcome' }), 'home|2|welcome');
  assert.strictEqual(nb('settings', {}), 'home|2|welcome');
  assert.strictEqual(nb('dailyintro', {}), 'home|2|welcome');
});
t('选关 (levels under chapters) → depth 3 back to 章节', function () {
  assert.strictEqual(nb('levels', {}), 'back|3|chapters');
});
t('关卡 from welcome (继续/开始) or 每日 → depth 2 house', function () {
  assert.strictEqual(nb('play', { playReturn: 'welcome', mode: 'main' }), 'home|2|welcome');
  assert.strictEqual(nb('play', {}), 'home|2|welcome');
  assert.strictEqual(nb('win', { playReturn: 'welcome' }), 'home|2|welcome');
  assert.strictEqual(nb('play', { playReturn: 'levels', mode: 'daily' }), 'home|2|welcome');
});
t('关卡 / 结算 from 选关 → depth 4 back, target 选关', function () {
  assert.strictEqual(nb('play', { playReturn: 'levels', mode: 'main' }), 'back|4|levels');
  assert.strictEqual(nb('win', { playReturn: 'levels', mode: 'main' }), 'back|4|levels');
});
t('图鉴 opened inside a level → back, target 关卡', function () {
  assert.strictEqual(nb('collection', { collectionReturn: 'play', level: {}, mode: 'main' }), 'back|3|play');
  assert.strictEqual(nb('collection', { collectionReturn: 'play', level: {}, mode: 'main', playReturn: 'levels' }), 'back|5|play');
  assert.strictEqual(nb('collection', { collectionReturn: 'play', level: {}, mode: 'daily' }), 'home|2|welcome');
});
t('rule is depth-only: kind === (depth <= 2 ? home : back) for every page/state combo', function () {
  var states = [{}, { playReturn: 'levels' }, { collectionReturn: 'play', level: {} }, { collectionReturn: 'play', level: {}, playReturn: 'levels' }, { mode: 'daily', playReturn: 'levels' }];
  Object.keys(nav.NAV_PARENT).forEach(function (p) {
    states.forEach(function (st) {
      var b = nav.getNavButton(p, st);
      assert.strictEqual(b.kind, b.depth <= 2 ? 'home' : 'back', p);
      assert.strictEqual(b.target, nav.parentOf(p, st), p + ' target = parent');
    });
  });
  assert.strictEqual(nav.parentOf('someNewPage', {}), 'welcome');
  assert.strictEqual(nav.getDepth('someNewPage', {}), 2);
});
t('navigateUp uses the same target as the icon (one level up)', function () {
  var calls = [];
  var G = { state: { screen: 'play', modal: null, playReturn: 'levels', mode: 'main' },
    leavePlay: function (t) { calls.push('play:' + t); }, leaveLevels: function () { calls.push('levels'); },
    leaveChapters: function () { calls.push('chapters'); },
    leaveCollection: function () { calls.push('collection'); }, closeModal: function () { calls.push('close'); },
    leaveDailyIntro: function (p) { calls.push('dintro:' + p); }, showWelcome: function () { calls.push('welcome'); } };
  nav.install(G);
  G.navigateUp();
  G.state.playReturn = 'welcome'; G.navigateUp();
  G.state.screen = 'levels'; G.navigateUp();
  G.state.screen = 'chapters'; G.navigateUp();
  G.state.screen = 'collection'; G.navigateUp();
  G.state.screen = 'play'; G.state.modal = 'dailyintro'; G.navigateUp();
  G.state.modal = 'settings'; G.navigateUp();
  assert.deepStrictEqual(calls, ['play:levels', 'play:welcome', 'levels', 'chapters', 'collection', 'dintro:false', 'close']);
  assert.strictEqual(G.navButtonFor('chapters').kind, 'home');
  assert.strictEqual(G.navButtonFor('levels').kind, 'back');
});
console.log('\n' + passed + ' tests passed');
