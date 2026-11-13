/**
 * Home (welcome) scene view + daily card (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var Render = require('../ui/renderer.js').Render;
var COLORS = require('../ui/theme.js').COLORS;
var fillStickerText = require('../ui/theme.js').fillStickerText;
var fillTextSpaced = require('../ui/theme.js').fillTextSpaced;
var fontSpec = require('../ui/theme.js').fontSpec;
var TYPE = require('../ui/theme.js').TYPE;
var hexRgba = require('../ui/theme.js').hexRgba;
var paintSoftGlow = require('../ui/theme.js').paintSoftGlow;

Render.prototype.drawWelcome = function (wallet, rewardUi, daily) {
  var ctx = this.ctx;
  var W = Number(this.W) || (this.canvas && Number(this.canvas.width)) || 375;
  var H = Number(this.H) || (this.canvas && Number(this.canvas.height)) || 667;
  if (isNaN(W) || W <= 0) W = 375;
  if (isNaN(H) || H <= 0) H = 667;
  var insets = this.insets || {};
  this.clearHitZones();
  this.drawBg();

  var pad = Math.max(20, W * 0.06);
  var contentW = Math.min(420, W - pad * 2);
  var cx = (W - contentW) / 2;

  // ---- top icon row: below status bar AND below the WeChat capsule ----
  var iconSize = 46;
  var menu = insets.menuButton;
  // Shared with the play-screen home button so both corner icons sit in the exact same spot
  var iconPos = this.cornerIconPos();
  var rowTop = iconPos.y;
  var iconX = iconPos.x;
  this.drawIconButton(iconX, rowTop, iconSize, COLORS.orange, 'welcome_settings', function (gx, gy, gs) {
    this.drawFluentGearIcon(gx, gy, gs, COLORS.orangeDeep);
  });
  // 动物图鉴 entry, same corner-icon style, right of the gear
  var col = this.collectionUi;
  this.drawIconButton(iconX + iconSize + 12, rowTop, iconSize, COLORS.orange, 'welcome_collection', function (gx, gy, gs) {
    this.drawBookIcon(gx, gy, gs * 1.02, COLORS.orangeDeep);
  });
  if (col && col.dot) {
    var dx = iconX + iconSize + 12 + iconSize - 7, dy = rowTop + 6;
    this.fillRound(dx - 6, dy - 6, 12, 12, 6, COLORS.danger, '#FFFFFF', 2);
  }
  // 选关 · 星星 entry (only once there is something to replay)
  var lvUi = this.levelsUi;
  if (lvUi && lvUi.show) {
    this.drawIconButton(iconX + (iconSize + 12) * 2, rowTop, iconSize, COLORS.orange, 'welcome_levels', function (gx, gy, gs) {
      this.drawStar(gx, gy + gs * 0.03, gs * 0.5, true, COLORS.sunny, COLORS.orangeDeep);
    }, { text: lvUi.stars | 0, bg: COLORS.orange });
  }
  // 游戏圈 entry — WeChat Mini-Game exclusive (only shown when wx is present)
  if (typeof wx !== 'undefined') {
    var clubX = W - iconX - iconSize - (iconSize + 12);
    this.drawIconButton(clubX, rowTop, iconSize, COLORS.orange, 'welcome_gameclub', function (gx, gy, gs) {
      this.drawGameClubIcon(gx, gy, gs * 0.92, COLORS.orangeDeep);
    });
    this.gameClubRect = { x: clubX, y: rowTop, w: iconSize, h: iconSize };
  } else {
    this.gameClubRect = null;
  }

  // Top-right 提示 — same helper as chapters / levels / play (hit: welcome_hints)
  this.drawCornerHintsChip(wallet, 'welcome_hints');

  // ---- main stack, vertically balanced in the remaining area ----
  var footerH = 30 + (insets.safeBottom || 0);
  var top = rowTop + iconSize + 14;
  var bottom = H - footerH - 6;

  var hasAvatarUrl = !!(this.mascot && this.mascot.avatarUrl);
  var logo = Math.round(Math.min(96, W * 0.24));
  var authLbl = hasAvatarUrl ? 0 : 24;
  var titleBlock = 40 + 28;
  var cardH = 154;
  var rulesMode = 'full'; // full | compact | line
  var showDaily = !!daily;
  var dailyH = showDaily ? 76 : 0;
  var btnH = 66;
  var polyH = btnH;
  var polyGap = 10;
  // Extra air between「怎么玩」and「今日挑战」so the two blocks read apart
  var rulesDailyExtra = showDaily ? 24 : 0;
  // gaps: after logo/title, after rules, after daily (optional), before start — no hint wallet card
  var nGaps = showDaily ? 4 : 3;
  function total(g) {
    return logo + 6 + authLbl + titleBlock + cardH + dailyH + btnH + polyGap + polyH + rulesDailyExtra + g * nGaps;
  }
  var gap = 22;
  var avail = bottom - top;
  // Progressive fit: shrink gaps → smaller mascot/rules → compact rules → one-line rules.
  if (total(gap) > avail) gap = Math.max(12, (avail - total(0)) / nGaps);
  if (total(gap) > avail) {
    logo = Math.round(Math.min(80, logo));
    cardH = 142;
    gap = Math.max(12, (avail - total(0)) / nGaps);
  }
  if (total(gap) > avail) {
    rulesMode = 'compact';
    cardH = 112;
    gap = Math.max(10, (avail - total(0)) / nGaps);
  }
  if (total(gap) > avail) {
    rulesMode = 'line';
    cardH = 44;
    logo = Math.round(Math.min(72, logo));
    btnH = 58;
    polyH = btnH;
    gap = Math.max(8, (avail - total(0)) / nGaps);
  }
  if (total(gap) > avail) {
    btnH = 52;
    polyH = btnH;
    gap = Math.max(6, (avail - total(0)) / nGaps);
  }
  // Content sits upper: tighter top stack, more slack below start button
  var slack = Math.max(0, avail - total(gap));
  var y = top + slack * 0.20;

  // mascot (body + avatar face) — native UserInfoButton overlays the face circle
  var mascotCx = W / 2;
  var mascotCy = y + logo / 2;
  this.drawMascotLogo(mascotCx, mascotCy, logo, this.mascot && this.mascot.animal);
  // Must match drawMascotLogo face: fr = 0.24*s, fy = 0.12*s
  var faceR = logo * 0.24;
  var faceCy = mascotCy + logo * 0.12;
  var facePad = Math.max(4, Math.round(logo * 0.04));
  var faceBox = faceR + facePad;
  this.welcomeAvatarRect = {
    x: mascotCx - faceBox,
    y: faceCy - faceBox,
    w: faceBox * 2,
    h: faceBox * 2
  };
  this.addHit('welcome_avatar', this.welcomeAvatarRect.x, this.welcomeAvatarRect.y,
    this.welcomeAvatarRect.w, this.welcomeAvatarRect.h);
  y += logo + 6;

  if (!hasAvatarUrl) {
    var lbl = (typeof wx !== 'undefined') ? '点击头像授权' : '点击切换伙伴';
    ctx.font = fontSpec(TYPE.caption, '700');
    var lw = ctx.measureText(lbl).width + 26;
    this.fillRound(W / 2 - lw / 2, y, lw, 22, 11, COLORS.orangeSoft);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.orangeDeep;
    fillTextSpaced(ctx, lbl, W / 2, y + 11, 1.2);
    this.addHit('welcome_avatar_pill', W / 2 - lw / 2, y, lw, 22);
    y += authLbl;
  }
  y += gap * 0.6;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = fontSpec(36, '700');
  fillStickerText(ctx, '动物方格', W / 2, y, {
    gap: 2.5,
    strokeWidth: 8,
    fill: '#6B3F24'
  });
  y += 40;
  this.fillRound(W / 2 - 74, y, 148, 26, 13, COLORS.sunnySoft);
  ctx.fillStyle = '#B07A10';
  ctx.font = fontSpec(TYPE.micro, '700');
  ctx.textBaseline = 'middle';
  fillTextSpaced(ctx, 'ANIMAL SQUARES', W / 2, y + 13, 1.5);
  y += 28 + gap;

  // rules card
  var i;
  var rules = [
    '棋盘上有数字，把它划成矩形',
    '每个矩形里恰好一个数字',
    '数字 = 面积（宽×高），铺满即过关'
  ];
  if (rulesMode === 'line') {
    this.fillRound(cx, y, contentW, cardH, cardH / 2, COLORS.card, '#FFE0E8', 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.accentDeep;
    ctx.font = fontSpec(TYPE.label, '700');
    var lineTxt = '怎么玩：数字 = 矩形面积，每块恰好一个数字';
    if (ctx.measureText(lineTxt).width > contentW - 28) lineTxt = '数字 = 矩形面积 · 每块一个数字';
    ctx.fillText(lineTxt, W / 2, y + cardH / 2 + 1);
  } else {
    var compact = rulesMode === 'compact';
    this.fillRound(cx, y, contentW, cardH, 22, COLORS.card, '#FFE0E8', 3);
    ctx.fillStyle = COLORS.accentDeep;
    ctx.font = fontSpec(15, '700');
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    fillTextSpaced(ctx, '怎么玩', cx + 16, y + (compact ? 10 : 14), 1.5);
    var badge = compact ? 20 : 26;
    var firstY = y + (compact ? 34 : 40);
    var rowStep = compact ? (cardH - 42) / 3 : (cardH - 50) / 3;
    for (i = 0; i < rules.length; i++) {
      var ry = firstY + i * rowStep;
      this.fillRound(cx + 16, ry, badge, badge, compact ? 8 : 10, COLORS.teal);
      ctx.fillStyle = '#fff';
      ctx.font = fontSpec(compact ? 12 : 14, '700');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), cx + 16 + badge / 2, ry + badge / 2 + 1);
      ctx.fillStyle = COLORS.inkBody;
      ctx.font = fontSpec(compact ? 14 : 15, '600');
      ctx.textAlign = 'left';
      fillTextSpaced(ctx, rules[i], cx + 26 + badge, ry + badge / 2 + 1, 0.8);
    }
  }
  y += cardH + gap + rulesDailyExtra;

  // Unified width for the 3 action elements: 今日挑战, 开始闯关, 异形闯关
  // Takes the golden midpoint between contentW and the compact button width
  var btnW_base = Math.round(Math.min(270, contentW * 0.78));
  var unifiedW = Math.round((contentW + btnW_base) / 2);
  var actionX = (W - unifiedW) / 2;

  // 今日挑战 card — same width as the action buttons below
  if (showDaily) {
    this.drawDailyCard(actionX, y, unifiedW, dailyH, daily);
    y += dailyH + gap;
  }

  // Tactile arcade game buttons: 开始闯关 & 异形闯关 (unified width with daily challenge)
  this.drawGameButton(actionX, y, unifiedW, btnH, {
    id: 'welcome_start',
    title: '开始闯关',
    subtitle: '经典矩形 · 轻松益智',
    theme: 'orange'
  });
  y += btnH + polyGap;
  this.drawGameButton(actionX, y, unifiedW, polyH, {
    id: 'welcome_poly',
    title: '异形闯关',
    subtitle: '七巧拼贴 · 进阶挑战',
    badge: '进阶',
    theme: 'teal'
  });

  ctx.fillStyle = COLORS.inkFaint;
  ctx.font = fontSpec(TYPE.micro, '600');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('Fluent 卡通风格 · 无尽谜题', W / 2, H - Math.max(12, insets.safeBottom + 8));
};

/** Welcome「今日挑战」card: date, size/difficulty, streak, and state pill. */
Render.prototype.drawDailyCard = function (x, y, w, h, daily) {
  var ctx = this.ctx;
  var self = this;
  var id = 'welcome_daily';
  var pressed = this.pressId === id;
  var scale = pressed ? (this.pressScale == null ? 0.92 : this.pressScale) : 1;
  var done = daily.status === 'done';
  ctx.save();
  if (pressed && Math.abs(scale - 1) > 0.001) {
    // Softer mapped scale so large cards don't jump
    var mapped = 0.985 + (scale - 0.92) * (0.03 / 0.11);
    ctx.translate(x + w / 2, y + h / 2 + (1 - scale) * h * 0.04);
    ctx.scale(mapped, mapped);
    ctx.translate(-(x + w / 2), -(y + h / 2));
  }
  paintSoftGlow(ctx, function (rx, ry, rw, rh, rr) { self.roundRect(rx, ry, rw, rh, rr); },
    x, y, w, h, 20, COLORS.orange, done ? 0.35 : 0.7, 0.15);
  var g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(1, done ? '#FFFDF7' : '#FFF6EE');
  this.fillRound(x, y, w, h, 20, g, hexRgba(COLORS.orange, 0.45), 2);
  // icon tile
  var tile = 44;
  var tx = x + 14, ty = y + (h - tile) / 2;
  this.fillRound(tx, ty, tile, tile, 14, COLORS.orangeSoft, hexRgba(COLORS.orange, 0.35), 2);
  var dayNum = +String(daily.key).slice(6, 8);
  this.drawCalendarIcon(tx + tile / 2, ty + tile / 2, 26, COLORS.orange, dayNum);
  // right-side state pill: if not done, styled as 3D arcade game button matching「开始闯关」
  var pillTxt, pillBg, pillFg;
  if (done) { pillTxt = this.fmtMs(daily.ms); pillBg = COLORS.sunnySoft; pillFg = '#B07A10'; }
  else if (daily.status === 'progress') { pillTxt = '继续'; pillBg = COLORS.orange; pillFg = '#FFFFFF'; }
  else { pillTxt = '去挑战'; pillBg = COLORS.orange; pillFg = '#FFFFFF'; }

  ctx.font = fontSpec(TYPE.label, '700');
  var ptw = ctx.measureText(pillTxt).width;

  if (done) {
    var pw = ptw + 44;
    var ph = 30;
    var px = x + w - 14 - pw;
    var py = y + (h - ph) / 2;
    this.fillRound(px, py, pw, ph, ph / 2, pillBg, hexRgba(COLORS.sunny, 0.6), 1.25);
    this.drawCheckDisc(px + 16, py + ph / 2, 8, COLORS.sunny, '#FFFFFF');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pillFg;
    ctx.fillText(pillTxt, px + 30 + ptw / 2, py + ph / 2 + 1);
  } else {
    // Tactile 3D arcade button matching「开始闯关」
    var pw = Math.max(76, ptw + 26);
    var ph = 34;
    var px = x + w - 14 - pw;
    var py = y + (h - ph) / 2;
    var pr = 14;
    var depth = 3;
    var pushY = pressed ? 2 : 0;
    var capH = ph - depth;

    // 1. Soft bottom ambient glow
    paintSoftGlow(ctx, function (rx, ry, rw, rh, rr) { self.roundRect(rx, ry, rw, rh, rr); },
      px, py + 1, pw, ph, pr, COLORS.orange, pressed ? 0.45 : 0.85, 0.2);

    // 2. 3D Bevel Base (bottom extrusion)
    this.fillRound(px, py + depth, pw, capH, pr, '#B8450A', '#8A3205', 1.0);

    // 3. Top Face (moves down by pushY on press)
    var faceY = py + pushY;
    var gp = ctx.createLinearGradient(px, faceY, px, faceY + capH);
    gp.addColorStop(0, pressed ? '#FFA05A' : '#FFB677');
    gp.addColorStop(0.45, pressed ? '#F57220' : '#FF8533');
    gp.addColorStop(1, pressed ? '#D95207' : '#E85E10');
    this.fillRound(px, faceY, pw, capH, pr, gp, 'rgba(255,255,255,0.45)', 1.25);

    // 4. Glossy Specular Arc (upper highlight)
    var specH = Math.round(capH * 0.4);
    var specG = ctx.createLinearGradient(px, faceY + 1, px, faceY + 1 + specH);
    specG.addColorStop(0, 'rgba(255, 255, 255, 0.48)');
    specG.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
    this.fillRound(px + 2, faceY + 1, pw - 4, specH, Math.max(4, pr - 2), specG);

    // 5. Typography with drop shadow
    var midY = faceY + capH / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fontSpec(TYPE.label, '700');
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillText(pillTxt, px + pw / 2, midY + 1.2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(pillTxt, px + pw / 2, midY);
  }
  // text column
  var textX = tx + tile + 12;
  var maxTextW = px - 8 - textX;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.orangeDeep;
  ctx.font = fontSpec(17, '700');
  var title = '今日挑战 · ' + daily.label;
  if (ctx.measureText(title).width > maxTextW) { ctx.font = fontSpec(15, '700'); }
  if (ctx.measureText(title).width > maxTextW) title = '今日挑战';
  ctx.fillText(title, textX, y + h / 2 - 11);
  ctx.font = fontSpec(TYPE.caption, '600');
  ctx.fillStyle = COLORS.inkMuted;
  var sub = daily.size + ' · ' + daily.diff + (done ? ' · 已完成' : '');
  var ly = y + h / 2 + 12;
  if (daily.streak > 0) {
    // flame + 连续 N 天 (flame is a canvas glyph, so measure text around it)
    var fl = 13;
    var stTxt = '连续 ' + daily.streak + ' 天';
    var subPart = sub + ' · ';
    var stW = ctx.measureText(stTxt).width + fl + 3;
    if (ctx.measureText(subPart).width + stW > maxTextW) subPart = '';
    var sx = textX;
    if (subPart) { ctx.fillText(subPart, sx, ly); sx += ctx.measureText(subPart).width; }
    this.drawFlameIcon(sx + fl / 2, ly - 1, fl, true);
    ctx.fillStyle = COLORS.orangeDeep;
    ctx.font = fontSpec(TYPE.caption, '700');
    ctx.fillText(stTxt, sx + fl + 3, ly);
  } else {
    var line2 = sub + ' · 每天一题，全国同题';
    if (ctx.measureText(line2).width > maxTextW) line2 = sub;
    ctx.fillText(line2, textX, ly);
  }
  ctx.restore();
  this.addHit(id, x, y, w, h);
};

