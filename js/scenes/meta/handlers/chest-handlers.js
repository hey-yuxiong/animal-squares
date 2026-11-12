/**
 * 宝箱与奖赏交互处理器 (Chest & Reward Handlers)
 * 职责：
 * 1. 经典与异形结算页幸运百宝箱、双倍领取与加速翻倍
 * 2. 伙伴亲密度升级与新动物解锁检测串接
 * 3. 星级里程碑宝箱领奖
 */

var boost = require('../../boost.js');
var modeHelper = require('../mode-helper.js');
var safeShowRewarded = require('./hint-handler.js').safeShowRewarded;
var toastHelper = require('../toast-helper.js');

function registerChestHandlers(G) {
  if (!G || !G.hitHandlers) return;

  // 1. 结算页看视频加速伙伴亲密度 +2
  G.hitHandlers.win_boost_progress = function () {
    safeShowRewarded('animal_boost', function () {
      boost.addBoostedBonus(2);
      try {
        var audio = require('../../../platform/audio.js');
        if (audio && audio.playSparkleSound) audio.playSparkleSound();
      } catch (e) {}
      boost.setActiveChestReward({
        id: 'boost_direct',
        name: '🐾 伙伴亲密度 +2',
        desc: '离结识下一位神秘伙伴更近一步啦！'
      });
    }, '视频未播放完毕，暂未加速', G);
  };

  // 2. 结算页开幸运百宝箱
  G.hitHandlers.win_gacha_hat = function () {
    var cleared = (G && G.wallet && G.wallet.cleared) || (G && G.state && G.state.cleared) || 0;
    if (boost.isChestClaimedForClear(cleared)) return;

    safeShowRewarded('lucky_chest', function () {
      boost.openLuckyChest(G, G.wallet, cleared);
      try {
        var audio = require('../../../platform/audio.js');
        if (audio && audio.playSparkleSound) audio.playSparkleSound();
      } catch (e) {}
    }, '视频未播放完毕，暂未开启', G);
  };

  // 3. 检查是否有未展示的新伙伴解锁
  function checkAndTriggerUnlock() {
    try {
      var meta = require('../../../core/meta.js');
      var collection = (G && G.collection);
      var cleared = (G && G.wallet && G.wallet.cleared) || (G && G.state && G.state.cleared) || 0;
      if (collection && meta && typeof meta.pendingUnlocks === 'function') {
        var pending = meta.pendingUnlocks(collection, cleared);
        if (pending && pending.length > 0) {
          var animalKey = pending[0];
          var isPoly = modeHelper.isPolyMode(G.state) || (G.state && (G.state.screen === 'polywin' || G.state.modal === 'polywin'));
          if (G.state) {
            G.state.unlockName = animalKey;
            G.state.unlockAfterContinue = false;
            if (isPoly) G.state._unlockFromPoly = true;
            if (typeof G.openModal === 'function') G.openModal('unlock');
            else G.state.modal = 'unlock';
          }
          try {
            var audio = require('../../../platform/audio.js');
            if (audio && audio.playUnlockSound) audio.playUnlockSound();
          } catch (e) {}

          if (G.hitHandlers) {
            var prevUnlockOk = G.hitHandlers.unlock_ok;
            G.hitHandlers.unlock_ok = function () {
              var fromPoly = modeHelper.isPolyMode(G.state) || (G.state && (G.state._unlockFromPoly || G.state.screen === 'polywin'));
              if (G.state) G.state._unlockFromPoly = false;
              if (prevUnlockOk) prevUnlockOk();
              if (fromPoly && G.hitHandlers.polywin_next) G.hitHandlers.polywin_next();
              else if (G.state && G.state.screen === 'win' && G.hitHandlers.win_next) G.hitHandlers.win_next();
            };
          }
          return true;
        }
      }
    } catch (e) {}
    return false;
  }

  // 4. 奖赏弹窗确认关闭
  function dismissChestReward() {
    var isPoly = modeHelper.isPolyMode(G.state) || (G.state && (G.state.screen === 'polywin' || G.state.modal === 'polywin'));
    boost.clearActiveChestReward();
    try {
      var audio = require('../../../platform/audio.js');
      if (audio && audio.playSparkleSound) audio.playSparkleSound();
    } catch (e) {}

    if (G && typeof G.render === 'function') {
      try { G.render(); } catch (e) {}
    }

    var hasUnlock = checkAndTriggerUnlock();
    if (!hasUnlock && isPoly && G.hitHandlers && typeof G.hitHandlers.polywin_next === 'function') {
      G.hitHandlers.polywin_next();
    }
  }

  G.hitHandlers.chest_modal_dismiss = dismissChestReward;
  G.hitHandlers.chest_modal_confirm = dismissChestReward;
  G.hitHandlers.polywin_chest_modal_dismiss = dismissChestReward;
  G.hitHandlers.polywin_chest_modal_confirm = dismissChestReward;

  // 5. 异形结算页开启幸运百宝箱
  function handlePolywinDouble() {
    var polyIndex = (G.state && G.state.polyIndex != null) ? G.state.polyIndex : 0;
    if (boost.isPolyChestClaimed(polyIndex) || (G.state && G.state.polyDoubleClaimed)) {
      toastHelper.showGameToast(G, '本关百宝箱已开启过啦');
      return;
    }

    safeShowRewarded('poly_lucky_chest', function () {
      if (G.state) G.state.polyDoubleClaimed = true;
      boost.openPolyLuckyChest(G, G.wallet, polyIndex);
      try {
        var audio = require('../../../platform/audio.js');
        if (audio && audio.playSparkleSound) audio.playSparkleSound();
      } catch (e) {}
    }, '视频未播放完毕，暂未开启', G);
  }

  G.hitHandlers.polywin_double = handlePolywinDouble;

  // 6. 经典模式结算页看视频“再领 2 次提示”：严格保持弹窗开启，留待用户自主点击「下一关」
  function handleClassicWinDouble() {
    var state = G.state;
    var winObj = (state && state.win) || state;
    if (winObj && (winObj.doubled || winObj.doubleClaimed || (state && state.doubleClaimed))) {
      toastHelper.showGameToast(G, '本关提示奖励已领取过啦');
      return;
    }

    safeShowRewarded('win_double_hints', function () {
      var wallet = G.wallet || (state && state.wallet);
      if (wallet) {
        boost.addHintsToWallet(2, G, wallet);
      }
      if (state && state.win) {
        state.win.doubled = true;
        state.win.doubleClaimed = true;
        if (wallet) state.win.hints = wallet.hints;
      }
      if (state) state.doubleClaimed = true;

      try {
        var audio = require('../../../platform/audio.js');
        if (audio && audio.playSparkleSound) audio.playSparkleSound();
      } catch (e) {}

      toastHelper.showGameToast(G, '已补充 2 次提示！');

      // 核心预期：弹窗绝不自动关闭、绝不自动跳转下一关，留待用户自主点击「下一关」
      if (typeof G.render === 'function') {
        try { G.render(); } catch (e) {}
      }
    }, '视频未播放完毕，暂未获得提示', G);
  }

  G.hitHandlers.win_double = handleClassicWinDouble;

  // 7. 星级里程碑宝箱领取
  G.hitHandlers.star_chest_claim = function () {
    var stars = G.stars || (G.state && G.state.stars);
    var prog = boost.getStarMilestoneProgress(stars);
    if (!prog.canClaim) {
      if (prog.nextTarget == null && prog.isMaxClaimed) {
        toastHelper.showGameToast(G, '已领完所有星级宝箱，太棒啦！');
      }
      return;
    }

    var res = boost.claimStarMilestoneChest(stars, G, G.wallet);
    if (res && res.reward) {
      try {
        var audio = require('../../../platform/audio.js');
        if (audio && audio.playSparkleSound) audio.playSparkleSound();
      } catch (e) {}
      if (typeof G.render === 'function') {
        try { G.render(); } catch (e) {}
      }
    }
  };
}

module.exports = {
  registerChestHandlers: registerChestHandlers
};
