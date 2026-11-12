/**
 * 三星评价 persistence (key 'animal_squares_stars_v1', unchanged).
 */
var normalizeStars = require('../core/scoring.js').normalizeStars;
var storageGetStrict = require('./json-storage.js').storageGetStrict;
var storageSetJSON = require('./json-storage.js').storageSetJSON;

/* ---- 三星评价 ----
 * Start at 3★.  Mistakes (rejected drags): 0-1 free, 2-4 → -1★, 5+ → -2★.
 * A combo of 5+ in the level forgives one mistake.  Slow: over 2.5× par time → -1★,
 * par = 30s + 1.5s per cell (4×4 ≈ 54s, 7×7 ≈ 104s, 12×9 ≈ 192s).
 * Any hint or "不限时继续" on a 限时 level caps the result at 2★.  Never below 1★.
 */
var STARS_KEY = 'animal_squares_stars_v1';
function loadStars() { return normalizeStars(storageGetStrict(STARS_KEY)); }
function saveStars(rec) { storageSetJSON(STARS_KEY, normalizeStars(rec)); }

module.exports = {
  STARS_KEY: STARS_KEY,
  loadStars: loadStars,
  saveStars: saveStars
};
