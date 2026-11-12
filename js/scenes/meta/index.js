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
var viralRescue = require('./viral-rescue.js');
var companionTraits = require('./companion-traits.js');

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

  // 3. 注入图鉴加速能力：将图鉴亲密度点数无缝并入解锁检测
  var meta = require('../../core/meta.js');
  if (meta && !meta._boostBonusInjected) {
    var origUnlockedCount = meta.unlockedCount;
    meta.unlockedCount = function (cleared, total) {
      var bonus = boost.getBoostedBonus();
      return origUnlockedCount((cleared || 0) + bonus, total);
    };
    var origPendingUnlocks = meta.pendingUnlocks;
    meta.pendingUnlocks = function (collection, cleared) {
      var bonus = boost.getBoostedBonus();
      return origPendingUnlocks(collection, (cleared || 0) + bonus);
    };
    meta._boostBonusInjected = true;
  }

  // 4. 注册关卡挽救与百宝箱事件
  rescueHandlers.registerRescueHandlers(G);

  // 5. 注册社交排行榜与星级里程碑事件
  rankHandlers.registerRankHandlers(G);
}

module.exports = install;
module.exports.install = install;
module.exports.attachRenderExtensions = renderExt.attachRenderExtensions;
module.exports.setFriendRankEnabled = renderExt.setFriendRankEnabled;
module.exports.isFriendRankEnabled = renderExt.isFriendRankEnabled;
module.exports.viralRescue = viralRescue;
module.exports.companionTraits = companionTraits;
