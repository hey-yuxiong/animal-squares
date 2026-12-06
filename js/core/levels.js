/**
 * Level for a main-line index: seed levels, variants or generated boards.
 * (Split out of the former js/logic.js — pure, no wx / canvas unless noted.)
 */
var SEED_LEVELS = require('./board.js').SEED_LEVELS;
var ONBOARDING_LEVELS = require('./difficulty.js').ONBOARDING_LEVELS;
var difficultyForIndex = require('./difficulty.js').difficultyForIndex;
var generateLevel = require('./generator.js').generateLevel;
var analyzeClues = require('./solver.js').analyzeClues;
var generateVariantLevel = require('./variants.js').generateVariantLevel;
var variantForIndex = require('./variants.js').variantForIndex;
var rollcallLevelForIndex = require('./rollcall.js').rollcallLevelForIndex;
var mulberry32 = require('./rng.js').mulberry32;
var hashString = require('./rng.js').hashString;

function makePuzzleForIndex(index) {
  var vr = variantForIndex(index);
  if (vr) return generateVariantLevel(index, vr);
  var cfg = difficultyForIndex(index);
  // Hand-made seeds only for onboarding, and only when they match the size schedule.
  if (index < ONBOARDING_LEVELS && index < SEED_LEVELS.length &&
      SEED_LEVELS[index].rows === cfg.rows && SEED_LEVELS[index].cols === cfg.cols &&
      analyzeClues(cfg.rows, cfg.cols, SEED_LEVELS[index].clues).unique) {
    var s = SEED_LEVELS[index];
    return {
      rows: s.rows,
      cols: s.cols,
      clues: s.clues.map(function (row) { return row.slice(); }),
      solution: s.solution.map(function (rr) { return { r: rr.r, c: rr.c, h: rr.h, w: rr.w }; }),
      diff: s.diff,
      name: s.name
    };
  }
  return generateLevel(index, { rng: mulberry32(hashString('animal-squares-main-v1:' + index)) });
}

/**
 * What the game actually plays for level `index`: a seeded 点名任务 board when the schedule says so
 * (js/core/rollcall.js, verified achievable), otherwise the regular puzzle.
 */
function makeLevelForIndex(index) {
  var rc = rollcallLevelForIndex(index, function (rng) { return generateLevel(index, { rng: rng }); });
  return rc || makePuzzleForIndex(index);
}

module.exports = {
  makePuzzleForIndex: makePuzzleForIndex,
  makeLevelForIndex: makeLevelForIndex
};
