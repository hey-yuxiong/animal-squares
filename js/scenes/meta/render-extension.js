/**
 * 场景绘制无侵入式扩展 (Render Hooks & Overlay Extensions)
 * 职责：
 * 1. 经典结算与异形结算弹窗底部内嵌加速与百宝箱挂载 (drawWinOverlay, drawPolyWin)
 * 2. 首页排行榜胶囊按钮挂载与原生透明头像按钮显隐控制 (drawWelcome)
 * 3. 选关界面星级里程碑宝箱挂载 (drawChapterMap)
 * 4. 时间到/零提示/中途放弃等挽救弹窗渲染挂载 (drawTimeUpSheet, drawHintSheet, drawPlay)
 */

var boost = require('../boost.js');
var ads = require('../../platform/ads.js');
var relay = require('./relay.js');
var growthUi = require('./growth-ui.js');
try { require('../poly-view.js'); } catch (e) {}

var currentWinHitAreas = null;
var activeG = null;
// 微信小游戏环境默认启用左上角「🏆 速通榜」入口，非微信端（如 TapTap H5）自动隐藏
var enableFriendRank = (typeof wx !== 'undefined' && typeof wx.getOpenDataContext === 'function');

function setFriendRankEnabled(enabled) { enableFriendRank = !!enabled; }
function isFriendRankEnabled() { return enableFriendRank; }

function setActiveG(G) {
  activeG = G;
  if (G && typeof G.openModal === 'function' && !G._polyWaveIntercepted) {
    var origOpenModal = G.openModal;
    G.openModal = function (name) {
      if (name === 'polywin') {
        var state = G.state;
        if (state && state.isRelayMode) {
          relay.completeRelayLevel(G);
          return;
        }
        if (state && !state._inPolyWaveDelay) {
          state._inPolyWaveDelay = true;
          state.polyWaveStart = Date.now();
          try {
            var audio = require('../../platform/audio.js');
            if (audio && audio.playWinSound) audio.playWinSound();
          } catch (e) {}
          var polyRenderTimer = setInterval(function () {
            if (typeof G.render === 'function') { try { G.render(); } catch (e) {} }
          }, 16);
          setTimeout(function () {
            clearInterval(polyRenderTimer);
            state._inPolyWaveDelay = false;
            state.polyWaveStart = 0;
            try {
              var r = G.renderer || (this && this.renderer);
              if (r && typeof r.spawnConfetti === 'function') r.spawnConfetti();
            } catch (e) {}
            origOpenModal.call(G, 'polywin');
            if (typeof G.render === 'function') { try { G.render(); } catch (e) {} }
          }, 1000);
          if (typeof G.render === 'function') { try { G.render(); } catch (e) {} }
          return;
        }
      }
      return origOpenModal.apply(G, arguments);
    };
    G._polyWaveIntercepted = true;
  }

  // 经典模式通关 900ms 凝视波浪拦截
  if (G && typeof G.checkWin === 'function' && !G._classicWinIntercepted) {
    var origCheckWin = G.checkWin;
    G.checkWin = function () {
      var state = G.state;
      var logic = null;
      try { logic = require('../../core/index.js'); } catch (e) {}
      if (state && state.level && state.placed && logic && typeof logic.isSolved === 'function') {
        // 双人接力模式通关拦截：直接走合体结算，不影响自身主线进度或单人速通榜
        if (state.isRelayMode && !state.solved && logic.isSolved(state.level, state.placed)) {
          relay.completeRelayLevel(G);
          return;
        }
        var isPoly = !!(state.mode === 'poly' || (state.level && state.level.rule === 'poly'));
        if (!isPoly && logic.isSolved(state.level, state.placed)) {
          if (!state._inClassicWaveDelay && !state.won) {
            state._inClassicWaveDelay = true;
            state.classicWaveStart = Date.now();
            try {
              var audio = require('../../platform/audio.js');
              if (audio && audio.playWinSound) audio.playWinSound();
            } catch (e) {}
            var renderTimer = setInterval(function () {
              if (typeof G.render === 'function') { try { G.render(); } catch (e) {} }
            }, 16);
            setTimeout(function () {
              clearInterval(renderTimer);
              state._inClassicWaveDelay = false;
              state.classicWaveStart = 0;
              try {
                var r = G.renderer || (this && this.renderer);
                if (r && typeof r.spawnConfetti === 'function') r.spawnConfetti();
              } catch (e) {}
              origCheckWin.call(G);
              if (typeof G.render === 'function') { try { G.render(); } catch (e) {} }
            }, 900);
            if (typeof G.render === 'function') { try { G.render(); } catch (e) {} }
            return;
          }
        }
      }
      return origCheckWin.apply(G, arguments);
    };
    G._classicWinIntercepted = true;
  }
}

function getActiveG() { return activeG; }
function getCurrentWinHitAreas() { return currentWinHitAreas; }

