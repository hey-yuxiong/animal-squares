/**
 * 拼块手感触感与音效拦截器 (Haptic & Feedback Handlers)
 * 职责：
 * 1. 异形拼块底栏旋转触感震动与点击音效
 * 2. 托盘点选拼块旋转微触感
 * 3. 步骤撤销轻触感
 */

function registerHapticHandlers(G) {
  if (!G) return;

  // 1. 异形底栏旋转按钮
  if (G.hitHandlers && typeof G.hitHandlers.poly_rotate === 'function') {
    var origPolyRotate = G.hitHandlers.poly_rotate;
    G.hitHandlers.poly_rotate = function () {
      try {
        var a = require('../../../platform/audio.js');
        if (a && a.vibrateShort) a.vibrateShort('light');
        if (a && a.playClickSound) a.playClickSound();
      } catch (e) {}
      return origPolyRotate.apply(this, arguments);
    };
  }

  // 2. 托盘点选拼块旋转
  if (typeof G.polyPointerUp === 'function') {
    var origPolyPointerUp = G.polyPointerUp;
    G.polyPointerUp = function () {
      var s = G.state, prevRot = null, tray = s && s.polyTray, sel = s && s.polySelected;
      if (tray && sel) {
        for (var i = 0; i < tray.length; i++) {
          if (tray[i].uid === sel || tray[i].id === sel) { prevRot = tray[i].rot; break; }
        }
      }
      var res = origPolyPointerUp.apply(this, arguments);
      if (tray && sel) {
        for (var j = 0; j < tray.length; j++) {
          if ((tray[j].uid === sel || tray[j].id === sel) && prevRot !== tray[j].rot) {
            try {
              var a = require('../../../platform/audio.js');
              if (a && a.vibrateShort) a.vibrateShort('light');
            } catch (e) {}
            break;
          }
        }
      }
      return res;
    };
  }

  // 3. 撤销轻触感
  if (G.hitHandlers && typeof G.hitHandlers.undo === 'function') {
    var origUndo = G.hitHandlers.undo;
    G.hitHandlers.undo = function () {
      try {
        var a = require('../../../platform/audio.js');
        if (a && a.vibrateShort) a.vibrateShort('light');
      } catch (e) {}
      return origUndo.apply(this, arguments);
    };
  }
}

module.exports = {
  registerHapticHandlers: registerHapticHandlers
};
