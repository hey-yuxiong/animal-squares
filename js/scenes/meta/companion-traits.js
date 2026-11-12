/**
 * 动物伙伴章节生态萌趣特质系统 (Companion Eco-Traits System)
 * 职责：
 * 1. 映射 5 大章节生态代表动物的专属被动特质元数据 (狐狸、海龟、猫头鹰、企鹅等)
 * 2. 关卡开局生命周期注入 (海龟限时 +10s、企鹅开局破冰、狐狸首步呼吸微光)
 * 3. 局内逻辑冲突感知 (猫头鹰夜行洞察淡紫柔光预警)
 * 4. 棋盘边缘原生 Canvas 治愈系伙伴微头像与触发气泡绘制
 * 约束：纯辅助 QoL 微增益，零数值碾压，严格 <= 500 行
 */

var theme = require('../../ui/theme.js');
var modeHelper = require('./mode-helper.js');
var traitModal = require('./trait-test-modal.js');

// 5 大章节 15 只核心动物专属特质配置
function defTrait(id, name, animalName, chapter, desc, animalEmoji, traitIcon) {
  return { id: id, name: name, animalName: animalName, chapter: chapter, desc: desc, animalEmoji: animalEmoji, traitIcon: traitIcon, icon: animalEmoji };
}
var TRAITS = {
  // 第一章 · 草原 (Meadow)
  fox: defTrait('fox', '机智直觉', '小狐狸', 'meadow', '开局 9 秒内轻柔指引第一步', '🦊', '💡'),
  panda: defTrait('panda', '从容不迫', '大熊猫', 'meadow', '从容撤回，步履轻盈', '🐼', '🎋'),
  hedgehog: defTrait('hedgehog', '边缘归位', '小刺猬', 'meadow', '边缘自吸附防手抖', '🦔', '🧲'),
  // 第二章 · 海洋 (Ocean)
  turtle: defTrait('turtle', '慢工细活', '小海龟', 'ocean', '限时关卡常驻延长 +10 秒', '🐢', '⏳'),
  dolphin: defTrait('dolphin', '波浪跃动', '小海豚', 'ocean', '连击结算产生欢快水花', '🐬', '🌊'),
  otter: defTrait('otter', '浮木平整', '小水獭', 'ocean', '大方块关提供清晰纹理底托', '🪵', '🛶'),
  // 第三章 · 森林 (Forest)
  owl: defTrait('owl', '夜行洞察', '猫头鹰', 'forest', '划错冲突泛起淡紫柔光温和预警', '🦉', '🔮'),
  frog: defTrait('frog', '荷叶指引', '小青蛙', 'forest', '长条方向格辅助微光虚线', '🐸', '🍃'),
  raccoon: defTrait('raccoon', '好奇探索', '小浣熊', 'forest', '久思发呆赠送点心泡泡', '🦝', '🍪'),
  // 第四章 · 雪地 (Snow)
  penguin: defTrait('penguin', '破冰先锋', '小企鹅', 'snow', '遇到冰格关，开局轻啄融化 1 块冰', '🐧', '❄️'),
  koala: defTrait('koala', '温暖抱抱', '考拉', 'snow', '冰霜格子标注温度计提示', '🐨', '🧣'),
  flamingo: defTrait('flamingo', '优雅单足', '火烈鸟', 'snow', '种子关锁定区域点缀粉色微光', '🦩', '✨'),
  // 第五章 · 花园 (Garden)
  lion: defTrait('lion', '王者全景', '小狮子', 'garden', '开局 3 秒全局轻微呼吸透视', '🦁', '👑'),
  tiger: defTrait('tiger', '威猛破局', '小老虎', 'garden', '清完全盘触发华丽百兽微波', '🐯', '⚡'),
  giraffe: defTrait('giraffe', '远眺高瞻', '长颈鹿', 'garden', '超大盘手指划拽提供高位视野', '🦒', '🔭')
};

