/**
 * Level (play) scene view: board, toolbar, level tag, scene pill, hint / nudge / variant / time-up sheets (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var logic = require('../core/index.js');
var meta = require('../core/meta.js');
var host = require('../platform/host.js');
var i18n = require('../platform/i18n.js');
var Render = require('../ui/renderer.js').Render;
var COLORS = require('../ui/theme.js').COLORS;
var dragFill = require('../ui/theme.js').dragFill;
var fillStickerText = require('../ui/theme.js').fillStickerText;
var fontSpec = require('../ui/theme.js').fontSpec;
var TYPE = require('../ui/theme.js').TYPE;
var fitFont = require('../ui/theme.js').fitFont;
var fuseEase = require('../ui/theme.js').fuseEase;
var hexRgba = require('../ui/theme.js').hexRgba;
var paintSoftGlow = require('../ui/theme.js').paintSoftGlow;

/**
 * Drag cover mask: elastic scale/squash + soft glow (no metaball / side blob).
 * Next-cell shadow overlay is drawn separately in drawBoard.
 */
Render.prototype.drawMagneticOverlay = function (x, y, w, h, ok, stretchX, stretchY, snapPulse) {
  var ctx = this.ctx;
  if (w < 1 || h < 1) return;
  stretchX = stretchX == null ? 1 : stretchX;
  stretchY = stretchY == null ? 1 : stretchY;
  snapPulse = snapPulse || 0;
  var r = Math.min(16, Math.min(w, h) * 0.28);
  var cx = x + w / 2;
  var cy = y + h / 2;
  var glowHex = ok ? '#2EC4B6' : '#FF5A5F';
  var breathe = 0.35 + 0.65 * Math.sin(Date.now() / 420);
  var self = this;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(stretchX, stretchY);
  ctx.translate(-cx, -cy);

  paintSoftGlow(ctx, function (rx, ry, rw, rh, rr) {
    self.roundRect(rx, ry, rw, rh, rr);
  }, x, y, w, h, r, glowHex, 1.15 + snapPulse * 0.55, breathe);
  if (snapPulse > 0.02) {
    paintSoftGlow(ctx, function (rx, ry, rw, rh, rr) {
      self.roundRect(rx, ry, rw, rh, rr);
    }, x, y, w, h, r, glowHex, 0.55 + snapPulse * 0.9, 0.5);
  }

  this.roundRect(x, y, w, h, r);
  ctx.fillStyle = dragFill(ok, 0.42);
  ctx.fill();
  ctx.strokeStyle = hexRgba(glowHex, 0.35);
  ctx.lineWidth = 1.5;
  ctx.stroke();

  this.roundRect(x + 3, y + 3, Math.max(0, w - 6), Math.max(0, h * 0.38), Math.max(4, r - 2));
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fill();

  ctx.restore();
};

/** Soft ghost fill for the next cell(s) the finger is approaching (before snap expands). */
Render.prototype.drawNextCellShadow = function (x, y, w, h, ok, alpha) {
  var ctx = this.ctx;
  if (w < 1 || h < 1 || alpha < 0.02) return;
  var r = Math.min(12, Math.min(w, h) * 0.28);
  var glowHex = ok ? '#2EC4B6' : '#FF5A5F';
  var self = this;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  // ~30% lighter than prior next-cell ghost (still readable)
  paintSoftGlow(ctx, function (rx, ry, rw, rh, rr) {
    self.roundRect(rx, ry, rw, rh, rr);
  }, x, y, w, h, r, glowHex, 0.36, 0.12);
  this.roundRect(x, y, w, h, r);
  ctx.fillStyle = dragFill(ok, 0.14);
  ctx.fill();
  ctx.strokeStyle = hexRgba(glowHex, 0.14);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
};

/** Brief edge ripple when a rect settles. */
Render.prototype.drawSettleRipple = function (x, y, w, h, ageMs) {
  if (!ageMs || ageMs > 420) return;
  var ctx = this.ctx;
  var self = this;
  var t = ageMs / 420;
  // Soft bloom pulse instead of a hard stroke ring
  paintSoftGlow(ctx, function (rx, ry, rw, rh, rr) {
    self.roundRect(rx, ry, rw, rh, rr);
  }, x, y, w, h, 12, '#9B7BFF', (1 - t) * 0.95, t);
};

Render.prototype.computeBoardLayout = function (level, isRelay) {
  var W = this.W, H = this.H;
  var insets = this.insets;
  var iconPosLayout = this.cornerIconPos();
  var headerH = (iconPosLayout.size || 46) + 10;
  var headerTop = iconPosLayout.y;
  var headerBottom = headerTop + headerH;
  var toolbarH = 88;
  var safeBottom = Math.max(8, insets.safeBottom || 0);
  var trayMetrics = (level && level.rule === 'poly')
    ? logic.polyTrayMetrics((level.pieces && level.pieces.length) || 0, W)
    : null;
  var trayH = trayMetrics ? trayMetrics.height : 0;
  // 判断当前关卡是否需要接力横幅与副提示行（点名任务 / 特殊玩法标签 / 异形模式）
  var hasRelay = !!isRelay;
  var hasRollcall = !!(level && level.rollcall && level.rollcall.text);
  var hasSubLine = hasRollcall || !!(level && level.rule && level.rule !== 'normal');
  var relayH = hasRelay ? 26 : 0;
  var subLineH = hasSubLine ? 26 : 0;
  var minRowGap = 8;
  var minGapHead = 6;
  if (hasRelay) minGapHead += relayH + minRowGap;
  if (hasSubLine) minGapHead += subLineH + minRowGap;
  if (!hasRelay && !hasSubLine) minGapHead = 12;
  // drawBoard paints the warm card at (bl.y - boardFramePad), 3D lip down to (bl.y + bl.h + boardBottomPad);
  // reserve symmetric breathing room above the top frame and below the 3D bottom lip
  var boardFramePad = 10;
  var boardBottomPad = 16;
  var minGapTagBoard = 12;
  var gapBoardBot = 12;
  // Preferred「每日挑战 / 第 N 关」capsule; YouTube merges level info into the top header bar
  var compactYtHeader = host.isYouTube();
  var prefTagH = compactYtHeader ? 0 : 34;
  var minTagH = compactYtHeader ? 0 : 22;
  var stageBottom = H - toolbarH - safeBottom - trayH;
  var gridBottomMax = stageBottom - boardBottomPad - gapBoardBot;
  var pad = 20;
  var availW = Math.min(W - pad * 2, 420);
  // 先按紧凑最小高度测算棋盘尺寸，确保大棋盘（如 9×9）能获得最大格子空间
  var minAboveGrid = minGapHead + minGapTagBoard + boardFramePad;
  var rawForBoard = Math.max(80, gridBottomMax - headerBottom - minAboveGrid - minTagH);
  var maxCell = host.isWeChat() ? 64 : 78;
  var csGuess = Math.max(22, Math.min(maxCell, Math.floor(Math.min(availW / level.cols, rawForBoard / level.rows))));
  var boardWant = level.rows * csGuess;
  var leftover = (gridBottomMax - headerBottom - minAboveGrid) - boardWant;
  var levelTagH = leftover >= prefTagH ? prefTagH : Math.max(minTagH, leftover * 0.9);
  var minStageTop = headerBottom + minGapHead + levelTagH + minGapTagBoard + boardFramePad;
  var stageH = Math.max(80, gridBottomMax - minStageTop);
  var cs = Math.max(22, Math.min(maxCell, Math.floor(Math.min(availW / level.cols, stageH / level.rows))));
  var bw = level.cols * cs;
  var bh = level.rows * cs;
  var bx = (W - bw) / 2;
  // 常规无托盘模式在整屏居中基础上微下移 16px；异形模式在拼块托盘上方舞台区居中
  var classicCenterY = Math.round((H - bh) / 2) + 16;
  var by = trayH > 0
    ? minStageTop + Math.max(0, (stageH - bh) / 2)
    : Math.max(minStageTop, Math.min(classicCenterY, Math.max(minStageTop, gridBottomMax - bh)));
  if (by - boardFramePad < minStageTop - boardFramePad) {
    by = minStageTop;
  }

  // ★ 自适应顶部元素空间规划：根据「顶栏底边 → 棋盘顶边」的真实富余空间，动态放宽行间距并自然下沉
  var boardCardTop = by - boardFramePad;
  var freeAbove = Math.max(0, boardCardTop - headerBottom);
  var compactStack = minGapHead + levelTagH + minGapTagBoard;
  var extra = Math.max(0, freeAbove - compactStack);
  // 棋盘越小时 extra 越大：顶部组整体柔和下移（最多 44px），行间距从 8px 放宽至最高 16px，标签距棋盘放宽至最高 22px
  var topOffset = Math.round(Math.min(44, extra * 0.42));
  var rowGap = Math.round(minRowGap + Math.min(8, extra * 0.14));
  var gapTagBoard = Math.round(minGapTagBoard + Math.min(10, extra * 0.16));
  var curY = headerBottom + (hasRelay || hasSubLine ? 4 : 12) + topOffset;
  var relayBannerY = hasRelay ? curY : null;
  if (hasRelay) curY += relayH + rowGap;
  var subLineY = curY;
  if (hasSubLine) curY += subLineH + rowGap;
  var levelTagY = curY;
  // 兜底安全钳制：确保 levelTagY 永远不会撞进棋盘边框
  var maxTagY = boardCardTop - levelTagH - minGapTagBoard;
  if (levelTagY > maxTagY) {
    var pull = levelTagY - maxTagY;
    levelTagY -= pull;
    subLineY = Math.max(headerBottom + 2, subLineY - pull);
    if (relayBannerY != null) relayBannerY = Math.max(headerBottom + 2, relayBannerY - pull);
  }
  var tagScale = prefTagH > 0 ? Math.max(0.72, Math.min(1.08, levelTagH / prefTagH)) : 1;
  var baseToolbarY = H - toolbarH - safeBottom;
  var toolbarLift = trayH === 0
    ? Math.min(32, Math.max(0, baseToolbarY - (by + bh + 36)))
    : 0;
  var finalToolbarY = baseToolbarY - toolbarLift;
  this.boardLayout = {
    x: bx, y: by, w: bw, h: bh, cell: cs,
    headerH: headerH, headerTop: headerTop,
    relayBannerY: relayBannerY, subLineY: subLineY, hasSubLine: hasSubLine,
    levelTagY: levelTagY, levelTagH: levelTagH, levelTagScale: tagScale,
    boardFramePad: boardFramePad, boardBottomPad: boardBottomPad,
    gapTagBoard: gapTagBoard, gapBoardBot: gapBoardBot,
    toolbarY: finalToolbarY, toolbarH: toolbarH,
    trayH: trayH, trayY: finalToolbarY - trayH, trayMetrics: trayMetrics
  };
  return this.boardLayout;
};

