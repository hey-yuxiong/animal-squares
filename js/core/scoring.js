/**
 * 三星评价 math + combo labels (storage lives in js/store/stars.js).
 * (Split out of the former js/logic.js — pure, no wx / canvas unless noted.)
 */
function parTimeMs(rows, cols, blocked) { return (30 + 1.5 * (rows * cols - (blocked || 0))) * 1000; }
function starsFor(o) {
  o = o || {};
  var mistakes = Math.max(0, (o.mistakes | 0) - ((o.maxCombo | 0) >= 5 ? 1 : 0));
  var s = 3;
  if (mistakes >= 5) s -= 2; else if (mistakes >= 2) s -= 1;
  var par = parTimeMs(o.rows || 6, o.cols || 6, o.blocked || 0);
  if (o.ms != null && o.ms > par * 2.5) s -= 1;
  if ((o.hints | 0) > 0 || o.relaxed) s = Math.min(s, 2);
  // 点名任务: the 3rd star needs the objective too (task === null / undefined → level has none)
  if (o.task === false) s = Math.min(s, 2);
  return Math.max(1, Math.min(3, s));
}
function normalizeStars(raw) {
  var out = { v: 1, s: {} };
  if (raw && typeof raw === 'object' && raw.s && typeof raw.s === 'object') {
    for (var k in raw.s) if (raw.s.hasOwnProperty(k)) {
      var n = raw.s[k] | 0;
      if (/^\d+$/.test(k) && n >= 1 && n <= 3) out.s[k] = n;
    }
  }
  return out;
}
/** Keep the best result per level. Returns { stars, best, improved }. */
function recordStars(rec, index, stars) {
  var k = String(index | 0), prev = rec.s[k] | 0;
  stars = Math.max(1, Math.min(3, stars | 0));
  var improved = stars > prev;
  if (improved) rec.s[k] = stars;
  return { stars: stars, best: Math.max(prev, stars), prev: prev, improved: improved };
}
function totalStars(rec) {
  var t = 0; for (var k in rec.s) if (rec.s.hasOwnProperty(k)) t += rec.s[k] | 0; return t;
}
function starsForLevel(rec, index) { return (rec && rec.s && rec.s[String(index | 0)]) | 0; }

/* ---- 连击 ---- */
/** Combo text tiers: ×2.. plain, ×4 "漂亮", ×6 "超棒", ×9 "神速". */
function comboLabel(n) {
  if (n >= 9) return '神速 ×' + n;
  if (n >= 6) return '超棒 ×' + n;
  if (n >= 4) return '漂亮 ×' + n;
  return '连击 ×' + n;
}

module.exports = {
  starsFor: starsFor,
  parTimeMs: parTimeMs,
  normalizeStars: normalizeStars,
  recordStars: recordStars,
  totalStars: totalStars,
  starsForLevel: starsForLevel,
  comboLabel: comboLabel
};
