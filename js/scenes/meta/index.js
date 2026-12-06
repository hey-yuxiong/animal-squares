/**
 * 玩法与商业化增强扩展 (Meta Extension) 核心装配层
 * 聚合原生防护、渲染增强、挽救体系与社交排行榜，对外保持完全兼容的 API 契约
 */

// 1. 优先加载原生组件单例池化与编译防重护盾
require('./native-shield.js');

var boost = require('../boost.js');
var renderExt = require('./render-extension.js');
var rescueHandlers = require('./rescue-handlers.js');
var rankHandlers = require('./rank-handlers.js');
var companionTraits = require('./companion-traits.js');
var relay = require('./relay.js');
var growthUi = require('./growth-ui.js');

var activeG = null;

function install(G) {
  activeG = G;
  renderExt.setActiveG(G);
  companionTraits.setActiveG(G);

  if (G && G.renderer) {
    G.renderer.G = G;
  }
  if (G && G.render) {
    G.render.G = G;
  }

  // 2. 挂载渲染扩展
  var Render = require('../../ui/renderer.js').Render;
  renderExt.attachRenderExtensions(Render);
  companionTraits.attachToRender(Render);

  // 3. 注入图鉴加速能力：将图鉴亲密度点数无缝并入解锁检测，且严格限制不超过当前已解锁章节的动物上限
  var meta = require('../../core/meta.js');
  if (meta && !meta._boostBonusInjected) {
    var origUnlockedCount = meta.unlockedCount;
    var capByChapter = function (cleared, total) {
      var span = meta.SCENE_SPAN || 20;
      var ch = Math.floor(Math.max(0, cleared | 0) / span);
      return ch >= 4 ? total : Math.min(total, (ch + 1) * 3);
    };
    meta.unlockedCount = function (cleared, total) {
      var bonus = boost.getBoostedBonus();
      var raw = origUnlockedCount((cleared || 0) + bonus, total);
      return Math.min(raw, capByChapter(cleared, total));
    };
    var origPendingUnlocks = meta.pendingUnlocks;
    meta.pendingUnlocks = function (collection, cleared) {
      var total = (collection && collection.order) ? collection.order.length : 16;
      var maxN = capByChapter(cleared, total);
      var list = origPendingUnlocks(collection, (cleared || 0));
      var ann = (collection && collection.announced) | 0;
      var allowed = Math.max(0, maxN - ann);
      return list.slice(0, allowed);
    };
    meta._boostBonusInjected = true;
  }

  // 4. 注册关卡挽救与百宝箱事件
  rescueHandlers.registerRescueHandlers(G);

  // 5. 注册社交排行榜与星级里程碑事件
  rankHandlers.registerRankHandlers(G);

  // 6. 注册全模式「双人接力拼图」事件与启动监听
  relay.install(G);

  // 7. 注册留存增长模块（七日签到 + 添加到我的小程序轻引导）
  growthUi.registerHandlers(G);
}

module.exports = install;
module.exports.install = install;
module.exports.attachRenderExtensions = renderExt.attachRenderExtensions;
module.exports.setFriendRankEnabled = renderExt.setFriendRankEnabled;
module.exports.isFriendRankEnabled = renderExt.isFriendRankEnabled;
module.exports.companionTraits = companionTraits;
module.exports.relay = relay;
module.exports.growthUi = growthUi;
