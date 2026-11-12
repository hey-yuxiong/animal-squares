/**
 * Boost 微信好友排行榜与云同步视图 (Friend Rank & Cloud Sync View)
 * 职责：
 * 1. 微信云存储分数上报 (syncCloudScore)
 * 2. 选关界面与首页「🏆 好友排行」胶囊入口 (drawRankButton, drawHomeRankButton)
 * 3. 纯 Canvas 矢量黄金奖杯图标 (drawTrophyIcon)
 * 4. 微信好友排行榜弹窗完整绘制 (drawRankModal, 包含 SharedCanvas 视口叠加与 3D 操作按钮)
 */

var theme = require('../../ui/theme.js');
var fontSpec = theme.fontSpec;
var paintSoftGlow = theme.paintSoftGlow;

var core = require('./core.js');
var getTotalStars = core.getTotalStars;

var settlementView = require('./settlement-view.js');
var fillRoundRect = settlementView.fillRoundRect;

function roundRectPath(ctx, x, y, w, h, r) {
  var rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * 微信云存储成绩上报 (Cloud Storage Sync)
 */
function syncCloudScore(arg1, arg2) {
  var totalStars = 0;
  var clearedCount = 0;

  if (arg1 && typeof arg1 === 'object' && (arg1.stars !== undefined || arg1.cleared !== undefined)) {
    totalStars = typeof arg1.stars === 'number' ? arg1.stars : getTotalStars(arg1.stars);
    clearedCount = Number(arg1.cleared) || 0;
  } else if (arg2 && typeof arg2 === 'object') {
    clearedCount = Number(arg1) || 0;
    totalStars = getTotalStars(arg2);
  } else {
    var v1 = Number(arg1) || 0;
    var v2 = Number(arg2) || 0;
    if (v1 >= v2) {
      totalStars = v1;
      clearedCount = v2;
    } else {
      totalStars = v2;
      clearedCount = v1;
    }
  }

  if (typeof wx !== 'undefined' && typeof wx.setUserCloudStorage === 'function') {
    try {
      wx.setUserCloudStorage({
        KVDataList: [
          { key: 'cleared', value: String(clearedCount) },
          { key: 'stars', value: String(totalStars) }
        ],
        success: function () {},
        fail: function (err) {
          console.warn('[CloudStorage] 上报成绩失败:', err);
        }
      });
    } catch (e) {}
  }
  return { cleared: clearedCount, stars: totalStars };
}

function drawRankButton(ctx, W, H, insets) {
  var topY = (insets && insets.top != null) ? insets.top : 24;
  var badgeW = 96;
  var badgeH = 30;
  var badgeX = 14;
  var badgeY = topY + 6;

  ctx.save();
  fillRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2, 'rgba(255, 255, 255, 0.92)', '#FFE0B2', 1);

  ctx.font = fontSpec(13, 'bold');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🏆', badgeX + 16, badgeY + badgeH / 2);

  ctx.font = fontSpec(11, 'bold');
  ctx.fillStyle = '#E65100';
  ctx.textAlign = 'left';
  ctx.fillText('好友排行', badgeX + 32, badgeY + badgeH / 2);

  ctx.restore();

  return {
    x: badgeX,
    y: badgeY,
    w: badgeW,
    h: badgeH
  };
}

