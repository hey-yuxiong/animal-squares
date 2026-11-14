/**
 * 开始闯关（经典关卡）新手交互引导动画:
 * 视觉效果与手势动画完全对齐「异形闯关」标准 (drawPolyInteractiveGuide):
 * 1. 起点到终点平滑轨迹插值与对角线拖拽模拟
 * 2. 4 个拖尾粒子圆点 (Trailing Particles) 渐隐跟随
 * 3. 动态「拖动」指示手势圆环 (Touch Pointer Pill) 与呼吸光效
 * 4. 棋盘目标区域 2x2 矩形半透明虚线高光轮廓预选 (Target Ghost Highlight)
 * 5. 顶部可爱气泡提示文案与小箭头引导
 * 6. 严密生命周期：用户手指按下开始拖拽或完成首次放置后自动隐藏，通关后永久静音
 */

var theme = require('../ui/theme.js');
var COLORS = theme.COLORS;
var hexRgba = theme.hexRgba;
var fontSpec = theme.fontSpec;
var TYPE = theme.TYPE;
var paintSoftGlow = theme.paintSoftGlow;

var STORAGE_KEY_GUIDED = 'animal_squares_classic_guided';

function getStorage(key) {
  try {
    if (typeof wx !== 'undefined' && typeof wx.getStorageSync === 'function') {
      return wx.getStorageSync(key);
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch (e) {}
  return null;
}

function setStorage(key, val) {
  try {
    if (typeof wx !== 'undefined' && typeof wx.setStorageSync === 'function') {
      wx.setStorageSync(key, val);
      return;
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, String(val));
    }
  } catch (e) {}
}

/**
 * 判断是否应向玩家展示棋盘新手交互引导（经典第 1 关 + 未掌握玩法直入今日挑战）
 */
function shouldShowGuide(state) {
  if (!state || !state.level) return false;
  // 任何弹窗遮罩（如 dailyintro 开局说明）覆盖棋盘时不提前播放动画
  if (state.modal) return false;
  // 异形关卡自有 polyGuide，经典引导仅在非 poly 规则下生效
  if (state.level.rule === 'poly' || state.mode === 'poly') return false;

  var isDaily = state.mode === 'daily';
  if (!isDaily) {
    // 主线模式仅在第 1 关（索引为 0）触发
    var puzzleIndex = state.puzzleIndex != null ? state.puzzleIndex : (state.levelIndex || 0);
    if (puzzleIndex !== 0) return false;
  }

  // 玩家当前正在拖拽划线，立即隐藏引导，避免遮挡玩家手势
  if (state.drag && (state.drag.w > 0 || state.drag.h > 0 || state.drag.active)) return false;

  // 如果已经放置了矩形，说明已上手，温和退场
  if (state.placed && state.placed.length > 0) return false;

  // 已经完成过新手引导并持久化记录，不再打扰
  if (getStorage(STORAGE_KEY_GUIDED)) return false;

  return true;
}

/**
 * 从棋盘解中挑出一块最适合示范拖动的矩形，并精确读取数字线索坐标与拖拽方向
 */
function pickGuideTarget(level, preferBest) {
  var sol = (level && level.solution && level.solution.length) ? level.solution : [{ r: 0, c: 0, w: 2, h: 2 }];
  var clues = level && level.clues;
  var rows = (level && level.rows) || 4;
  var cols = (level && level.cols) || 4;

  function inspectPiece(piece) {
    var r = piece.r || 0;
    var c = piece.c || 0;
    var w = piece.w || 1;
    var h = piece.h || 1;
    var clueR = r, clueC = c, clueNum = null;
    if (clues) {
      for (var rr = r; rr < r + h && clueNum == null; rr++) {
        if (!clues[rr]) continue;
        for (var cc = c; cc < c + w; cc++) {
          if (clues[rr][cc] > 0) {
            clueR = rr;
            clueC = cc;
            clueNum = clues[rr][cc];
            break;
          }
        }
      }
    }
    if (clueNum == null) clueNum = w * h;

    var startR = r, startC = c, endR = r + h - 1, endC = c + w - 1;
    var dirText = '向右下拖拽';
    var atCorner = false;
    var cornerRank = 0;

    if (clueR === r && clueC === c) {
      atCorner = true; cornerRank = 3;
      startR = r; startC = c; endR = r + h - 1; endC = c + w - 1;
      dirText = (w > 1 && h > 1) ? '向右下拖拽' : (w > 1 ? '向右拖拽' : '向下拖拽');
    } else if (clueR === r && clueC === c + w - 1) {
      atCorner = true; cornerRank = 2;
      startR = r; startC = c + w - 1; endR = r + h - 1; endC = c;
      dirText = (w > 1 && h > 1) ? '向左下拖拽' : (w > 1 ? '向左拖拽' : '向下拖拽');
    } else if (clueR === r + h - 1 && clueC === c) {
      atCorner = true; cornerRank = 2;
      startR = r + h - 1; startC = c; endR = r; endC = c + w - 1;
      dirText = (w > 1 && h > 1) ? '向右上拖拽' : (w > 1 ? '向右拖拽' : '向上拖拽');
    } else if (clueR === r + h - 1 && clueC === c + w - 1) {
      atCorner = true; cornerRank = 2;
      startR = r + h - 1; startC = c + w - 1; endR = r; endC = c;
      dirText = (w > 1 && h > 1) ? '向左上拖拽' : (w > 1 ? '向左拖拽' : '向上拖拽');
    }

    var touchesEdge = (r === 0 || c === 0 || r + h === rows || c + w === cols) ? 1 : 0;
    var isStrip = (w === 1 || h === 1) ? 1 : 0;
    var score = cornerRank * 1000 + touchesEdge * 200 + isStrip * 80 - (w * h) * 12 - r * 2 - c;

    return {
      r: r, c: c, w: w, h: h,
      startR: startR, startC: startC, endR: endR, endC: endC,
      clueR: clueR, clueC: clueC, clueNum: clueNum,
      atCorner: atCorner, dirText: dirText, score: score
    };
  }

  if (!preferBest) return inspectPiece(sol[0]);

  var best = null;
  for (var i = 0; i < sol.length; i++) {
    var cand = inspectPiece(sol[i]);
    if (!best || cand.score > best.score) best = cand;
  }
  return best || inspectPiece(sol[0]);
}

/**
 * 在 Render 原型上挂载 drawClassicInteractiveGuide
 */
function attachToRender(Render) {
  if (!Render || !Render.prototype) return;

  Render.prototype.drawClassicInteractiveGuide = function (state) {
    if (!shouldShowGuide(state)) return;

    var level = state.level;
    var layout = this.boardLayout;
    if (!layout || !layout.cell || !level) return;

    var ctx = this.ctx;
    var cellSize = layout.cell;
    var boardX = layout.x;
    var boardY = layout.y;

    var targetRect = pickGuideTarget(level, state.mode === 'daily');
    var r = targetRect.r;
    var c = targetRect.c;
    var w = targetRect.w;
    var h = targetRect.h;

    var startCellX = boardX + (targetRect.startC + 0.5) * cellSize;
    var startCellY = boardY + (targetRect.startR + 0.5) * cellSize;
    var targetCellX = boardX + (targetRect.endC + 0.5) * cellSize;
    var targetCellY = boardY + (targetRect.endR + 0.5) * cellSize;

    var targetBoxX = boardX + c * cellSize + 3;
    var targetBoxY = boardY + r * cellSize + 3;
    var targetBoxW = w * cellSize - 6;
    var targetBoxH = h * cellSize - 6;

    var now = Date.now();
    var cycle = 2000; // 动画周期 2 秒
    var phase = (now % cycle) / cycle; // 0.0 ~ 1.0
    var breath = 0.5 + 0.5 * Math.sin((now / 280));

    ctx.save();

    // 1. 目标区域半透明虚线背景与呼吸光晕高亮 (Ghost Preview)
    var glowAlpha = 0.22 + 0.14 * breath;
    ctx.fillStyle = hexRgba(COLORS.teal || '#2EC4B6', glowAlpha);
    this.fillRound(targetBoxX, targetBoxY, targetBoxW, targetBoxH, 10, ctx.fillStyle, null, 0);

    ctx.strokeStyle = hexRgba(COLORS.tealDeep || '#028090', 0.8 + 0.2 * breath);
    ctx.lineWidth = 2.5;
    if (ctx.setLineDash) {
      ctx.setLineDash([6, 4]);
      ctx.lineDashOffset = -((now / 40) % 10);
    }
    this.roundRect(targetBoxX, targetBoxY, targetBoxW, targetBoxH, 10);
    ctx.stroke();
    if (ctx.setLineDash) ctx.setLineDash([]);

    // 2. 动画插值计算（模拟真人对角线拖拽手势）
    // phase: 0.0 ~ 0.15 停留起点蓄力; 0.15 ~ 0.75 平滑向右下拖移; 0.75 ~ 0.90 到达终点停留; 0.90 ~ 1.00 渐隐淡出
    var moveProgress = 0;
    var pointerAlpha = 1;

    if (phase < 0.15) {
      moveProgress = 0;
      pointerAlpha = Math.min(1, phase / 0.1);
    } else if (phase < 0.75) {
      var moveT = (phase - 0.15) / 0.6;
      // smoothstep 缓动
      moveProgress = moveT * moveT * (3 - 2 * moveT);
      pointerAlpha = 1;
    } else if (phase < 0.9) {
      moveProgress = 1;
      pointerAlpha = 1;
    } else {
      moveProgress = 1;
      pointerAlpha = 1 - (phase - 0.9) / 0.1;
    }

    var currX = startCellX + (targetCellX - startCellX) * moveProgress;
    var currY = startCellY + (targetCellY - startCellY) * moveProgress;

    // 3. 拖尾粒子圆点 (与「异形闯关」同款 Trailing Particles)
    if (moveProgress > 0.05 && pointerAlpha > 0.1) {
      var trailOffsets = [0.15, 0.3, 0.45, 0.6];
      for (var i = 0; i < trailOffsets.length; i++) {
        var off = trailOffsets[i];
        var trailProgress = Math.max(0, moveProgress - off * 0.7);
        var tx = startCellX + (targetCellX - startCellX) * trailProgress;
        var ty = startCellY + (targetCellY - startCellY) * trailProgress;

        ctx.beginPath();
        ctx.arc(tx, ty, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = hexRgba(COLORS.teal || '#2EC4B6', (1 - off) * 0.4 * pointerAlpha);
        ctx.fill();
      }
    }

    // 4. 手势指示圆环与文字「拖动」（与「异形闯关」Touch Pointer Pill 风格一致）
    if (pointerAlpha > 0.02) {
      ctx.globalAlpha = pointerAlpha;
      var pillR = Math.max(16, Math.min(20, cellSize * 0.34));

      // 呼吸外圈微波
      ctx.beginPath();
      ctx.arc(currX, currY, pillR + 3 + breath * 3, 0, Math.PI * 2);
      ctx.fillStyle = hexRgba(COLORS.teal || '#2EC4B6', 0.25 * breath);
      ctx.fill();

      // 指示圆盘背景
      this.fillRound(
        currX - pillR,
        currY - pillR,
        pillR * 2,
        pillR * 2,
        pillR,
        COLORS.card || '#FFFFFF',
        COLORS.tealDeep || '#028090',
        2
      );

      // 「拖动」文字
      ctx.font = fontSpec(11, 'bold');
      ctx.fillStyle = COLORS.tealDeep || '#028090';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('拖动', currX, currY + 0.5);
    }

    // 5. 顶部新手提示气泡与指示文字（按真实线索数字、方向与矩形宽高动态生成）
    var tipText = targetRect.atCorner
      ? ('按住数字 ' + targetRect.clueNum + ' ' + targetRect.dirText + '，框出 ' + w + '×' + h + ' 矩形')
      : ('拖动框出含数字 ' + targetRect.clueNum + ' 的 ' + w + '×' + h + ' 矩形');
    ctx.font = fontSpec(12, 'bold');
    var tipW = ctx.measureText
      ? Math.min(this.W - 24, Math.max(220, Math.ceil(ctx.measureText(tipText).width) + 28))
      : Math.min(this.W - 30, 270);
    var tipH = 28;
    var tipX = (this.W - tipW) / 2;
    var aboveBoardY = boardY - tipH - 12;
    var tagBottom = layout.levelTagY != null ? (layout.levelTagY + (layout.levelTagH || 34) + 4) : 0;
    var inHeaderGap = layout.levelTagY != null && aboveBoardY < tagBottom;
    var tipY = inHeaderGap
      ? (layout.headerTop + layout.headerH + 6)
      : Math.max(layout.headerTop + layout.headerH + 8, aboveBoardY);

    ctx.globalAlpha = 1;
    // 气泡卡片
    this.fillRound(tipX, tipY, tipW, tipH, tipH / 2, hexRgba(COLORS.tealDeep || '#028090', 0.95), null, 0);

    // 气泡向下小三角指示箭头（仅在紧贴棋盘上方且不跨过关卡胶囊时绘制）
    var arrowX = startCellX;
    var arrowY = tipY + tipH;
    if (!inHeaderGap && arrowX >= tipX + 16 && arrowX <= tipX + tipW - 16) {
      ctx.beginPath();
      ctx.moveTo(arrowX - 5, arrowY);
      ctx.lineTo(arrowX + 5, arrowY);
      ctx.lineTo(arrowX, arrowY + 5);
      ctx.closePath();
      ctx.fillStyle = hexRgba(COLORS.tealDeep || '#028090', 0.95);
      ctx.fill();
    }

    // 气泡文字
    ctx.font = fontSpec(12, 'bold');
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tipText, tipX + tipW / 2, tipY + tipH / 2 + 0.5);

    ctx.restore();
  };

  // 包装原有 drawPlay：绘制完毕主棋盘后，自动叠渲染新手引导动画
  var origDrawPlay = Render.prototype.drawPlay;
  if (typeof origDrawPlay === 'function' && !Render.prototype._classicGuideWrapped) {
    Render.prototype.drawPlay = function (state, assets) {
      origDrawPlay.call(this, state, assets);
      if (this.drawClassicInteractiveGuide) {
        this.drawClassicInteractiveGuide(state);
      }
    };
    Render.prototype._classicGuideWrapped = true;
  }
}

/**
 * 安装器：注入引导逻辑，并劫持通关事件以持久化记录
 */
function install(G) {
  var Render = require('../ui/renderer.js').Render;
  attachToRender(Render);

  if (G && G.hitHandlers) {
    // 关卡完成/结算点击「下一关」或「继续」时，持久化标记新手引导完成
    var prevWinNext = G.hitHandlers.win_next;
    if (typeof prevWinNext === 'function') {
      G.hitHandlers.win_next = function () {
        setStorage(STORAGE_KEY_GUIDED, true);
        prevWinNext();
      };
    }

    var prevFinale = G.hitHandlers.finale_continue;
    if (typeof prevFinale === 'function') {
      G.hitHandlers.finale_continue = function () {
        setStorage(STORAGE_KEY_GUIDED, true);
        prevFinale();
      };
    }

    var prevDailyWinHome = G.hitHandlers.dailywin_home;
    if (typeof prevDailyWinHome === 'function') {
      G.hitHandlers.dailywin_home = function () {
        setStorage(STORAGE_KEY_GUIDED, true);
        prevDailyWinHome();
      };
    }
  }

  // 暴露控制台调试命令
  if (typeof wx !== 'undefined') {
    wx.resetClassicGuide = function () {
      setStorage(STORAGE_KEY_GUIDED, null);
      console.log('[guide] 已重置经典关卡新手引导标记，重新进入第 1 关即可再次查看引导动画');
    };
  }
}

module.exports = install;
module.exports.install = install;
module.exports.attachToRender = attachToRender;
module.exports.shouldShowGuide = shouldShowGuide;
module.exports.pickGuideTarget = pickGuideTarget;
module.exports.STORAGE_KEY_GUIDED = STORAGE_KEY_GUIDED;
module.exports.getStorage = getStorage;
module.exports.setStorage = setStorage;
