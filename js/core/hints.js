/**
 * Hint wallet rules (pure, mutate a wallet object in place; persistence is js/store/wallet.js).
 * (Split out of the former js/logic.js — pure, no wx / canvas unless noted.)
 */
/* ---- Hint wallet (soft F2P) ----
 * Daily free tops up lightly; every HINT_CLEAR_EVERY clears grant +1;
 * optional top-up: once-a-day free +1, then (ads enabled only) rewarded video +1. Never hard-locks the board. Cap keeps inventory from exploding.
 */
var HINT_DAILY_FREE = 2;
var HINT_CLEAR_REWARD = 1;
var HINT_CLEAR_EVERY = 5;        // main-line: +1 hint every N clears (not per clear)
var HINT_AD_REWARD = 1;          // 完整看完一次激励视频 +1（阶段二，见 js/core/topup.js）
var HINT_CAP = 5;
var HINT_WARMUP_CLEARS = 5;       // after this many clears, empty wallet on win emphasizes ad
var HINT_STREAK_BONUS_EVERY = 3;  // N clears without spending a hint → optional ad offer on win
var MILESTONE_EVERY = 10;
var FAIL_STREAK_NUDGE = 6;

/** Grant clear reward every HINT_CLEAR_EVERY clears; returns { gained, capped }.
 * Call after wallet.cleared has been incremented for this clear.
 */
function grantClearHint(wallet) {
  var before = wallet.hints || 0;
  var cleared = wallet.cleared || 0;
  var milestone = cleared > 0 && cleared % HINT_CLEAR_EVERY === 0;
  if (!milestone) {
    return { gained: 0, capped: before >= HINT_CAP, hints: before };
  }
  if (before >= HINT_CAP) {
    return { gained: 0, capped: true, hints: before };
  }
  wallet.hints = Math.min(HINT_CAP, before + HINT_CLEAR_REWARD);
  return { gained: wallet.hints - before, capped: wallet.hints >= HINT_CAP, hints: wallet.hints };
}

/** Streak & chest rewards: fill up to HINT_CAP, bank the overflow (never lost). Returns { gained, banked }. */
var HINT_BANK_CAP = 15;
function grantBankedHints(wallet, amount) {
  var before = wallet.hints || 0;
  var room = Math.max(0, HINT_CAP - before);
  var gained = Math.min(room, amount);
  wallet.hints = before + gained;
  var over = amount - gained;
  var bank = wallet.hintBank || 0;
  var banked = Math.min(over, Math.max(0, HINT_BANK_CAP - bank));
  wallet.hintBank = bank + banked;
  return { gained: gained, banked: banked };
}

/** Move banked hints into the wallet when there is room. Returns how many were moved. */
function flushHintBank(wallet) {
  var bank = wallet.hintBank || 0;
  if (bank <= 0) return 0;
  var room = Math.max(0, HINT_CAP - (wallet.hints || 0));
  var n = Math.min(room, bank);
  if (n <= 0) return 0;
  wallet.hints = (wallet.hints || 0) + n;
  wallet.hintBank = bank - n;
  return n;
}

/** Soft win CTA: empty wallet after warmup, or streak bonus every N hint-free clears. */
function winAdOffer(wallet, usedHintThisPuzzle) {
  var cleared = wallet.cleared || 0;
  var hints = wallet.hints || 0;
  if (hints <= 0 && cleared >= HINT_WARMUP_CLEARS) {
    return { show: true, reason: 'empty' };
  }
  if (!usedHintThisPuzzle && wallet.clearsSinceHintUse > 0 &&
      wallet.clearsSinceHintUse % HINT_STREAK_BONUS_EVERY === 0) {
    return { show: true, reason: 'streak' };
  }
  return { show: false, reason: null };
}

module.exports = {
  grantBankedHints: grantBankedHints,
  flushHintBank: flushHintBank,
  HINT_BANK_CAP: HINT_BANK_CAP,
  HINT_DAILY_FREE: HINT_DAILY_FREE,
  HINT_CLEAR_REWARD: HINT_CLEAR_REWARD,
  HINT_CLEAR_EVERY: HINT_CLEAR_EVERY,
  HINT_AD_REWARD: HINT_AD_REWARD,
  HINT_CAP: HINT_CAP,
  HINT_WARMUP_CLEARS: HINT_WARMUP_CLEARS,
  HINT_STREAK_BONUS_EVERY: HINT_STREAK_BONUS_EVERY,
  MILESTONE_EVERY: MILESTONE_EVERY,
  FAIL_STREAK_NUDGE: FAIL_STREAK_NUDGE,
  grantClearHint: grantClearHint,
  winAdOffer: winAdOffer
};