function drawTrophyIcon(ctx, cx, cy, size) {
  var s = size || 20;
  var r = s / 2;
  ctx.save();
  ctx.translate(cx, cy);

  ctx.strokeStyle = '#FA8C16';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-r * 0.46, -r * 0.16, r * 0.36, Math.PI * 0.45, Math.PI * 1.65, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.46, -r * 0.16, r * 0.36, -Math.PI * 0.65, Math.PI * 0.55, false);
  ctx.stroke();

  ctx.fillStyle = '#D46B08';
  roundRectPath(ctx, -r * 0.68, r * 0.58, r * 1.36, r * 0.3, 1.5);
  ctx.fill();

  ctx.fillStyle = '#FA8C16';
  roundRectPath(ctx, -r * 0.46, r * 0.38, r * 0.92, r * 0.22, 1);
  ctx.fill();

  ctx.fillStyle = '#FFA940';
  ctx.fillRect(-r * 0.18, r * 0.14, r * 0.36, r * 0.26);

  var cupGrad = ctx.createLinearGradient(0, -r * 0.72, 0, r * 0.22);
  cupGrad.addColorStop(0, '#FFF3C4');
  cupGrad.addColorStop(0.3, '#FFD666');
  cupGrad.addColorStop(0.8, '#FFA940');
  cupGrad.addColorStop(1, '#FA8C16');

  ctx.fillStyle = cupGrad;
  ctx.beginPath();
  ctx.moveTo(-r * 0.58, -r * 0.66);
  ctx.lineTo(r * 0.58, -r * 0.66);
  if (ctx.bezierCurveTo) {
    ctx.bezierCurveTo(r * 0.58, -r * 0.08, r * 0.36, r * 0.22, 0, r * 0.22);
    ctx.bezierCurveTo(-r * 0.36, r * 0.22, -r * 0.58, -r * 0.08, -r * 0.58, -r * 0.66);
  } else {
    ctx.lineTo(r * 0.36, r * 0.22);
    ctx.lineTo(-r * 0.36, r * 0.22);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#D46B08';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.fillStyle = '#FFFBE6';
  ctx.beginPath();
  var ew = r * 0.58;
  var eh = r * 0.15;
  var ey = -r * 0.66;
  ctx.moveTo(-ew, ey);
  if (ctx.bezierCurveTo) {
    ctx.bezierCurveTo(-ew, ey - eh, ew, ey - eh, ew, ey);
    ctx.bezierCurveTo(ew, ey + eh, -ew, ey + eh, -ew, ey);
  } else {
    ctx.arc(0, ey, ew, 0, Math.PI * 2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FAAD14';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, -r * 0.2, r * 0.14, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-r * 0.24, -r * 0.2);
  ctx.lineTo(r * 0.24, -r * 0.2);
  ctx.moveTo(0, -r * 0.44);
  ctx.lineTo(0, 0.04);
  ctx.stroke();

  ctx.restore();
}

function drawHomeRankButton(ctx, W, H, corner) {
  var topX = (corner && corner.x != null) ? corner.x : 18;
  var topY = (corner && corner.y != null) ? corner.y : 45;

  var badgeW = 114;
  var badgeH = 36;
  var badgeX = topX;
  var badgeY = topY + 40 + 36;

  ctx.save();

  if (paintSoftGlow) {
    paintSoftGlow(ctx, function (gx, gy, gw, gh, gr) {
      roundRectPath(ctx, gx, gy, gw, gh, gr);
    }, badgeX, badgeY + 1, badgeW, badgeH, badgeH / 2, '#FFA726', 0.95, 0.22);
  }

  var bgGrad = ctx.createLinearGradient(badgeX, badgeY, badgeX, badgeY + badgeH);
  bgGrad.addColorStop(0, '#FFFFFF');
  bgGrad.addColorStop(1, '#FFF7EE');

  fillRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2, bgGrad, '#FFA940', 1.8);

  drawTrophyIcon(ctx, badgeX + 19, badgeY + badgeH / 2, 20);

  ctx.font = fontSpec(15, 'bold');
  ctx.fillStyle = '#E65100';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('好友排行', badgeX + 36, badgeY + badgeH / 2 + 0.5);

  ctx.restore();

  return {
    x: badgeX,
    y: badgeY,
    w: badgeW,
    h: badgeH
  };
}

function drawRankModal(ctx, W, H, starsObj, cleared) {
  ctx.save();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillRect(0, 0, W, H);

  var cardW = Math.min(330, W * 0.88);
  var cardH = Math.min(490, H * 0.74);
  var cardX = (W - cardW) / 2;
  var cardY = (H - cardH) / 2;
  var cardR = 22;

  fillRoundRect(ctx, cardX, cardY + 6, cardW, cardH, cardR, 'rgba(0, 0, 0, 0.22)', null, 0);
  fillRoundRect(ctx, cardX, cardY, cardW, cardH, cardR, '#FFFFFF', '#FFE8D6', 2.5);

  var closeIconSize = 28;
  var closeIconX = cardX + cardW - closeIconSize - 12;
  var closeIconY = cardY + 12;
  fillRoundRect(ctx, closeIconX, closeIconY, closeIconSize, closeIconSize, closeIconSize / 2, 'rgba(0, 0, 0, 0.05)', null, 0);
  ctx.font = fontSpec(15, 'bold');
  ctx.fillStyle = '#8D99AE';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✕', closeIconX + closeIconSize / 2, closeIconY + closeIconSize / 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec(19, 'bold');
  ctx.fillStyle = '#264653';
  ctx.fillText('🏆 微信好友排行榜', cardX + cardW / 2, cardY + 34);

  ctx.font = fontSpec(12);
  ctx.fillStyle = '#8D99AE';
  ctx.fillText('与微信好友比拼收集星星与通关进度', cardX + cardW / 2, cardY + 56);

  var listX = cardX + 16;
  var listY = cardY + 70;
  var listW = cardW - 32;
  var listH = cardH - 138;
  var listR = 14;

  fillRoundRect(ctx, listX, listY, listW, listH, listR, '#FFFDF9', '#F3E5D8', 1.2);

  var totalStars = typeof starsObj === 'number' ? starsObj : getTotalStars(starsObj);
  var clearedNum = cleared || 0;

  var myCardW = listW - 16;
  var myCardH = 54;
  var myCardX = listX + 8;
  var myCardY = listY + 10;
  fillRoundRect(ctx, myCardX, myCardY + 2, myCardW, myCardH, 10, 'rgba(255, 122, 69, 0.08)', null, 0);
  fillRoundRect(ctx, myCardX, myCardY, myCardW, myCardH, 10, '#FFFFFF', '#FFE082', 1.2);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec(13, 'bold');
  ctx.fillStyle = '#E65100';
  ctx.fillText('我的当前战绩', myCardX + 12, myCardY + 18);

  ctx.font = fontSpec(12);
  ctx.fillStyle = '#8D6E63';
  ctx.fillText('已通关 ' + clearedNum + ' 关', myCardX + 12, myCardY + 37);

  ctx.textAlign = 'right';
  ctx.font = fontSpec(17, 'bold');
  ctx.fillStyle = '#F57F17';
  ctx.fillText('⭐ ' + totalStars + ' 星', myCardX + myCardW - 14, myCardY + myCardH / 2);

  var emptyCenterY = listY + myCardH + (listH - myCardH) / 2 + 5;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec(38);
  ctx.fillText('🏆', listX + listW / 2, emptyCenterY - 32);

  ctx.font = fontSpec(15, 'bold');
  ctx.fillStyle = '#4E342E';
  ctx.fillText('暂无微信好友上榜', listX + listW / 2, emptyCenterY + 4);

  ctx.font = fontSpec(12);
  ctx.fillStyle = '#8D6E63';
  ctx.fillText('邀请微信好友比拼，谁能收集更多星星！', listX + listW / 2, emptyCenterY + 26);

  var scrollListY = listY + myCardH + 10;
  var scrollListH = Math.max(10, listH - myCardH - 12);
  var targetW = Math.round(listW);
  var targetH = Math.round(scrollListH);

  if (typeof wx !== 'undefined' && typeof wx.getOpenDataContext === 'function') {
    try {
      var openDataContext = wx.getOpenDataContext();
      if (openDataContext && openDataContext.canvas) {
        var sc = openDataContext.canvas;
        if (sc.width !== targetW || sc.height !== targetH) {
          sc.width = targetW;
          sc.height = targetH;
        }
        if (typeof ctx.drawImage === 'function') {
          ctx.drawImage(sc, listX, scrollListY, listW, scrollListH);
        }
      }
    } catch (e) {}
  }

  var btnH = 42;
  var btnY = cardY + cardH - btnH - 14;

  var closeBtnW = 86;
  var closeBtnX = cardX + 16;
  var closeBtnR = 21;
  fillRoundRect(ctx, closeBtnX, btnY + 3, closeBtnW, btnH, closeBtnR, '#D7CCC8', null, 0);
  fillRoundRect(ctx, closeBtnX, btnY, closeBtnW, btnH, closeBtnR, '#EFEBE9', '#D7CCC8', 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec(14, 'bold');
  ctx.fillStyle = '#5D4037';
  ctx.fillText('关 闭', closeBtnX + closeBtnW / 2, btnY + btnH / 2);

  var inviteBtnW = cardW - closeBtnW - 44;
  var inviteBtnX = closeBtnX + closeBtnW + 12;
  var inviteBtnR = 21;
  fillRoundRect(ctx, inviteBtnX, btnY + 3.5, inviteBtnW, btnH, inviteBtnR, '#D84315', null, 0);
  var grad = ctx.createLinearGradient(inviteBtnX, btnY, inviteBtnX, btnY + btnH);
  grad.addColorStop(0, '#FF8A65');
  grad.addColorStop(1, '#FF7A45');
  fillRoundRect(ctx, inviteBtnX, btnY, inviteBtnW, btnH, inviteBtnR, grad, null, 0);
  ctx.font = fontSpec(15, 'bold');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('💌 邀请好友比拼', inviteBtnX + inviteBtnW / 2, btnY + btnH / 2);

  ctx.restore();

  return {
    mask: { x: 0, y: 0, w: W, h: H },
    card: { x: cardX, y: cardY, w: cardW, h: cardH },
    closeBtn: { x: closeBtnX, y: btnY, w: closeBtnW, h: btnH },
    closeIcon: { x: closeIconX, y: closeIconY, w: closeIconSize, h: closeIconSize },
    inviteBtn: { x: inviteBtnX, y: btnY, w: inviteBtnW, h: btnH },
    list: { x: listX, y: listY, w: listW, h: listH }
  };
}

module.exports = {
  syncCloudScore: syncCloudScore,
  drawRankButton: drawRankButton,
  drawTrophyIcon: drawTrophyIcon,
  drawHomeRankButton: drawHomeRankButton,
  drawRankModal: drawRankModal
};
