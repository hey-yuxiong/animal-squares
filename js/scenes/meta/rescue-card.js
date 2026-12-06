/**
 * 好友求助 5:4 黄金比例残局分享卡片绘制器 (Rescue Share Card Renderer)
 * 职责：
 * 1. 使用微信小游戏标准 wx.createCanvas() 创建 500×400 独立画布
 * 2. 绘制纯净米黄背景、主题标头、关卡动物网格与好友已画出的彩色领地矩形残局（带手绘圆角）
 * 3. 完整支持 2D 矩阵与对象列表形态的数字/小动物线索渲染
 * 4. 彻底避免 OffscreenCanvas 或参数缺省导致的导出异常
 */

var theme = require('../../ui/theme.js');
var fontSpec = (theme && theme.fontSpec) || function (s, w) { return (w || 'bold') + ' ' + s + 'px sans-serif'; };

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

function renderRelayShareCard(G, opts) {
  opts = opts || {};
  try {
    var state = G && G.state;
    var level = opts.level || (state && state.level);
    var placed = opts.placed || (state && state.placed) || [];
    var cardW = 500;
    var cardH = 400;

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

    ctx.fillStyle = opts.isDone ? '#FFFDF2' : '#FFFDF8';
    ctx.fillRect(0, 0, cardW, cardH);

    // 顶部标头（使用游戏主字体与界面视觉统一）
    ctx.fillStyle = '#5A3825';
    ctx.font = fontSpec(20, 'bold');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(opts.title || '🤝 动物方格 · 双人接力拼图', cardW / 2, 16);

    ctx.fillStyle = opts.isDone ? '#E65100' : '#8C7A6B';
    ctx.font = fontSpec(13, 'bold');
    ctx.fillText(opts.subtitle || '我先圈好了一半领地，等你来补完！', cardW / 2, 44);

    // 优先直接用游戏引擎 renderer.drawBoard 在离屏 cardCanvas 上原生绘制真实 3D 棋盘（规避 iOS 无法 drawImage 主屏 canvas 的坑）
    var drewLiveBoard = false;
    try {
      var renderer = G && (G.renderer || G.render);
      if (renderer && typeof renderer.drawBoard === 'function' && level) {
        var rCols = level.cols || 6;
        var rRows = level.rows || 6;
        var boxMaxW = cardW - 64;
        var boxMaxH = cardH - 96;
        var cs = Math.min(Math.floor(boxMaxW / rCols), Math.floor(boxMaxH / rRows), 56);
        var rbW = rCols * cs;
        var rbH = rRows * cs;
        var rbX = Math.round((cardW - rbW) / 2);
        var rbY = Math.round(74 + (boxMaxH - rbH) / 2);

        var saved = {
          ctx: renderer.ctx,
          W: renderer.W,
          H: renderer.H,
          boardLayout: renderer.boardLayout,
          addHit: renderer.addHit,
          polyHint: renderer.polyHint
        };
        try {
          renderer.ctx = ctx;
          renderer.W = cardW;
          renderer.H = cardH;
          renderer.boardLayout = {
            x: rbX, y: rbY, w: rbW, h: rbH, cell: cs,
            rows: rRows, cols: rCols
          };
          renderer.addHit = function () {};
          renderer.polyHint = null;
          ctx.save();
          renderer.drawBoard(level, placed, null, (state && state.melted) || {});
          ctx.restore();
          drewLiveBoard = true;
        } finally {
          renderer.ctx = saved.ctx;
          renderer.W = saved.W;
          renderer.H = saved.H;
          renderer.boardLayout = saved.boardLayout;
          renderer.addHit = saved.addHit;
          renderer.polyHint = saved.polyHint;
        }
      }
    } catch (eLive) {}

    if (drewLiveBoard) {
      if (typeof cardCanvas.toTempFilePathSync === 'function') {
        try {
          var liveOut = cardCanvas.toTempFilePathSync({
            x: 0, y: 0, width: cardW, height: cardH,
            destWidth: cardW, destHeight: cardH, fileType: 'png'
          });
          if (liveOut) return liveOut;
        } catch (eL1) {
          try { return cardCanvas.toTempFilePathSync({ fileType: 'png' }); } catch (eL2) {}
        }
      }
    }

    var PASTELS = ['#FFE3C8', '#D9F4E5', '#DCEBFF', '#FCE0EC', '#FFF0C2', '#E8E0FF', '#D6F3F3'];
    var BORDERS = ['#F4A261', '#52B788', '#5B9BD5', '#E57399', '#E9C46A', '#9B89D9', '#4DB6AC'];

    var cols = (level && level.cols) || 6;
    var rows = (level && level.rows) || 6;
    var maxBoardW = cardW - 76;
    var maxBoardH = cardH - 114;
    var cellSize = Math.min(Math.floor(maxBoardW / cols), Math.floor(maxBoardH / rows), 54);
    var bw = cols * cellSize;
    var bh = rows * cellSize;
    var bx = Math.round((cardW - bw) / 2);
    var by = Math.round(76 + (maxBoardH - bh) / 2);

    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ctx, bx - 8, by - 8, bw + 16, bh + 16, 12);
    ctx.fill();
    ctx.strokeStyle = opts.isDone ? '#FFB74D' : '#E2D5C3';
    ctx.lineWidth = opts.isDone ? 2 : 1.5;
    ctx.stroke();

    // 网格底线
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

    // 绘制已圈好的彩色领地矩形
    for (var pi = 0; pi < placed.length; pi++) {
      var p = placed[pi];
      if (!p || p.r == null || p.c == null || p.w == null || p.h == null) continue;
      var ci = (p.colorIndex != null ? p.colorIndex : pi) % PASTELS.length;
      var rx = bx + p.c * cellSize + 2;
      var ry = by + p.r * cellSize + 2;
      var rw = p.w * cellSize - 4;
      var rh = p.h * cellSize - 4;
      ctx.fillStyle = PASTELS[ci];
      drawRoundRect(ctx, rx, ry, rw, rh, 6);
      ctx.fill();
      ctx.strokeStyle = p.relayOwner === 'A' ? '#FF7A45' : BORDERS[ci];
      ctx.lineWidth = p.relayOwner === 'A' ? 2 : 1.5;
      ctx.stroke();
    }

    // 绘制数字线索
    var clues = (level && (level.clues || level.cells)) || [];
    ctx.font = 'bold ' + Math.round(cellSize * 0.42) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#264653';
    if (Array.isArray(clues) && clues.length > 0 && Array.isArray(clues[0])) {
      for (var rIdx = 0; rIdx < rows; rIdx++) {
        for (var cIdx = 0; cIdx < cols; cIdx++) {
          var val = clues[rIdx] && clues[rIdx][cIdx];
          if (val != null) {
            ctx.fillText(String(val), bx + (cIdx + 0.5) * cellSize, by + (rIdx + 0.5) * cellSize);
          }
        }
      }
    } else if (Array.isArray(clues)) {
      for (var k = 0; k < clues.length; k++) {
        var cl = clues[k];
        if (!cl) continue;
        var cr = cl.r != null ? cl.r : (cl.row != null ? cl.row : 0);
        var cc = cl.c != null ? cl.c : (cl.col != null ? cl.col : 0);
        var num = cl.val != null ? cl.val : (cl.v != null ? cl.v : (cl.num || ''));
        if (num != null && num !== '') {
          ctx.fillText(String(num), bx + (cc + 0.5) * cellSize, by + (cr + 0.5) * cellSize);
        }
      }
    }

    if (typeof cardCanvas.toTempFilePathSync === 'function') {
      try {
        var out = cardCanvas.toTempFilePathSync({
          x: 0, y: 0, width: cardW, height: cardH,
          destWidth: cardW, destHeight: cardH, fileType: 'png'
        });
        if (out) return out;
      } catch (e1) {
        try { return cardCanvas.toTempFilePathSync({ fileType: 'png' }); } catch (e2) {}
      }
    }
  } catch (e) {}
  return null;
}

module.exports = {
  renderRescueShareCard: renderRescueShareCard,
  renderRelayShareCard: renderRelayShareCard
};
