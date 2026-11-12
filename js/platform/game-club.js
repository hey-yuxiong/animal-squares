/**
 * 游戏圈入口: wx.createGameClubButton (base library ≥ 2.0.3).
 *
 * 流量主「条件二」要求玩家从游戏内进入游戏圈并产生有效活跃；只能通过原生
 * GameClubButton 打开，没有编程式跳转 API。做法与意见反馈一致：
 *   - 首页画一枚奶油色圆形图标（canvas）；
 *   - 其上叠一层透明原生按钮，点击由微信打开游戏圈；
 *   - 仅在 welcome 且无 modal / 无转场 / 无广告时显示；离屏或 resize 时销毁。
 * 非微信 / 旧基础库：canvas 图标保留，点按 toast 提示。
 */
var ads = require('./ads.js');

function isSupported() {
  return typeof wx !== 'undefined' && typeof wx.createGameClubButton === 'function';
}

function rectsClose(a, b) {
  if (!a || !b) return false;
  return Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1
    && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1;
}

module.exports = function install(G) {
  var state = G.state, render = G.render;
  var btn = null, btnRect = null, hidden = false, failed = false;

  function destroyGameClubBtn() {
    if (btn) {
      try { btn.hide(); } catch (e0) {}
      try { btn.destroy(); } catch (e1) {}
    }
    btn = null;
    btnRect = null;
    hidden = false;
  }

  function wanted() {
    return state.screen === 'welcome' && !state.modal;
  }

  /** Called every frame after welcome is drawn (render.gameClubRect is fresh). */
  function syncGameClubButton() {
    if (!wanted()) { if (btn) destroyGameClubBtn(); return; }
    if (!isSupported() || failed) return;
    var rect = render.gameClubRect;
    if (!rect || !(rect.w > 0) || !(rect.h > 0)) return;
    var busy = !!(state.transition || (ads.isBusy && ads.isBusy()));
    if (btn) {
      if (busy && !hidden) { try { btn.hide(); } catch (e) {} hidden = true; }
      else if (!busy && hidden) { try { btn.show(); } catch (e2) {} hidden = false; }
    }
    if (busy) return;
    if (btn && rectsClose(rect, btnRect)) return;
    if (btn && btn.style) {
      try {
        btn.style.left = Math.round(rect.x);
        btn.style.top = Math.round(rect.y);
        btn.style.width = Math.round(rect.w);
        btn.style.height = Math.round(rect.h);
        btn.style.lineHeight = Math.round(rect.h);
        btnRect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
        return;
      } catch (eMove) {}
    }
    destroyGameClubBtn();
    try {
      var h = Math.round(rect.h);
      // Transparent text button over our cream canvas icon (matches home icon row).
      // icon:'light' would also work but clashes with the orange sticker style.
      btn = wx.createGameClubButton({
        type: 'text',
        text: '',
        style: {
          left: Math.max(0, Math.round(rect.x)),
          top: Math.max(0, Math.round(rect.y)),
          width: Math.round(rect.w),
          height: h,
          lineHeight: h,
          backgroundColor: 'rgba(0,0,0,0)',
          borderColor: 'rgba(0,0,0,0)',
          borderWidth: 0,
          borderRadius: Math.round(h / 2),
          color: '#ffffff',
          textAlign: 'center',
          fontSize: 14
        }
      });
      if (!btn) { failed = true; return; } // base lib < 2.0.3 returns undefined
      btnRect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
      hidden = false;
      try { btn.show(); } catch (eShow) {}
      if (typeof btn.onTap === 'function') {
        btn.onTap(function () { if (G.log) G.log('gameclub tap'); });
      }
    } catch (e3) {
      btn = null;
      failed = true;
      if (G.log) G.log('createGameClubButton failed', e3 && e3.message);
    }
  }

  // Canvas hit under the native button: only reached when there is no native button.
  G.hitHandlers.welcome_gameclub = function () {
    if (btn) return;
    render.showToast('当前微信版本暂不支持游戏圈入口', false, 2200);
  };

  G.syncGameClubButton = syncGameClubButton;
  G.destroyGameClubBtn = destroyGameClubBtn;
  G.gameClubSupported = isSupported;
  G._gameClubDiag = function () { return { btn: btn, rect: btnRect, hidden: hidden, failed: failed }; };
};
