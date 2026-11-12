/**
 * 自动生成并验证 Polyomino 17~50 关题目
 */

var polyCore = require('../js/core/polyomino.js');

// 规格设计表：17 ~ 50 关尺寸与骨牌形态梯队
// 卷二 · 林间拼叠 (17 ~ 34 关)：5x4 (20格，5块), 6x3 (18格，5块)
// 卷三 · 大师工坊 (35 ~ 50 关)：6x4 (24格，6块), 7x3 (21格，6块)
var SPECS = [];

// 17-25: 5x4 (20格) - 组合: L4*2 + T4*3, L3*2 + L4*2 + T4*1, L4*5, L3*4 + T4*2, etc.
var cand5x4 = [
  ['L4', 'L4', 'T4', 'T4', 'T4'],
  ['L3', 'L3', 'L4', 'L4', 'T4'],
  ['L4', 'L4', 'L4', 'L4', 'L4'],
  ['L3', 'L3', 'L3', 'L3', 'L4', 'L4'],
  ['L3', 'L3', 'L3', 'L3', 'T4', 'T4'],
  ['L3', 'L3', 'L4', 'L4', 'L6']
];

// 26-34: 6x3 (18格) - 组合: L3*2 + L4*3, L3*2 + L4*1 + T4*2, etc.
var cand6x3 = [
  ['L3', 'L3', 'L4', 'L4', 'L4'],
  ['L3', 'L3', 'L4', 'T4', 'T4'],
  ['L3', 'L3', 'L3', 'L3', 'L3', 'L3'],
  ['L3', 'L3', 'T4', 'T4', 'T4']
];

// 35-50: 6x4 (24格) - 组合: L4*6, L4*4 + T4*2, L4*2 + T4*4, L3*2 + L4*3 + T4*1, etc.
var cand6x4 = [
  ['L4', 'L4', 'L4', 'L4', 'L4', 'L4'],
  ['L4', 'L4', 'L4', 'L4', 'T4', 'T4'],
  ['L4', 'L4', 'T4', 'T4', 'T4', 'T4'],
  ['L3', 'L3', 'L4', 'L4', 'L4', 'T4'],
  ['L3', 'L3', 'L4', 'L4', 'T4', 'T4'],
  ['L3', 'L3', 'L3', 'L3', 'L4', 'L4', 'L4']
];

function run() {
  console.log('Discovering high-quality unique-solution levels for 17..50...');
  var existingCount = polyCore.polySampleCount();
  console.log('Existing levels count:', existingCount);
}

run();