Render.prototype.drawHeader = function (wallet, hideHints, state) {
  var ctx = this.ctx, W = this.W;
  var bl = this.boardLayout;
  var insets = this.insets;
  var selfHdr = this;
  // Same position + size as the welcome settings gear (cornerIconPos)
  var iconPos = this.cornerIconPos();
  var y = iconPos.y;
  var btnSize = iconPos.size || 46;
  var leftPad = iconPos.x;
  var rightLimit = iconPos.rightLimit != null ? iconPos.rightLimit : (W - leftPad);
  var clusterGap = iconPos.alignedWithCapsule ? 8 : 10;

  // home btn — circular white sticker + soft glow (same as welcome settings/hints) + 细线小屋
  // Corner nav (house when the parent is welcome, else ‹ + parent) — see scenes/nav.js
  this.drawNavButton(leftPad, y, btnSize, 'home', 'play');

  // YouTube Playables Scheme 1: single ultra-clean top bar
  // [Home]   [3D Companion] Level 15 · 7×7 (or Daily · 0:02 / Poly 1/50)   [Settings Gear]
  if (host.isYouTube() && state && state.level) {
    var daily = state.mode === 'daily';
    var poly = state.mode === 'poly';
    var primaryTxt = daily
      ? '每日挑战'
      : (poly
        ? ('拼块 ' + ((state.polyIndex || 0) + 1) + '/' + logic.polySampleCount())
        : ('第 ' + ((state.puzzleIndex || 0) + 1) + ' 关'));
    var subTxt = daily
      ? logic.formatDuration(state.dailyClockMs || 0)
      : (state.level.cols + '×' + state.level.rows);

    // Top-right: Settings gear (replaces duplicate Hints bulb; Hint stays centered in bottom toolbar)
    this.drawIconButton(rightLimit - btnSize, y, btnSize, COLORS.orange, 'play_settings', function (gx, gy, gs) {
      this.drawFluentGearIcon(gx, gy, gs, COLORS.orangeDeep);
    });

    // Centered pill: [3D companion medallion] + level/mode + grid/timer
    var maxCenterW = Math.max(120, (rightLimit - btnSize) - (leftPad + btnSize) - 18);
    var medSize = Math.min(34, btnSize - 10);
    var padL = 6;
    var padR = 14;
    var gapA = 8;
    var gapB = 8;
    var clockW = daily ? 14 : 0;
    ctx.font = fontSpec(16, '700');
    var twMain = ctx.measureText(primaryTxt).width;
    ctx.font = fontSpec(13, '700');
    var twSub = daily
      ? Math.max(ctx.measureText(subTxt).width, ctx.measureText('00:00').width)
      : ctx.measureText(subTxt).width;
    var pillW = Math.min(maxCenterW, padL + medSize + gapA + twMain + gapB + clockW + twSub + padR);
    var pillH = Math.min(42, btnSize - 4);
    var pillX = (W - pillW) / 2;
    var pillY = y + (btnSize - pillH) / 2;

    this.fillRound(pillX, pillY, pillW, pillH, pillH / 2, 'rgba(255,255,255,0.88)', hexRgba(COLORS.orange, 0.28), 1.3);
    var mCx = pillX + padL + medSize / 2;
    var mCy = pillY + pillH / 2;
    this.drawMascotLogo(mCx, mCy, medSize, this.mascot && this.mascot.animal);

    var tx = pillX + padL + medSize + gapA;
    var textMid = pillY + pillH / 2 + 0.5;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#6B3F24';
    ctx.font = fontSpec(16, '700');
    ctx.fillText(primaryTxt, tx, textMid);

    var sx = tx + twMain + gapB;
    if (sx + clockW + twSub <= pillX + pillW - 6) {
      if (daily) {
        var cr = 5;
        var ccx = sx + cr, ccy = textMid;
        ctx.save();
        ctx.strokeStyle = hexRgba(COLORS.orangeDeep, 0.65);
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(ccx, ccy, cr, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ccx, ccy); ctx.lineTo(ccx, ccy - cr * 0.6); ctx.moveTo(ccx, ccy); ctx.lineTo(ccx + cr * 0.44, ccy + cr * 0.2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ccx - cr * 0.3, ccy - cr * 1.4); ctx.lineTo(ccx + cr * 0.3, ccy - cr * 1.4); ctx.stroke();
        ctx.restore();
        sx += clockW;
      }
      ctx.fillStyle = hexRgba(COLORS.orangeDeep, 0.72);
      ctx.font = fontSpec(13, '700');
      ctx.fillText(subTxt, sx, textMid);
    }
    ctx.textAlign = 'center';
    return;
  }

  // brand: mascot matches circular control height; title centred on the row
  // layout: [home] gap [mascot] gap [title …] …… [hints | capsule]
  var mascotSize = btnSize;
  var mascotCx = leftPad + btnSize + clusterGap + mascotSize / 2 + 2;
  var mascotCy = y + btnSize / 2;
  this.drawMascotLogo(mascotCx, mascotCy, mascotSize, this.mascot && this.mascot.animal);

  var titleX = mascotCx + mascotSize / 2 + 8;
  var titleMid = mascotCy;

  // Reserve room for the shared top-right 提示 chip (strictly to the left of WeChat capsule)
  var chipX = rightLimit - btnSize;
  // Narrow screens (e.g. 375 wide): shrink / drop the title so it never runs under the chip
  var titleRoom = chipX - 10 - titleX;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (titleRoom >= 76) {
    if (i18n.isEn()) {
      ctx.font = fontSpec(18, '700');
      fillStickerText(ctx, '动物方格', titleX, titleMid + 1, { gap: 0.5, strokeWidth: 4.5, fill: '#6B3F24' });
    } else {
      ctx.font = fontSpec(16, '700');
      fillStickerText(ctx, '动物方格', titleX, titleMid - 7, { gap: 1, strokeWidth: 4, fill: '#6B3F24' });
      ctx.fillStyle = COLORS.inkMuted;
      fitFont(ctx, 'ANIMAL SQUARES', TYPE.micro - 1, '700', titleRoom, 9);
      if (ctx.measureText('ANIMAL SQUARES').width <= titleRoom) ctx.fillText('ANIMAL SQUARES', titleX, titleMid + 10);
    }
  } else if (titleRoom >= 50) {
    ctx.font = fontSpec(13, '700');
    fillStickerText(ctx, '动物方格', titleX, titleMid, { gap: 0.5, strokeWidth: 3, fill: '#6B3F24' });
  }

  if (!hideHints) this.drawCornerHintsChip(wallet, 'hints_chip');
};

