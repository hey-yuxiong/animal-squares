/**
 * Difficulty curve: size tiers, onboarding, breathers, smoothed difficulty value + labels.
 * (Split out of the former js/logic.js — pure, no wx / canvas unless noted.)
 */
/* ---- Difficulty curve ----
 * Board size grows slowly and never shrinks; within each size the puzzles get
 * harder (bigger pieces, long strips, fewer forced starts, more clue interplay).
 * Levels 1-5 are onboarding; every 5th level after that is a lighter "breather".
 */
var SIZE_TIERS = [
  // start = 0-based index where this size begins (level = start + 1)
  { start: 0,  rows: 4,  cols: 4, maxArea: 6 },   // 第 1-2 关
  { start: 2,  rows: 5,  cols: 5, maxArea: 8 },   // 第 3-5 关
  { start: 5,  rows: 6,  cols: 6, maxArea: 9 },   // 第 6-10 关
  { start: 10, rows: 7,  cols: 7, maxArea: 10 },  // 第 11-18 关
  { start: 18, rows: 8,  cols: 8, maxArea: 12 },  // 第 19-28 关
  { start: 28, rows: 9,  cols: 9, maxArea: 14 },  // 第 29-40 关
  { start: 40, rows: 10, cols: 9, maxArea: 14 },  // 第 41-49 关
  { start: 49, rows: 11, cols: 9, maxArea: 15 },  // 第 50-58 关
  { start: 58, rows: 12, cols: 9, maxArea: 15 }   // 第 59 关起
];
var ONBOARDING_LEVELS = 5;
var BREATHER_EVERY = 5;
var RAMP_SPAN = 58;      // global ramp reaches full strength at the last tier
var ENDLESS_SPAN = 12;   // last tier: in-tier ramp length, then plateau

function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }

function tierForIndex(n) {
  var t = 0;
  for (var i = 0; i < SIZE_TIERS.length; i++) if (n >= SIZE_TIERS[i].start) t = i;
  return t;
}

function isBreatherIndex(n) {
  return n >= ONBOARDING_LEVELS && (n + 1) % BREATHER_EVERY === 0;
}

/** 0..1 difficulty for a 0-based level index (smoothed: see difficultyValue). */
function difficultyValueRaw(n) {
  if (n < ONBOARDING_LEVELS) return 0.04 * n;              // 0 .. 0.16, gentle
  var ti = tierForIndex(n), tier = SIZE_TIERS[ti];
  var len = ti + 1 < SIZE_TIERS.length ? SIZE_TIERS[ti + 1].start - tier.start : ENDLESS_SPAN;
  var inTier = clamp01((n - tier.start) / Math.max(1, len - 1));
  var g = clamp01((n - ONBOARDING_LEVELS) / (RAMP_SPAN - ONBOARDING_LEVELS));
  // Each new size starts a bit easier than the end of the previous one.
  var d = 0.18 + 0.42 * g + (0.22 + 0.18 * g) * inTier;
  if (isBreatherIndex(n)) d -= 0.32;
  return clamp01(d);
}

/* Smoothing (难度曲线细调): a regular level may rise at most DIFF_STEP_MAX above the previous
 * regular level (breathers are skipped), and the endless plateau tops out at DIFF_CAP, so no
 * level-to-level spike is bigger than a small step. A new board size still starts easier. */
var DIFF_STEP_MAX = 0.055;
var DIFF_CAP = 0.94;
var _diffMemo = [];
function difficultyValue(n) {
  n = Math.max(0, n | 0);
  if (n < ONBOARDING_LEVELS) return difficultyValueRaw(n);
  if (_diffMemo[n] != null) return _diffMemo[n];
  var prev = null;
  for (var k = n - 1; k >= ONBOARDING_LEVELS - 1; k--) if (!isBreatherIndex(k)) { prev = k; break; }
  var d = difficultyValueRaw(n);
  if (isBreatherIndex(n)) {
    d = Math.min(d, DIFF_CAP - 0.26);
  } else {
    if (prev != null) d = Math.min(d, difficultyValue(prev) + DIFF_STEP_MAX);
    d = Math.min(d, DIFF_CAP);
  }
  _diffMemo[n] = d;
  return d;
}

function diffLabel(d, breather) {
  if (breather) return '轻松';
  if (d < 0.2) return '简单';
  if (d < 0.42) return '中等';
  if (d < 0.65) return '较难';
  if (d < 0.88) return '困难';
  return '大师';
}

function difficultyForIndex(n) {
  n = Math.max(0, n | 0);
  var tier = SIZE_TIERS[tierForIndex(n)];
  var d = difficultyValue(n);
  var breather = isBreatherIndex(n);
  return { rows: tier.rows, cols: tier.cols, diff: diffLabel(d, breather), opts: genOptsFor(tier.rows, tier.cols, tier.maxArea, d), d: d, breather: breather };
}

function genOptsFor(rows, cols, baseMaxArea, d) {
  var cells = rows * cols;
  return {
    minArea: 2,
    maxArea: baseMaxArea + Math.round(d * (cells >= 64 ? 4 : 2)),
    maxDepth: 12,
    stopChance: 0.34 + 0.14 * d,       // bigger pieces as d rises
    skew: 0.08 + 0.3 * d,              // more edge cuts → long thin strips
    keepShare: 0.15 - 0.08 * d,        // fewer 1/2 pieces
    d: d
  };
}

/* ---- 章节难度提示 ---- (one chapter = meta.SCENE_SPAN levels; pure, no meta dependency) */
function chapterDifficulty(startIndex, span) {
  var a = difficultyForIndex(startIndex), b = difficultyForIndex(startIndex + span - 1);
  var size = a.cols + '×' + a.rows;
  if (b.rows !== a.rows || b.cols !== a.cols) size += ' → ' + b.cols + '×' + b.rows;
  var peak = 0;
  for (var i = startIndex; i < startIndex + span; i++) peak = Math.max(peak, difficultyValue(i));
  return { size: size, label: diffLabel(peak, false) };
}

module.exports = {
  difficultyForIndex: difficultyForIndex,
  difficultyValue: difficultyValue,
  difficultyValueRaw: difficultyValueRaw,
  chapterDifficulty: chapterDifficulty,
  ONBOARDING_LEVELS: ONBOARDING_LEVELS,
  isBreatherIndex: isBreatherIndex,
  SIZE_TIERS: SIZE_TIERS,
  diffLabel: diffLabel,
  genOptsFor: genOptsFor,
  tierForIndex: tierForIndex
};