/** 获取当前出战伙伴的动物 key (如 'panda', 'fox', 'turtle') */
function getActiveCompanionKey(G) {
  var sources = [G && G.companion, G && G.mascot, G && G.state && G.state.companion];
  for (var i = 0; i < sources.length; i++) {
    var s = sources[i];
    if (s) {
      if (typeof s === 'string') return s;
      if (s.animal || s.id || s.name) return s.animal || s.id || s.name;
    }
  }
  try {
    var storage = require('../../store/storage.js');
    var keys = require('../../store/keys.js');
    var sGet = storage.storageGet || storage.get;
    if (typeof sGet === 'function') {
      var sc = sGet(keys.COMPANION_KEY) || sGet(keys.MASCOT_KEY);
      if (sc) return typeof sc === 'string' ? sc : (sc.animal || sc.id || sc.name);
    }
    var mascot = require('../../store/mascot.js');
    if (mascot && typeof mascot.loadOrCreateMascot === 'function') {
      var m = mascot.loadOrCreateMascot();
      if (m && m.animal) return m.animal;
    }
  } catch (e) {}
  return 'panda';
}

/** 获取伙伴特质配置 */
function getCompanionTrait(animalKey) {
  return TRAITS[animalKey] || TRAITS.panda;
}

/**
 * 关卡加载开局生命周期注入 (On Play Enter)
 * 负责执行海龟加秒、企鹅破冰、狐狸首步计算
 */
function onPlayEnter(G, state) {
  if (!state || state.screen !== 'play' || modeHelper.isPolyMode(state)) return;
  var companionKey = getActiveCompanionKey(G);
  state._activeCompanionKey = companionKey;
  state._companionTrait = getCompanionTrait(companionKey);

  // 1. 🐢 海龟特质：限时挑战关卡 (timed) 自动延长 +10 秒 (10000ms)
  var isTimed = state.rule === 'timed' || (state.level && state.level.rule === 'timed');
  if (companionKey === 'turtle' && isTimed) {
    if (!state._turtleBonusApplied) {
      state._turtleBonusApplied = true;
      if (state.targetMs != null) state.targetMs += 10000;
      if (state.timeLimitMs != null) state.timeLimitMs += 10000;
      if (state.timer) {
        state.timer.limitMs = (state.timer.limitMs || 0) + 10000;
        state.timer.leftMs = (state.timer.leftMs || 0) + 10000;
      }
      state._companionToast = '🐢 小海龟为你从容延长了 10 秒～';
      state._companionToastTs = Date.now();
    }
  }

  // 2. 🐧 企鹅特质：冰格关卡 (ice) 开局自动轻啄融化 1 个冰格
  var isIce = state.rule === 'ice' || (state.level && state.level.rule === 'ice');
  if (companionKey === 'penguin' && isIce) {
    if (!state._penguinMeltApplied) {
      state._penguinMeltApplied = true;
      var coreLib = null;
      try { coreLib = require('../../core/index.js'); } catch (e) {}
      var unmelted = [];
      var r, c;
      for (r = 0; r < state.rows; r++) {
        for (c = 0; c < state.cols; c++) {
          var isIceCell = coreLib && coreLib.isIceCell ? coreLib.isIceCell(state.level, r, c) : (state.ice && state.ice[r] && state.ice[r][c]);
          var isMelted = state.melted && (state.melted[r + ',' + c] || (state.melted[r] && state.melted[r][c]));
          if (isIceCell && !isMelted) unmelted.push({ r: r, c: c });
        }
      }
      if (unmelted.length > 0) {
        var pick = unmelted[Math.floor(Math.random() * unmelted.length)];
        if (!state.melted) state.melted = {};
        state.melted[pick.r + ',' + pick.c] = true;
        if (Array.isArray(state.melted)) {
          if (!state.melted[pick.r]) state.melted[pick.r] = [];
          state.melted[pick.r][pick.c] = true;
        }
        state._penguinMeltHighlight = { r: pick.r, c: pick.c, ts: Date.now() };
        state._companionToast = '🐧 企鹅开局轻啄融化了 1 个冰格！';
        state._companionToastTs = Date.now();
      }
    }
  }

  // 3. 🦊 狐狸特质：开局 9 秒内探查边框独占数字，提供微光指引
  if (companionKey === 'fox' && !state._foxOpeningHint) {
    var clues = [];
    var rows = state.rows || (state.level && state.level.rows) || 0;
    var cols = state.cols || (state.level && state.level.cols) || 0;

    // 兼容二维数组 state.level.clues[r][c] 与对象数组 state.clues
    if (state.level && state.level.clues && Array.isArray(state.level.clues)) {
      for (var cr = 0; cr < rows; cr++) {
        for (var cc = 0; cc < cols; cc++) {
          var val = state.level.clues[cr] && state.level.clues[cr][cc];
          if (val > 0) clues.push({ r: cr, c: cc, val: val, v: val });
        }
      }
    } else if (state.clues && Array.isArray(state.clues)) {
      for (var ci = 0; ci < state.clues.length; ci++) {
        var it = state.clues[ci];
        if (Array.isArray(it)) {
          for (var c2 = 0; c2 < it.length; c2++) if (it[c2] > 0) clues.push({ r: ci, c: c2, val: it[c2], v: it[c2] });
        } else if (it && typeof it === 'object') {
          clues.push({ r: it.r || 0, c: it.c || 0, val: it.val || it.v || 2, v: it.v || it.val || 2 });
        }
      }
    }

    if (clues.length > 0) {
      var bestClue = null, bestScore = -1;
      for (var j = 0; j < clues.length; j++) {
        var cl = clues[j];
        var isCorn = (cl.r === 0 || cl.r === rows - 1) && (cl.c === 0 || cl.c === cols - 1);
        var isEdg = (cl.r === 0 || cl.r === rows - 1 || cl.c === 0 || cl.c === cols - 1);
        var sc = isCorn ? 3 : (isEdg ? 2 : 1);
        if (sc > bestScore) { bestScore = sc; bestClue = cl; }
      }
      if (!bestClue) bestClue = clues[0];
      if (bestClue) {
        state._foxOpeningHint = {
          r: bestClue.r,
          c: bestClue.c,
          val: bestClue.val || bestClue.v || 2,
          startTs: Date.now()
        };
        state._companionToast = '💡 狐狸为你锁定了开局边框线索';
        state._companionToastTs = Date.now();
      }
    }
  }
}

