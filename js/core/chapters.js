/**
 * Chapter map helpers (pure): group main-line levels by scene span.
 * Chapters reuse SCENES (草原/海洋/森林/雪地/花园) and tie a few collection
 * animals to each theme for the map cards.
 */
var meta = require('./meta.js');

/** Theme → showcase animals (subset of ANIMAL_NAMES). */
var CHAPTER_ANIMALS = {
  meadow: ['fox', 'panda', 'hedgehog'],
  ocean: ['dolphin', 'turtle', 'otter'],
  forest: ['owl', 'frog', 'raccoon'],
  snow: ['penguin', 'koala', 'flamingo'],
  garden: ['lion', 'tiger', 'giraffe']
};

function chapterSerialForIndex(index) {
  return Math.floor(Math.max(0, index | 0) / meta.SCENE_SPAN);
}

function chapterRange(serial) {
  var span = meta.SCENE_SPAN;
  var s = Math.max(0, serial | 0);
  return { start: s * span, end: s * span + span }; // [start, end) puzzle indices
}

/**
 * How many chapter cards to show on the map.
 * Product: always show every theme chapter (草原/海洋/森林/雪地/花园) at once;
 * locked ones stay greyed. progressIndex is ignored (kept for call-site stability).
 */
function chapterCountForProgress(/* progressIndex */) {
  return meta.SCENES.length;
}

function chapterInfo(serial, progressIndex, starsMap, unlockedAnimalSet) {
  var info = meta.sceneInfo(serial * meta.SCENE_SPAN);
  var range = chapterRange(serial);
  var unlocked = (progressIndex | 0) >= range.start;
  var stars = 0, max = 0, i;
  for (i = range.start; i < range.end; i++) {
    max += 3;
    if (i < (progressIndex | 0)) stars += (starsMap && starsMap[String(i)]) | 0;
  }
  var themeAnimals = CHAPTER_ANIMALS[info.id] || [];
  var animals = themeAnimals.map(function (name) {
    return { name: name, unlocked: !!(unlockedAnimalSet && unlockedAnimalSet[name]) };
  });
  return {
    serial: serial,
    id: info.id,
    name: info.name,
    startLevel: range.start + 1,
    endLevel: range.end,
    startIndex: range.start,
    endIndex: range.end,
    unlocked: unlocked,
    current: unlocked && (progressIndex | 0) >= range.start && (progressIndex | 0) < range.end,
    cleared: unlocked && (progressIndex | 0) >= range.end,
    stars: stars,
    maxStars: max,
    animals: animals,
    hue: info.hue
  };
}

function listChapters(progressIndex, starsMap, unlockedNames) {
  var set = {};
  (unlockedNames || []).forEach(function (n) { set[n] = 1; });
  var n = chapterCountForProgress(progressIndex);
  var out = [];
  for (var s = 0; s < n; s++) out.push(chapterInfo(s, progressIndex, starsMap, set));
  return out;
}

module.exports = {
  CHAPTER_ANIMALS: CHAPTER_ANIMALS,
  chapterSerialForIndex: chapterSerialForIndex,
  chapterRange: chapterRange,
  chapterCountForProgress: chapterCountForProgress,
  chapterInfo: chapterInfo,
  listChapters: listChapters
};