function computeMotionTransform(col, row, now, waveStart, waveDur, bornAt) {
  var scale = 1.0, dy = 0, glow = 0;
  if (bornAt && (now - bornAt < 280)) {
    var t = Math.max(0, now - bornAt) / 280;
    scale *= (1 + 0.20 * Math.sin(t * Math.PI * 1.5) * Math.exp(-t * 2.0));
  }
  if (waveStart && (now - waveStart < (waveDur || 900))) {
    var pt = (now - waveStart) - ((Math.max(0, col) * 80) + (Math.max(0, row) * 45));
    if (pt >= 0 && pt < 340) {
      var jump = Math.sin((pt / 340) * Math.PI);
      dy -= 14 * jump;
      scale *= (1 + 0.15 * jump);
      glow = 0.5 * jump;
    }
  }
  return { scale: scale, dy: dy, glow: glow };
}

function computePolyMotion(cells, bx, by, cellS, now, waveStart, bornAt, layout) {
  cellS = cellS || (layout && (layout.cell || layout.cellSize)) || 60;
  bx = (bx != null && !isNaN(bx)) ? bx : (layout ? (layout.x || 0) : 0);
  by = (by != null && !isNaN(by)) ? by : (layout ? (layout.y || 0) : 0);

  var minR = 999, maxR = -999, minC = 999, maxC = -999;
  if (cells && cells.length) {
    for (var ci = 0; ci < cells.length; ci++) {
      var cell = cells[ci];
      var cr = cell.r != null ? cell.r : (cell[0] != null ? cell[0] : 0);
      var cc = cell.c != null ? cell.c : (cell[1] != null ? cell[1] : 0);
      if (cr < minR) minR = cr;
      if (cr > maxR) maxR = cr;
      if (cc < minC) minC = cc;
      if (cc > maxC) maxC = cc;
    }
  } else {
    minR = maxR = minC = maxC = 0;
  }

  var cx = bx + (minC + maxC + 1) * 0.5 * cellS;
  var cy = by + (minR + maxR + 1) * 0.5 * cellS;
  var motion = computeMotionTransform(minC, minR, now, waveStart, 1000, bornAt);

  return {
    cx: !isNaN(cx) ? cx : bx + 120,
    cy: !isNaN(cy) ? cy : by + 120,
    scale: motion.scale,
    dy: motion.dy,
    glow: motion.glow,
    animating: (bornAt && (now - bornAt < 280)) || (waveStart && (now - waveStart < 1000))
  };
}

function wrapModalSheet(target, fnName, blockId, title, lines, buttons) {
  var orig = target[fnName];
  if (typeof orig === 'function') {
    target[fnName] = function () {
      var hasRewarded = !!(ads && typeof ads.rewardedConfigured === 'function' && ads.rewardedConfigured());
      if (!hasRewarded) {
        return orig.apply(this, arguments);
      }
      if (typeof this.addHit === 'function') this.addHit(blockId, 0, 0, this.W, this.H);
      this.drawModalCard(title, lines, buttons);
    };
  }
}

