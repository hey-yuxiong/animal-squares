/**
 * 局内挽救与中途放弃拦截处理器 (Revive & In-Play Quit Handlers)
 * 职责：
 * 1. 时间到倒计时结束时视频复活 (+30s 并清空超时标记)
 * 2. 闯关中途点击返回首页拦截与挽救引导 (不限时单机纯粹模式下静默退场)
 * 3. 模态弹窗蒙层防穿透阻断器
 */

var boost = require('../../boost.js');
var safeShowRewarded = require('./hint-handler.js').safeShowRewarded;
var toastHelper = require('../toast-helper.js');

function registerReviveHandlers(G) {
  if (!G || !G.hitHandlers) return;

  // 1. 时间到视频复活 +30秒
  G.hitHandlers.timeup_revive = function () {
    safeShowRewarded('timeup_revive', function () {
      var state = G.state;
      if (state) {
        if (state.targetMs != null) state.targetMs += 30000;
        if (state.timeLimitMs != null) state.timeLimitMs += 30000;
        state.timeUp = false;
        state.relaxed = false;
        if (typeof G.closeModal === 'function') G.closeModal();
        else state.modal = null;
        if (state.timer) {
          state.timer.timeUp = false;
          state.timer.extraMs = (state.timer.extraMs || 0) + 30000;
        }
      }
      try {
        var audio = require('../../../platform/audio.js');
        if (audio && audio.playSparkleSound) audio.playSparkleSound();
      } catch (e) {}
      toastHelper.showGameToast(G, '已增加 30 秒，继续挑战！');
      if (typeof G.render === 'function') {
        try { G.render(); } catch (e) {}
      }
    }, '视频未播放完毕，暂未复活', G);
  };

  // 1b. 精准挑战红心用完视频复活 +2 次容错
  G.hitHandlers.limitup_revive = function () {
    safeShowRewarded('limitup_revive', function () {
      var state = G.state;
      if (state && state.level) {
        state.level.mistakeLimit = (state.level.mistakeLimit || 3) + 2;
        if (state.stats) state.stats.relaxed = false;
        if (typeof G.closeModal === 'function') G.closeModal();
        else state.modal = null;
        if (typeof G.saveBoardProgress === 'function') G.saveBoardProgress();
      }
      try {
        var audio = require('../../../platform/audio.js');
        if (audio && audio.playSparkleSound) audio.playSparkleSound();
      } catch (e) {}
      toastHelper.showGameToast(G, '已补充 2 颗红心，继续精准挑战！');
      if (typeof G.render === 'function') {
        try { G.render(); } catch (e) {}
      }
    }, '视频未播放完毕，暂未复活', G);
  };

  // 2. 闯关中途退出挽救拦截
  var origHomeHandler = G.hitHandlers.home;
  if (G.MODAL_PREFIX) {
    G.MODAL_PREFIX['quit_rescue'] = 'quit_';
  }

  G.hitHandlers.home = function () {
    var state = G.state;
    if (state && state.screen === 'play' && !state.won && !state.solved && !state.isRelayMode && state.placed && state.placed.length > 0 && !state.modal) {
      if (typeof G.openModal === 'function') {
        G.openModal('quit_rescue');
      } else {
        state.modal = 'quit_rescue';
      }
      if (typeof G.render === 'function') {
        try { G.render(); } catch (e) {}
      }
      return;
    }

    if (typeof origHomeHandler === 'function') {
      origHomeHandler();
    }
  };

  G.hitHandlers.quit_confirm = function () {
    if (G.state) {
      if (typeof G.closeModal === 'function') {
        G.closeModal();
      } else {
        G.state.modal = null;
      }
    }
    if (typeof origHomeHandler === 'function') {
      origHomeHandler();
    } else if (G.state) {
      G.state.screen = 'welcome';
      if (typeof G.render === 'function') {
        try { G.render(); } catch (e) {}
      }
    }
  };

  G.hitHandlers.quit_revive_ad = function () {
    safeShowRewarded('quit_rescue_ad', function () {
      boost.addHintsToWallet(2, G, G.wallet);
      if (G.state) {
        if (typeof G.closeModal === 'function') {
          G.closeModal();
        } else {
          G.state.modal = null;
        }
      }
      toastHelper.showGameToast(G, '已获得 2 次提示，继续加油！');
      if (typeof G.render === 'function') {
        try { G.render(); } catch (e) {}
      }
    }, '视频未播放完毕，暂未获得提示', G);
  };

  // 3. 模态遮罩防点击穿透阻断器与蒙层点击关闭继续游戏
  var noopBlocker = function () {};
  G.hitHandlers.timeup_scrim_block = noopBlocker;
  G.hitHandlers.limitup_scrim_block = noopBlocker;
  G.hitHandlers.polyguide_scrim_block = noopBlocker;
  G.hitHandlers.quit_scrim_block = function () {
    if (G.state) {
      if (typeof G.closeModal === 'function') {
        G.closeModal();
      } else {
        G.state.modal = null;
      }
    }
    if (typeof G.render === 'function') {
      try { G.render(); } catch (e) {}
    }
  };
}

module.exports = {
  registerReviveHandlers: registerReviveHandlers
};