/**
 * 玩家划选冲突感知 (On Conflict - 猫头鹰特质)
 */
function onConflictCheck(G, state, placedBlock) {
  if (!state || modeHelper.isPolyMode(state)) return;
  var companionKey = state._activeCompanionKey || getActiveCompanionKey(G);
  if (companionKey === 'owl' && placedBlock) {
    var r = placedBlock.r != null ? placedBlock.r : 0;
    var c = placedBlock.c != null ? placedBlock.c : 0;
    var w = placedBlock.w != null ? placedBlock.w : (placedBlock.cols || 1);
    var h = placedBlock.h != null ? placedBlock.h : (placedBlock.rows || 1);
    state._owlConflictHighlight = {
      r: r,
      c: c,
      w: w,
      h: h,
      ts: Date.now()
    };
    state._companionToast = '🦉 猫头鹰轻眨眼：这里似乎有冲突哦';
    state._companionToastTs = Date.now();
  }
}

/**
 * 在棋盘左下方绘制治愈系伙伴微头像与特质呼吸微光
 */
function drawCompanionBadge(ctx, G, state, boardRect) {
  if (!ctx || !state || modeHelper.isPolyMode(state) || !boardRect) return;
  var companionKey = state._activeCompanionKey || getActiveCompanionKey(G);
  var trait = getCompanionTrait(companionKey);
  var now = Date.now();

  var cellS = (boardRect.cell || boardRect.cellS || boardRect.cellSize || 44);
  var bx = (boardRect.x != null ? boardRect.x : (boardRect.bx != null ? boardRect.bx : 0));
  var by = (boardRect.y != null ? boardRect.y : (boardRect.by != null ? boardRect.by : 0));
  var bw = (boardRect.w != null ? boardRect.w : (boardRect.bw != null ? boardRect.bw : 300));

  var drawBox = function (x, y, w, h, rad, isFill) {
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath(); ctx.roundRect(x, y, w, h, rad);
      isFill ? ctx.fill() : ctx.stroke();
    } else {
      isFill ? ctx.fillRect(x, y, w, h) : ctx.strokeRect(x, y, w, h);
    }
  };

  // 1. 🦊 狐狸开局首步呼吸光晕 (开局 9 秒内停留，增强外扩散柔光感，落子即隐)
  if (state._foxOpeningHint && now - state._foxOpeningHint.startTs < 9000) {
    if (state.placed && state.placed.length > 0) {
      state._foxOpeningHint = null;
    } else {
      var elapFox = (now - state._foxOpeningHint.startTs) / 1000;
      var alpha = Math.max(0, (1 - elapFox / 9) * (0.65 + 0.35 * Math.sin(now / 180)));
      var hx = bx + state._foxOpeningHint.c * cellS;
      var hy = by + state._foxOpeningHint.r * cellS;
      ctx.save();
      var pulse = 4 + 3 * Math.sin(now / 220);
      ctx.strokeStyle = theme.COLORS.orangeBright || '#FFB06A';
      ctx.lineWidth = 2.5; ctx.globalAlpha = alpha * 0.38;
      drawBox(hx - pulse, hy - pulse, cellS + pulse * 2, cellS + pulse * 2, 12, false);
      ctx.lineWidth = 3.5; ctx.globalAlpha = alpha;
      drawBox(hx + 1, hy + 1, cellS - 2, cellS - 2, 8, false);
      ctx.fillStyle = theme.COLORS.orange || '#FF8A3D';
      ctx.globalAlpha = alpha * 0.22;
      drawBox(hx + 2, hy + 2, cellS - 4, cellS - 4, 6, true);
      ctx.restore();
    }
  }

  // 2. 🦉 猫头鹰冲突淡紫光晕 (停留 4.5 秒柔和淡紫扩散警示)
  if (state._owlConflictHighlight && now - state._owlConflictHighlight.ts < 4500) {
    var elapOwl = now - state._owlConflictHighlight.ts;
    var oAlpha = elapOwl < 3000 ? 1 : Math.max(0, 1 - (elapOwl - 3000) / 1500);
    var ox = bx + state._owlConflictHighlight.c * cellS;
    var oy = by + state._owlConflictHighlight.r * cellS;
    var ow = state._owlConflictHighlight.w * cellS;
    var oh = state._owlConflictHighlight.h * cellS;
    ctx.save();
    ctx.strokeStyle = '#B99BFF';
    ctx.lineWidth = 5; ctx.globalAlpha = oAlpha * 0.45;
    drawBox(ox - 2, oy - 2, ow + 4, oh + 4, 10, false);
    ctx.strokeStyle = theme.COLORS.purple || '#9B7BFF';
    ctx.lineWidth = 3; ctx.globalAlpha = oAlpha * 0.9;
    drawBox(ox + 2, oy + 2, ow - 4, oh - 4, 8, false);
    ctx.fillStyle = theme.COLORS.purple || '#9B7BFF';
    ctx.globalAlpha = oAlpha * 0.15;
    drawBox(ox + 3, oy + 3, ow - 6, oh - 6, 6, true);
    ctx.restore();
  }

  // 3. 🐧 企鹅破冰水蓝微光圈 (停留 4.5 秒)
  if (state._penguinMeltHighlight && now - state._penguinMeltHighlight.ts < 4500) {
    var elapPenguin = now - state._penguinMeltHighlight.ts;
    var pAlpha = elapPenguin < 3000 ? 1 : Math.max(0, 1 - (elapPenguin - 3000) / 1500);
    var px = bx + state._penguinMeltHighlight.c * cellS;
    var py = by + state._penguinMeltHighlight.r * cellS;
    ctx.save();
    ctx.strokeStyle = '#4DD0E1';
    ctx.lineWidth = 3; ctx.globalAlpha = pAlpha * 0.8;
    drawBox(px + 1, py + 1, cellS - 2, cellS - 2, 8, false);
    ctx.fillStyle = '#E0F7FA';
    ctx.globalAlpha = pAlpha * 0.22;
    drawBox(px + 2, py + 2, cellS - 4, cellS - 4, 6, true);
    ctx.restore();
  }

  // 4. 顶部轻量伙伴触发气泡 (Toast 停留 4.5 秒，前 3.5 秒全清晰，后 1 秒柔和淡出)
  if (state._companionToast && now - (state._companionToastTs || 0) < 4500) {
    var elapT = now - state._companionToastTs;
    var tAlpha = elapT < 3500 ? 1 : Math.max(0, 1 - (elapT - 3500) / 1000);
    var toastText = state._companionToast;
    ctx.save();
    ctx.font = '700 12px sans-serif';
    var tw = ctx.measureText(toastText).width + 24;
    var tx = bx + (bw - tw) / 2;
    var ty = by - 32;
    ctx.globalAlpha = tAlpha;
    ctx.fillStyle = 'rgba(255, 248, 240, 0.94)';
    ctx.strokeStyle = theme.COLORS.lineStrong || '#FFC28A';
    ctx.lineWidth = 1.5;
    drawBox(tx, ty, tw, 24, 12, true);
    drawBox(tx, ty, tw, 24, 12, false);
    ctx.fillStyle = theme.COLORS.inkTitle || '#E84A6A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(toastText, tx + tw / 2, ty + 12);
    ctx.restore();
  }
}

