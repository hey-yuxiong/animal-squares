/**
 * 提示系统交互处理器 (Hint System Handlers)
 * 职责：
 * 1. 经典与异形模式下“提示”按钮路由与分流，杜绝模式串扰
 * 2. 异形模式拼块自动放置与道具扣减同步
 * 3. 零提示挽救弹窗广告领取与自动复位触发
 * 4. 异形引导看视频自动放置拼块
 */

var modeHelper = require('../mode-helper.js');
var polyAutoPlace = require('./poly-auto-place.js');
var boost = require('../../boost.js');

function safeShowRewarded(source, onReward, failMsg) {
  try {
    var ads = require('../../../platform/ads.js');
    if (ads && typeof ads.showRewarded === 'function' && ads.rewardedConfigured && ads.rewardedConfigured() && typeof wx !== 'undefined' && typeof wx.createRewardedVideoAd === 'function') {
      ads.showRewarded({
        source: source,
        onReward: onReward,
        onFail: function () {
          if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') {
            wx.showToast({ title: failMsg || '视频未播放完毕', icon: 'none' });
          }
        }
      });
      return;
    }
  } catch (e) {}
  onReward();
}

function registerHintHandlers(G) {
  if (!G || !G.hitHandlers) return;

  if (G.MODAL_PREFIX) {
    G.MODAL_PREFIX['hint'] = 'hint_';
  }

  function closeHintModal() {
    if (typeof G.closeModal === 'function') G.closeModal();
    else if (G.state) G.state.modal = null;
    if (typeof G.render === 'function') { try { G.render(); } catch (e) {} }
  }

  // 1. 零提示看视频 +2 提示
  G.hitHandlers.hint_revive_ad = function () {
    safeShowRewarded('hint_rescue', function () {
      boost.addHintsToWallet(2, G, G.wallet);
      if (typeof G.closeModal === 'function') {
        G.closeModal();
      } else if (G.state) {
        G.state.modal = null;
      }
      try {
        var audio = require('../../../platform/audio.js');
        if (audio && audio.playSparkleSound) audio.playSparkleSound();
      } catch (e) {}
      if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') {
        wx.showToast({ title: '已补充 2 次提示！', icon: 'none' });
      }
      if (G.hitHandlers && typeof G.hitHandlers.hint === 'function') {
        try { G.hitHandlers.hint(); } catch (e) {}
      }
      var s = G && G.state;
      if (s && s.drag) s.drag = null;
      if (typeof G.render === 'function') { try { G.render(); } catch (e) {} }
      else if (G && G.render && typeof G.render.drawPlay === 'function') { try { G.render.drawPlay(s); } catch (e) {} }
    }, '视频未播放完毕，暂未获得提示');
  };

  G.hitHandlers.hint_later = closeHintModal;
  G.hitHandlers.hint_scrim_block = closeHintModal;

  // 2. 拦截工具栏“提示”点击：异形模式下直接拼入骨牌，经典/今日挑战模式保留原引擎
  var origHintHandler = G.hitHandlers.hint;
  G.hitHandlers.hint = function () {
    var state = G.state;
    var wallet = G.wallet || (state && state.wallet);
    var isPoly = modeHelper.isPolyMode(state);

    if (isPoly) {
      var hints = (wallet && wallet.hints != null) ? wallet.hints : 0;
      if (hints <= 0) {
        if (state) state.modal = 'hint';
        if (typeof G.openModal === 'function') { try { G.openModal('hint'); } catch (e) {} }
        if (typeof G.render === 'function') { try { G.render(); } catch (e) {} }
        else if (G && G.render && typeof G.render.drawPlay === 'function') { try { G.render.drawPlay(state); } catch (e) {} }
        return;
      }

      var placedSuccess = polyAutoPlace.autoPlacePolyPiece(G);
      if (placedSuccess && wallet) {
        wallet.hints = Math.max(0, hints - 1);
        try {
          var store = require('../../../store/index.js');
          if (store && store.saveWallet) store.saveWallet(wallet);
        } catch (e) {}
      }
      var toastTarget = (G && G.render && typeof G.render.showToast === 'function') ? G.render : (G && G.renderer);
      if (toastTarget && typeof toastTarget.showToast === 'function') {
        toastTarget.showToast(placedSuccess ? '💡 已精准拼入 1 块骨牌' : '已全部拼完啦～', true, 2200);
      }
      return;
    }

    // 非异形模式（经典主线 / 今日挑战）
    if (origHintHandler) {
      origHintHandler();
    } else if (typeof G.tryUseHint === 'function') {
      G.tryUseHint();
    }
  };

  // 3. 异形引导看视频精准摆放
  function handlePolyRevivePlace() {
    safeShowRewarded('poly_rescue_place', function () {
      polyAutoPlace.autoPlacePolyPiece(G);
    }, '视频未播放完毕，暂未摆放');
  }

  G.hitHandlers.polyguide_revive_place = handlePolyRevivePlace;
  G.hitHandlers.poly_revive_place = handlePolyRevivePlace;
}

module.exports = {
  registerHintHandlers: registerHintHandlers,
  safeShowRewarded: safeShowRewarded
};
