/**
 * 异形模式通用自动精准摆放 1 块关键骨牌引擎 (Polyomino Auto-Place Engine)
 * 职责：
 * 1. 比对当前摆盘与 sample.solution，基于数字线索坐标优先筛选最急需补全的拼块
 * 2. 托盘优先点选匹配，自动处理必要旋转角度 (rot)
 * 3. 冲突骨牌安全退回托盘，避免重叠冲突
 * 4. 驱动动效状态刷新与通关检测
 */

var polyCore = require('../../../core/polyomino.js');

function autoPlacePolyPiece(G) {
  try {
    var state = G && G.state;
    if (!state) return false;
    var polyIndex = state.polyIndex != null ? state.polyIndex : 0;
    var sample = state.level || polyCore.polySample(polyIndex);
    if (!sample || !sample.solution) return false;

    var placed = state.placed || [];
    var tray = state.polyTray || [];

    var selectedPiece = null;
    if (state.polySelected != null) {
      for (var si = 0; si < tray.length; si++) {
        if (tray[si].uid === state.polySelected || tray[si].id === state.polySelected) {
          selectedPiece = tray[si];
          break;
        }
      }
    }
    var selectedShape = selectedPiece ? selectedPiece.shape : (tray[0] ? tray[0].shape : null);

    // 寻找未放置或放置错误的解法项
    var remaining = [];
    sample.solution.forEach(function (sol) {
      var isPlaced = placed.some(function (p) {
        return p.shape === sol.shape && p.rot === sol.rot && p.r === sol.r && p.c === sol.c;
      });
      if (!isPlaced) {
        var cells = polyCore.polyCells(sol), clue = null;
        cells.forEach(function (c) {
          if (sample.clues && sample.clues[c.r] && sample.clues[c.r][c.c] != null) clue = { r: c.r, c: c.c };
        });
        remaining.push({ sol: sol, clue: clue || { r: sol.r, c: sol.c } });
      }
    });
    if (!remaining.length) return false;

    // 从左上到右下排序优先填充
    remaining.sort(function (a, b) {
      if (a.clue.r !== b.clue.r) return a.clue.r - b.clue.r;
      return a.clue.c - b.clue.c;
    });

    // 玩家已选取的拼块若符合解法优先放置该形状
    if (selectedShape) {
      var matchIdx = -1;
      for (var mi = 0; mi < remaining.length; mi++) {
        if (remaining[mi].sol.shape === selectedShape) { matchIdx = mi; break; }
      }
      if (matchIdx > 0) remaining.unshift(remaining.splice(matchIdx, 1)[0]);
    }

    var nextPiece = remaining[0].sol;
    var targetCells = polyCore.polyCells(nextPiece);

    // 将冲突的旧拼块退回托盘
    var keptPlaced = [];
    for (var i = 0; i < placed.length; i++) {
      var curP = placed[i], curCells = polyCore.polyCells(curP), conflict = false;
      for (var c1 = 0; c1 < curCells.length; c1++) {
        for (var c2 = 0; c2 < targetCells.length; c2++) {
          if (curCells[c1].r === targetCells[c2].r && curCells[c1].c === targetCells[c2].c) { conflict = true; break; }
        }
        if (conflict) break;
      }
      if (conflict) {
        if (state.isRelayMode && typeof G.onRemovePlacedInRelay === 'function') {
          G.onRemovePlacedInRelay(curP);
        }
        tray.push({
          uid: curP.uid || curP.id || ('p_' + Date.now()),
          shape: curP.shape,
          rot: 0,
          colorIndex: curP.colorIndex != null ? curP.colorIndex : 0,
          animalIndex: curP.animalIndex
        });
      } else {
        keptPlaced.push(curP);
      }
    }
    placed = keptPlaced;

    // 从托盘取出该形状拼块；若托盘已空，优先从棋盘上回收一块错放的同形状拼块（保留合法 uid 供接力编码）
    var trayIdx = -1;
    if (selectedPiece && selectedPiece.shape === nextPiece.shape) {
      trayIdx = tray.indexOf(selectedPiece);
    }
    if (trayIdx < 0) {
      for (var j = 0; j < tray.length; j++) {
        if (tray[j].shape === nextPiece.shape) { trayIdx = j; break; }
      }
    }
    var chosenTrayPiece = trayIdx >= 0 ? tray.splice(trayIdx, 1)[0] : null;
    if (!chosenTrayPiece) {
      for (var rp = placed.length - 1; rp >= 0; rp--) {
        if (placed[rp] && placed[rp].shape === nextPiece.shape) {
          var reused = placed.splice(rp, 1)[0];
          if (state.isRelayMode && typeof G.onRemovePlacedInRelay === 'function') {
            G.onRemovePlacedInRelay(reused);
          }
          chosenTrayPiece = {
            uid: reused.uid || reused.id,
            shape: reused.shape,
            rot: 0,
            colorIndex: reused.colorIndex != null ? reused.colorIndex : 0,
            animalIndex: reused.animalIndex
          };
          break;
        }
      }
    }
    var pieceUid = chosenTrayPiece ? (chosenTrayPiece.uid || chosenTrayPiece.id) : ('p_' + Date.now());
    var pieceColor = chosenTrayPiece && chosenTrayPiece.colorIndex != null ? chosenTrayPiece.colorIndex : placed.length;
    var pieceAnimal = chosenTrayPiece ? chosenTrayPiece.animalIndex : null;

    state.polyTray = tray;
    state.polySelected = tray.length > 0 ? (tray[0].uid || tray[0].id) : null;

    placed.push({
      uid: pieceUid,
      id: pieceUid,
      shape: nextPiece.shape,
      rot: nextPiece.rot,
      r: nextPiece.r,
      c: nextPiece.c,
      colorIndex: pieceColor,
      animalIndex: pieceAnimal
    });
    state.placed = placed;
    if (state.isRelayMode && typeof G.saveRelayProgress === 'function') G.saveRelayProgress();

    // 通关判定与弹窗（先关闭引导弹窗，留出完整棋盘波浪凝视时间再弹结算卡）
    if (polyCore.polyIsSolved(sample, state.placed)) {
      if (state.modal === 'polyguide') state.modal = null;
      state.won = true;
      if (typeof G.openModal === 'function') G.openModal('polywin');
      else state.modal = 'polywin';
    } else if (typeof G.closeModal === 'function') {
      G.closeModal();
    } else if (state.modal === 'polyguide') {
      state.modal = null;
    }

    try {
      var audio = require('../../../platform/audio.js');
      if (audio && audio.playPlaceSound) audio.playPlaceSound();
    } catch (e) {}

    if (state.drag) state.drag = null;
    if (G && typeof G.render === 'function') { try { G.render(); } catch (e) {} }
    else if (G && G.render && typeof G.render.drawPlay === 'function') { try { G.render.drawPlay(state); } catch (e) {} }

    return true;
  } catch (e) {
    return false;
  }
}

module.exports = {
  autoPlacePolyPiece: autoPlacePolyPiece
};
