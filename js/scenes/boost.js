/**
 * 结算页图鉴加速与幸运百宝箱 (Win Boost & Lucky Chest)
 * 本文件作为轻量对外代理层，具体实现已全面按职责拆分至 ./boost/ 子目录：
 * - ./boost/core.js: 亲密度计算、奖池算法与状态持久化
 * - ./boost/settlement-view.js: 结算弹窗内嵌组件与礼盒图标渲染
 * - ./boost/modal-view.js: 幸运百宝箱开箱弹窗与星级里程碑宝箱
 * - ./boost/rank-view.js: 微信好友排行榜弹窗、入口胶囊与云存档同步
 */

module.exports = require('./boost/index.js');