var activeG = null;

/**
 * 挂接 G.placeRect，使得玩家划选松手如果发生非法/冲突放置时，自动触发猫头鹰冲突感知
 */
function hookPlaceRect(G) {
  if (!G || G._owlPlaceRectHooked) return;
  G._owlPlaceRectHooked = true;

  function wrap(fn) {
    if (typeof fn !== 'function') return fn;
    return function (rect) {
      var res = fn.apply(this, arguments);
      if (!res) {
        var state = this.state || (G && G.state);
        onConflictCheck(G, state, rect);
        if (typeof this.render === 'function') {
          try { this.render(); } catch (e) {}
        } else if (G && typeof G.render === 'function') {
          try { G.render(); } catch (e) {}
        }
      }
      return res;
    };
  }

  var _raw = G.placeRect;
  if (typeof _raw === 'function') {
    G.placeRect = wrap(_raw);
  }

  try {
    var desc = Object.getOwnPropertyDescriptor(G, 'placeRect');
    if (!desc || desc.configurable) {
      var _fn = G.placeRect;
      Object.defineProperty(G, 'placeRect', {
        configurable: true,
        enumerable: true,
        get: function () { return _fn; },
        set: function (newFn) { _fn = wrap(newFn); }
      });
    }
  } catch (e) {}
}

