/**
 * Daily challenge (每日挑战) scene logic: clock, progress save, start, win.
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */
var logic = require('../core/index.js');
var store = require('../store/index.js');
var audio = require('../platform/audio.js');
var BOARD_HISTORY_CAP = require('../store/keys.js').BOARD_HISTORY_CAP;
var DAILY_BOARD_KEY = require('../store/keys.js').DAILY_BOARD_KEY;
var DAILY_KEY = require('../store/keys.js').DAILY_KEY;
var storageGet = require('../store/storage.js').storageGet;
var storageRemove = require('../store/storage.js').storageRemove;
var storageSet = require('../store/storage.js').storageSet;

module.exports = function install(G) {
  var beginTransition = G.beginTransition, cloneLevel = G.cloneLevel,
      clonePlacedList = G.clonePlacedList, dailyCache = G.dailyCache,
      destroyUserInfoBtn = G.destroyUserInfoBtn, openModal = G.openModal, render = G.render,
      resetPlayStats = G.resetPlayStats, state = G.state, wallet = G.wallet;

  /* ---- 每日挑战 (Daily Challenge) ----
   * Same seeded board for everyone on a Beijing date. Separate save slot, no
   * effect on wallet.cleared / reached, no clear-hint reward, no ads anywhere in
   * the flow (hints still usable from the same wallet; hintsUsed is recorded).
   */
  function dailyElapsed() {
    var ms = state.dailyAccMs || 0;
    if (state.dailyResumeAt) ms += Math.max(0, Date.now() - state.dailyResumeAt);
    return ms;
  }

  function pauseDailyClock() {
    if (!state.dailyResumeAt) return;
    state.dailyAccMs = dailyElapsed();
    state.dailyResumeAt = 0;
  }

  function resumeDailyClock() {
    if (state.mode !== 'daily' || state.solved || state.dailyResumeAt) return;
    state.dailyResumeAt = Date.now();
  }

  function refreshDailyCache(key) {
    if (dailyCache.key !== key) {
      dailyCache.key = key;
      dailyCache.cfg = logic.dailyConfig(key);
    }
    var raw = storageGet(DAILY_BOARD_KEY);
    dailyCache.inProgress = !!(raw && raw.key === key && ((raw.placed && raw.placed.length) || raw.accMs > 3000));
    dailyCache.progressMs = dailyCache.inProgress ? (raw.accMs || 0) : 0;
    if (raw && raw.key !== key) storageRemove(DAILY_BOARD_KEY); // stale day → discard
  }

  function saveDailyProgress() {
    if (state.isRelayMode || state.isRescueMode) return;
    if (state.mode !== 'daily' || !state.level || state.solved || !state.dailyKey) return;
    try {
      storageSet(DAILY_BOARD_KEY, {
        v: 1,
        key: state.dailyKey,
        level: cloneLevel(state.level),
        placed: clonePlacedList(state.placed),
        history: (state.history || []).slice(-BOARD_HISTORY_CAP).map(clonePlacedList),
        nextId: state.nextId || 1,
        failStreak: state.failStreak || 0,
        nudgedThisPuzzle: !!state.nudgedThisPuzzle,
        accMs: dailyElapsed(),
        hints: state.dailyHints || 0
      });
      dailyCache.inProgress = state.placed.length > 0 || dailyElapsed() > 3000;
      dailyCache.progressMs = dailyElapsed();
    } catch (e) {}
  }

  function resetBoardState() {
    state.placed = [];
    state.history = [];
    state.drag = null;
    state.solved = false;
    state.nextId = 1;
    state.failStreak = 0;
    state.nudgedThisPuzzle = false;
    state.usedHintThisPuzzle = false;
    state.winMeta = null;
    state.modal = null;
    state.replay = false;
    state.stats = null;
    state.timer = null;
    state.variantPending = null;
    state.rollcallPending = false;
    state.melted = {};
    render.stopParade();
  }

  function tryRestoreDaily(key) {
    var raw = storageGet(DAILY_BOARD_KEY);
    if (!raw || typeof raw !== 'object' || raw.key !== key || !raw.level || !raw.level.clues) {
      if (raw) storageRemove(DAILY_BOARD_KEY);
      return false;
    }
    resetBoardState();
    state.mode = 'daily';
    state.dailyKey = key;
    state.level = cloneLevel(raw.level);
    state.level.dailyKey = key;
    state.level._isDaily = true;
    state.placed = clonePlacedList(raw.placed);
    state.history = (raw.history || []).map(clonePlacedList);
    state.nextId = typeof raw.nextId === 'number' ? raw.nextId : 1;
    state.failStreak = raw.failStreak || 0;
    state.nudgedThisPuzzle = !!raw.nudgedThisPuzzle;
    state.dailyAccMs = raw.accMs || 0;
    state.dailyResumeAt = 0; // wait for intro / 继续
    state.dailyHints = raw.hints || 0;
    state.usedHintThisPuzzle = state.dailyHints > 0;
    state.dailyResult = null;
    resetPlayStats(); // combo feel only (no stars / timer on the daily)
    return true;
  }

  function loadDaily(key) {
    resetBoardState();
    state.mode = 'daily';
    state.dailyKey = key;
    state.level = cloneLevel(logic.generateDaily(key));
    state.level.dailyKey = key;
    state.level._isDaily = true;
    state.dailyAccMs = 0;
    resetPlayStats();
    state.dailyResumeAt = 0; // wait for intro / 开始挑战
    state.dailyHints = 0;
    state.dailyResult = null;
    saveDailyProgress();
  }

  function dailyResultFor(key) {
    var entry = logic.dailyHistoryEntry(G.dailyRec, key);
    if (!entry) return null;
    var cfg = logic.dailyConfig(key);
    return {
      key: key,
      ms: entry.ms,
      hints: entry.h || 0,
      relay: !!entry.relay,
      helper: entry.helper || '',
      streak: logic.dailyStreakFor(G.dailyRec, logic.dailyKey()),
      best: G.dailyRec.best,
      label: logic.dailyLabel(key),
      size: cfg.cols + '×' + cfg.rows,
      diff: cfg.diff
    };
  }

  /** Data for the welcome「今日挑战」card. */
  function dailyInfo() {
    var key = logic.dailyKey();
    if (dailyCache.key !== key) refreshDailyCache(key);
    var cfg = dailyCache.cfg;
    var entry = logic.dailyHistoryEntry(G.dailyRec, key);
    return {
      key: key,
      label: logic.dailyLabel(key),
      size: cfg.cols + '×' + cfg.rows,
      diff: cfg.diff,
      streak: logic.dailyStreakFor(G.dailyRec, key),
      status: entry ? 'done' : (dailyCache.inProgress ? 'progress' : 'new'),
      ms: entry ? entry.ms : dailyCache.progressMs,
      relay: !!(entry && entry.relay),
      helper: (entry && entry.helper) || ''
    };
  }

  /** Pick howto (new) / ready (cleared ≥1) / resume (in-progress board). */
  function pickDailyIntroKind(restored) {
    if (restored) return 'resume';
    return (wallet.cleared || 0) >= 1 ? 'ready' : 'howto';
  }

  function startDaily() {
    var key = logic.dailyKey();
    refreshDailyCache(key);
    if (logic.dailyHistoryEntry(G.dailyRec, key)) {
      // Already solved today → show the result card instead of a replay
      state.dailyResult = dailyResultFor(key);
      openModal('daily');
      return;
    }
    state.started = true;
    audio.ensureAudio();
    audio.startBgm();
    destroyUserInfoBtn();
    beginTransition({
      kind: 'fade',
      apply: function () {
        var restored = tryRestoreDaily(key);
        if (!restored) loadDaily(key);
        state.dailyResumeAt = 0; // never tick until 开始挑战 / 继续
        state.dailyIntroKind = pickDailyIntroKind(restored);
        state.screen = 'play';
      },
      after: function () {
        if (state.mode === 'daily' && state.screen === 'play' && !state.solved) {
          openModal('dailyintro');
        }
      }
    });
  }

  /** 「开始挑战」/「继续」— dismiss intro and start the stopwatch. */
  function confirmDailyIntro() {
    var wasHowto = state.dailyIntroKind === 'howto';
    state.modal = null;
    state.dailyIntroKind = null;
    if (state.transition && state.transition.kind === 'sheet') {
      state.transition = null;
      if (G.render && G.render.setTransition) G.render.setTransition(null);
    }
    resumeDailyClock();
    saveDailyProgress();
    if (wasHowto && state.placed && state.placed.length === 0 && render && render.showToast) {
      render.showToast('跟着虚线框画出第一块，不会可点下方提示', true);
    }
  }

  /**
   * 「先随便玩玩」/ leave from intro: do not consume today's clear.
   * Drops an empty board save; keeps a real in-progress board if they came from resume
   * and chose 回首页 (so 继续 still works later).
   */
  function leaveDailyIntro(practice) {
    var hadProgress = !!(state.placed && state.placed.length) || dailyElapsed() > 3000;
    pauseDailyClock();
    if (!hadProgress) {
      try { storageRemove(DAILY_BOARD_KEY); } catch (e0) {}
      dailyCache.key = null;
    } else {
      saveDailyProgress();
    }
    state.dailyIntroKind = null;
    state.modal = null;
    state.transition = null;
    if (G.render && G.render.setTransition) G.render.setTransition(null);
    // Clear active daily board before switching mode so showWelcome/startGame cannot save it into BOARD_KEY
    resetBoardState();
    state.mode = 'main';
    state.dailyKey = null;
    state.dailyResumeAt = 0;
    if (practice && (wallet.cleared || 0) < 1) {
      // Brand-new player from share / first daily peek → try the main line instead
      G.startGame();
    } else {
      G.showWelcome();
    }
  }

  function checkDailyWin() {
    state.solved = true;
    audio.playWinSound();
    pauseDailyClock();
    var ms = state.dailyAccMs;
    var res = logic.applyDailyCompletion(G.dailyRec, state.dailyKey, ms, state.dailyHints);
    G.dailyRec = res.rec;
    storageSet(DAILY_KEY, G.dailyRec);
    // Streak rewards (3 / 7 days, once per run): fill up to HINT_CAP, bank any overflow
    var rewardText = null;
    if (res.rewards && res.rewards.length) {
      var gained = 0, banked = 0;
      for (var ri = 0; ri < res.rewards.length; ri++) {
        var g = logic.grantBankedHints(wallet, logic.STREAK_REWARD_HINTS);
        gained += g.gained; banked += g.banked;
      }
      store.saveWallet(wallet);
      var days = res.rewards[res.rewards.length - 1];
      if (banked > 0 && gained === 0) rewardText = '连续 ' + days + ' 天 · 提示已满，奖励先存着';
      else rewardText = '连续 ' + days + ' 天打卡 · 提示 +' + (gained + banked);
    }
    var nextR = logic.nextStreakReward(G.dailyRec, state.dailyKey);
    var goalText = nextR ? ('再坚持 ' + nextR.left + ' 天，送 ' + logic.STREAK_REWARD_HINTS + ' 次提示') : null;
    storageRemove(DAILY_BOARD_KEY);
    dailyCache.key = null;
    var cfg = logic.dailyConfig(state.dailyKey);
    var entry = logic.dailyHistoryEntry(G.dailyRec, state.dailyKey) || { ms: ms, h: state.dailyHints };
    // 单人首通每日挑战立即同步至微信云存档，驱动好友「今日速通榜」
    try {
      var boost = require('./boost.js');
      if (boost && typeof boost.syncCloudScore === 'function' && !entry.relay) {
        boost.syncCloudScore({
          stars: G.stars,
          cleared: (wallet && wallet.cleared) || 0,
          dailyDay: state.dailyKey,
          dailyMs: entry.ms,
          dailyHints: entry.h || 0,
          dailyStreak: G.dailyRec.streak || 0
        });
      }
    } catch (eSync) {}
    state.dailyResult = {
      key: state.dailyKey,
      ms: entry.ms,
      hints: entry.h || 0,
      streak: G.dailyRec.streak,
      best: G.dailyRec.best,
      label: logic.dailyLabel(state.dailyKey),
      size: cfg.cols + '×' + cfg.rows,
      diff: cfg.diff,
      rewardText: rewardText,
      goalText: goalText
    };
    // No wallet progress / clear-hint reward / interstitial for the daily puzzle (streak reward above only).
    setTimeout(function () {
      beginTransition({
        kind: 'fade',
        apply: function () {
          state.screen = 'win';
          render.spawnConfetti(28, true); // light 🎉 for daily clear
        }
      });
    }, 180);
  }

  /* ---- taps: daily ---- */
  var on = G.hitHandlers;
  on.daily_share = on.dailywin_share = function () { G.shareDaily(); };
  on.daily_close = function () { G.closeModal(); };
  on.dailywin_home = function () { G.showWelcome(); };
  on.daily_result = function () {
    if (state.solved && state.mode === 'daily') {
      if (!state.dailyResult && state.dailyKey) {
        state.dailyResult = dailyResultFor(state.dailyKey);
      }
      state.screen = 'win';
    }
  };
  on.dintro_start = function () { confirmDailyIntro(); };
  on.dintro_practice = function () { leaveDailyIntro(true); };
  on.dintro_home = function () { leaveDailyIntro(false); };


  G.checkDailyWin = checkDailyWin;
  G.confirmDailyIntro = confirmDailyIntro;
  G.leaveDailyIntro = leaveDailyIntro;
  G.dailyElapsed = dailyElapsed;
  G.dailyInfo = dailyInfo;
  G.dailyResultFor = dailyResultFor;
  G.pauseDailyClock = pauseDailyClock;
  G.resetBoardState = resetBoardState;
  G.resumeDailyClock = resumeDailyClock;
  G.saveDailyProgress = saveDailyProgress;
  G.startDaily = startDaily;
};
