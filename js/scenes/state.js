/**
 * Live game state object shared by every scene + the modal hit-id prefixes.
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */

module.exports = function install(G) {
  var wallet = G.wallet;

  var state = {
    screen: 'welcome', // welcome | play | win | finale | collection | levels
    modal: null, // hint | nudge | settings | privacy | daily | unlock | variant | rollcall | timeup | limitup
    replay: false,         // 选关重玩: stars only, never touches progress / wallet / ads
    stats: null,           // { mistakes, combo, maxCombo, activeMs, relaxed } (main line)
    timer: null,           // 限时关 { limitMs, leftMs, relaxed, fired }
    variantPending: null,  // rule whose intro / pill still has to show
    variantRule: null,     // rule of the open 'variant' card
    rollcallPending: false, // 点名任务 intro still has to show (first task level only)
    unlockName: null,      // animal shown in the unlock card
    collectionReturn: 'welcome',
    playReturn: 'welcome', // where the play-screen home button goes: welcome | levels
    dailyStreak: 0,
    hintSheetMode: 'empty', // empty（提示用完）| info（首页查看）
    puzzleIndex: Math.max(wallet.cleared || 0, wallet.reached || 0),
    level: null,
    placed: [],
    history: [],
    drag: null,
    solved: false,
    nextId: 1,
    failStreak: 0,
    nudgedThisPuzzle: false,
    usedHintThisPuzzle: false,
    winMeta: null,
    unlockAfterContinue: false,
    started: false,
    levelStartedAt: 0,
    lastLevelMs: null,
    // UI polish
    pressId: null,
    pressPhase: null, // down | bounce | null
    pressT: 0,
    pendingHit: null,
    pendingAction: null,
    transition: null,
    // 每日挑战
    mode: 'main', // main | daily | poly
    polyIndex: 0,
    polyTray: [],
    polySelected: null,
    polyTap: null,
    polyGuideStep: 0,
    dailyKey: null,
    dailyAccMs: 0,       // elapsed play time banked before the current run
    dailyResumeAt: 0,    // Date.now() when the clock last resumed (0 = paused)
    dailyHints: 0,
    dailyClockMs: 0,     // per-frame snapshot for the level tag
    dailyResult: null,   // { key, ms, hints, streak, best, label, size, diff }
    dailyIntroKind: null // howto | ready | resume — set while modal === 'dailyintro'
  };

  var MODAL_PREFIX = { hint: 'hint_', nudge: 'nudge_', settings: 'settings_', privacy: 'privacy_', daily: 'daily_', dailyintro: 'dintro_', unlock: 'unlock_', animal: 'animal_', variant: 'variant_', rollcall: 'rollcall_', timeup: 'timeup_', limitup: 'limitup_', polywin: 'polywin_', polyguide: 'polyguide_' };

  G.MODAL_PREFIX = MODAL_PREFIX;
  G.state = state;
};