function setActiveG(G) {
  activeG = G;
  if (typeof GameGlobal !== 'undefined') GameGlobal.__activeG = G;
  if (G) {
    hookPlaceRect(G);
    if (traitModal && typeof traitModal.registerDevTraitHitHandlers === 'function') {
      traitModal.registerDevTraitHitHandlers(G);
    }
  }
}

function attachToRender(Render) {
  if (!Render || !Render.prototype || Render.prototype._companionTraitsWrapped) return;
  if (traitModal && typeof traitModal.installDevTraitUI === 'function') {
    traitModal.installDevTraitUI(Render, activeG);
  }
  var origDrawPlay = Render.prototype.drawPlay;
  if (typeof origDrawPlay === 'function') {
    Render.prototype.drawPlay = function (state, wallet) {
      origDrawPlay.call(this, state, wallet);
      if (state && (state.screen === 'play' || !state.screen)) {
        var currentG = this.G || (state && state.G) || activeG;
        if (currentG) {
          hookPlaceRect(currentG);
        }
        if (!state._companionInited || state._companionLevelRef !== state.level) {
          state._companionInited = true;
          state._companionLevelRef = state.level;
          onPlayEnter(currentG, state);
        }
        drawCompanionBadge(this.ctx, currentG, state, this.boardLayout);
      }
    };
    Render.prototype._companionTraitsWrapped = true;
  }
}

