/**
 * Level-select (选关) scene: chapter map → chapter level grid → replay.
 * Depth: chapters (home) → levels (back) → play (back).
 */
var logic = require('../core/index.js');
var meta = require('../core/meta.js');
var audio = require('../platform/audio.js');

module.exports = function install(G) {
  var beginTransition = G.beginTransition, destroyUserInfoBtn = G.destroyUserInfoBtn,
      flushBankSoon = G.flushBankSoon, loadReplay = G.loadReplay, progressIndex = G.progressIndex,
      render = G.render, starsRec = G.starsRec, state = G.state, wallet = G.wallet,
      collection = G.collection;

  function startReplay(index) {
    state.playReturn = 'levels';
    state.started = true;
    audio.ensureAudio();
    audio.startBgm();
    destroyUserInfoBtn();
    beginTransition({
      kind: 'fade',
      apply: function () {
        loadReplay(index);
        state.screen = 'play';
      }
    });
  }

  function chaptersData() {
    var unlocked = meta.unlockedNames(collection, wallet.cleared || 0);
    return {
      progress: progressIndex(),
      totalStars: logic.totalStars(starsRec),
      chapters: logic.listChapters(progressIndex(), starsRec.s, unlocked)
    };
  }

  function levelsData() {
    var count = progressIndex();
    var serial = state.levelChapter != null ? state.levelChapter : logic.chapterSerialForIndex(count);
    var range = logic.chapterRange(serial);
    return {
      count: count,
      current: count,
      stars: starsRec.s,
      total: logic.totalStars(starsRec),
      variants: logic.variantForIndex,
      chapter: logic.chapterInfo(serial, count, starsRec.s, null),
      startIndex: range.start,
      endIndex: range.end
    };
  }

  function showChapters(from) {
    state.levelsReturn = from || 'welcome';
    state.levelChapter = null;
    state.coll = { y: 0, v: 0, drag: null, focus: null, perRow: 1 };
    if (state.screen === 'welcome') destroyUserInfoBtn();
    beginTransition({
      kind: 'fade',
      apply: function () {
        state.screen = 'chapters';
        state.modal = null;
        state.drag = null;
      }
    });
  }

  function showLevels(from, chapterSerial) {
    var count = progressIndex();
    var serial = chapterSerial != null ? chapterSerial : logic.chapterSerialForIndex(count);
    var range = logic.chapterRange(serial);
    if (count < range.start) {
      render.showToast('先通关前面的章节吧', true);
      return;
    }
    state.levelsReturn = from || 'chapters';
    state.levelChapter = serial;
    var perRow = render.W >= 400 ? 5 : 4;
    var focus = Math.max(0, Math.min(count, range.end - 1) - range.start);
    state.coll = { y: 0, v: 0, drag: null, focus: focus, perRow: perRow };
    if (state.screen === 'welcome') destroyUserInfoBtn();
    beginTransition({
      kind: 'fade',
      apply: function () {
        state.screen = 'levels';
        state.modal = null;
        state.drag = null;
      }
    });
  }

  function leaveLevels() {
    // back from chapter grid → chapter map
    beginTransition({
      kind: 'fade',
      apply: function () {
        state.screen = 'chapters';
        state.modal = null;
        state.replay = false;
        state.levelChapter = null;
        state.coll = { y: 0, v: 0, drag: null, focus: null, perRow: 1 };
      }
    });
    flushBankSoon();
  }

  function leaveChapters() {
    beginTransition({
      kind: 'fade',
      apply: function () {
        state.screen = 'welcome';
        state.modal = null;
        state.replay = false;
        state.levelChapter = null;
      }
    });
    flushBankSoon();
  }

  function tapLevelTile(hz) {
    var k = hz.meta && hz.meta.index;
    if (k == null) return;
    audio.playClickSound();
    if (k >= progressIndex()) G.startGame({ from: 'levels' });
    else startReplay(k);
  }

  function tapChapterCard(hz) {
    var serial = hz.meta && hz.meta.serial;
    if (serial == null) return;
    var range = logic.chapterRange(serial);
    if (progressIndex() < range.start) {
      render.showToast('先通关前面的章节吧', true);
      return;
    }
    audio.playClickSound();
    showLevels('chapters', serial);
  }

  var on = G.hitHandlers;
  on.lvlhome = function () { G.navigateUp(); };
  on.chaphome = function () { G.navigateUp(); };
  on.win_levels = on.levels_back = function () {
    var idx = state.puzzleIndex != null ? state.puzzleIndex : progressIndex();
    showLevels('play', logic.chapterSerialForIndex(idx));
  };

  G.leaveLevels = leaveLevels;
  G.leaveChapters = leaveChapters;
  G.levelsData = levelsData;
  G.chaptersData = chaptersData;
  G.showLevels = showLevels;
  G.showChapters = showChapters;
  G.startReplay = startReplay;
  G.tapLevelTile = tapLevelTile;
  G.tapChapterCard = tapChapterCard;
};
