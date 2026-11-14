/**
 * 动物伙伴 4 大生态特质实机场景自动化测试与直达指引
 * 覆盖：
 * 1. 🦊 小狐狸：【机智直觉】（开局 0~9 秒边框独占数字动态光晕）
 * 2. 🐢 小海龟：【慢工细活】（限时挑战关自动延长 +10 秒倒计时）
 * 3. 🐧 小企鹅：【破冰先锋】（遇到冰霜关卡开局啄碎 1 个冰格）
 * 4. 🦉 猫头鹰：【夜行洞察】（划选冲突/非法放置淡紫柔光警示）
 */

var assert = require('assert');
var core = require('../js/core');
var companionTraits = require('../js/scenes/meta/companion-traits.js');

console.log('====================================================');
console.log('🐾 动物伙伴生态特质 4 大场景即时自测套件');
console.log('====================================================\n');

// 场景 1: 🦊 小狐狸 ·【机智直觉】
(function testFox() {
  console.log('▶ [场景 1/4] 测试 🦊 小狐狸【机智直觉】...');
  var level0 = core.SEED_LEVELS[0];
  var state = {
    screen: 'play',
    rows: level0.rows,
    cols: level0.cols,
    level: level0,
    placed: []
  };
  var mockG = { companion: { animal: 'fox' }, state: state };
  companionTraits.onPlayEnter(mockG, state);

  assert.ok(state._foxOpeningHint, '小狐狸成功锁定开局边框独占数字');
  console.log('   ✓ 探测锁定边框线索坐标: (r:' + state._foxOpeningHint.r + ', c:' + state._foxOpeningHint.c + '), 数字:' + state._foxOpeningHint.val);
  console.log('   ✓ 弹出治愈提示: "' + state._companionToast + '"');

  // 验证 Canvas 渲染双层动态柔光
  var strokeColors = [];
  var mockCtx = {
    save: function () {},
    restore: function () {},
    beginPath: function () {},
    stroke: function () { strokeColors.push(this.strokeStyle); },
    fill: function () {},
    strokeRect: function () { strokeColors.push(this.strokeStyle); },
    fillRect: function () {},
    rect: function () {},
    roundRect: function () {},
    measureText: function () { return { width: 100 }; },
    fillText: function () {}
  };
  companionTraits.drawCompanionBadge(mockCtx, mockG, state, { bx: 0, by: 0, cell: 44, bw: 300 });
  assert.ok(strokeColors.length >= 2, '外层扩散光晕与中层高亮框渲染完毕');
  console.log('   ✓ 视觉渲染: 外层呼吸柔光与中层高亮边框已挂载 (' + strokeColors.join(', ') + ')\n');
})();

// 场景 2: 🐢 小海龟 ·【慢工细活】
(function testTurtle() {
  console.log('▶ [场景 2/4] 测试 🐢 小海龟【慢工细活】...');
  // 第 24 关 (index 23) 是限时挑战关 (timed)
  var timedIdx = 23;
  var timedLevel = core.generateVariantLevel(timedIdx, 'timed');
  var baseLimitMs = core.timeLimitFor(timedLevel) || 45000;

  var state = {
    screen: 'play',
    rule: 'timed',
    level: timedLevel,
    timeLimitMs: baseLimitMs,
    targetMs: baseLimitMs,
    placed: []
  };
  var mockG = { companion: { animal: 'turtle' }, state: state };
  companionTraits.onPlayEnter(mockG, state);

  assert.strictEqual(state.timeLimitMs, baseLimitMs + 10000, '限时关倒计时成功延长 +10 秒');
  console.log('   ✓ 原关卡限时: ' + (baseLimitMs / 1000) + ' 秒 -> 小海龟从容延长至: ' + (state.timeLimitMs / 1000) + ' 秒 (+10s)');
  console.log('   ✓ 弹出治愈提示: "' + state._companionToast + '"\n');
})();

