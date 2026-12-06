/**
 * In-progress main-line board save / restore (key animal_squares_board_v1).
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */
var BOARD_HISTORY_CAP = require('./keys.js').BOARD_HISTORY_CAP;
var BOARD_KEY = require('./keys.js').BOARD_KEY;
var storageGet = require('./storage.js').storageGet;
var storageRemove = require('./storage.js').storageRemove;
var storageSet = require('./storage.js').storageSet;

module.exports = function install(G) {
  var progressIndex = G.progressIndex, render = G.render, restorePlayStats = G.restorePlayStats,
      state = G.state;

  function clonePlacedList(list) {
    return (list || []).map(function (p) {
      return {
        r: p.r, c: p.c, h: p.h, w: p.w,
        colorIndex: p.colorIndex, animalIndex: p.animalIndex, id: p.id,
        locked: !!p.locked
      };
    });
  }

  /** 点名任务 payload (task + tokens with their resolved animals). */
  function cloneRollcall(rc) {
    if (!rc || !rc.task || !Array.isArray(rc.tokens)) return null;
    var names = {};
    if (rc.names) for (var k in rc.names) if (rc.names.hasOwnProperty(k)) names[k] = rc.names[k];
    return {
      v: 1,
      task: { id: String(rc.task.id), tier: rc.task.tier || 'single', n: rc.task.n | 0 },
      tokens: rc.tokens.map(function (t) { return { r: t.r | 0, c: t.c | 0, role: t.role, name: t.name || '' }; }),
      names: names,
      text: rc.text || '',
      partitions: rc.partitions | 0
    };
  }

  function cloneLevel(level) {
    if (!level) return null;
    return {
      rows: level.rows,
      cols: level.cols,
      clues: (level.clues || []).map(function (row) { return row.slice(); }),
      solution: (level.solution || []).map(function (rr) {
        return { r: rr.r, c: rr.c, h: rr.h, w: rr.w };
      }),
      diff: level.diff || '',
      name: level.name || '',
      rule: level.rule || null,
      shapeStyle: level.shapeStyle || null,
      blocked: level.blocked ? level.blocked.map(function (b) { return { r: b.r, c: b.c }; }) : null,
      dirs: level.dirs ? level.dirs.map(function (d) { return { r: d.r, c: d.c, d: d.d }; }) : null,
      seeds: level.seeds ? level.seeds.map(function (s) { return { r: s.r, c: s.c, h: s.h, w: s.w }; }) : null,
      ice: level.ice ? level.ice.map(function (b) { return { r: b.r, c: b.c }; }) : null,
      locks: level.locks ? level.locks.map(function (b) { return { r: b.r, c: b.c }; }) : null,
      mystery: level.mystery ? level.mystery.map(function (b) { return { r: b.r, c: b.c }; }) : null,
      timeLimit: level.timeLimit || null,
      mistakeLimit: level.mistakeLimit || null,
      rollcall: cloneRollcall(level.rollcall),
      dailyKey: level.dailyKey || null,
      _isDaily: !!level._isDaily
    };
  }

  /** Persist in-progress board so leave/reopen continues the same puzzle. */
  function saveBoardProgress() {
    if (state.isRelayMode) {
      if (typeof G.saveRelayProgress === 'function') G.saveRelayProgress();
      return;
    }
    if (state.isRescueMode) return;
    if (state.mode === 'poly') return; // sample boards must not overwrite the main-line save
    if (state.mode === 'daily') { G.saveDailyProgress(); return; }
    if (!state.level || state.solved || state.replay) return;
    if (state.dailyKey != null || state.level._isDaily || state.level.dailyKey || state.level.name === '每日挑战') return;
    // Only keep a save for the player's current uncleared index
    if (state.puzzleIndex !== progressIndex()) return;
    try {
      storageSet(BOARD_KEY, {
        v: 1,
        puzzleIndex: state.puzzleIndex,
        level: cloneLevel(state.level),
        placed: clonePlacedList(state.placed),
        history: (state.history || []).slice(-BOARD_HISTORY_CAP).map(clonePlacedList),
        nextId: state.nextId || 1,
        failStreak: state.failStreak || 0,
        nudgedThisPuzzle: !!state.nudgedThisPuzzle,
        usedHintThisPuzzle: !!state.usedHintThisPuzzle,
        levelStartedAt: state.levelStartedAt || Date.now(),
        stats: state.stats ? {
          mistakes: state.stats.mistakes, maxCombo: state.stats.maxCombo,
          activeMs: Math.round(state.stats.activeMs), relaxed: !!state.stats.relaxed
        } : null,
        melted: state.melted ? Object.keys(state.melted).filter(function (k) { return state.melted[k]; }) : null
      });
    } catch (e) {}
  }

  function clearBoardProgress() {
    storageRemove(BOARD_KEY);
  }

  function tryRestoreBoard() {
    var raw = storageGet(BOARD_KEY);
    if (!raw || typeof raw !== 'object') return false;
    var expect = progressIndex();
    if (raw.puzzleIndex !== expect) {
      clearBoardProgress();
      return false;
    }
    if (!raw.level || !raw.level.rows || !raw.level.cols || !raw.level.clues) {
      clearBoardProgress();
      return false;
    }
    if (raw.level._isDaily || raw.level.dailyKey || raw.level.name === '每日挑战') {
      clearBoardProgress();
      return false;
    }
    state.mode = 'main';
    state.puzzleIndex = raw.puzzleIndex;
    state.level = cloneLevel(raw.level);
    state.placed = clonePlacedList(raw.placed);
    state.history = (raw.history || []).map(clonePlacedList);
    state.drag = null;
    state.solved = false;
    state.nextId = typeof raw.nextId === 'number' ? raw.nextId : 1;
    state.failStreak = raw.failStreak || 0;
    state.nudgedThisPuzzle = !!raw.nudgedThisPuzzle;
    state.usedHintThisPuzzle = !!raw.usedHintThisPuzzle;
    state.winMeta = null;
    state.modal = null;
    state.levelStartedAt = raw.levelStartedAt || Date.now();
    state.replay = false;
    restorePlayStats(raw.stats);
    state.melted = {};
    if (Array.isArray(raw.melted)) {
      for (var mi = 0; mi < raw.melted.length; mi++) state.melted[raw.melted[mi]] = 1;
    }
    render.stopParade();
    return true;
  }

  G.clearBoardProgress = clearBoardProgress;
  G.cloneLevel = cloneLevel;
  G.clonePlacedList = clonePlacedList;
  G.saveBoardProgress = saveBoardProgress;
  G.tryRestoreBoard = tryRestoreBoard;
};