function attachRenderExtensions(Render) {
  if (!Render) return;
  var target = Render.prototype || Render;
  if (target._metaExtensionAttached) return;

  // 1. 挂载结算弹窗底部图鉴加速与幸运百宝箱
  var origDrawWin = target.drawWinOverlay || target.drawWin;
  if (typeof origDrawWin === 'function') {
    var winWrapper = function (state, wallet) {
      var self = this;
      var ctx = this.ctx;
      var cleared = (wallet && wallet.cleared) || (state && state.wallet && state.wallet.cleared) || (state && state.cleared) || 0;
      state = state || {};
      var hasRewardedWin = !!(ads && typeof ads.rewardedConfigured === 'function' && ads.rewardedConfigured());
      var isDualBtn = !state.replay && !!(state.canDouble && !state.doubleClaimed);
      var extraH = hasRewardedWin ? (isDualBtn ? 70 : 80) : 0;
      var origDrawPopupCard = self.drawPopupCard;
      var capturedCardRect = null;

      if (hasRewardedWin) {
        self.drawPopupCard = function (x, y, w, h, r, col) {
          var newY = y - 6;
          var newH = h + extraH;
          capturedCardRect = { x: x, y: newY, w: w, h: newH, origY: y, origH: h };
          return origDrawPopupCard.call(self, x, newY, w, newH, r, col);
        };
      }

      origDrawWin.call(self, state, wallet);
      self.drawPopupCard = origDrawPopupCard;

      if (hasRewardedWin && capturedCardRect) {
        var nextBtnBottomY = capturedCardRect.origY + capturedCardRect.origH - (isDualBtn ? 36 : 26);
        currentWinHitAreas = boost.drawWinBoostInside(ctx, capturedCardRect, nextBtnBottomY, cleared, self.W, self.H);
        if (typeof self.addHit === 'function' && currentWinHitAreas) {
          if (!currentWinHitAreas.boostBtn.disabled) self.addHit('win_boost_progress', currentWinHitAreas.boostBtn.x, currentWinHitAreas.boostBtn.y, currentWinHitAreas.boostBtn.w, currentWinHitAreas.boostBtn.h);
          if (!currentWinHitAreas.gachaBtn.disabled) self.addHit('win_gacha_hat', currentWinHitAreas.gachaBtn.x, currentWinHitAreas.gachaBtn.y, currentWinHitAreas.gachaBtn.w, currentWinHitAreas.gachaBtn.h);
        }
      } else {
        currentWinHitAreas = null;
      }

      try {
        var winStars = boost.getTotalStars((self.G && self.G.stars) || (activeG && activeG.stars) || (state && state.stars));
        var winCleared = (wallet && wallet.cleared) || (activeG && activeG.wallet && activeG.wallet.cleared) || (state && state.cleared) || 0;
        boost.syncCloudScore({ stars: winStars, cleared: winCleared });
      } catch (e) {}

      var activeChest = boost.getActiveChestReward();
      if (activeChest) {
        var modalAreas = boost.drawChestRewardModal(ctx, activeChest, self.W, self.H);
        if (modalAreas && typeof self.addHit === 'function') {
          self.addHit('chest_modal_dismiss', 0, 0, self.W, self.H);
          self.addHit('chest_modal_confirm', modalAreas.confirmBtn.x, modalAreas.confirmBtn.y, modalAreas.confirmBtn.w, modalAreas.confirmBtn.h);
        }
      }
    };
    target.drawWinOverlay = winWrapper;
    target.drawWin = winWrapper;
  }

  // 2. 挂载异形模式（Polyomino）结算页百宝箱视觉与高光弹窗
  var origDrawPolyWin = target.drawPolyWin;
  if (typeof origDrawPolyWin === 'function') {
    target.drawPolyWin = function (state) {
      var self = this;
      var ctx = this.ctx;
      state = state || {};
      var polyIndex = (state.polyIndex != null) ? state.polyIndex : 0;
      var isClaimed = boost.isPolyChestClaimed(polyIndex) || !!state.polyDoubleClaimed;

      var origDrawModalCard = self.drawModalCard;
      self.drawModalCard = function (title, lines, buttons) {
        if (buttons && Array.isArray(buttons)) {
          buttons = buttons.map(function (btn) {
            return (btn.id === 'polywin_double') ? { id: 'polywin_double', label: isClaimed ? '已开启' : '📺 看视频开百宝箱', style: isClaimed ? 'secondary' : 'orange' } : btn;
          });
        }
        return origDrawModalCard.call(self, title, lines, buttons);
      };

      origDrawPolyWin.call(self, state);
      self.drawModalCard = origDrawModalCard;

      try {
        var polyStars = boost.getTotalStars((self.G && self.G.stars) || (activeG && activeG.stars) || (state && state.stars));
        var polyCleared = (activeG && activeG.wallet && activeG.wallet.cleared) || (state && state.cleared) || 0;
        boost.syncCloudScore({ stars: polyStars, cleared: polyCleared });
      } catch (e) {}

      var activeChest = boost.getActiveChestReward();
      if (activeChest) {
        var modalAreas = boost.drawChestRewardModal(ctx, activeChest, self.W, self.H);
        if (modalAreas && typeof self.addHit === 'function') {
          self.addHit('polywin_chest_modal_dismiss', 0, 0, self.W, self.H);
          self.addHit('polywin_chest_modal_confirm', modalAreas.confirmBtn.x, modalAreas.confirmBtn.y, modalAreas.confirmBtn.w, modalAreas.confirmBtn.h);
        }
      }
    };
  }

  // 3. 挂载时间到/红心用完/零提示/灵感求助挽救弹窗
  wrapModalSheet(target, 'drawTimeUpSheet', 'timeup_scrim_block', '时间到啦',
    ['别着急，差一点点就好', '看视频 +30 秒继续挑战三星！'],
    [{ id: 'timeup_revive', label: '📺 看视频 +30秒', style: 'orange' }, { id: 'timeup_relax', label: '不限时继续 (得2星)', style: 'secondary' }, { id: 'timeup_retry', label: '再试一次', style: 'secondary' }]);

  wrapModalSheet(target, 'drawLimitUpSheet', 'limitup_scrim_block', '红心用完啦',
    ['差一点就零失误通关啦', '看视频补充 2 颗红心继续挑战！'],
    [{ id: 'limitup_revive', label: '📺 看视频 +2颗红心', style: 'orange' }, { id: 'limitup_relax', label: '自由模式继续 (得2星)', style: 'secondary' }, { id: 'limitup_retry', label: '再试一次', style: 'secondary' }]);

  if (typeof target.drawHintSheet === 'function') {
    target.drawHintSheet = function (mode, wallet) {
      if (typeof this.addHit === 'function') this.addHit('hint_scrim_block', 0, 0, this.W, this.H);
      var hasRewardedHint = !!(ads && typeof ads.rewardedConfigured === 'function' && ads.rewardedConfigured());
      if (mode === 'info') {
        var hints = wallet ? (wallet.hints || 0) : 0;
        var cap = 5;
        var clearEvery = 5;
        var clearReward = 1;
        try {
          var coreHints = require('../../core/hints.js');
          if (coreHints && coreHints.HINT_CAP) cap = coreHints.HINT_CAP;
          if (coreHints && coreHints.HINT_CLEAR_EVERY) clearEvery = coreHints.HINT_CLEAR_EVERY;
          if (coreHints && coreHints.HINT_CLEAR_REWARD) clearReward = coreHints.HINT_CLEAR_REWARD;
        } catch (e) {}
        var full = hints >= cap;
        var infoLines = full
          ? ['当前提示储备已满（上限 ' + cap + ' 次）', '每过 ' + clearEvery + ' 关也会自动补充 ' + clearReward + ' 次']
          : (hasRewardedHint
            ? ['每过 ' + clearEvery + ' 关自动补充 ' + clearReward + ' 次，最多存 ' + cap + ' 次', '闯关前也可看视频先备足提示']
            : ['每过 ' + clearEvery + ' 关自动补充 ' + clearReward + ' 次，最多存 ' + cap + ' 次', '每日签到也可领取免费提示哦']);
        var infoButtons = (full || !hasRewardedHint)
          ? [{ id: 'hint_later', label: '知道了', style: 'orange' }]
          : [{ id: 'hint_revive_ad', label: '📺 看视频 +2次提示', style: 'orange' }, { id: 'hint_later', label: '知道了', style: 'secondary' }];
        this.drawModalCard('💡 我的提示（' + hints + ' / ' + cap + '）', infoLines, infoButtons);
        return;
      }
      var curS = (this.G && this.G.state) || (activeG && activeG.state);
      var hasWxShare = (typeof wx !== 'undefined' && typeof wx.shareAppMessage === 'function');
      var canRelayNow = !!(hasWxShare && curS && !curS.isRelayMode && !curS.solved && curS.placed && curS.placed.length >= 1);
      var hintBtns = [];
      if (hasRewardedHint) hintBtns.push({ id: 'hint_revive_ad', label: '📺 看视频 +2次提示', style: 'orange' });
      if (canRelayNow) {
        hintBtns.push({ id: 'hint_relay_share', label: '🤝 传给好友接力', style: 'secondary' });
      }
      hintBtns.push({ id: 'hint_later', label: '自己再想想', style: hasRewardedHint ? 'secondary' : 'orange' });
      this.drawModalCard('💡 提示不足',
        ['遇到难解的瓶颈啦？别着急', hasRewardedHint
          ? (canRelayNow ? '看视频拿提示，或把残局传给好友接力！' : '看视频获得提示，轻松破局！')
          : '每过几关或每日签到都会自动补充提示！'],
        hintBtns);
    };
  }

  wrapModalSheet(target, 'drawPolyGuide', 'polyguide_scrim_block', '🧩 异形拼图灵感',
    ['托盘里是 L 形和 T 形多联骨牌', '点选旋转，按住拖拽覆盖对应数字', '卡关时看视频可直接精准摆放一块！'],
    [{ id: 'polyguide_revive_place', label: '📺 看视频精准摆放 1 块', style: 'orange' }, { id: 'polyguide_next', label: '知道了，自己拼', style: 'secondary' }]);

  // 3.3 挂载闯关中途退出/放弃挽救弹窗与双人接力拼图 UI
  function drawRelayDoneModalIfAny(self, state) {
    if (!state || state.modal !== 'relay_done_notice' || !state.relayDoneNotice) return;
    var n = state.relayDoneNotice;
    if (typeof self.addHit === 'function') self.addHit('relay_scrim_block', 0, 0, self.W, self.H);
    var coreLogic = null;
    try { coreLogic = require('../../core/index.js'); } catch (eL) {}
    var dailyTitleLabel = (n.mode === 'daily' && !n.isToday && coreLogic && coreLogic.dailyLabel)
      ? (coreLogic.dailyLabel(n.id) + ' 每日挑战')
      : '今日每日挑战';
    var stageLabel = n.mode === 'poly'
      ? ('异形第 ' + (parseInt(n.id, 10) + 1) + ' 关')
      : (n.mode === 'daily' ? dailyTitleLabel : ('第 ' + (parseInt(n.id, 10) + 1) + ' 关'));
    var shortHelper = relay.sliceChars ? (Array.from(String(n.helperName || '好友')).length > 5 ? relay.sliceChars(n.helperName, 5) + '…' : String(n.helperName || '好友')) : (n.helperName || '好友');
    var shortFrom = relay.sliceChars ? (Array.from(String(n.fromName || '好友')).length > 5 ? relay.sliceChars(n.fromName, 5) + '…' : String(n.fromName || '好友')) : (n.fromName || '好友');
    var timeNote = (n.totalMs > 0 && typeof self.fmtMs === 'function') ? (' · 联手用时 ' + self.fmtMs(n.totalMs)) : '';
    var title, lines, primaryLabel;

    if (n.isSpectator) {
      title = '🎉 双人联手通关纪念';
      lines = [
        shortFrom + ' & ' + shortHelper + ' 联手通关了' + stageLabel + '！',
        shortFrom + ' ' + n.ac + ' 块 · ' + shortHelper + ' ' + n.bc + ' 块' + (n.fix > 0 ? (' · 纠错 ' + n.fix + ' 块') : '') + timeNote,
        '🐾 来试试看你能多快解开这一盘吧！'
      ];
      primaryLabel = (n.mode === 'daily' && n.isToday) ? '我也来挑战' : '我也去玩一局';
    } else if (n.alreadySoloCleared) {
      var soloNote = (n.mode === 'daily' && n.soloMs > 0 && typeof self.fmtMs === 'function')
        ? ('（保留单人战绩 ' + self.fmtMs(n.soloMs) + '）')
        : '！';
      title = '🎉 英雄所见略同！';
      lines = [
        '你已抢先独立通关' + stageLabel + soloNote,
        shortHelper + ' 也帮你接力补完了 ' + n.bc + ' 块' + (n.fix > 0 ? (' · 纠错 ' + n.fix + ' 块') : '') + '～',
        '✅ 你的单人成绩与速通榜记录已完整保留'
      ];
      primaryLabel = (n.mode === 'main' || n.mode === 'poly') ? '去下一关' : '返回首页';
    } else if (n.alreadyClaimed && !n.unlockedNext) {
      title = '✅ 合体通关纪念';
      lines = [
        shortHelper + ' 已与你联手通关' + stageLabel + '！',
        '你圈了 ' + n.ac + ' 块 · ' + shortHelper + ' 补完 ' + n.bc + ' 块' + (n.fix > 0 ? (' · 纠错 ' + n.fix + ' 块') : '') + timeNote,
        '🎉 完美合体，森林小动物都开心啦！'
      ];
      primaryLabel = (n.mode === 'main' || n.mode === 'poly') ? '去下一关' : '返回首页';
    } else {
      title = '🎉 联手通关纪念';
      var thirdLine = n.streakRewardText
        ? n.streakRewardText
        : (n.unlockedNext
          ? (n.mode === 'daily' ? '✅ 已同步点亮今日打卡记录' : (n.mode === 'poly' ? '✅ 已为你解锁下一关！' : '✅ 已为你解锁下一关（获 2 星）！'))
          : '🎉 完美合体，森林小动物都开心啦！');
      lines = [
        shortHelper + ' 接力补完了你的' + stageLabel + '！',
        '你圈了 ' + n.ac + ' 块 · ' + shortHelper + ' 补完 ' + n.bc + ' 块' + (n.fix > 0 ? (' · 纠错 ' + n.fix + ' 块') : '') + timeNote,
        thirdLine
      ];
      primaryLabel = (n.mode === 'main' || n.mode === 'poly') ? '去下一关' : '返回首页';
    }
    self.drawModalCard(title, lines, [
      { id: 'relay_done_next', label: primaryLabel, style: 'orange' },
      { id: 'relay_done_ok', label: '欣赏棋盘', style: 'secondary' }
    ]);
  }

  var origDrawPlay = target.drawPlay;
  if (typeof origDrawPlay === 'function') {
    target.drawPlay = function (state, wallet) {
      origDrawPlay.call(this, state, wallet);
      var bindAddHit = (typeof this.addHit === 'function') ? this.addHit.bind(this) : null;
      if (state && state.isRelayMode) {
        relay.drawRelayOwnerBadges(this.ctx, state, this.boardLayout);
        relay.drawRelayGuide(this.ctx, state, this.boardLayout);
        relay.drawRelayBanner(this.ctx, this.W, this.H, state.relayInfo, this.insets, bindAddHit, this.boardLayout);
      } else {
        relay.drawRelayTipBubble(this.ctx, this.W, this.H, state, this.boardLayout);
      }
      if (state && state.modal === 'relay_onboard' && state.relayInfo) {
        if (typeof this.addHit === 'function') this.addHit('relay_scrim_block', 0, 0, this.W, this.H);
        var rawFrom = (state.relayInfo.fromName && String(state.relayInfo.fromName).trim()) || '好友';
        var charsFrom = Array.from ? Array.from(rawFrom) : rawFrom.split('');
        var shortFrom = charsFrom.length > 5 ? (charsFrom.slice(0, 5).join('') + '…') : rawFrom;
        var onboardTitle = shortFrom === '好友' ? '🤝 好友喊你来接力！' : ('🤝 ' + shortFrom + ' 喊你来接力！');
        var isPolyOnboard = state.relayInfo.mode === 'poly';
        var onboardLines = isPolyOnboard
          ? [
            '1. 点选下方拼块可旋转，按住拖到棋盘',
            '2. 每块只盖 1 个数字，格数 = 数字',
            '3. 带角标是好友放的，点它也能改'
          ]
          : [
            '1. 按住空白格拖动，画出矩形领地',
            '2. 每块只包 1 个数字，格数 = 数字',
            '3. 带角标是好友画的，点它也能改'
          ];
        this.drawModalCard(onboardTitle, onboardLines, [
          { id: 'relay_onboard_ok', label: '我懂了，开始接力！', style: 'orange' }
        ]);
      }
      if (state && state.modal === 'quit_rescue') {
        if (typeof this.addHit === 'function') this.addHit('quit_scrim_block', 0, 0, this.W, this.H);
        var hasRewardedQuit = !!(ads && typeof ads.rewardedConfigured === 'function' && ads.rewardedConfigured());
        if (hasRewardedQuit) {
          this.drawModalCard('别放弃，就差一点啦',
            ['当前关卡即将解开，退出将重置进度', '看视频立即获得 2 次提示，助你轻松过关！'],
            [{ id: 'quit_revive_ad', label: '📺 看视频 +2次提示并继续', style: 'orange' }, { id: 'quit_confirm', label: '仍要退出', style: 'secondary' }]);
        } else {
          this.drawModalCard('别放弃，就差一点啦',
            ['当前关卡即将解开，退出将重置进度'],
            [{ id: 'quit_scrim_block', label: '继续玩', style: 'orange' }, { id: 'quit_confirm', label: '仍要退出', style: 'secondary' }]);
        }
      }
      if (state && state.modal === 'relay_win' && state.relayWinResult) {
        var rw = state.relayWinResult;
        if (typeof this.addHit === 'function') this.addHit('relay_scrim_block', 0, 0, this.W, this.H);
        var rwLines = [
          rw.fromName + ' 圈了 ' + rw.ac + ' 块 · 你补完 ' + rw.bc + ' 块' + (rw.fix > 0 ? (' · 纠错 ' + rw.fix + ' 块') : ''),
          rw.alreadyDone
            ? '✅ 你已完成此次接力，好友随时可验收！'
            : (rw.rewardGranted > 0 ? '🎁 助人奖励：获得 +1 次提示（今日剩余 ' + rw.rewardRemaining + ' 次）' : '🎉 今日助人提示已领满，友谊无价！'),
          '发回纪念卡，好友点开即可直接同步通关～'
        ];
        this.drawModalCard(rw.alreadyDone ? '✅ 接力已完成！' : '🎉 双人联手通关！', rwLines, [
          { id: 'relay_send_back', label: rw.alreadyDone ? '💌 再次发回纪念卡' : '💌 发回合体纪念卡', style: 'orange' },
          { id: 'relay_exit', label: '返回首页', style: 'secondary' }
        ]);
      }
      drawRelayDoneModalIfAny(this, state);
      growthUi.drawFavoriteGuideBubble(this, state, wallet);
    };
  }

  // 4. 挂载首页（Welcome）微信好友排行榜入口与原生透明头像按钮显隐控制
  var origDrawWelcome = target.drawWelcome;
  if (typeof origDrawWelcome === 'function') {
    target.drawWelcome = function (wallet, adOpt, dailyOpt) {
      origDrawWelcome.call(this, wallet, adOpt, dailyOpt);

      var pressState = { id: this.pressId, scale: this.pressScale };
      if (enableFriendRank) {
        var corner = this.cornerIconPos ? this.cornerIconPos() : null;
        var rankArea = boost.drawHomeRankButton(this.ctx, this.W, this.H, corner, dailyOpt, pressState);
        if (rankArea && typeof this.addHit === 'function') this.addHit('rank_open', rankArea.x, rankArea.y, rankArea.w, rankArea.h);
      }

      // 首页第二排居中「🎁 签到」胶囊
      growthUi.drawHomeCheckinButton(this);

      var state = (this.G && this.G.state) || (activeG && activeG.state);
      var currentG = this.G || activeG;
      if (currentG) growthUi.maybeAutoOpenCheckin(currentG);
      growthUi.drawFavoriteGuideBubble(this, state, wallet);

      if (typeof wx !== 'undefined' && currentG && currentG.userInfoButton) {
        var hasAvatar = !!((currentG.mascot && currentG.mascot.avatarUrl) || (this.mascot && this.mascot.avatarUrl));
        var hasModal = !!(state && state.modal);
        if (hasAvatar || hasModal) {
          if (typeof currentG.userInfoButton.hide === 'function') { try { currentG.userInfoButton.hide(); } catch (e) {} }
        } else {
          if (typeof currentG.userInfoButton.show === 'function') { try { currentG.userInfoButton.show(); } catch (e) {} }
        }
      }

      if (state && state.modal === 'rank') {
        var starsObj = (this.G && this.G.stars) || (activeG && (activeG.stars || (activeG.state && activeG.state.stars)));
        var cleared = (wallet && wallet.cleared) || (activeG && activeG.wallet && activeG.wallet.cleared) || (state && state.cleared) || 0;
        var rankDailyInfo = null;
        try {
          var coreLogic = require('../../core/index.js');
          var tk = coreLogic.dailyKey();
          var dRec = currentG && currentG.dailyRec;
          var dEntry = dRec ? coreLogic.dailyHistoryEntry(dRec, tk) : null;
          var dStreak = dRec ? coreLogic.dailyStreakFor(dRec, tk) : 0;
          var hasToday = !!(dEntry && dEntry.ms > 0);
          rankDailyInfo = {
            key: tk,
            ms: hasToday ? dEntry.ms : 0,
            hints: hasToday ? (dEntry.h || 0) : 0,
            relay: !!(hasToday && dEntry.relay),
            streak: dStreak || 0
          };
        } catch (eRankD) {}
        var rankModalAreas = boost.drawRankModal(this.ctx, this.W, this.H, starsObj, cleared, {
          tab: (currentG && currentG._rankTab) || 'daily',
          dailyInfo: rankDailyInfo,
          press: pressState
        });
        if (rankModalAreas && typeof this.addHit === 'function') {
          this.addHit('rank_dismiss', 0, 0, this.W, this.H);
          if (rankModalAreas.card) this.addHit('rank_card_block', rankModalAreas.card.x, rankModalAreas.card.y, rankModalAreas.card.w, rankModalAreas.card.h);
          if (rankModalAreas.tabDaily) this.addHit('rank_tab_daily', rankModalAreas.tabDaily.x, rankModalAreas.tabDaily.y, rankModalAreas.tabDaily.w, rankModalAreas.tabDaily.h);
          if (rankModalAreas.tabHistory) this.addHit('rank_tab_history', rankModalAreas.tabHistory.x, rankModalAreas.tabHistory.y, rankModalAreas.tabHistory.w, rankModalAreas.tabHistory.h);
          if (rankModalAreas.goDailyBtn) this.addHit('rank_go_daily', rankModalAreas.goDailyBtn.x, rankModalAreas.goDailyBtn.y, rankModalAreas.goDailyBtn.w, rankModalAreas.goDailyBtn.h);
          if (rankModalAreas.closeIcon) this.addHit('rank_close', rankModalAreas.closeIcon.x - 4, rankModalAreas.closeIcon.y - 4, rankModalAreas.closeIcon.w + 8, rankModalAreas.closeIcon.h + 8);
          if (rankModalAreas.closeBtn) this.addHit('rank_close', rankModalAreas.closeBtn.x, rankModalAreas.closeBtn.y, rankModalAreas.closeBtn.w, rankModalAreas.closeBtn.h);
          if (rankModalAreas.inviteBtn) this.addHit('rank_invite', rankModalAreas.inviteBtn.x, rankModalAreas.inviteBtn.y, rankModalAreas.inviteBtn.w, rankModalAreas.inviteBtn.h);
        }
      }

      drawRelayDoneModalIfAny(this, state);
      growthUi.drawFavoriteGuideBubble(this, state, wallet);
    };
  }

  // 5. 挂载章节选择界面（Chapters）星级里程碑宝箱
  var origDrawChapterMap = target.drawChapterMap;
  if (typeof origDrawChapterMap === 'function') {
    target.drawChapterMap = function (opts) {
      origDrawChapterMap.call(this, opts);

      var corner = this.cornerIconPos ? this.cornerIconPos() : null;
      var starsObj = (opts && opts.stars) || (this.G && this.G.stars) || (activeG && (activeG.stars || (activeG.state && activeG.state.stars)));
      var chestArea = boost.drawChapterStarChest(this.ctx, starsObj, this.W, this.H, corner);
      if (chestArea && typeof this.addHit === 'function') {
        this.addHit('star_chest_claim', chestArea.x, chestArea.y, chestArea.w, chestArea.h);
      }
    };
  }

  // 6. 挂载异形骨牌入槽果冻弹簧微缩放与通关波浪动效
  var origDrawPolyLayer = target.drawPolyLayer;
  if (typeof origDrawPolyLayer === 'function') {
    target.drawPolyLayer = function (level, placed, drag, hintGhost) {
      var curState = (this.G && this.G.state) || (activeG && activeG.state);
      var curIdx = (curState && curState.polyIndex != null) ? curState.polyIndex : 0;
      if (this._lastPolyIdx !== curIdx || !placed || placed.length === 0) {
        this._lastPolyIdx = curIdx;
        this._prevPolyPlacedSet = {};
      }

      if (placed && Array.isArray(placed)) {
        var prevSet = this._prevPolyPlacedSet || {};
        var currSet = {};
        for (var pi = 0; pi < placed.length; pi++) {
          var p = placed[pi];
          var pkey = p.uid || p.id || (p.shape + '_' + p.r + '_' + p.c);
          currSet[pkey] = true;
          if (!prevSet[pkey]) {
            if (!p.bornAt && !p.placedAt) {
              p.bornAt = Date.now();
            }
            try {
              var audio = require('../../platform/audio.js');
              if (audio && audio.vibrateShort) audio.vibrateShort('light');
            } catch (e) {}
          }
        }
        this._prevPolyPlacedSet = currSet;
      }

      this._currentPlacedArray = placed;
      this._polyPieceStep = 0;
      this._curPolyWaveStart = curState ? curState.polyWaveStart : 0;

      var origClip = this.ctx.clip;
      if (this._curPolyWaveStart || (curState && curState.polyWaveStart)) {
        this.ctx.clip = function () {};
      }

      try {
        origDrawPolyLayer.apply(this, arguments);
      } finally {
        this.ctx.clip = origClip;
        this._currentPlacedArray = null;
        this._curPolyWaveStart = 0;
      }
    };
  }

  var origPaintPolyCover = target._paintPolyCover;
  if (typeof origPaintPolyCover === 'function') {
    target._paintPolyCover = function (cells, x, y, cellSize, color, strokeColor, strokeWidth) {
      var piece = this._currentPlacedArray && (this._currentPlacedArray[this._polyPieceStep] || this._currentPlacedArray[0]);
      var bornAt = piece && (piece.bornAt || piece.placedAt);
      var motion = computePolyMotion(cells, x, y, cellSize, Date.now(), this._curPolyWaveStart, bornAt, this.boardLayout);

      if (motion.scale !== 1.0 || motion.dy !== 0) {
        this.ctx.save();
        this.ctx.translate(motion.cx, motion.cy + motion.dy);
        this.ctx.scale(motion.scale, motion.scale);
        this.ctx.translate(-motion.cx, -motion.cy);
        origPaintPolyCover.apply(this, arguments);
        this.ctx.restore();
      } else {
        origPaintPolyCover.apply(this, arguments);
      }
    };
  }

  var origDrawPolyAnimal = target._drawPolyAnimal;
  if (typeof origDrawPolyAnimal === 'function') {
    target._drawPolyAnimal = function (cells, x, y, cellSize, animalIndex) {
      var piece = this._currentPlacedArray && (this._currentPlacedArray[this._polyPieceStep] || this._currentPlacedArray[0]);
      var bornAt = piece && (piece.bornAt || piece.placedAt);
      var motion = computePolyMotion(cells, x, y, cellSize, Date.now(), this._curPolyWaveStart, bornAt, this.boardLayout);

      if (motion.scale !== 1.0 || motion.dy !== 0 || motion.glow > 0) {
        this.ctx.save();
        this.ctx.translate(motion.cx, motion.cy + motion.dy);
        this.ctx.scale(motion.scale, motion.scale);
        this.ctx.translate(-motion.cx, -motion.cy);
        if (motion.glow > 0) {
          this.ctx.shadowColor = 'rgba(255, 255, 255, ' + motion.glow + ')';
          this.ctx.shadowBlur = 12 * motion.glow;
        }
        origDrawPolyAnimal.apply(this, arguments);
        this.ctx.restore();
      } else {
        origDrawPolyAnimal.apply(this, arguments);
      }

      this._polyPieceStep = (this._polyPieceStep || 0) + 1;
    };
  }

  // 7. 挂载经典关卡棋盘通关 900ms 波浪凝视与动物贴纸起跳动效
  var origDrawBoard = target.drawBoard;
  if (typeof origDrawBoard === 'function') {
    target.drawBoard = function (level, placed, drag, anim) {
      var curState = (this.G && this.G.state) || (activeG && activeG.state);
      var curIdx = (curState && (curState.puzzleIndex != null ? curState.puzzleIndex : curState.levelIndex)) || 0;
      if (this._lastClassicIdx !== curIdx || (curState && !curState.won && curState.modal !== 'win')) {
        this._lastClassicIdx = curIdx;
        if (curState) {
          curState.classicWaveStart = 0;
          curState._classicConfettiSpawned = false;
        }
      }
      return origDrawBoard.apply(this, arguments);
    };
  }

  var origDrawAnimalInRect = target._drawAnimalInRect;
  if (typeof origDrawAnimalInRect === 'function') {
    target._drawAnimalInRect = function (placedItem, bx, by, bw, bh, cellS) {
      var curState = (this.G && this.G.state) || (activeG && activeG.state);
      var waveStart = curState ? curState.classicWaveStart : 0;
      var bornAt = placedItem && (placedItem.bornAt || placedItem.placedAt);
      var col = (placedItem && placedItem.c != null) ? placedItem.c : 0;
      var row = (placedItem && placedItem.r != null) ? placedItem.r : 0;
      var motion = computeMotionTransform(col, row, Date.now(), waveStart, 900, bornAt);

      if (motion.scale !== 1.0 || motion.dy !== 0 || motion.glow > 0) {
        var cx = bx + bw * 0.5, cy = by + bh * 0.5;
        this.ctx.save();
        this.ctx.translate(cx, cy + motion.dy);
        this.ctx.scale(motion.scale, motion.scale);
        this.ctx.translate(-cx, -cy);
        if (motion.glow > 0) {
          this.ctx.shadowColor = 'rgba(255, 255, 255, ' + motion.glow + ')';
          this.ctx.shadowBlur = 12 * motion.glow;
        }
        origDrawAnimalInRect.apply(this, arguments);
        this.ctx.restore();
      } else {
        origDrawAnimalInRect.apply(this, arguments);
      }
    };
  }

  target._metaExtensionAttached = true;
}

module.exports = {
  attachRenderExtensions: attachRenderExtensions,
  setActiveG: setActiveG,
  getActiveG: getActiveG,
  getCurrentWinHitAreas: getCurrentWinHitAreas,
  setFriendRankEnabled: setFriendRankEnabled,
  isFriendRankEnabled: isFriendRankEnabled
};