Render.prototype.drawBoard = function (level, placed, drag, melted) {
  var ctx = this.ctx;
  var selfBoard = this;
  var bl = this.boardLayout;
  var cs = bl.cell;
  var tileGap = cs >= 44 ? 1.6 : 1.1;
  var tileR = Math.max(4, Math.min(8, cs * 0.16));
  // 覆盖矩形内缩与圆角严格对齐底层小格子，确保四角严丝合缝盖住底格不露白角
  var inset = tileGap;
  var th = this.theme || null; // scene theme (main line only); null = default warm look
  var cellA = th ? th.cellA : '#FFFBF6';
  var cellB = th ? th.cellB : '#F6F8EA';
  var lineCol = th ? th.line : '#ECD9B8';
  var frameHex = th ? th.frame : '#FFB07A';
  var motif = th && th.motif ? th.motif : 'grass';

  // 2.5D biscuit tray frame — soft halo + 6px bottom lip + warm tray + recessed inner bed
  paintSoftGlow(ctx, function (rx, ry, rw, rh, rr) {
    selfBoard.roundRect(rx, ry, rw, rh, rr);
  }, bl.x - 8, bl.y - 6, bl.w + 16, bl.h + 18, 19, frameHex, 0.65, 0.1);
  // 3D bottom lip
  this.fillRound(bl.x - 10, bl.y - 4, bl.w + 20, bl.h + 20, 19, hexRgba(frameHex, 0.72), hexRgba(frameHex, 0.48), 1);
  // Top tray body
  this.fillRound(bl.x - 10, bl.y - 10, bl.w + 20, bl.h + 20, 18, '#FFFBF7', hexRgba(frameHex, 0.68), 1.6);
  // Recessed inner tray bed (gives micro-gaps between tiles a soft warm floor)
  this.fillRound(bl.x - 3, bl.y - 3, bl.w + 6, bl.h + 6, 13, hexRgba(lineCol, 0.36), hexRgba(frameHex, 0.34), 1);

  // cells — rounded mini-tiles with soft micro-gaps, clipped at outer board corners
  ctx.save();
  this.roundRect(bl.x - 1, bl.y - 1, bl.w + 2, bl.h + 2, 11);
  if (ctx.clip) ctx.clip();
  var r, c;
  for (r = 0; r < level.rows; r++) {
    for (c = 0; c < level.cols; c++) {
      var x = bl.x + c * cs;
      var y = bl.y + r * cs;
      var tx0 = x + tileGap;
      var ty0 = y + tileGap;
      var tw0 = Math.max(2, cs - tileGap * 2);
      var th0 = Math.max(2, cs - tileGap * 2);
      var tileFill = (r + c) % 2 === 0 ? cellA : cellB;
      this.fillRound(tx0, ty0, tw0, th0, tileR, tileFill, hexRgba(lineCol, 0.55), 0.9);
      // Subtle top gloss on each empty tile
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      this.fillRound(tx0 + 2, ty0 + 1.2, Math.max(1, tw0 - 4), Math.max(1.5, th0 * 0.14), tileR * 0.6, 'rgba(255,255,255,0.45)');
      if (level.blocked && logic.isBlockedCell(level, r, c)) {
        if (level.rule === 'shape') this._drawShapeCutCell(x, y, cs);
        else this._drawStoneCell(x, y, cs);
        continue;
      }
      var meltedVal = melted && melted[r + ',' + c];
      var frozen = logic.isFrozenCell(level, r, c, melted || {});
      if (frozen) {
        this._drawIceCell(x, y, cs, true, 0);
      } else if (logic.isIceCell(level, r, c)) {
        this._drawIceCell(x, y, cs, false, 0);
        var meltAge = (typeof meltedVal === 'number' && meltedVal > 1000) ? (Date.now() - meltedVal) : 9999;
        if (meltAge >= 0 && meltAge < 220) {
          this._drawIceCell(x, y, cs, true, meltAge / 220);
        }
      }
      if (logic.isLockCell(level, r, c)) this._drawLockCell(x, y, cs, logic.isLockUnlocked(level, r, c, placed));
      var v = level.clues[r][c];
      var dir = logic.dirAt(level, r, c);
      if (v != null) {
        var isMys = level.rule === 'mystery' && logic.isMysteryCell(level, r, c);
        if (isMys) {
          var bm = Math.max(4, cs * 0.16);
          this.fillRound(x + bm, y + bm, cs - bm * 2, cs - bm * 2, (cs - bm * 2) * 0.35, COLORS.purpleSoft, hexRgba(COLORS.purpleDeep, 0.45), 1.4);
          ctx.fillStyle = COLORS.purpleDeep;
          ctx.font = fontSpec(cs * 0.44, '700');
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', x + cs / 2, y + cs / 2 + 1);
        } else {
          // Soft white sticker pad behind clue number (keeps clarity even on snow white tiles)
          var cyClue = dir ? (y + cs * 0.43) : (y + cs / 2);
          var padR = Math.max(9, cs * (dir ? 0.28 : 0.33));
          ctx.save();
          ctx.beginPath();
          ctx.arc(x + cs / 2, cyClue + 1.2, padR, 0, Math.PI * 2);
          ctx.fillStyle = hexRgba(lineCol, 0.45);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(x + cs / 2, cyClue, padR, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = hexRgba(lineCol, 0.72);
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = COLORS.inkBoard;
          ctx.font = fontSpec(cs * (dir ? 0.38 : 0.42), '700');
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(v), x + cs / 2, cyClue + 1);
        }
      }
      if (dir) this._drawDirArrow(x, y, cs, dir, v != null);
    }
  }
  ctx.restore();

  // Subtle corner frame accents matching the active chapter theme
  this._drawBoardFrameAccents(bl, frameHex, motif);

  if (level.rule === 'poly') {
    this.drawPolyLayer(level, placed, drag, this.polyHint);
  } else {
  // placed rects — calm pastel; soft glow→border settle on release (~240ms)
  var now = Date.now();
  var SETTLE_MS = 240;
  for (var i = 0; i < placed.length; i++) {
    var rect = placed[i];
    var rx = bl.x + rect.c * cs + inset;
    var ry = bl.y + rect.r * cs + inset;
    var rw = rect.w * cs - inset * 2;
    var rh = rect.h * cs - inset * 2;
    var born = rect.bornAt || 0;
    var age = born ? (now - born) : 9999;
    var past = logic.PASTELS[rect.colorIndex % logic.PASTELS.length];
    var settleU = age >= SETTLE_MS ? 1 : fuseEase(age / SETTLE_MS);
    var dragGlow = '#2EC4B6';
    // Drag glow / soft cover fades out
    if (settleU < 0.999) {
      paintSoftGlow(ctx, function (ax, ay, aw, ah, ar) {
        selfBoard.roundRect(ax, ay, aw, ah, ar);
      }, rx, ry, rw, rh, tileR + 2, dragGlow, (1 - settleU) * 1.1, 0.3 * (1 - settleU));
      ctx.save();
      ctx.globalAlpha = 0.28 * (1 - settleU);
      selfBoard.roundRect(rx, ry, rw, rh, tileR);
      ctx.fillStyle = dragFill(true, 0.5);
      ctx.fill();
      ctx.restore();
    }
    // Pastel body + border fade in (stroke from soft teal → purple)
    paintSoftGlow(ctx, function (ax, ay, aw, ah, ar) {
      selfBoard.roundRect(ax, ay, aw, ah, ar);
    }, rx, ry, rw, rh, tileR, past, 0.35 + 0.2 * settleU, 0.12);
    var strokeA = 0.34 * (1 - settleU) + 0.22 * settleU;
    var strokeCol = settleU >= 1
      ? hexRgba('#9B7BFF', 0.22)
      : hexRgba(settleU < 0.55 ? '#2EC4B6' : '#9B7BFF', strokeA);
    var strokeW = 2.2 - 0.95 * settleU;
    if (rect.locked) {
      strokeCol = hexRgba(COLORS.purpleDeep, 0.55);
      strokeW = 2.4;
      this.fillRound(rx, ry, rw, rh, tileR, past, strokeCol, strokeW);
      // small lock badge top-right
      ctx.save();
      ctx.fillStyle = hexRgba(COLORS.purpleDeep, 0.85);
      var lx = rx + rw - Math.max(10, cs * 0.28);
      var ly = ry + Math.max(4, cs * 0.08);
      var ls = Math.max(9, cs * 0.22);
      this.fillRound(lx, ly, ls, ls * 0.85, 3, COLORS.purpleSoft, hexRgba(COLORS.purpleDeep, 0.5), 1);
      ctx.strokeStyle = COLORS.purpleDeep;
      ctx.lineWidth = Math.max(1.2, cs * 0.04);
      ctx.beginPath();
      ctx.arc(lx + ls / 2, ly + ls * 0.28, ls * 0.22, Math.PI, 0, false);
      ctx.stroke();
      ctx.restore();
    } else {
      this.fillRound(rx, ry, rw, rh, tileR, past, strokeCol, strokeW);
      this.drawSettleRipple(rx, ry, rw, rh, age);
    }
    // 点名任务: a block holding token animals shows those (drawn below), not a random mascot
    if (!tokenInRect(level, rect)) this._drawAnimalInRect(rect, rx, ry, rw, rh, cs);
    // 问号盲盒: show revealed clue count badge once solved into a placed block
    if (level.rule === 'mystery' && logic.rectHasMystery(level, rect)) {
      var mArea = String(logic.rectArea(rect));
      var mbS = Math.max(15, Math.round(cs * 0.34));
      var mbX = rx + rw - mbS - 3, mbY = ry + 3;
      this.fillRound(mbX, mbY, mbS, mbS, mbS / 2, COLORS.purpleSoft, hexRgba(COLORS.purpleDeep, 0.5), 1.2);
      ctx.fillStyle = COLORS.purpleDeep;
      ctx.font = fontSpec(Math.max(10, Math.round(mbS * 0.62)), '700');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mArea, mbX + mbS / 2, mbY + mbS / 2 + 0.5);
    }
  }
  this._drawRollcallTokens(level, cs);

  // flash bad — soft fade rather than hard red slap
  if (this.flashBad && Date.now() < this.flashUntil) {
    var fr = this.flashBad;
    var fLife = Math.max(1, (this.flashUntil - (this.flashBorn || (this.flashUntil - 350))));
    var fAge = Date.now() - (this.flashBorn || (this.flashUntil - 350));
    var fU = Math.max(0, Math.min(1, fAge / fLife));
    // quick fade in, soft fade out
    var fA = fU < 0.25 ? fuseEase(fU / 0.25) : fuseEase(1 - (fU - 0.25) / 0.75);
    var fx = bl.x + fr.c * cs + inset;
    var fy = bl.y + fr.r * cs + inset;
    var fw = fr.w * cs - inset * 2;
    var fh = fr.h * cs - inset * 2;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.65 * fA;
    paintSoftGlow(ctx, function (ax, ay, aw, ah, ar) {
      selfBoard.roundRect(ax, ay, aw, ah, ar);
    }, fx, fy, fw, fh, tileR, '#FF5A5F', 0.7 * fA, 0.2);
    this.fillRound(fx, fy, fw, fh, tileR, 'rgba(209,52,56,' + (0.18 + 0.16 * fA) + ')', hexRgba('#FF5A5F', 0.35 + 0.4 * fA), 1.5 + fA);
    ctx.restore();
  } else {
    this.flashBad = null;
  }

  // drag preview — magnetic snap + elastic squash; next-cell shadow (no fusion blob)
  if (drag) {
    var pr = logic.normalizeRect(drag.startR, drag.startC, drag.endR, drag.endC);
    var chk = logic.validatePlacement(level, pr, placed, { melted: melted, checkLocks: true });
    var isMysteryNeutral = level.rule === 'mystery' && logic.rectHasMystery(level, pr) && (chk.ok || chk.reason === '面积不符');
    var ok = isMysteryNeutral ? true : chk.ok;
    var area = logic.rectArea(pr);
    var tx = bl.x + pr.c * cs + inset;
    var ty = bl.y + pr.r * cs + inset;
    var tw = pr.w * cs - inset * 2;
    var th = pr.h * cs - inset * 2;
    var px = drag.magX != null ? drag.magX : tx;
    var py = drag.magY != null ? drag.magY : ty;
    var pw = drag.magW != null ? drag.magW : tw;
    var ph = drag.magH != null ? drag.magH : th;
    var sx = drag.stretchX != null ? drag.stretchX : 1;
    var sy = drag.stretchY != null ? drag.stretchY : 1;
    var snapPulse = 0;
    if (drag.lastGrowAt && (now - drag.lastGrowAt) < 280) {
      snapPulse = 1 - (now - drag.lastGrowAt) / 280;
    }
    // Soft shadow on the next cell(s) while finger approaches (before expand hysteresis)
    if (drag.pointerX != null && drag.pointerY != null && cs > 0) {
      var fc = (drag.pointerX - bl.x) / cs;
      var fRow = (drag.pointerY - bl.y) / cs;
      var leftC = pr.c;
      var rightC = pr.c + pr.w;
      var topR = pr.r;
      var botR = pr.r + pr.h;
      var EXP_IN = 0.35; // match scenes/level.js DRAG_EXPAND_IN
      var shR = 0, shL = 0, shB = 0, shT = 0;
      if (fc > rightC && fc < rightC + 1) {
        var fInto = fc - rightC;
        if (fInto > 0 && fInto < EXP_IN) shR = fuseEase(fInto / EXP_IN);
      }
      if (fc < leftC && fc > leftC - 1) {
        var fIntoL = leftC - fc;
        if (fIntoL > 0 && fIntoL < EXP_IN) shL = fuseEase(fIntoL / EXP_IN);
      }
      if (fRow > botR && fRow < botR + 1) {
        var fIntoB = fRow - botR;
        if (fIntoB > 0 && fIntoB < EXP_IN) shB = fuseEase(fIntoB / EXP_IN);
      }
      if (fRow < topR && fRow > topR - 1) {
        var fIntoT = topR - fRow;
        if (fIntoT > 0 && fIntoT < EXP_IN) shT = fuseEase(fIntoT / EXP_IN);
      }
      // Provisional expanded rect covering current + approached cells
      if (shR > 0.02 || shL > 0.02 || shB > 0.02 || shT > 0.02) {
        var er = pr.r - (shT > 0.02 ? 1 : 0);
        var ec = pr.c - (shL > 0.02 ? 1 : 0);
        var eh = pr.h + (shT > 0.02 ? 1 : 0) + (shB > 0.02 ? 1 : 0);
        var ew = pr.w + (shL > 0.02 ? 1 : 0) + (shR > 0.02 ? 1 : 0);
        er = Math.max(0, er);
        ec = Math.max(0, ec);
        if (er + eh > level.rows) eh = level.rows - er;
        if (ec + ew > level.cols) ew = level.cols - ec;
        var aShadow = Math.max(shR, shL, shB, shT) * 0.55;
        var sx0 = bl.x + ec * cs + inset;
        var sy0 = bl.y + er * cs + inset;
        var sw0 = ew * cs - inset * 2;
        var sh0 = eh * cs - inset * 2;
        // Validate ghost against placement so color matches (keep mystery unspoiled)
        var ghostRect = { r: er, c: ec, h: eh, w: ew };
        var ghostChk = logic.validatePlacement(level, ghostRect, placed, { melted: melted, checkLocks: true });
        var ghostOk = (level.rule === 'mystery' && logic.rectHasMystery(level, ghostRect) && (ghostChk.ok || ghostChk.reason === '面积不符'))
          ? true : ghostChk.ok;
        this.drawNextCellShadow(sx0, sy0, sw0, sh0, ghostOk, aShadow);
      }
    }
    this.drawMagneticOverlay(px, py, pw, ph, ok, sx, sy, snapPulse);
    ctx.fillStyle = isMysteryNeutral ? COLORS.purpleDeep : (ok ? COLORS.tealDeep : COLORS.danger);
    ctx.font = fontSpec(cs * 0.38, '700');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(area), px + pw / 2, py + ph / 2);

    // Floating badge above the dragged box so thumb never hides the count and invalid reasons are clear
    var badgeTxt = null;
    if (isMysteryNeutral) {
      badgeTxt = area + '格 · 松手验证';
    } else if (!ok && chk.reason && !(area === 1 && chk.reason === '无数字')) {
      badgeTxt = area + '格 · ' + chk.reason;
    } else if (ok && (pr.w === 1 || pr.h === 1 || cs < 48)) {
      badgeTxt = area + '格 ✓';
    }
    if (badgeTxt) {
      ctx.save();
      ctx.font = fontSpec(12, '700');
      var bw = Math.min(bl.w - 8, ctx.measureText(badgeTxt).width + 18);
      var bh = 22;
      var bx = Math.max(bl.x + 4, Math.min(bl.x + bl.w - bw - 4, px + pw / 2 - bw / 2));
      var by = (py - bh - 6 >= bl.y - 12) ? (py - bh - 6) : (py + ph + 6);
      this.fillRound(bx, by, bw, bh, bh / 2,
        isMysteryNeutral ? COLORS.purpleSoft : (ok ? '#E6FAF7' : '#FFF1F0'),
        isMysteryNeutral ? hexRgba(COLORS.purpleDeep, 0.45) : (ok ? hexRgba(COLORS.teal, 0.55) : hexRgba(COLORS.danger, 0.5)),
        1.5);
      ctx.fillStyle = isMysteryNeutral ? COLORS.purpleDeep : (ok ? COLORS.tealDeep : COLORS.danger);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeTxt, bx + bw / 2, by + bh / 2 + 0.5);
      ctx.restore();
    }
  }
  }

  this.addHit('board', bl.x, bl.y, bl.w, bl.h);
};

