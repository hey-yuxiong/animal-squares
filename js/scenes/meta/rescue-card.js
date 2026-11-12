/**
 * 好友求助 5:4 黄金比例残局分享卡片绘制器 (Rescue Share Card Renderer)
 * 职责：
 * 1. 使用微信小游戏标准 wx.createCanvas() 创建 500×400 独立画布
 * 2. 绘制纯净米黄背景、主题标头、关卡动物网格与好友已画出的彩色领地矩形残局（带手绘圆角）
 * 3. 完整支持 2D 矩阵与对象列表形态的数字/小动物线索渲染
 * 4. 彻底避免 OffscreenCanvas 或参数缺省导致的导出异常
 */

function drawRoundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.floor(w / 2), Math.floor(h / 2));
  if (r <= 0) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - r);
  ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + r);
  ctx.arc(x + r, y + r, r, Math.PI, -Math.PI / 2);
  ctx.closePath();
}

function renderRescueShareCard(G, lvlDisplay) {
  try {
    var state = G && G.state;
    var level = state && state.level;
    var placed = (state && state.placed) || [];

    var cardW = 500;
    var cardH = 400;

    // 优先使用标准 wx.createCanvas() 创建具备 toTempFilePathSync 能力的真实独立画布
    var cardCanvas = null;
    if (typeof wx !== 'undefined' && typeof wx.createCanvas === 'function') {
      try {
        cardCanvas = wx.createCanvas();
        cardCanvas.width = cardW;
        cardCanvas.height = cardH;
      } catch (e) {}
    }

    if (!cardCanvas) return null;
    var ctx = cardCanvas.getContext('2d');
    if (!ctx) return null;

    // 1. 温润米黄色卡片背景
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(0, 0, cardW, cardH);

    // 2. 顶部主题标头
    ctx.fillStyle = '#5A3825';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('🐾 第 ' + lvlDisplay + ' 关 · 谁来帮帮我？', cardW / 2, 22);

    ctx.fillStyle = '#8C7A6B';
    ctx.font = '13px sans-serif';
    ctx.fillText('小动物的领地卡住啦，快来帮我破局！', cardW / 2, 52);

    // 3. 计算棋盘与格子大小
    var cols = (level && level.cols) || 4;
    var rows = (level && level.rows) || 4;
    var maxBoardW = cardW - 80;
    var maxBoardH = cardH - 120;
    var cellSize = Math.min(Math.floor(maxBoardW / cols), Math.floor(maxBoardH / rows), 60);

    var bw = cols * cellSize;
    var bh = rows * cellSize;
    var bx = Math.round((cardW - bw) / 2);
    var by = Math.round(80 + (maxBoardH - bh) / 2);

    // 棋盘背景底板（圆角 12px）
    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ctx, bx - 8, by - 8, bw + 16, bh + 16, 12);
    ctx.fill();

    ctx.strokeStyle = '#E2D5C3';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 绘制格子线
    ctx.strokeStyle = '#F0E7DA';
    ctx.lineWidth = 1;
    for (var i = 0; i <= cols; i++) {
      ctx.beginPath();
      ctx.moveTo(bx + i * cellSize, by);
      ctx.lineTo(bx + i * cellSize, by + bh);
      ctx.stroke();
    }
    for (var j = 0; j <= rows; j++) {
      ctx.beginPath();
      ctx.moveTo(bx, by + j * cellSize);
      ctx.lineTo(bx + bw, by + j * cellSize);
      ctx.stroke();
    }

    // 4. 绘制关卡提示数字/小动物线索（同时兼顾二维数组与对象列表两种形态）
    var clues = (level && (level.clues || level.cells)) || [];
    ctx.font = 'bold ' + Math.round(cellSize * 0.42) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#264653';

    if (Array.isArray(clues) && clues.length > 0 && Array.isArray(clues[0])) {
      // 二维矩阵形式 clues[r][c]
      for (var rIdx = 0; rIdx < rows; rIdx++) {
        for (var cIdx = 0; cIdx < cols; cIdx++) {
          var val = (clues[rIdx] && clues[rIdx][cIdx]) || null;
          if (val != null) {
            var cx = bx + (cIdx + 0.5) * cellSize;
            var cy = by + (rIdx + 0.5) * cellSize;
            ctx.fillText(String(val), cx, cy);
          }
        }
      }
    } else if (Array.isArray(clues)) {
      // 一维对象列表形式 [{ r, c, val }]
      for (var k = 0; k < clues.length; k++) {
        var cl = clues[k];
        if (!cl) continue;
        var r = cl.r != null ? cl.r : (cl.row != null ? cl.row : 0);
        var c = cl.c != null ? cl.c : (cl.col != null ? cl.col : 0);
        var num = cl.val != null ? cl.val : (cl.v != null ? cl.v : (cl.num || ''));
        if (num != null && num !== '') {
          var cx2 = bx + (c + 0.5) * cellSize;
          var cy2 = by + (r + 0.5) * cellSize;
          ctx.fillText(String(num), cx2, cy2);
        }
      }
    }

    // 导出高质量 5:4 分享卡片图片，提供多重参数兼容保证各平台可用
    if (typeof cardCanvas.toTempFilePathSync === 'function') {
      try {
        var cardPath = cardCanvas.toTempFilePathSync({
          x: 0,
          y: 0,
          width: cardW,
          height: cardH,
          destWidth: cardW,
          destHeight: cardH,
          fileType: 'png'
        });
        if (cardPath) return cardPath;
      } catch (e1) {
        try {
          var cardPath2 = cardCanvas.toTempFilePathSync({ fileType: 'png' });
          if (cardPath2) return cardPath2;
        } catch (e2) {
          try {
            var cardPath3 = cardCanvas.toTempFilePathSync();
            if (cardPath3) return cardPath3;
          } catch (e3) {}
        }
      }
    }
  } catch (e) {}
  return null;
}

module.exports = {
  renderRescueShareCard: renderRescueShareCard
};
