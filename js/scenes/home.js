/**
 * Home (welcome) scene: start game, return home.
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */
var audio = require('../platform/audio.js');
var logic = require('../core/index.js');
var host = require('../platform/host.js');

module.exports = function install(G) {
  var beginTransition = G.beginTransition, destroyUserInfoBtn = G.destroyUserInfoBtn,
      flushBankSoon = G.flushBankSoon, loadPuzzle = G.loadPuzzle,
      maybeSceneToast = G.maybeSceneToast, pauseDailyClock = G.pauseDailyClock,
      progressIndex = G.progressIndex, render = G.render, saveBoardProgress = G.saveBoardProgress,
      state = G.state, tryRestoreBoard = G.tryRestoreBoard;

  function startGame(opts) {
    // opts.from: 'welcome' (default) | 'levels' — drives layered back from the play home button
    state.playReturn = (opts && opts.from) || 'welcome';
    state.started = true;
    audio.ensureAudio();
    audio.startBgm();
    destroyUserInfoBtn();
    beginTransition({
      kind: 'fade',
      apply: function () {
        if (!tryRestoreBoard()) loadPuzzle(progressIndex());
        state.screen = 'play';
        maybeSceneToast();
      }
    });
  }

  function showWelcome() {
    var wasRelay = !!state.isRelayMode;
    state.isRelaySpectator = false;
    if ((state.screen === 'play' || state.screen === 'win') && !state.solved) {
      if (state.mode === 'daily') pauseDailyClock();
      saveBoardProgress();
    }
    render.stopParade();
    beginTransition({
      kind: 'fade',
      apply: function () {
        state.screen = 'welcome';
        state.modal = null;
        state.drag = null;
        state.playReturn = 'welcome';
        if (wasRelay) {
          state.isRelayMode = false;
          state.relayInfo = null;
          state.relayWinResult = null;
          state.mode = 'main';
          if (typeof G.resetRelayDedupe === 'function') G.resetRelayDedupe();
        }
        // Auth button synced in draw loop over mascot only
        flushBankSoon();
      }
    });
  }

  /** Leave the play / win page toward `target` from scenes/nav.js ('levels' | 'welcome'). */
  function leavePlay(target) {
    if (target === 'levels') {
      if ((state.screen === 'play' || state.screen === 'win') && !state.solved) {
        saveBoardProgress();
      }
      render.stopParade();
      var idx = state.puzzleIndex != null ? state.puzzleIndex : 0;
      G.showLevels('play', logic.chapterSerialForIndex(idx));
      flushBankSoon();
      return;
    }
    showWelcome();
  }

  /* ---- taps: home ---- */
  var on = G.hitHandlers;
  on.welcome_start = function () { startGame(); };
  on.welcome_daily = function () { G.startDaily(); };
  on.welcome_hints = function () { G.openHintsInfo(); };
  on.welcome_watch = function () { G.watchRewarded(); };
  on.welcome_settings = function () { G.openModal('settings'); };
  on.welcome_collection = function () { G.showCollection('welcome'); };
  on.welcome_levels = function () { G.showChapters('welcome'); };
  on.welcome_avatar = function () {
    if (!host.capabilities.userInfoAuth) {
      G.showCollection('welcome');
      return;
    }
    G.requestAvatarAuthorize();
  };
  on.home = function () { G.navigateUp(); };


  G.showWelcome = showWelcome;
  G.startGame = startGame;
  G.leavePlay = leavePlay;
};
