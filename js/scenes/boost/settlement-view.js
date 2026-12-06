/**
 * Boost 关卡结算视图组件 (Settlement View Integration)
 * 职责：
 * 1. 经典模式结算弹窗底部图鉴加速与百宝箱入口 (drawWinBoostInside, drawWinBoostCard)
 * 2. 异形模式（Polyomino）结算弹窗专属双倍与开箱入口 (drawPolyWinBoostIntegration)
 * 3. 高精度百宝箱礼盒矢量图标 (drawChestButtonIcon, drawOpenedGiftIcon)
 * 4. 通用圆角与阴影绘制工具
 */

var theme = require('../../ui/theme.js');
var COLORS = theme.COLORS;
var fontSpec = theme.fontSpec;

var core = require('./core.js');
var getNextAnimalProgress = core.getNextAnimalProgress;
var isChestClaimedForClear = core.isChestClaimedForClear;
var isPolyChestClaimed = core.isPolyChestClaimed;

function fillRoundRect(ctx, x, y, w, h, r, fillColor, strokeColor, lineWidth) {
  ctx.save();
  ctx.beginPath();
  var rad = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
  if (fillColor) {
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth || 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 绘制高质感、风格一致的“百宝箱”矢量图标（支持未开启与已开启两种状态）
 */
function drawChestButtonIcon(ctx, cx, cy, size, isOpened) {
  ctx.save();
  ctx.translate(cx, cy);

  var w = size * 0.92;
  var h = size * 0.62;
  var bx = -w / 2;
  var by = -h / 2 + size * 0.16;

  // 1. 礼盒内部空间（仅已开启时透出内部金灿灿的宝藏光泽）
  if (isOpened) {
    ctx.fillStyle = '#FFE082';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(bx + 1, by - 2, w - 2, 6, 2) : ctx.rect(bx + 1, by - 2, w - 2, 6);
    ctx.fill();

    ctx.fillStyle = '#FFF9C4';
    ctx.beginPath();
    ctx.arc(0, by - 3, 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFD54F';
    ctx.beginPath();
    ctx.arc(w * 0.28, by - size * 0.22, 1.6, 0, Math.PI * 2);
    ctx.arc(-w * 0.25, by - size * 0.18, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. 礼盒主体盒身
  var bodyGrad = ctx.createLinearGradient(0, by, 0, by + h);
  bodyGrad.addColorStop(0, '#FF8A65');
  bodyGrad.addColorStop(1, '#E64A19');
  ctx.fillStyle = bodyGrad;

  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(bx, by, w, h, 2.5);
  } else {
    ctx.rect(bx, by, w, h);
  }
  ctx.fill();

  // 盒身纵向居中缎带
  var ribW = w * 0.24;
  ctx.fillStyle = '#FFD54F';
  ctx.fillRect(-ribW / 2, by, ribW, h);

  // 3. 盒盖与缎带蝴蝶结
  if (!isOpened) {
    var lidW = w * 1.12;
    var lidH = size * 0.26;
    var lidX = -lidW / 2;
    var lidY = by - lidH + 1.5;

    ctx.fillStyle = '#FF7043';
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(lidX, lidY, lidW, lidH, 2.5);
    } else {
      ctx.rect(lidX, lidY, lidW, lidH);
    }
    ctx.fill();

    ctx.fillStyle = '#FFD54F';
    ctx.fillRect(-ribW / 2, lidY, ribW, lidH);

    ctx.fillStyle = '#FFCA28';
    ctx.beginPath();
    ctx.arc(-lidW * 0.16, lidY - 1.5, 2.5, 0, Math.PI * 2);
    ctx.arc(lidW * 0.16, lidY - 1.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFE082';
    ctx.beginPath();
    ctx.arc(0, lidY, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-0.48);

    var lidW = w * 1.08;
    var lidH = size * 0.24;
    var lidX = -lidW * 0.15;
    var lidY = -lidH;

    ctx.fillStyle = '#FF7043';
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(lidX, lidY, lidW, lidH, 2.5);
    } else {
      ctx.rect(lidX, lidY, lidW, lidH);
    }
    ctx.fill();

    ctx.fillStyle = '#FFD54F';
    ctx.fillRect(lidX + (lidW - ribW) / 2, lidY, ribW, lidH);

    ctx.fillStyle = '#FFCA28';
    ctx.beginPath();
    ctx.arc(lidX + lidW * 0.35, lidY - 1.5, 2.2, 0, Math.PI * 2);
    ctx.arc(lidX + lidW * 0.65, lidY - 1.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}

function drawOpenedGiftIcon(ctx, cx, cy, size) {
  drawChestButtonIcon(ctx, cx, cy, size, true);
}

/**
 * 经典结算弹窗内嵌式扩展渲染（一体化融入主弹窗最下方）
 */
function drawWinBoostInside(ctx, cardRect, nextBtnBottomY, clearedCount, W, H) {
  var prog = getNextAnimalProgress(clearedCount);
  var cardX = cardRect.x;
  var cardW = cardRect.w;

  var sidePad = 24;
  var contentW = cardW - sidePad * 2;
  var contentX = cardX + sidePad;
  var startY = nextBtnBottomY + 14;

  ctx.save();

  ctx.font = fontSpec(11, 'bold');
  ctx.fillStyle = COLORS.tealDeep || '#028090';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  var headerText = prog.isMax ? '🏆 16 位小动物伙伴已全部结识！' : '🐾 下一位神秘伙伴 (' + prog.current + '/' + prog.total + ')';
  ctx.fillText(headerText, contentX, startY + 6);

  var barX = contentX;
  var barY = startY + 18;
  var barW = contentW;
  var barH = 6;
  fillRoundRect(ctx, barX, barY, barW, barH, 3, 'rgba(46, 196, 182, 0.18)', null, 0);

  var fillW = Math.max(6, barW * (prog.current / prog.total));
  fillRoundRect(ctx, barX, barY, fillW, barH, 3, COLORS.teal || '#2EC4B6', null, 0);

  var btnW = (barW - 8) / 2;
  var btnH = 30;
  var btnY = startY + 32;

  // 按钮 A: 看视频伙伴亲密度加速 +2（明确标注看视频，符合微信流量主广告审核规范）
  var btnAX = barX;
  var textA = prog.isMax ? '⭐ 伙伴满满' : '📺 看视频加速+2';
  var bgA = prog.isMax ? 'rgba(46, 196, 182, 0.3)' : '#FF7A45';
  fillRoundRect(ctx, btnAX, btnY, btnW, btnH, 8, bgA, null, 0);

  ctx.font = fontSpec(11, 'bold');
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(textA, btnAX + btnW / 2, btnY + btnH / 2);

  // 按钮 B: 开幸运百宝箱
  var btnBX = barX + btnW + 8;
  var isClaimed = isChestClaimedForClear(clearedCount);
  var bgB = isClaimed ? 'rgba(131, 96, 232, 0.28)' : '#8360E8';

  fillRoundRect(ctx, btnBX, btnY, btnW, btnH, 8, bgB, null, 0);

  var btnBText = isClaimed ? '已开启' : '看视频开宝箱';
  ctx.font = fontSpec(11, 'bold');
  var twB = ctx.measureText ? ctx.measureText(btnBText).width : 42;
  var iconSizeB = 14;
  var gapB = 5;
  var totalWB = iconSizeB + gapB + twB;
  var startXB = btnBX + (btnW - totalWB) / 2;

  drawChestButtonIcon(ctx, startXB + iconSizeB / 2, btnY + btnH / 2, iconSizeB, isClaimed);

  ctx.fillStyle = isClaimed ? 'rgba(255, 255, 255, 0.72)' : '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(btnBText, startXB + iconSizeB + gapB, btnY + btnH / 2);

  ctx.restore();

  return {
    boostBtn: { x: btnAX, y: btnY, w: btnW, h: btnH, disabled: prog.isMax },
    gachaBtn: { x: btnBX, y: btnY, w: btnW, h: btnH, disabled: isClaimed }
  };
}

function drawWinBoostCard(Render, ctx, winRect, clearedCount, W, H) {
  return drawWinBoostInside(ctx, winRect, winRect.y + winRect.h - 80, clearedCount, W, H);
}

module.exports = {
  fillRoundRect: fillRoundRect,
  drawChestButtonIcon: drawChestButtonIcon,
  drawOpenedGiftIcon: drawOpenedGiftIcon,
  drawWinBoostInside: drawWinBoostInside,
  drawWinBoostCard: drawWinBoostCard
};