Render.prototype.drawToolbar = function (state, wallet) {
  var ctx = this.ctx, W = this.W;
  var bl = this.boardLayout;
  var y = bl.toolbarY;
  var h = 52;
  var polyMode = !!(state.level && state.level.rule === 'poly');
  var gap = polyMode ? 8 : 10;
  var pad = 16;
  var hintCount = wallet && wallet.hints != null ? wallet.hints : 0;
  var canShareRelay = (typeof wx !== 'undefined' && typeof wx.shareAppMessage === 'function');
  var labels;
  if (polyMode) {
    var polyLast = (state.polyIndex || 0) >= logic.polySampleCount() - 1;
    var polyRightBtn = state.isRelaySpectator
      ? { id: 'relay_exit', label: '回首页', en: false }
      : (state.isRelayMode
        ? { id: 'relay_exit', label: '退出', en: false }
        : (state.solved
          ? { id: 'poly_next', label: polyLast ? '完成' : '下一关', en: false }
          : (canShareRelay
            ? { id: 'relay_share', label: '接力', en: false }
            : { id: 'poly_next', label: polyLast ? '完成' : '下一关', en: true })));
    labels = [
      { id: 'reset', label: '重置', en: state.solved },
      { id: 'poly_rotate', label: '旋转', en: !(state.polyTray && state.polyTray.length) || state.solved },
      { id: 'hint', label: '提示', en: state.solved },
      polyRightBtn
    ];
  } else {
    var rightBtn = state.isRelaySpectator
      ? { id: 'relay_exit', label: '回首页', en: false }
      : (state.isRelayMode
        ? { id: 'relay_exit', label: '退出', en: false }
        : (state.mode === 'daily'
          ? (state.solved ? { id: 'daily_result', label: '战绩', en: false } : (canShareRelay ? { id: 'relay_share', label: '接力', en: false } : { id: 'daily_result', label: '战绩', en: true }))
          : (state.replay
            ? { id: 'levels_back', label: '选关', en: false }
            : (state.solved ? { id: 'next', label: '下一关', en: false } : (canShareRelay ? { id: 'relay_share', label: '接力', en: false } : { id: 'next', label: '下一关', en: true })))));
    labels = [
      { id: 'reset', label: '重置', en: state.solved },
      { id: 'hint', label: '提示', en: state.solved, icon: 'hint' },
      rightBtn
    ];
  }
  var n = labels.length;
  var bw = (W - pad * 2 - gap * (n - 1)) / n;
  var hasAnyPlaced = !!(state.placed && state.placed.length >= 1);
  for (var i = 0; i < labels.length; i++) {
    var b = labels[i];
    var x = pad + i * (bw + gap);
    // 撤销/重置/提示：统一暖橙次要；下一关/战绩：实心主按钮；接力按钮 0 块时柔和淡态但仍可点击提示
    var style = (b.id === 'next' || b.id === 'poly_next' || b.id === 'daily_result' || (b.id === 'levels_back' && state.solved) || (b.id === 'relay_exit' && state.isRelaySpectator))
      ? (b.en ? 'disabled' : 'primary')
      : (b.en ? 'disabled' : (b.id === 'relay_share' && !hasAnyPlaced ? 'disabled' : 'secondary'));
    var labelPx = polyMode ? (bw < 62 ? 13 : 15) : null;
    this.drawButton(x, y + 12, bw, h, b.label, style, b.en ? null : b.id, labelPx, b.icon);
    if (b.id === 'hint' && !b.en) {
      // 次数角标：和首页提示图标同一套区分方式
      var bs = 18;
      var bx = x + bw - bs - 4;
      var by = y + 8;
      this.fillRound(bx, by, bs, bs, bs / 2, COLORS.orange, '#fff', 1.5);
      ctx.fillStyle = '#fff';
      ctx.font = fontSpec(11, '700');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(hintCount), bx + bs / 2, by + bs / 2 + 0.5);
    }
    if (b.en) this.addHit(b.id + '_disabled', x, y + 12, bw, h);
  }
};

