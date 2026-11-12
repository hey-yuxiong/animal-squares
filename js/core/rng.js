/**
 * Seeded randomness for the puzzle generator (rnd / mulberry32 / hashString).
 * (Split out of the former js/logic.js — pure, no wx / canvas unless noted.)
 */
/* ---- Seeded randomness ----
 * Generator code calls rnd() instead of Math.random(). Normally rnd() is
 * Math.random; generateLevel(index, { rng }) swaps in a seeded PRNG so that the
 * same seed yields the identical board on every device (每日挑战).
 */
var _rng = Math.random;
function rnd() { return _rng(); }
/** Swap the generator's PRNG (seeded daily / variant boards); returns nothing. */
function setRng(fn) { _rng = fn; }
function getRng() { return _rng; }

/** mulberry32: tiny 32-bit seeded PRNG (integer math only → identical on JSC / V8). */
function mulberry32(seed) {
  var a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a 32-bit string hash → PRNG seed. */
function hashString(str) {
  var h = 0x811C9DC5;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function randInt(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }

function shuffle(arr) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(rnd() * (i + 1));
    var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

module.exports = {
  shuffle: shuffle,
  mulberry32: mulberry32,
  hashString: hashString,
  getRng: getRng,
  randInt: randInt,
  rnd: rnd,
  setRng: setRng
};
