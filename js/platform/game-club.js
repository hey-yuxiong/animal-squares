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

/**
 * 场景定向链接配置：
 * - 当为 null 时：微信在真机上直接拉起原生半屏游戏圈（最稳定、全机型 100% 兼容支持）；
 * - 当在微信公众平台【游戏圈 -> 话题管理】中创建了话题并获取了专属【游戏内跳转ID】时，可配置于此。
 */
var SCENE_LINKS = {
  welcome: null, // 首页打开圈子
  win: null, // 胜利页打开原生半屏圈子打卡（移除无效的纯数字帖子ID，确保真机 100% 弹出半屏）
  collection: null // 图鉴页打开原生半屏圈子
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
    if (state.screen === 'win' && state.mode !== 'daily' && !(state.winMeta && state.winMeta.replay)) return 'win';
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
          handleGameClubReward(scene);
        });
      }
    } catch (e3) {
      btn = null;
      failed = true;
      if (G.log) G.log('createGameClubButton failed', e3 && e3.message);
    }
  }

  function handleGameClubReward(scene) {
    if (scene === 'win' && !state.winClubClaimed) {
      state.winClubClaimed = true;
      if (wallet && typeof wallet.hints === 'number' && wallet.hints < 10) {
        wallet.hints = Math.min(10, wallet.hints + 1);
        if (G.store && G.store.saveWallet) G.store.saveWallet(wallet);
      }
      // Check if running inside PC DevTools simulator
      var isDevTools = false;
      if (typeof wx !== 'undefined' && wx.getSystemInfoSync) {
        try {
          var sys = wx.getSystemInfoSync();
          isDevTools = sys.platform === 'devtools' || sys.platform === 'mac' || sys.platform === 'windows';
        } catch (eSys) {}
      }
      if (isDevTools) {
        render.showToast('打卡成功！提示 +1 (真机可体验半屏圈子)', true, 2600);
      } else {
        render.showToast('已打卡！获赠提示 +1', true, 2200);
      }
    }
  }

  // Fallbacks for non-WeChat environments or canvas clicks
  G.hitHandlers.welcome_gameclub = function () {
    if (typeof wx !== 'undefined') {
      if (render && render.showToast) render.showToast('请在手机微信真机中体验游戏圈', false, 2200);
    } else {
      if (render && render.showToast) render.showToast('欢迎来到萌宠方块交流社区！', true, 2200);
    }
  };
  G.hitHandlers.win_gameclub = function () {
    handleGameClubReward('win');
  };
  G.hitHandlers.collection_gameclub = function () {
    if (typeof wx !== 'undefined') {
      if (render && render.showToast) render.showToast('请在手机微信真机中查看图鉴攻略', false, 2200);
    } else {
      if (render && render.showToast) render.showToast('图鉴全收集攻略整理中，敬请期待！', true, 2200);
    }
  };

  G.syncGameClubButton = syncGameClubButton;
  G.destroyGameClubBtn = destroyGameClubBtn;
  G.gameClubSupported = isSupported;
  G._gameClubDiag = function () {
    return { btn: btn, rect: btnRect, scene: currentScene, link: currentLink, hidden: hidden, failed: failed };
  };
};