function testCompanionScenario(animalKey) {
  var key = (animalKey || 'fox').toLowerCase();
  var lvlIdx = key === 'turtle' ? 22 : (key === 'penguin' ? 37 : 0);
  try {
    if (typeof wx !== 'undefined' && typeof wx.setStorageSync === 'function') {
      wx.setStorageSync('animal_squares_companion_v1', JSON.stringify({ animal: key, chosen: true }));
    }
  } catch (e) {}
  var G = activeG || (typeof GameGlobal !== 'undefined' ? GameGlobal.__activeG : null);
  if (G) {
    if (!G.companion) G.companion = {};
    G.companion.name = key;
    G.companion.animal = key;
    G.companion.chosen = true;
    try {
      var core = require('../../core/index.js');
      var puzzle = (core.makeLevelForIndex || core.makePuzzleForIndex)(lvlIdx);
      if (puzzle && G.state) {
        var st = G.state;
        st.level = puzzle; st.levelIndex = lvlIdx; st.puzzleIndex = lvlIdx;
        st.rows = puzzle.rows; st.cols = puzzle.cols; st.clues = puzzle.clues;
        st.placed = []; st.history = []; st.won = false; st.screen = 'play';
        st.playReturn = 'welcome'; st.replay = null; st.drag = null; st.modal = null;
        st.rule = puzzle.rule || 'standard';
        st.stats = { mistakes: 0, combo: 0, maxCombo: 0, activeMs: 0, relaxed: false };
        if (puzzle.rule === 'timed') {
          var sec = puzzle.timeLimit || (core.timeLimitFor ? core.timeLimitFor(puzzle.rows, puzzle.cols) : 60);
          st.timer = { limitMs: sec * 1000, leftMs: sec * 1000, relaxed: false, fired: false };
        } else {
          st.timer = null;
        }
        st.melted = {};
        st._companionInited = true; st._companionLevelRef = puzzle;
        st._turtleBonusApplied = false; st._penguinMeltApplied = false; st._foxOpeningHint = null;
        onPlayEnter(G, st);
      }
      if (typeof G.render === 'function') G.render();
    } catch (e) {}
  }
  return '已成功切换出战伙伴为 [' + key + '] 并跳转至第 ' + (lvlIdx + 1) + ' 关';
}

function unlockAll() {
  try {
    var store = require('../../store/index.js');
    var w = store.loadWallet();
    w.cleared = 50; w.reached = 50;
    store.saveWallet(w);
    var G = activeG || (typeof GameGlobal !== 'undefined' ? GameGlobal.__activeG : null);
    if (G && G.wallet) { G.wallet.cleared = 50; G.wallet.reached = 50; }
    if (G && typeof G.render === 'function') G.render();
    toastHelper.showGameToast(G, '🎉 50 关主线与全量伙伴已解锁！');
  } catch (e) {}
  return '已解锁全部 50 关主线关卡与全量动物图鉴';
}

function bindDev(t) {
  if (!t) return;
  try {
    t.testCompanion = testCompanionScenario;
    t.testFox = function () { return testCompanionScenario('fox'); };
    t.testTurtle = function () { return testCompanionScenario('turtle'); };
    t.testPenguin = function () { return testCompanionScenario('penguin'); };
    t.testOwl = function () { return testCompanionScenario('owl'); };
    t.unlockAll = unlockAll;
    var p = Object.getPrototypeOf(t);
    if (p && p !== Object.prototype) bindDev(p);
  } catch (e) {}
}
[typeof GameGlobal !== 'undefined' ? GameGlobal : null, typeof wx !== 'undefined' ? wx : null, typeof window !== 'undefined' ? window : null].forEach(bindDev);

module.exports = {
  TRAITS: TRAITS,
  getActiveCompanionKey: getActiveCompanionKey,
  getCompanionTrait: getCompanionTrait,
  onPlayEnter: onPlayEnter,
  onConflictCheck: onConflictCheck,
  drawCompanionBadge: drawCompanionBadge,
  hookPlaceRect: hookPlaceRect,
  setActiveG: setActiveG,
  attachToRender: attachToRender,
  testCompanionScenario: testCompanionScenario,
  unlockAll: unlockAll
};