/* ================= 点名任务 (js/core/rollcall.js holds the rules) ================= */

function tokenInRect(level, rect) {
  var rc = level && level.rollcall;
  if (!rc || !rc.tokens) return false;
  for (var i = 0; i < rc.tokens.length; i++) {
    var t = rc.tokens[i];
    if (t.r >= rect.r && t.r < rect.r + rect.h && t.c >= rect.c && t.c < rect.c + rect.w) return true;
  }
  return false;
}

/** Animals sitting on their cells (always on top of the blocks). The 伙伴 gets a sunny ring. */
Render.prototype._drawRollcallTokens = function (level, cs) {
  var rc = level && level.rollcall;
  if (!rc || !rc.tokens || !rc.tokens.length) return;
  var ctx = this.ctx, bl = this.boardLayout;
  var size = Math.max(16, Math.round(cs * 0.72));
  for (var i = 0; i < rc.tokens.length; i++) {
    var t = rc.tokens[i];
    if (!t.name) continue;
    var cx = bl.x + t.c * cs + cs / 2, cy = bl.y + t.r * cs + cs / 2;
    var rad = cs * 0.42;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fill();
    // name-tag ring marks a 点名 animal (伙伴: thicker sunny ring)
    ctx.lineWidth = t.role === 'P' ? Math.max(2.25, cs * 0.07) : Math.max(1.5, cs * 0.045);
    ctx.strokeStyle = t.role === 'P' ? COLORS.sunny : hexRgba(COLORS.orange, 0.75);
    ctx.stroke();
    ctx.restore();
    this._drawAnimalSticker(t.name, cx - size / 2, cy - size / 2, size, false);
  }
};

/**
 * One-line objective in the 40px gap between header and level tag:
 * [点名] task text (○ while playing → teal ✓ when the clear met it, soft grey ring when not).
 * Gives way to the brief scene pill, which uses the same gap.
 */
Render.prototype.drawRollcallLine = function (state) {
  var L = this.boardLayout;
  var rc = state.level && state.level.rollcall;
  if (!L || !rc || !rc.text || state.mode === 'daily') return;
  if (this.scenePill) return;
  var ctx = this.ctx, W = this.W;
  var done = state.solved ? logic.evaluateTask(state.level, state.placed) : null;
  var ph = 26;
  // 直接采用 computeBoardLayout 计算好的副提示行坐标，与上排速通礼盒条完全分层、自适应小棋盘居中
  var py = L.subLineY != null ? L.subLineY : (L.levelTagY - ph - 4);
  var maxW = Math.min(W - 32, 420);
  var chipTxt = '点名';
  ctx.font = fontSpec(TYPE.micro, '700');
  var chipW = Math.ceil(ctx.measureText(chipTxt).width) + 14;
  var discR = 8;
  var padL = 5, padR = 12, gap = 7;
  var textMax = maxW - padL - chipW - gap - discR * 2 - gap - padR;
  var fs = fitFont(ctx, rc.text, TYPE.caption, '700', textMax);
  var tw = Math.min(textMax, ctx.measureText(rc.text).width);
  var pw = padL + chipW + gap + tw + gap + discR * 2 + padR;
  var px = (W - pw) / 2;
  var col = this.theme ? this.theme.frame : COLORS.orange;
  this.fillRound(px, py, pw, ph, ph / 2, 'rgba(255,255,255,0.92)', hexRgba(col, done ? 0.35 : 0.6), 1.25);
  var chH = ph - 10;
  this.fillRound(px + padL, py + 5, chipW, chH, chH / 2, COLORS.sunnySoft, COLORS.sunny, 1.25);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#B07A10';
  ctx.font = fontSpec(TYPE.micro, '700');
  ctx.fillText(chipTxt, px + padL + chipW / 2, py + ph / 2 + 1);
  ctx.textAlign = 'left';
  ctx.fillStyle = done === false ? COLORS.inkFaint : COLORS.orangeDeep;
  ctx.font = fontSpec(fs, '700');
  ctx.fillText(rc.text, px + padL + chipW + gap, py + ph / 2 + 1);
  var dcx = px + pw - padR - discR, dcy = py + ph / 2;
  if (done === true) {
    this.drawCheckDisc(dcx, dcy, discR, COLORS.teal, '#FFFFFF');
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.arc(dcx, dcy, discR - 1, 0, Math.PI * 2);
    ctx.lineWidth = 1.75;
    ctx.strokeStyle = done === false ? hexRgba(COLORS.inkFaint, 0.55) : hexRgba(COLORS.orange, 0.65);
    if (done === false) ctx.setLineDash && ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.restore();
  }
  ctx.textAlign = 'center';
};

/** 点名任务 intro card — shown once, the first time a task level appears. */
Render.prototype.drawRollcallIntro = function () {
  this.drawModalCard('点名任务', ['棋盘上的小动物在等你点名', '照顶部任务把它们框好', '完成任务才能拿第 3 颗星', '没完成也能正常过关'],
    [{ id: 'rollcall_ok', label: '知道了', style: 'orange' }]);
};

Render.prototype.drawPlay = function (state, wallet) {
  this.clearHitZones();
  // Scene theme only for the main line; daily challenge keeps the default look
  this.theme = (state.mode === 'daily' || state.mode === 'poly') ? null : meta.sceneTheme(state.puzzleIndex || 0);
  this.drawBg(this.theme);
  this.computeBoardLayout(state.level, !!state.isRelayMode);
  this.drawHeader(wallet, false, state);
  this.drawLevelTag(state);
  this.polyHint = state.polyHint || null;
  this.drawBoard(state.level, state.placed, state.drag, state.melted);
  if (state.level && state.level.rule === 'poly') this.drawPolyTray(state);
  if (state.level && state.level.rule === 'poly' && this.drawPolyInteractiveGuide) {
    this.drawPolyInteractiveGuide(state);
  }
  this.drawComboPops();
  if (this.drawIceBreaks) this.drawIceBreaks();
  this.drawToolbar(state, wallet);
  this.drawScenePill(state);
  this.drawRollcallLine(state);
  if (state.level && state.level.rule === 'poly' && state.drag && state.drag.kind === 'poly' && this.drawPolyFloating) {
    this.drawPolyFloating(state.level, state.drag);
  }
  this.drawToast();
};

