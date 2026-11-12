/**
 * 局内挽救与功能整合 Facade 门面层
 * 职责：组装各单一职责原子处理器，保持 100% 接口向下兼容
 */

var chestHandlers = require('./handlers/chest-handlers.js');
var hintHandlers = require('./handlers/hint-handler.js');
var reviveHandlers = require('./handlers/revive-handlers.js');
var hapticHandlers = require('./handlers/haptic-handlers.js');
var polyAutoPlace = require('./handlers/poly-auto-place.js');
var companionTraits = require('./companion-traits.js');

function registerRescueHandlers(G) {
  if (!G || !G.hitHandlers) return;
  chestHandlers.registerChestHandlers(G);
  hintHandlers.registerHintHandlers(G);
  reviveHandlers.registerReviveHandlers(G);
  hapticHandlers.registerHapticHandlers(G);

  // 挂载伙伴特质钩子
  if (G.state) {
    try {
      companionTraits.onPlayEnter(G, G.state);
    } catch (e) {}
  }
}

module.exports = {
  registerRescueHandlers: registerRescueHandlers,
  autoPlacePolyPiece: polyAutoPlace.autoPlacePolyPiece,
  companionTraits: companionTraits
};
