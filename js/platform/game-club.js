/**
 * 游戏圈入口: wx.createGameClubButton (base library ≥ 2.0.3, openlink ≥ 2.30.3).
 *
 * 流量主与微信推荐生态要求：
 *   1. 首页常驻入口（打开游戏圈首页）；
 *   2. 高光场景引导（通关页定向至通关讨论/每日打卡帖；图鉴页定向至图鉴攻略帖）；
 *   3. Canvas 手绘温润外观 + 100% 透明原生按钮叠层，保证视效统一与事件捕获；
 *   4. 离开对应场景、转场中、弹窗或看广告时安全隐藏/销毁。
 */
var ads = require('./ads.js');

var SCENE_LINKS = {
  welcome: null, // 默认首页
  win: '1632717956', // 每日打卡与三星过关讨论
  collection: '1632722716' // 图鉴与闪光动物获取攻略
};

function isSupported() {
  return typeof wx !== 'undefined' && typeof wx.createGameClubButton === 'function';
}

function rectsClose(a, b) {
  if (!a || !b) return false;
  return Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1
    && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1;
}

module.exports = function install(G) {
  var state = G.state, render = G.render, wallet = G.wallet;
  var btn = null, btnRect = null, currentScene = null, currentLink = null;
  var hidden = false, failed = false;

  function destroyGameClubBtn() {
    if (btn) {
      try { btn.hide(); } catch (e0) {}
      try { btn.destroy(); } catch (e1) {}
    }
    btn = null;
    btnRect = null;
    currentScene = null;
    currentLink = null;
    hidden = false;
  }

  function getTargetScene() {
    if (state.modal) return null;
    if (state.screen === 'welcome') return 'welcome';
    if (state.screen === 'win' && !state.winMeta.replay) return 'win';
    if (state.screen === 'collection') return 'collection';
    return null;
  }

  function getTargetRect(scene) {
    if (scene === 'welcome') return render.gameClubRect;
    if (scene === 'win') return render.winClubRect;
    if (scene === 'collection') return render.collClubRect;
    return null;
  }

  /**
   * Called every frame after view drawing is complete.
   * Manages lifecycle across welcome, win, and collection scenes.
   */
  function syncGameClubButton() {
    var scene = getTargetScene();
    if (!scene) {
      if (btn) destroyGameClubBtn();
      return;
    }
    if (!isSupported() || failed) return;

    var rect = getTargetRect(scene);
    if (!rect || !(rect.w > 0) || !(rect.h > 0)) {
      if (btn) destroyGameClubBtn();
      return;
    }

    var busy = !!(state.transition || (ads.isBusy && ads.isBusy()));
    if (btn) {
      if (busy && !hidden) { try { btn.hide(); } catch (e) {} hidden = true; }
      else if (!busy && hidden) { try { btn.show(); } catch (e2) {} hidden = false; }
    }
    if (busy) return;

    var targetLink = SCENE_LINKS[scene] || null;

    // Same scene & link: update geometry if needed
    if (btn && currentScene === scene && currentLink === targetLink) {
      if (rectsClose(rect, btnRect)) return;
      if (btn.style) {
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
    }

    // Scene/link changed or needs re-creation
    destroyGameClubBtn();
    try {
      var h = Math.round(rect.h);
      var opts = {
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
      };
      if (targetLink) {
        opts.openlink = String(targetLink);
      }

      btn = wx.createGameClubButton(opts);
      if (!btn) { failed = true; return; }

      btnRect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
      currentScene = scene;
      currentLink = targetLink;
      hidden = false;
      try { btn.show(); } catch (eShow) {}

      if (typeof btn.onTap === 'function') {
        btn.onTap(function () {
          if (G.log) G.log('gameclub tap scene=' + scene + ' link=' + targetLink);
          if (scene === 'win' && !state.winClubClaimed) {
            state.winClubClaimed = true;
            if (wallet && typeof wallet.hints === 'number' && wallet.hints < 10) {
              wallet.hints = Math.min(10, wallet.hints + 1);
              if (G.store && G.store.saveWallet) G.store.saveWallet(wallet);
              render.showToast('已打卡！获赠提示 +1', true, 2200);
            }
          }
        });
      }
    } catch (e3) {
      btn = null;
      failed = true;
      if (G.log) G.log('createGameClubButton failed', e3 && e3.message);
    }
  }

  // Fallbacks for non-WeChat environments
  G.hitHandlers.welcome_gameclub = function () {
    if (btn) return;
    render.showToast('当前微信版本暂不支持游戏圈入口', false, 2200);
  };
  G.hitHandlers.win_gameclub = function () {
    if (btn) return;
    render.showToast('请在微信真机中体验游戏圈通关打卡', false, 2200);
  };
  G.hitHandlers.collection_gameclub = function () {
    if (btn) return;
    render.showToast('请在微信真机中查看图鉴攻略', false, 2200);
  };

  G.syncGameClubButton = syncGameClubButton;
  G.destroyGameClubBtn = destroyGameClubBtn;
  G.gameClubSupported = isSupported;
  G._gameClubDiag = function () {
    return { btn: btn, rect: btnRect, scene: currentScene, link: currentLink, hidden: hidden, failed: failed };
  };
};
