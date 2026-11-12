/**
 * Boost 弹窗视图组件 (Modal View Components)
 * 职责：
 * 1. 幸运百宝箱开箱全屏高光庆祝弹窗 (drawChestRewardModal)
 * 2. 实体高质感矢量奖励主体徽章 (drawRewardSubjectBadge, drawSolidShield, drawSolidPaw, drawSolidBulb, drawSolidLightning)
 * 3. 选关界面星级里程碑进度胶囊与宝箱交互 (drawStarMilestoneBar, drawChapterStarChest)
 */

var theme = require('../../ui/theme.js');
var fontSpec = theme.fontSpec;

var core = require('./core.js');
var getStarMilestoneProgress = core.getStarMilestoneProgress;

var settlementView = require('./settlement-view.js');
var fillRoundRect = settlementView.fillRoundRect;
var drawChestButtonIcon = settlementView.drawChestButtonIcon;

function drawSolidShield(ctx, cx, cy, r) {
  var w = r * 1.5;
  var h = r * 1.85;
  var topY = cy - h * 0.48;
  var botY = cy + h * 0.52;
  var leftX = cx - w / 2;
  var rightX = cx + w / 2;

  ctx.save();

  ctx.beginPath();
  ctx.moveTo(cx, topY + 2);
  ctx.lineTo(rightX, topY + 2);
  ctx.quadraticCurveTo(rightX + 1, cy + h * 0.1, cx, botY + 3);
  ctx.quadraticCurveTo(leftX - 1, cy + h * 0.1, leftX, topY + 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(217, 119, 6, 0.28)';
  ctx.fill();

  function shieldPath() {
    ctx.beginPath();
    ctx.moveTo(cx, topY);
    ctx.lineTo(rightX, topY);
    ctx.quadraticCurveTo(rightX, cy + h * 0.08, cx, botY);
    ctx.quadraticCurveTo(leftX, cy + h * 0.08, leftX, topY);
    ctx.closePath();
  }

  shieldPath();
  var darkGrad = ctx.createLinearGradient(cx, topY, rightX, botY);
  darkGrad.addColorStop(0, '#F59E0B');
  darkGrad.addColorStop(1, '#D97706');
  ctx.fillStyle = darkGrad;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.rect(leftX - 2, topY - 2, w / 2 + 2, h + 6);
  ctx.clip();
  shieldPath();
  var lightGrad = ctx.createLinearGradient(leftX, topY, cx, botY);
  lightGrad.addColorStop(0, '#FDE68A');
  lightGrad.addColorStop(1, '#FBBF24');
  ctx.fillStyle = lightGrad;
  ctx.fill();
  ctx.restore();

  shieldPath();
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  var starR = r * 0.42;
  var starY = cy - h * 0.04;
  ctx.moveTo(cx, starY - starR);
  ctx.quadraticCurveTo(cx, starY, cx + starR, starY);
  ctx.quadraticCurveTo(cx, starY, cx, starY + starR);
  ctx.quadraticCurveTo(cx, starY, cx - starR, starY);
  ctx.quadraticCurveTo(cx, starY, cx, starY - starR);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawSolidPaw(ctx, cx, cy, r) {
  ctx.save();

  var pawGrad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  pawGrad.addColorStop(0, '#FF7A59');
  pawGrad.addColorStop(1, '#E6492D');

  var mainW = r * 1.15;
  var mainH = r * 0.88;
  var mainY = cy + r * 0.22;

  ctx.fillStyle = pawGrad;
  ctx.beginPath();
  ctx.moveTo(cx, mainY - mainH * 0.25);
  ctx.bezierCurveTo(cx + mainW * 0.55, mainY - mainH * 0.65, cx + mainW * 0.65, mainY + mainH * 0.55, cx, mainY + mainH * 0.55);
  ctx.bezierCurveTo(cx - mainW * 0.65, mainY + mainH * 0.55, cx - mainW * 0.55, mainY - mainH * 0.65, cx, mainY - mainH * 0.25);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse ? ctx.ellipse(cx - mainW * 0.18, mainY - mainH * 0.05, 3.2, 2.2, -0.4, 0, Math.PI * 2) : ctx.arc(cx - mainW * 0.18, mainY - mainH * 0.05, 2.5, 0, Math.PI * 2);
  ctx.fill();

  var toes = [
    { x: cx - r * 0.68, y: cy - r * 0.18, rx: 3.8, ry: 4.8, rot: -0.4 },
    { x: cx - r * 0.28, y: cy - r * 0.58, rx: 4.2, ry: 5.4, rot: -0.15 },
    { x: cx + r * 0.28, y: cy - r * 0.58, rx: 4.2, ry: 5.4, rot: 0.15 },
    { x: cx + r * 0.68, y: cy - r * 0.18, rx: 3.8, ry: 4.8, rot: 0.4 }
  ];

  for (var i = 0; i < toes.length; i++) {
    var t = toes[i];
    ctx.fillStyle = pawGrad;
    ctx.beginPath();
    if (ctx.ellipse) {
      ctx.ellipse(t.x, t.y, t.rx, t.ry, t.rot, 0, Math.PI * 2);
    } else {
      ctx.arc(t.x, t.y, (t.rx + t.ry) / 2, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(t.x - 1, t.y - 1.2, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSolidBulb(ctx, cx, cy, r) {
  ctx.save();

  var topR = r * 0.72;
  var bulbCenterY = cy - r * 0.18;

  ctx.beginPath();
  ctx.arc(cx, bulbCenterY, topR + 6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 213, 79, 0.35)';
  ctx.fill();

  var bulbGrad = ctx.createLinearGradient(cx - topR, bulbCenterY - topR, cx + topR, bulbCenterY + topR);
  bulbGrad.addColorStop(0, '#FFF59D');
  bulbGrad.addColorStop(0.5, '#FFEB3B');
  bulbGrad.addColorStop(1, '#FBC02D');

  ctx.beginPath();
  ctx.arc(cx, bulbCenterY, topR, Math.PI * 0.78, Math.PI * 0.22, false);
  ctx.lineTo(cx + topR * 0.45, cy + r * 0.42);
  ctx.lineTo(cx - topR * 0.45, cy + r * 0.42);
  ctx.closePath();
  ctx.fillStyle = bulbGrad;
  ctx.fill();

  ctx.strokeStyle = '#F57F17';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  var baseW = topR * 0.75;
  var baseH = r * 0.38;
  var baseY = cy + r * 0.42;
  fillRoundRect(ctx, cx - baseW / 2, baseY, baseW, baseH, 2, '#CFD8DC', '#78909C', 1.5);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.ellipse ? ctx.ellipse(cx - topR * 0.35, bulbCenterY - topR * 0.35, 3.2, 5, -0.6, 0, Math.PI * 2) : ctx.arc(cx - topR * 0.35, bulbCenterY - topR * 0.35, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSolidLightning(ctx, cx, cy, r) {
  ctx.save();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.25, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 179, 0, 0.32)';
  ctx.fill();

  var boltGrad = ctx.createLinearGradient(cx - r * 0.5, cy - r, cx + r * 0.5, cy + r);
  boltGrad.addColorStop(0, '#FFF176');
  boltGrad.addColorStop(0.4, '#FFD54F');
  boltGrad.addColorStop(1, '#FFA000');

  ctx.beginPath();
  ctx.moveTo(cx + r * 0.15, cy - r * 0.95);
  ctx.lineTo(cx - r * 0.72, cy + r * 0.05);
  ctx.lineTo(cx - r * 0.05, cy + r * 0.08);
  ctx.lineTo(cx - r * 0.35, cy + r * 0.98);
  ctx.lineTo(cx + r * 0.78, cy - r * 0.08);
  ctx.lineTo(cx + r * 0.1, cy - r * 0.1);
  ctx.closePath();

  ctx.fillStyle = boltGrad;
  ctx.fill();

  ctx.strokeStyle = '#E65100';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawRewardSubjectBadge(ctx, cx, cy, reward) {
  ctx.save();

  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 183, 3, 0.24)';
  ctx.fill();

  var bgGrad = ctx.createLinearGradient(cx, cy - 36, cx, cy + 36);
  bgGrad.addColorStop(0, '#FFFDF6');
  bgGrad.addColorStop(1, '#FFECA6');

  ctx.beginPath();
  ctx.arc(cx, cy, 35, 0, Math.PI * 2);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 31, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  var rid = (reward && reward.id) || '';
  var rname = (reward && reward.name) || '';

  if (rid === 'shield' || rname.indexOf('盾') !== -1) {
    drawSolidShield(ctx, cx, cy, 20);
  } else if (rid === 'boost_direct' || rid === 'boost' || rname.indexOf('亲密度') !== -1 || rname.indexOf('加速') !== -1 || rname.indexOf('🐾') !== -1) {
    drawSolidPaw(ctx, cx, cy, 20);
  } else if (rid === 'hint' || rname.indexOf('提示') !== -1 || rname.indexOf('💡') !== -1) {
    drawSolidBulb(ctx, cx, cy, 20);
  } else if (rid === 'auto_place' || rname.indexOf('闪电') !== -1 || rname.indexOf('⚡') !== -1) {
    drawSolidLightning(ctx, cx, cy, 20);
  } else {
    drawChestButtonIcon(ctx, cx, cy, 34, false);
  }

  ctx.restore();
}

function drawChestRewardModal(ctx, reward, W, H) {
  if (!reward) return null;

  ctx.save();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillRect(0, 0, W, H);

  var cardW = Math.min(300, W * 0.82);
  var cardH = 250;
  var cardX = (W - cardW) / 2;
  var cardY = (H - cardH) / 2 - 10;
  var cardR = 20;

  fillRoundRect(ctx, cardX, cardY + 6, cardW, cardH, cardR, 'rgba(0, 0, 0, 0.22)', null, 0);
  fillRoundRect(ctx, cardX, cardY, cardW, cardH, cardR, '#FFFFFF', '#FFE8D6', 2.5);

  var iconCenterY = cardY + 54;
  drawRewardSubjectBadge(ctx, W / 2, iconCenterY, reward);

  ctx.font = fontSpec(14, 'bold');
  ctx.fillStyle = '#FF7A45';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🎉 恭喜获得', W / 2, cardY + 110);

  var pureName = reward.name.replace(/^[^\s]+\s*/, '');
  ctx.font = fontSpec(20, 'bold');
  ctx.fillStyle = '#264653';
  ctx.fillText(pureName || reward.name, W / 2, cardY + 138);

  ctx.font = fontSpec(12, 'normal');
  ctx.fillStyle = '#8D99AE';
  ctx.fillText(reward.desc || '已存入背包，助你轻松通关', W / 2, cardY + 166);

  var btnW = cardW - 48;
  var btnH = 42;
  var btnX = cardX + 24;
  var btnY = cardY + cardH - 58;
  var btnR = 21;

  fillRoundRect(ctx, btnX, btnY + 3, btnW, btnH, btnR, 'rgba(255, 122, 69, 0.35)', null, 0);
  fillRoundRect(ctx, btnX, btnY, btnW, btnH, btnR, '#FF7A45', null, 0);

  ctx.font = fontSpec(15, 'bold');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('开心收下', btnX + btnW / 2, btnY + btnH / 2);

  ctx.restore();

  return {
    confirmBtn: { x: btnX, y: btnY, w: btnW, h: btnH },
    modalRect: { x: cardX, y: cardY, w: cardW, h: cardH }
  };
}

function drawStarMilestoneBar(ctx, starsObj, W, H, insets) {
  var prog = getStarMilestoneProgress(starsObj);
  var topY = (insets && insets.top != null) ? insets.top : 24;

  var badgeW = 120;
  var badgeH = 30;
  var badgeX = W - badgeW - 14;
  var badgeY = topY + 6;

  ctx.save();

  var bgColor = prog.canClaim ? '#FF7A45' : (prog.isMax ? 'rgba(46, 196, 182, 0.22)' : 'rgba(255, 255, 255, 0.92)');
  var borderColor = prog.canClaim ? '#FFA940' : 'rgba(0, 0, 0, 0.08)';
  var textColor = prog.canClaim ? '#FFFFFF' : '#2B2D42';

  fillRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2, bgColor, borderColor, prog.canClaim ? 2 : 1);

  ctx.font = fontSpec(13, 'bold');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = prog.canClaim ? '#FFF' : '#FFB703';
  ctx.fillText('⭐', badgeX + 16, badgeY + badgeH / 2);

  var text = prog.isMax ? '星级全满' : (prog.canClaim ? '领取宝箱' : prog.total + '/' + prog.target);
  ctx.font = fontSpec(11, 'bold');
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.fillText(text, badgeX + 30, badgeY + badgeH / 2);

  drawChestButtonIcon(ctx, badgeX + badgeW - 16, badgeY + badgeH / 2, 9, prog.isMax);

  ctx.restore();

  return {
    x: badgeX,
    y: badgeY,
    w: badgeW,
    h: badgeH,
    canClaim: prog.canClaim,
    isMax: prog.isMax
  };
}

function drawChapterStarChest(ctx, starsObj, W, H, corner) {
  var prog = getStarMilestoneProgress(starsObj);
  var cornerX = (corner && corner.x != null) ? corner.x : 18;
  var cornerY = (corner && corner.y != null) ? corner.y : 45;

  var targetCenterY = cornerY + 78;
  var badgeH = 32;
  var badgeW = 122;
  var badgeX = W - cornerX - badgeW;
  var badgeY = targetCenterY - badgeH / 2;

  ctx.save();

  var bgColor = prog.canClaim ? '#FF7A45' : (prog.isMax ? 'rgba(46, 196, 182, 0.22)' : 'rgba(255, 255, 255, 0.95)');
  var borderColor = prog.canClaim ? '#FFA940' : 'rgba(0, 0, 0, 0.1)';
  var textColor = prog.canClaim ? '#FFFFFF' : '#2B2D42';

  if (ctx.shadowColor) {
    ctx.shadowColor = prog.canClaim ? 'rgba(255, 122, 69, 0.35)' : 'rgba(0, 0, 0, 0.06)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
  }
  fillRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2, bgColor, borderColor, prog.canClaim ? 2 : 1.2);
  ctx.shadowColor = 'transparent';

  ctx.font = fontSpec(14, 'bold');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = prog.canClaim ? '#FFFFFF' : '#FFB703';
  ctx.fillText('⭐', badgeX + 16, targetCenterY);

  var text = prog.isMax ? '星级全满' : (prog.canClaim ? '领取宝箱' : prog.total + '/' + prog.target);
  ctx.font = fontSpec(13, 'bold');
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  ctx.fillText(text, badgeX + 31, targetCenterY + 0.5);

  drawChestButtonIcon(ctx, badgeX + badgeW - 16, targetCenterY, 13, prog.isMax);

  ctx.restore();

  return {
    x: badgeX,
    y: badgeY,
    w: badgeW,
    h: badgeH,
    canClaim: prog.canClaim,
    isMax: prog.isMax
  };
}

module.exports = {
  drawSolidShield: drawSolidShield,
  drawSolidPaw: drawSolidPaw,
  drawSolidBulb: drawSolidBulb,
  drawSolidLightning: drawSolidLightning,
  drawRewardSubjectBadge: drawRewardSubjectBadge,
  drawChestRewardModal: drawChestRewardModal,
  drawStarMilestoneBar: drawStarMilestoneBar,
  drawChapterStarChest: drawChapterStarChest
};