/** Brief, unobtrusive「新场景」pill in the 40px gap between header and level tag. */
Render.prototype.showScenePill = function (text, life) {
  this.scenePill = { text: String(text || ''), born: Date.now(), life: Math.max(5000, life || 5000) };
};

Render.prototype.drawScenePill = function (state) {
  var sp = this.scenePill;
  var L = this.boardLayout;
  if (!sp || !L) return;
  // YouTube Playables: never stack temporary world pill on Daily/Poly or fresh opening guide
  if (host.isYouTube() && state && (state.mode === 'daily' || state.mode === 'poly' || !state.placed || state.placed.length === 0)) {
    return;
  }
  var age = Date.now() - sp.born;
  if (age > sp.life) { this.scenePill = null; return; }
  var a = age < 260 ? age / 260 : (age > sp.life - 420 ? (sp.life - age) / 420 : 1);
  a = Math.max(0, Math.min(1, a));
  var ctx = this.ctx, W = this.W;
  var ph = 26;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = fontSpec(TYPE.caption, '700');
  var tw = ctx.measureText(sp.text).width;
  var pw = tw + 30;
  var px = (W - pw) / 2;
  // 避免与顶部的关卡/每日挑战胶囊重叠：若 subLineY 落在 levelTagY 附近则顺移到其下方
  var basePy = L.subLineY != null ? L.subLineY : (L.headerTop + L.headerH + 34);
  if (L.levelTagY != null && Math.abs(basePy - L.levelTagY) < 28) {
    basePy = L.levelTagY + 32;
  }
  var py = basePy + (1 - a) * 4;
  var col = this.theme ? this.theme.frame : COLORS.orange;
  this.fillRound(px, py, pw, ph, ph / 2, 'rgba(255,255,255,0.92)', hexRgba(col, 0.7), 1.5);
  ctx.fillStyle = COLORS.orangeDeep;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sp.text, W / 2, py + ph / 2 + 1);
  ctx.restore();
};

Render.prototype.drawLevelTag = function (state) {
  var ctx = this.ctx, W = this.W;
  var L = this.boardLayout;
  if (!L || !state.level) return;
  var daily = state.mode === 'daily';
  // YouTube Playables Scheme 1: level/mode info is merged into drawHeader; only show compact variant/timer/hearts chip when active
  if (host.isYouTube()) {
    if (daily || !state.level.rule || state.level.rule === 'poly' || !logic.VARIANT_INFO[state.level.rule]) return;
    var ytRuleTxt = logic.VARIANT_INFO[state.level.rule].tag;
    var ytUrgent = false;
    if (state.level.rule === 'timed' && state.timer) {
      if (state.timer.relaxed) ytRuleTxt = '不限时';
      else {
        var ytLeft = Math.max(0, state.timer.leftMs || 0);
        ytRuleTxt = '限时 ' + logic.formatDuration(Math.ceil(ytLeft / 1000) * 1000);
        ytUrgent = ytLeft <= 10000;
      }
    } else if (state.level.rule === 'limit') {
      if (state.stats && state.stats.relaxed) ytRuleTxt = '自由模式';
      else {
        var ytLim = state.level.mistakeLimit || logic.mistakeLimitFor();
        var ytMLeft = Math.max(0, ytLim - (state.stats ? (state.stats.mistakes | 0) : 0));
        ytRuleTxt = '红心 ' + ytMLeft + '/' + ytLim;
        ytUrgent = ytMLeft <= 1;
      }
    }
    ctx.font = fontSpec(TYPE.micro, '700');
    var ytW = Math.max(66, ctx.measureText(ytRuleTxt).width + 24);
    var ytH = 24;
    var ytX = (W - ytW) / 2;
    var ytY = L.subLineY != null ? L.subLineY : (L.headerTop + L.headerH + 8);
    var ytPulse = ytUrgent ? (0.5 + 0.5 * Math.sin(Date.now() / 160)) : 0;
    this.fillRound(ytX, ytY, ytW, ytH, ytH / 2,
      ytUrgent ? hexRgba(COLORS.danger, 0.16 + 0.12 * ytPulse) : COLORS.sunnySoft,
      ytUrgent ? hexRgba(COLORS.danger, 0.7) : COLORS.sunny, 1.5);
    ctx.fillStyle = ytUrgent ? COLORS.danger : '#B07A10';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ytRuleTxt, W / 2, ytY + ytH / 2 + 0.5);
    return;
  }
  var label = daily ? ('每日挑战 · ' + logic.dailyLabel(state.dailyKey))
    : (state.mode === 'poly'
      ? ('拼块 ' + ((state.polyIndex || 0) + 1) + '/' + logic.polySampleCount())
      : ('第 ' + ((state.puzzleIndex || 0) + 1) + ' 关'));
  var size = daily ? logic.formatDuration(state.dailyClockMs || 0) : (state.level.cols + '×' + state.level.rows);
  if (state.mode === 'poly' && state.level.diff) size += ' · ' + state.level.diff;
  var sc = L.levelTagScale != null ? L.levelTagScale : 1;
  // Slightly larger than before at scale 1; shrink with board height pressure
  var fontMain = Math.round(16 * sc);
  var fontSub = Math.round(13 * sc);
  var padX = Math.round(15 * sc);
  var gap = Math.round(8 * sc);
  var clockW = daily ? Math.round(15 * sc) : 0;
  var ph = L.levelTagH != null ? Math.max(22, Math.min(36, L.levelTagH - 2)) : Math.round(30 * sc);
  ctx.font = fontSpec(fontMain, '700');
  var tw1 = ctx.measureText(label).width;
  ctx.font = fontSpec(fontSub, '700');
  // timer: reserve width for "00:00" so the pill doesn't jitter each second
  var tw2 = daily ? Math.max(ctx.measureText(size).width, ctx.measureText('00:00').width) : ctx.measureText(size).width;
  // daily: little flame + current streak (only when a streak is alive)
  var streakN = daily ? (state.dailyStreak | 0) : 0;
  var flameW = 0, stTxt = '';
  if (streakN > 0) {
    stTxt = String(streakN);
    flameW = gap + Math.round(14 * sc) + 2 + ctx.measureText(stTxt).width;
  }
  // 特别关: small rule chip (限时 shows countdown; 精准 shows remaining hearts)
  var ruleTxt = '', ruleW = 0, ruleUrgent = false;
  if (!daily && state.level.rule && logic.VARIANT_INFO[state.level.rule]) {
    ruleTxt = logic.VARIANT_INFO[state.level.rule].tag;
    if (state.level.rule === 'timed' && state.timer) {
      if (state.timer.relaxed) ruleTxt = '不限时';
      else {
        var left = Math.max(0, state.timer.leftMs || 0);
        ruleTxt = '限时 ' + logic.formatDuration(Math.ceil(left / 1000) * 1000);
        ruleUrgent = left <= 10000;
      }
    } else if (state.level.rule === 'limit') {
      if (state.stats && state.stats.relaxed) ruleTxt = '自由模式';
      else {
        var mLim = state.level.mistakeLimit || logic.mistakeLimitFor();
        var mLeft = Math.max(0, mLim - (state.stats ? (state.stats.mistakes | 0) : 0));
        ruleTxt = '红心 ' + mLeft + '/' + mLim;
        ruleUrgent = mLeft <= 1;
      }
    }
    ctx.font = fontSpec(Math.round(TYPE.micro * sc), '700');
    var minTagW = state.level.rule === 'timed'
      ? ctx.measureText('限时 00:00').width
      : (state.level.rule === 'limit' ? ctx.measureText('红心 3/3').width : 0);
    ruleW = gap + Math.max(ctx.measureText(ruleTxt).width, minTagW) + Math.round(16 * sc);
    ctx.font = fontSpec(fontSub, '700');
  }
  var pw = tw1 + gap + clockW + tw2 + flameW + ruleW + padX * 2;
  var px = (W - pw) / 2;
  // Fixed under header (see computeBoardLayout gapHead=40); do not re-anchor to board
  var py = L.levelTagY;
  this.fillRound(px, py, pw, ph, ph / 2, COLORS.orangeSoft, hexRgba(COLORS.orange, 0.35), 1.25);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.orangeDeep;
  ctx.font = fontSpec(fontMain, '700');
  ctx.fillText(label, px + padX, py + ph / 2 + 1);
  var sx = px + padX + tw1 + gap;
  if (daily) {
    // tiny stopwatch glyph (scales with capsule)
    var cr = Math.max(4, 5.5 * sc);
    var ccx = sx + cr, ccy = py + ph / 2 + 1;
    ctx.save();
    ctx.strokeStyle = hexRgba(COLORS.orangeDeep, 0.6);
    ctx.lineWidth = Math.max(1.25, 1.5 * sc);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(ccx, ccy, cr, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ccx, ccy); ctx.lineTo(ccx, ccy - cr * 0.6); ctx.moveTo(ccx, ccy); ctx.lineTo(ccx + cr * 0.44, ccy + cr * 0.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ccx - cr * 0.3, ccy - cr * 1.45); ctx.lineTo(ccx + cr * 0.3, ccy - cr * 1.45); ctx.stroke();
    ctx.restore();
    sx += clockW;
  }
  ctx.fillStyle = hexRgba(COLORS.orangeDeep, 0.6);
  ctx.font = fontSpec(fontSub, '700');
  ctx.fillText(size, sx, py + ph / 2 + 1);
  if (streakN > 0) {
    var fx = sx + tw2 + gap;
    var fs = Math.round(14 * sc);
    this.drawFlameIcon(fx + fs / 2, py + ph / 2, fs, true);
    ctx.fillStyle = COLORS.orangeDeep;
    ctx.fillText(stTxt, fx + fs + 2, py + ph / 2 + 1);
  }
  if (ruleW) {
    var rcw = ruleW - gap, rch = Math.max(16, ph - 10);
    var rcx = px + pw - padX - rcw + Math.round(6 * sc), rcy = py + (ph - rch) / 2;
    var pulse = ruleUrgent ? (0.5 + 0.5 * Math.sin(Date.now() / 160)) : 0;
    this.fillRound(rcx, rcy, rcw, rch, rch / 2, ruleUrgent ? hexRgba(COLORS.danger, 0.16 + 0.12 * pulse) : COLORS.sunnySoft,
      ruleUrgent ? hexRgba(COLORS.danger, 0.7) : COLORS.sunny, 1.5);
    ctx.fillStyle = ruleUrgent ? COLORS.danger : '#B07A10';
    ctx.font = fontSpec(Math.round(TYPE.micro * sc), '700');
    ctx.textAlign = 'center';
    ctx.fillText(ruleTxt, rcx + rcw / 2, py + ph / 2 + 1);
  }
  ctx.textAlign = 'center';
};