// 场景 3: 🐧 小企鹅 ·【破冰先锋】
(function testPenguin() {
  console.log('▶ [场景 3/4] 测试 🐧 小企鹅【破冰先锋】...');
  // 第 44 关 (index 43) 是冰格关 (ice)
  var iceIdx = 43;
  var iceLevel = core.generateVariantLevel(iceIdx, 'ice');

  // 适配真实生成的 iceLevel 尺寸构建 melted 表
  var meltedGrid = [];
  for (var mr = 0; mr < iceLevel.rows; mr++) {
    meltedGrid.push(new Array(iceLevel.cols).fill(false));
  }
  var state = {
    screen: 'play',
    rule: 'ice',
    rows: iceLevel.rows,
    cols: iceLevel.cols,
    ice: iceLevel.ice,
    melted: meltedGrid,
    level: iceLevel,
    placed: []
  };
  var mockG = { companion: { animal: 'penguin' }, state: state };
  companionTraits.onPlayEnter(mockG, state);

  // 检查是否恰好有 1 个格子被融化
  var meltedCount = 0;
  var meltedPos = null;
  for (var r = 0; r < iceLevel.rows; r++) {
    for (var c = 0; c < iceLevel.cols; c++) {
      if (state.melted[r] && state.melted[r][c]) {
        meltedCount++;
        meltedPos = { r: r, c: c };
      }
    }
  }
  assert.strictEqual(meltedCount, 1, '小企鹅开局轻啄融化了 1 个冰格');
  console.log('   ✓ 破冰效果: 自动啄碎坐标 (r:' + meltedPos.r + ', c:' + meltedPos.c + ') 处的坚冰');
  console.log('   ✓ 弹出治愈提示: "' + state._companionToast + '"\n');
})();

// 场景 4: 🦉 猫头鹰 ·【夜行洞察】
(function testOwl() {
  console.log('▶ [场景 4/4] 测试 🦉 猫头鹰【夜行洞察】...');
  var level0 = core.SEED_LEVELS[0];
  var state = {
    screen: 'play',
    rows: level0.rows,
    cols: level0.cols,
    level: level0,
    placed: []
  };
  var mockG = {
    companion: { animal: 'owl' },
    state: state,
    render: function () {},
    placeRect: function (rect) {
      var chk = core.validatePlacement(level0, rect, state.placed);
      return chk.ok;
    }
  };
  companionTraits.setActiveG(mockG);
  companionTraits.hookPlaceRect(mockG);
  companionTraits.onPlayEnter(mockG, state);

  // 划选冲突矩形 (3x3 覆盖过多数字且面积不符)
  var conflictRect = { r: 0, c: 0, w: 3, h: 3 };
  var ok = mockG.placeRect(conflictRect);

  assert.strictEqual(ok, false, '冲突放置被底层拦截');
  assert.ok(state._owlConflictHighlight, '触发猫头鹰夜行洞察淡紫高亮');
  console.log('   ✓ 冲突拦截坐标: (r:' + state._owlConflictHighlight.r + ', c:' + state._owlConflictHighlight.c + ', w:' + state._owlConflictHighlight.w + ', h:' + state._owlConflictHighlight.h + ')');
  console.log('   ✓ 弹出治愈提示: "' + state._companionToast + '"');

  // 验证淡紫光晕渲染与停留
  var strokeColors = [];
  var mockCtx = {
    save: function () {},
    restore: function () {},
    beginPath: function () {},
    stroke: function () { strokeColors.push(this.strokeStyle); },
    fill: function () {},
    strokeRect: function () { strokeColors.push(this.strokeStyle); },
    fillRect: function () {},
    rect: function () {},
    roundRect: function () {},
    measureText: function () { return { width: 100 }; },
    fillText: function () {}
  };
  companionTraits.drawCompanionBadge(mockCtx, mockG, state, { bx: 0, by: 0, cell: 44, bw: 300 });
  assert.ok(strokeColors.length >= 2, '渲染外层淡紫柔光与中层核心紫光框');
  console.log('   ✓ 视觉渲染: 淡紫柔光警示线框已激活 (' + strokeColors.join(', ') + ')\n');
})();

console.log('====================================================');
console.log('🎉 4 大动物特质实机场景全部验证通过！');
console.log('====================================================');
