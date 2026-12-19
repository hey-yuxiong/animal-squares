/**
 * Win + finale scene logic: win check, stars, next level.
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */
var logic = require('../core/index.js');
var store = require('../store/index.js');
var audio = require('../platform/audio.js');
var host = require('../platform/host.js');
var analytics = require('../platform/analytics.js');
var ads = require('../platform/ads.js');
var meta = require('../core/meta.js');

module.exports = function install(G) {
  var TRANS_MS = G.TRANS_MS, beginTransition = G.beginTransition, checkDailyWin = G.checkDailyWin,
      clearBoardProgress = G.clearBoardProgress, collection = G.collection,
      flushShinyToast = G.flushShinyToast, loadPuzzle = G.loadPuzzle,
      maybeSceneToast = G.maybeSceneToast, maybeShowUnlock = G.maybeShowUnlock,
      pendingNewAnimals = G.pendingNewAnimals, recordClearFootprints = G.recordClearFootprints,
      render = G.render, starsRec = G.starsRec, state = G.state, wallet = G.wallet;

  function checkWin() {
    if (!logic.isSolved(state.level, state.placed)) return;
    if (state.mode === 'daily') { checkDailyWin(); return; }
    state.solved = true;
    state.winClubClaimed = false;
    audio.playWinSound();
    var starInfo = rateStars();
    if (state.replay) { finishReplayWin(starInfo); return; }
    var prevCleared = wallet.cleared || 0;
    wallet.cleared = prevCleared + 1;
    state.lastLevelMs = state.levelStartedAt ? (Date.now() - state.levelStartedAt) : null;
    analytics.trackLevelClear('main', (state.puzzleIndex || 0) + 1, starInfo ? starInfo.stars : 3, state.lastLevelMs || 0, (state.stats && state.stats.hints) || (state.usedHintThisPuzzle ? 1 : 0));
    ads.noteLevelClear();

    // Clear reward: +1 every HINT_CLEAR_EVERY clears (soft stockpile), still capped
    var grant = logic.grantClearHint(wallet);

    // Streak of clears without spending a hint (for optional ad offer)
    if (state.usedHintThisPuzzle) {
      wallet.clearsSinceHintUse = 0;
    } else {
      wallet.clearsSinceHintUse = (wallet.clearsSinceHintUse || 0) + 1;
    }

    // 过关页奖励信息：如果已接入激励视频且未达上限，展示自愿双倍入口
    state.winMeta = {
      hintGained: grant.gained,
      capped: grant.capped,
      hintsNow: wallet.hints,
      canDouble: !!(ads.rewardedConfigured && ads.rewardedConfigured() && (wallet.hints < logic.HINT_CAP))
    };
    copyStarMeta(state.winMeta, starInfo);

    store.saveWallet(wallet);
    clearBoardProgress();
    try {
      var totalStars = logic.totalStars ? logic.totalStars(starsRec) : 0;
      host.sendScore(Math.max(totalStars, wallet.cleared || 0));
    } catch (eScore) {}
    var isMilestone = wallet.cleared > 0 && wallet.cleared % logic.MILESTONE_EVERY === 0;
    // Animal unlocks share the 10-clear finale cadence. Hold the unlock card
    // until after celebration → continue → next board (see maybeShowUnlock).
    state.unlockAfterContinue = pendingNewAnimals().length > 0;
    var shinyName = recordClearFootprints(prevCleared);
    // Kill any unlock sheet that raced in before this flag (should not happen).
    if (state.modal === 'unlock') {
      state.modal = null;
      state.unlockName = null;
      state.transition = null;
      render.setTransition(null);
    }
    setTimeout(function () {
      beginTransition({
        kind: 'fade',
        apply: function () {
          if (isMilestone) {
            state.screen = 'finale';
            state.modal = null; // celebration only — never unlock on top of finale
            render.startParade(meta.unlockedNames(collection, wallet.cleared || 0), G.companion.animal, shinyName);
            render.spawnConfetti(100);
            audio.playSparkleSound();
          } else {
            state.screen = 'win';
          }
        },
        after: function () { if (!isMilestone) flushShinyToast(); }
      });
    }, 180);
  }

  /** Stars for the board just solved; stores the best per level. */
  function rateStars() {
    var st = state.stats || { mistakes: 0, maxCombo: 0, activeMs: 0, relaxed: false };
    var lv = state.level;
    var task = logic.evaluateTask(lv, state.placed); // null when the level has no 点名任务
    var stars = logic.starsFor({
      mistakes: st.mistakes, maxCombo: st.maxCombo, ms: st.activeMs,
      rows: lv.rows, cols: lv.cols, blocked: logic.blockedCount(lv),
      hints: state.usedHintThisPuzzle ? 1 : 0, relaxed: !!st.relaxed, task: task
    });
    var rec = logic.recordStars(starsRec, state.puzzleIndex, stars);
    store.saveStars(starsRec);
    rec.mistakes = st.mistakes;
    rec.maxCombo = st.maxCombo;
    rec.ms = st.activeMs;
    rec.hinted = !!state.usedHintThisPuzzle;
    rec.relaxed = !!st.relaxed;
    rec.task = task;
    return rec;
  }

  function copyStarMeta(m, info) {
    m.stars = info.stars;
    m.best = info.best;
    m.improved = info.improved;
    m.mistakes = info.mistakes;
    m.maxCombo = info.maxCombo;
    m.ms = info.ms;
    m.hinted = info.hinted;
    m.relaxed = info.relaxed;
    m.task = info.task; // true / false / null (no 点名任务)
    m.rule = state.level ? state.level.rule : null;
    m.at = Date.now() + 180 + TRANS_MS / 2; // stars pop in once the card is visible
  }

  function finishReplayWin(info) {
    state.winMeta = { replay: true };
    copyStarMeta(state.winMeta, info);
    setTimeout(function () {
      beginTransition({ kind: 'fade', apply: function () { state.screen = 'win'; } });
    }, 180);
  }

  /** 去下一关：仅在这个过场里按频控决定是否插一条插屏，关闭后再进入下一关。 */
  function goNext() {
    var levelMs = state.lastLevelMs;
    state.lastLevelMs = null;
    if (!state.solved) { doGoNext(); return; }
    // A new animal unlock beats interstitial: never bury the card under an ad.
    if (state.unlockAfterContinue || pendingNewAnimals().length) {
      doGoNext();
      return;
    }
    ads.maybeInterstitialThen(levelMs, doGoNext);
  }

  function doGoNext() {
    render.winClubRect = null;
    beginTransition({
      kind: 'fade',
      apply: function () {
        loadPuzzle(state.puzzleIndex + 1);
        state.screen = 'play';
        maybeSceneToast();
      },
      after: function () {
        // Explicitly open the unlock card once the next board is up (tick poll
        // alone was easy to miss when finale + interstitial shared the moment).
        if (state.unlockAfterContinue || pendingNewAnimals().length) {
          state.unlockAfterContinue = false;
          maybeShowUnlock(true);
        }
        flushShinyToast();
      }
    });
  }

  /* ---- taps: win / finale ---- */
  var on = G.hitHandlers;
  on.win_retry = function () { G.startReplay(state.puzzleIndex); };
  on.next = on.win_next = function () {
    if (state.isRelaySpectator) {
      state.isRelaySpectator = false;
      if (typeof G.showWelcome === 'function') G.showWelcome();
      return;
    }
    if (state.mode !== 'daily') goNext();
  };
  on.win_double = function () {
    if (!state.winMeta || state.winMeta.doubleClaimed) return;
    if (!ads.rewardedConfigured()) {
      goNext();
      return;
    }
    ads.showRewarded({
      onReward: function () {
        var gained = 2;
        wallet.hints = Math.min(logic.HINT_CAP, (wallet.hints || 0) + gained);
        store.saveWallet(wallet);
        if (state.winMeta) {
          state.winMeta.doubleClaimed = true;
          state.winMeta.hintsNow = wallet.hints;
        }
        audio.playSparkleSound();
        render.showToast('已领取提示 +' + gained, true, 2000);
        setTimeout(function () { goNext(); }, 600);
      },
      onNotEnded: function () {
        render.showToast('看完视频才能获得奖励哦', true);
      },
      onFail: function () {
        render.showToast('视频准备中，稍后再试', true);
      }
    });
  };
  on.finale_continue = function () {
    render.stopParade();
    goNext();
  };


  G.checkWin = checkWin;
  G.goNext = goNext;
};