/** Recessed meadow cutout tile for 异形棋盘 (cannot be covered). */
Render.prototype._drawShapeCutCell = function (x, y, cs) {
  var ctx = this.ctx;
  var m = Math.max(2, cs * 0.09);
  ctx.save();
  this.fillRound(x + m, y + m, cs - m * 2, cs - m * 2, (cs - m * 2) * 0.28, 'rgba(220, 200, 178, 0.38)', 'rgba(195, 168, 140, 0.45)', 1.2);
  ctx.strokeStyle = 'rgba(195, 168, 140, 0.42)';
  ctx.lineWidth = Math.max(1.2, cs * 0.04);
  ctx.lineCap = 'round';
  var d = cs * 0.18;
  ctx.beginPath();
  ctx.moveTo(x + cs / 2 - d, y + cs / 2 - d);
  ctx.lineTo(x + cs / 2 + d, y + cs / 2 + d);
  ctx.moveTo(x + cs / 2 + d, y + cs / 2 - d);
  ctx.lineTo(x + cs / 2 - d, y + cs / 2 + d);
  ctx.stroke();
  ctx.restore();
};

/** Lock cell: amber cage/padlock until an adjacent block is placed, soft green halo once open. */
Render.prototype._drawLockCell = function (x, y, cs, unlocked) {
  var ctx = this.ctx;
  var m = Math.max(2, cs * 0.08);
  ctx.save();
  if (!unlocked) {
    this.fillRound(x + m, y + m, cs - m * 2, cs - m * 2, (cs - m * 2) * 0.28, 'rgba(255, 224, 158, 0.58)', 'rgba(218, 145, 36, 0.65)', 1.5);
    var lw = Math.max(10, cs * 0.3);
    var lh = lw * 0.78;
    var lx = x + (cs - lw) / 2;
    var ly = y + cs * 0.46;
    ctx.strokeStyle = '#B87212';
    ctx.lineWidth = Math.max(1.5, cs * 0.06);
    ctx.beginPath();
    ctx.arc(x + cs / 2, ly, lw * 0.3, Math.PI, 0, false);
    ctx.stroke();
    this.fillRound(lx, ly, lw, lh, 3, '#F4A62A', '#B87212', 1.2);
    ctx.fillStyle = '#FFF7E6';
    ctx.beginPath(); ctx.arc(x + cs / 2, ly + lh * 0.46, Math.max(1.5, lw * 0.13), 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.globalAlpha = 0.32;
    this.fillRound(x + m, y + m, cs - m * 2, cs - m * 2, (cs - m * 2) * 0.28, 'rgba(170, 232, 210, 0.5)', 'rgba(46, 196, 182, 0.45)', 1);
  }
  ctx.restore();
};

/** Grey pebble tile for 障碍格 (no clue, cannot be covered). */
Render.prototype._drawStoneCell = function (x, y, cs) {
  var ctx = this.ctx;
  var m = Math.max(3, cs * 0.12);
  ctx.save();
  this.fillRound(x + m, y + m, cs - m * 2, cs - m * 2, (cs - m * 2) * 0.36, '#E4D9CF', 'rgba(170,145,125,0.55)', 1.5);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  this.ellipsePath(x + cs * 0.4, y + cs * 0.38, cs * 0.14, cs * 0.08);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,135,115,0.35)';
  ctx.beginPath(); ctx.arc(x + cs * 0.62, y + cs * 0.62, cs * 0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + cs * 0.42, y + cs * 0.66, cs * 0.04, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
};

/** Ice cell: glossy frosted crystal cube when frozen (plus 0..1 shatter-fade transition), soft icy tint after melt. */
Render.prototype._drawIceCell = function (x, y, cs, frozen, breakProg) {
  var ctx = this.ctx;
  var m = Math.max(2.5, cs * 0.08);
  var ix = x + m, iy = y + m, isz = Math.max(4, cs - m * 2);
  var rad = isz * 0.26;
  ctx.save();
  if (frozen) {
    var bp = breakProg || 0;
    if (bp > 0) {
      // Quick crack-jiggle then shrink & fade out over 220ms
      var cx0 = ix + isz / 2, cy0 = iy + isz / 2;
      var jiggle = bp < 0.35 ? Math.sin(bp * 40) * cs * 0.04 * (1 - bp / 0.35) : 0;
      var sc = bp < 0.25 ? (1 + bp * 0.16) : Math.max(0.5, 1.04 - (bp - 0.25) * 0.62);
      ctx.globalAlpha = Math.max(0, 1 - Math.pow(bp, 1.5));
      ctx.translate(cx0 + jiggle, cy0);
      ctx.scale(sc, sc);
      ctx.translate(-cx0, -cy0);
    }
    // Cool 3D ice lip at bottom + translucent frosty crystal body
    this.fillRound(ix, iy + 2, isz, isz, rad, 'rgba(116, 178, 224, 0.42)');
    var iceFill = 'rgba(182, 226, 255, 0.88)';
    if (ctx.createLinearGradient) {
      var grad = ctx.createLinearGradient(ix, iy, ix + isz, iy + isz);
      grad.addColorStop(0, 'rgba(224, 245, 255, 0.94)');
      grad.addColorStop(0.55, 'rgba(174, 222, 252, 0.88)');
      grad.addColorStop(1, 'rgba(136, 198, 244, 0.88)');
      iceFill = grad;
    }
    this.fillRound(ix, iy, isz, isz, rad, iceFill, 'rgba(98, 166, 218, 0.72)', 1.4);

    // Clip inside ice cube for crisp diagonal shine streaks
    ctx.save();
    this.roundRect(ix + 1, iy + 1, Math.max(1, isz - 2), Math.max(1, isz - 2), Math.max(2, rad - 1));
    if (ctx.clip) ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(ix + isz * 0.12, iy + isz * 0.55);
    ctx.lineTo(ix + isz * 0.55, iy + isz * 0.08);
    ctx.lineTo(ix + isz * 0.74, iy + isz * 0.08);
    ctx.lineTo(ix + isz * 0.12, iy + isz * 0.74);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.moveTo(ix + isz * 0.36, iy + isz * 0.88);
    ctx.lineTo(ix + isz * 0.88, iy + isz * 0.32);
    ctx.lineTo(ix + isz * 0.96, iy + isz * 0.42);
    ctx.lineTo(ix + isz * 0.48, iy + isz * 0.96);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Top inner rim highlight + two tiny sparkle stars
    this.fillRound(ix + 3, iy + 2, Math.max(2, isz - 6), Math.max(2, isz * 0.16), rad * 0.5, 'rgba(255,255,255,0.45)');
    var sparks = [
      [ix + isz * 0.28, iy + isz * 0.28, Math.max(2.2, isz * 0.09)],
      [ix + isz * 0.72, iy + isz * 0.68, Math.max(1.8, isz * 0.075)]
    ];
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = Math.max(1.1, cs * 0.035);
    ctx.lineCap = 'round';
    for (var si = 0; si < sparks.length; si++) {
      var sx0 = sparks[si][0], sy0 = sparks[si][1], sr0 = sparks[si][2];
      ctx.beginPath();
      ctx.moveTo(sx0 - sr0, sy0); ctx.lineTo(sx0 + sr0, sy0);
      ctx.moveTo(sx0, sy0 - sr0); ctx.lineTo(sx0, sy0 + sr0);
      ctx.stroke();
    }
    if (bp > 0) {
      // Bright white shatter crack lines flashing across the cube while breaking
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.lineWidth = Math.max(1.5, cs * 0.05);
      ctx.beginPath();
      ctx.moveTo(ix + isz * 0.22, iy + isz * 0.24);
      ctx.lineTo(ix + isz * 0.48, iy + isz * 0.48);
      ctx.lineTo(ix + isz * 0.8, iy + isz * 0.34);
      ctx.moveTo(ix + isz * 0.48, iy + isz * 0.48);
      ctx.lineTo(ix + isz * 0.36, iy + isz * 0.82);
      ctx.moveTo(ix + isz * 0.48, iy + isz * 0.48);
      ctx.lineTo(ix + isz * 0.72, iy + isz * 0.76);
      ctx.stroke();
    }
  } else {
    ctx.globalAlpha = 0.35;
    this.fillRound(ix, iy, isz, isz, rad, 'rgba(180, 224, 248, 0.48)', 'rgba(120, 180, 220, 0.36)', 1);
  }
  ctx.restore();
};

/** Subtle theme-adaptive accents tucked onto the outer board frame corners (never occlude tiles). */
Render.prototype._drawBoardFrameAccents = function (bl, frameHex, motif) {
  var ctx = this.ctx;
  ctx.save();

  // Bottom-left embossed little paw print on the tray border
  var px = bl.x + 12, py = bl.y + bl.h + 1;
  ctx.fillStyle = hexRgba(frameHex, 0.42);
  ctx.beginPath();
  ctx.ellipse ? ctx.ellipse(px, py + 1.5, 4.2, 3.2, 0, 0, Math.PI * 2) : ctx.arc(px, py + 1.5, 3.8, 0, Math.PI * 2);
  ctx.fill();
  var toes = [[-4.2, -3], [0, -4.4], [4.2, -3]];
  for (var ti = 0; ti < toes.length; ti++) {
    ctx.beginPath();
    ctx.arc(px + toes[ti][0], py + toes[ti][1], 1.65, 0, Math.PI * 2);
    ctx.fill();
  }

  // Top-right corner motif accent matching the active chapter
  var ax = bl.x + bl.w - 10, ay = bl.y - 10;
  if (motif === 'bubbles') {
    var bubs = [[ax - 12, ay - 2, 5], [ax - 2, ay - 7, 3.4], [ax + 4, ay + 2, 4.2]];
    for (var bi = 0; bi < bubs.length; bi++) {
      ctx.fillStyle = hexRgba(frameHex, 0.48);
      ctx.strokeStyle = hexRgba(frameHex, 0.78);
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(bubs[bi][0], bubs[bi][1], bubs[bi][2], 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(bubs[bi][0] - bubs[bi][2] * 0.32, bubs[bi][1] - bubs[bi][2] * 0.32, bubs[bi][2] * 0.28, 0, Math.PI * 2); ctx.fill();
    }
  } else if (motif === 'snow') {
    var flakes = [[ax - 6, ay - 3, 6.2], [ax + 4, ay + 4, 4.2]];
    ctx.strokeStyle = hexRgba(frameHex, 0.85);
    ctx.lineCap = 'round';
    for (var fi = 0; fi < flakes.length; fi++) {
      var fx0 = flakes[fi][0], fy0 = flakes[fi][1], fr0 = flakes[fi][2];
      ctx.lineWidth = 1.5;
      for (var k = 0; k < 3; k++) {
        var ang = k * Math.PI / 3;
        ctx.beginPath();
        ctx.moveTo(fx0 - Math.cos(ang) * fr0, fy0 - Math.sin(ang) * fr0);
        ctx.lineTo(fx0 + Math.cos(ang) * fr0, fy0 + Math.sin(ang) * fr0);
        ctx.stroke();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(fx0, fy0, 1.5, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Leaves (forest / grass / garden / default) + tiny blossom
    var leafCol = motif === 'flowers' ? '#88C988' : (motif === 'leaves' ? frameHex : '#7ED49E');
    ctx.fillStyle = leafCol;
    ctx.save(); ctx.translate(ax - 12, ay - 3); ctx.rotate(-0.45);
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(5, 0, 0, 6); ctx.quadraticCurveTo(-5, 0, 0, -6); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(ax - 4, ay - 5); ctx.rotate(0.4);
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.quadraticCurveTo(4.2, 0, 0, 5); ctx.quadraticCurveTo(-4.2, 0, 0, -5); ctx.fill();
    ctx.restore();

    // Little daisy / blossom at corner
    var petalCol = motif === 'flowers' ? '#FFB2C8' : '#FFFFFF';
    var centerCol = motif === 'flowers' ? '#FFD166' : '#FFC857';
    var bx0 = ax + 3, by0 = ay + 1;
    ctx.fillStyle = petalCol;
    for (var pi = 0; pi < 5; pi++) {
      var pa = pi * Math.PI * 2 / 5;
      ctx.beginPath();
      ctx.arc(bx0 + Math.cos(pa) * 3.6, by0 + Math.sin(pa) * 3.6, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = hexRgba(frameHex, 0.55);
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(bx0, by0, 5.4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = centerCol;
    ctx.beginPath(); ctx.arc(bx0, by0, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
};

/** Direction arrow on a 方向格 (h = horizontal, v = vertical). */
Render.prototype._drawDirArrow = function (x, y, cs, dir, hasClue) {
  var ctx = this.ctx;
  var cx = x + cs / 2, cy = y + (hasClue ? cs * 0.78 : cs / 2);
  var s = cs * (hasClue ? 0.22 : 0.32);
  ctx.save();
  ctx.strokeStyle = COLORS.tealDeep;
  ctx.fillStyle = hexRgba(COLORS.teal, 0.9);
  ctx.lineWidth = Math.max(1.6, cs * 0.07);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (dir === 'h') {
    ctx.moveTo(cx - s, cy);
    ctx.lineTo(cx + s * 0.35, cy);
    ctx.moveTo(cx + s * 0.05, cy - s * 0.45);
    ctx.lineTo(cx + s, cy);
    ctx.lineTo(cx + s * 0.05, cy + s * 0.45);
  } else {
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx, cy + s * 0.35);
    ctx.moveTo(cx - s * 0.45, cy + s * 0.05);
    ctx.lineTo(cx, cy + s);
    ctx.lineTo(cx + s * 0.45, cy + s * 0.05);
  }
  ctx.stroke();
  ctx.restore();
};

/** 特别关 intro card (first time each rule shows up). */
Render.prototype.drawVariantIntro = function (rule) {
  var info = logic.VARIANT_INFO[rule];
  if (!info) return;
  this.drawModalCard(info.title, info.body, [{ id: 'variant_ok', label: '开始挑战', style: 'orange' }]);
};

/** 限时关 soft fail — never punishing, never an ad. */
Render.prototype.drawTimeUpSheet = function () {
  this.drawModalCard('时间到啦', ['别着急，差一点点就好', '不限时完成最高可得 2 星'], [
    { id: 'timeup_retry', label: '再试一次', style: 'orange' },
    { id: 'timeup_relax', label: '不限时继续', style: 'secondary' }
  ]);
};

/** 精准挑战 soft fail when 3 hearts are spent. */
Render.prototype.drawLimitUpSheet = function () {
  this.drawModalCard('红心用完啦', ['精准挑战的 3 次容错已用完', '重来可冲刺三星，或切到自由模式继续'], [
    { id: 'limitup_retry', label: '再试一次', style: 'orange' },
    { id: 'limitup_relax', label: '自由模式继续', style: 'secondary' }
  ]);
};

Render.prototype.drawHintSheet = function (mode, wallet, rewardUi) {
  var hints = wallet ? (wallet.hints || 0) : 0;
  var ru = rewardUi || { hidden: true };
  var title = mode === 'info' ? ('今日提示 ' + hints) : '提示用完了';
  var body = [];
  if (mode === 'info') {
    body.push('每日免费 ' + logic.HINT_DAILY_FREE + ' 次，每过 ' + logic.HINT_CLEAR_EVERY + ' 关 +' + logic.HINT_CLEAR_REWARD);
    body.push('最多可存 ' + logic.HINT_CAP + ' 次');
  } else {
    body.push('棋盘不会被锁定，可以继续自己解');
    body.push('每过 ' + logic.HINT_CLEAR_EVERY + ' 关也会送 ' + logic.HINT_CLEAR_REWARD + ' 次提示');
  }
  if (!ru.hidden && ru.note) body.push(ru.note);
  var buttons = [];
  if (!ru.hidden) {
    buttons.push({ id: ru.enabled ? (ru.id || 'hint_watch') : null, label: ru.label, style: ru.enabled ? 'orange' : 'disabled', icon: ru.enabled ? (ru.icon || null) : null });
  }
  buttons.push({ id: 'hint_later', label: mode === 'info' ? '知道了' : '自己再试试', style: 'secondary' });
  this.drawModalCard(title, body, buttons);
};

Render.prototype.drawNudgeSheet = function () {
  this.drawModalCard('卡住了？', ['连续几次没放对，要用一次提示吗？'], [
    { id: 'nudge_hint', label: '使用提示', style: 'orange' },
    { id: 'nudge_dismiss', label: '再试试', style: 'secondary' }
  ]);
};

