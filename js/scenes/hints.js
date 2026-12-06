/**
 * Hints: banked streak hints, hint placement, hint sheet, two-phase hint top-up (free daily → rewarded video).
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */
var logic = require('../core/index.js');
var store = require('../store/index.js');
var audio = require('../platform/audio.js');
var ads = require('../platform/ads.js');
var topup = require('../core/topup.js');
var HINT_TOPUP_KEY = require('../store/keys.js').HINT_TOPUP_KEY;
var serverTime = require('../platform/server-time.js');

module.exports = function install(G) {
  var openModal = G.openModal, pickAnimalIndex = G.pickAnimalIndex, placeRect = G.placeRect,
      pushHistory = G.pushHistory, render = G.render, state = G.state, wallet = G.wallet;

  /** Move banked hints (streak / chest overflow) in when there is room (never exceeds HINT_CAP). */
  function flushBankSoon() {
    var moved = logic.flushHintBank(wallet);
    if (moved > 0) {
      store.saveWallet(wallet);
      render.showToast('提示银行的 ' + moved + ' 次提示已自动补满', true);
    }
    return moved;
  }

  function applyHintPlacement() {
    var level = state.level;
    var h = logic.hintRect(level, state.placed, { melted: state.melted || {}, checkLocks: true });
    if (h) {
      G.hintPlacing = true;
      try { placeRect(h); } finally { G.hintPlacing = false; }
      render.showToast('已放置一个正确区域', true);
      return true;
    }
    for (var i = 0; i < level.solution.length; i++) {
      var s = level.solution[i];
      var clueCells = logic.cluesInRect(level, s);
      if (!clueCells.length) continue;
      var cell = clueCells[0];
      if (logic.findRectAt(state.placed, cell.r, cell.c) >= 0) continue;
      pushHistory();
      var keys = {};
      var cells = logic.cellsOf(s);
      for (var j = 0; j < cells.length; j++) keys[cells[j]] = true;
      state.placed = state.placed.filter(function (p) {
        var pc = logic.cellsOf(p);
        for (var k = 0; k < pc.length; k++) {
          if (keys[pc[k]]) {
            if (state.isRelayMode && typeof G.onRemovePlacedInRelay === 'function') G.onRemovePlacedInRelay(p);
            return false;
          }
        }
        return true;
      });
      state.placed.push({
        r: s.r, c: s.c, h: s.h, w: s.w,
        colorIndex: state.placed.length % logic.PASTELS.length,
        animalIndex: G.pickAnimalIndexFor(s),
        id: state.nextId++,
        fresh: true
      });
      audio.feedbackPlaceSuccess();
      G.checkWin();
      if (!state.solved) G.saveBoardProgress();
      render.showToast('已放置一个正确区域', true);
      return true;
    }
    render.showToast('请先撤销错误区域');
    return false;
  }

  function spendHint() {
    if (wallet.hints <= 0) return false;
    wallet.hints -= 1;
    state.usedHintThisPuzzle = true;
    if (state.mode === 'daily') state.dailyHints = (state.dailyHints || 0) + 1;
    else if (!state.isRelayMode) wallet.clearsSinceHintUse = 0;
    store.saveWallet(wallet);
    flushBankSoon();
    return true;
  }

  function tryUseHint() {
    if (state.solved) return;
    if (state.level && state.level.rule === 'poly') {
      if (G.polyHintReady && !G.polyHintReady()) {
        render.showToast('先点棋盘上的块收回来', true);
        return;
      }
      if (wallet.hints <= 0) { openHintSheet('empty'); return; }
      if (!spendHint()) { openHintSheet('empty'); return; }
      if (G.previewPolyHint) G.previewPolyHint();
      return;
    }
    if (wallet.hints <= 0) {
      openHintSheet('empty');
      return;
    }
    if (!spendHint()) {
      openHintSheet('empty');
      return;
    }
    applyHintPlacement();
  }

  function openHintSheet(mode) {
    state.hintSheetMode = mode || 'empty';
    openModal('hint');
  }

  /* ---- 提示补给（两阶段，见 js/core/topup.js；阶段开关 = ads.js CONFIG.REWARDED_AD_UNIT_ID）----
   * 「今天」走 server-time（HTTPS Date 校准），避免改手机日期重复领取。 */
  var topupRec = null;
  function topupDayKey() {
    var g = serverTime.dayForGrant();
    return g.day || serverTime.todayKey();
  }
  function topupToday() {
    var today = topupDayKey();
    if (!topupRec || topupRec.day !== today) {
      topupRec = topup.normalizeTopup(store.storageGet(HINT_TOPUP_KEY), today); // 跨天自动重置
    }
    return topupRec;
  }
  function saveTopup() { store.storageSet(HINT_TOPUP_KEY, topupRec); }

  /** Current offer: 'full' | 'free' | 'claimed' | 'video' (+ rewarded status for video). */
  function topupOffer() {
    var k = topup.topupKind(topupToday(), { hints: wallet.hints, adsEnabled: ads.rewardedConfigured() });
    if (k.kind === 'video') {
      var st = ads.rewardedStatus();
      // 配置了广告位但本机不支持（旧版微信）→ 按阶段一的「今日已领取」处理，不展示坏掉的按钮
      if (st.reason === 'unsupported') return { kind: 'claimed', amount: 0 };
      k.status = st;
    }
    return k;
  }

  /** 补给按钮的展示状态（UI 文案 / 置灰）。 */
  function rewardUi() {
    var o = topupOffer();
    var off = function (label, note) { return { hidden: false, enabled: false, label: label, note: note || '', kind: o.kind }; };
    if (o.kind === 'full') return off('提示已满 ' + logic.HINT_CAP + ' 次');
    if (o.kind === 'free') {
      return { hidden: false, enabled: true, id: 'hint_free', icon: null, kind: 'free',
        label: '今日免费领取', note: '每天可免费领 ' + topup.TOPUP_FREE_PER_DAY + ' 次提示' };
    }
    if (o.kind === 'claimed') return off('今日已领取，明天再来');
    var st = o.status;
    if (st.reason === 'daily_cap') return off('今天的视频看完啦', '明天再来吧');
    if (st.reason === 'cooling') return off('视频准备中，稍后再试');
    return { hidden: false, enabled: !ads.isBusy(), id: 'hint_watch', icon: 'play', kind: 'video',
      label: '看视频领 ' + topup.TOPUP_VIDEO_AMOUNT + ' 次提示', note: '看完视频即可获得' };
  }

  function claimFree() {
    var g = serverTime.dayForGrant();
    if (!g.ok) {
      render.showToast(g.toast || '需要联网校准时间后再领取', true);
      serverTime.sync();
      return false;
    }
    // Ensure record is keyed to the grant day (handles clock-back floor).
    if (!topupRec || topupRec.day !== g.day) {
      topupRec = topup.normalizeTopup(store.storageGet(HINT_TOPUP_KEY), g.day);
    }
    var gained = topup.claimFreeTopup(topupRec, wallet);
    if (gained <= 0) return false;
    saveTopup();
    store.saveWallet(wallet);
    serverTime.markClaimDay(g.day);
    render.showToast('已领取 ' + gained + ' 次提示', true);
    return true;
  }

  /** 仅由玩家主动点击触发的激励视频（阶段二）。失败只给一行轻提示；中途关闭不发、不追问。 */
  function watchVideo() {
    if (ads.isBusy()) return;
    state.drag = null;
    ads.showRewarded({
      onReward: function () {
        wallet.adsToday = (wallet.adsToday || 0) + 1;
        var gained = topup.grantVideoTopup(wallet);
        store.saveWallet(wallet);
        if (gained > 0) render.showToast('获得 ' + gained + ' 次提示', true);
        else render.showToast('提示已满 ' + logic.HINT_CAP + ' 次', true);
      },
      onNotEnded: function () { /* 玩家提前关闭：不发奖励，也不打扰 */ },
      onFail: function (reason) {
        if (reason === 'daily_cap') render.showToast('今天的视频看完啦，明天再来吧', true);
        else render.showToast('视频暂时没准备好，稍后再试', true);
      }
    });
  }

  /** 补给按钮点击：按当前阶段/状态分发。 */
  function claimTopup() {
    if (ads.isBusy()) return;
    var o = topupOffer();
    if (o.kind === 'full') { render.showToast('提示已满 ' + logic.HINT_CAP + ' 次', true); return; }
    if (o.kind === 'free') {
      var g = serverTime.dayForGrant();
      if (!g.ok) {
        render.showToast(g.toast || '需要联网校准时间后再领取', true);
        serverTime.sync();
        return;
      }
      claimFree();
      return;
    }
    if (o.kind === 'claimed') { render.showToast('今日已领取，明天再来', true); return; }
    watchVideo();
  }

  /* ---- taps: hints / nudge ----
   * Top-right 提示 chip on every page (welcome_hints / hints_chip): same info sheet as home.
   * In-level toolbar「提示」(hint) still consumes via tryUseHint. */
  function openHintsInfo() {
    openHintSheet('info');
  }

  var on = G.hitHandlers;
  on.hints_chip = openHintsInfo;
  on.welcome_hints = openHintsInfo; // also wired here; home.js reuses G.openHintsInfo
  on.hint = function () { tryUseHint(); };
  on.hint_free = function () { G.closeModal(); claimTopup(); };
  on.hint_watch = function () { G.closeModal(); claimTopup(); };
  on.hint_later = function () { G.closeModal(); };
  on.nudge_hint = function () { state.modal = null; tryUseHint(); };
  on.nudge_dismiss = function () { G.closeModal(); };


  G.flushBankSoon = flushBankSoon;
  G.openHintSheet = openHintSheet;
  G.openHintsInfo = openHintsInfo;
  G.rewardUi = rewardUi;
  G.tryUseHint = tryUseHint;
  G.watchRewarded = claimTopup; // welcome_watch 等旧入口统一走补给分发
  G.claimTopup = claimTopup;
  G.topupOffer = topupOffer;
};
