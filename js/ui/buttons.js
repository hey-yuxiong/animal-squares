/**
 * Buttons, icon buttons and toggle rows (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var Render = require('./renderer.js').Render;
var i18n = require('../platform/i18n.js');
var COLORS = require('./theme.js').COLORS;
var fillTextSpaced = require('./theme.js').fillTextSpaced;
var fontSpec = require('./theme.js').fontSpec;
var TYPE = require('./theme.js').TYPE;
var hexRgba = require('./theme.js').hexRgba;
var paintSoftGlow = require('./theme.js').paintSoftGlow;

Render.prototype.drawButton = function (x, y, w, h, label, style, id, fontPx, icon) {
  var ctx = this.ctx;
  var self = this;
  var r = h / 2;
  var pressed = id && this.pressId === id;
  var scale = pressed ? (this.pressScale == null ? 0.92 : this.pressScale) : 1;
  var cx = x + w / 2;
  var cy = y + h / 2;
  var glowStrength = pressed ? (0.4 + 0.35 * Math.max(0, Math.min(1, (scale - 0.88) / 0.16))) : 1;
  function rr(rx, ry, rw, rh, rad) { self.roundRect(rx, ry, rw, rh, rad); }
  ctx.save();
  if (pressed && Math.abs(scale - 1) > 0.001) {
    ctx.translate(cx, cy + (1 - scale) * h * 0.08);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
  }
  if (style === 'primary') {
    paintSoftGlow(ctx, rr, x, y, w, h, r, '#FF6B8A', glowStrength * 1.1, 0.25);
    var g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, pressed ? '#FF7A96' : '#FF9BB0');
    g.addColorStop(0.55, pressed ? '#F25578' : COLORS.accent);
    g.addColorStop(1, COLORS.accentDeep);
    this.fillRound(x, y, w, h, r, g, 'rgba(255,255,255,0.35)', 1.25);
    ctx.fillStyle = '#fff';
  } else if (style === 'teal') {
    paintSoftGlow(ctx, rr, x, y, w, h, r, '#2EC4B6', glowStrength, 0.2);
    var gt = ctx.createLinearGradient(x, y, x, y + h);
    gt.addColorStop(0, pressed ? '#4DD4C8' : COLORS.tealBright);
    gt.addColorStop(0.55, pressed ? '#26B5A8' : COLORS.teal);
    gt.addColorStop(1, COLORS.tealDeep);
    this.fillRound(x, y, w, h, r, gt, 'rgba(255,255,255,0.32)', 1.25);
    ctx.fillStyle = '#fff';
  } else if (style === 'purple') {
    paintSoftGlow(ctx, rr, x, y, w, h, r, '#9B7BFF', glowStrength, 0.2);
    var gp = ctx.createLinearGradient(x, y, x, y + h);
    gp.addColorStop(0, pressed ? '#9B7BFF' : '#B59BFF');
    gp.addColorStop(1, COLORS.purple);
    this.fillRound(x, y, w, h, r, gp, 'rgba(255,255,255,0.32)', 1.25);
    ctx.fillStyle = '#fff';
  } else if (style === 'orange') {
    paintSoftGlow(ctx, rr, x, y, w, h, r, '#FF8A3D', glowStrength * 1.15, 0.25);
    var go = ctx.createLinearGradient(x, y, x, y + h);
    go.addColorStop(0, pressed ? '#FF9A52' : COLORS.orangeBright);
    go.addColorStop(0.55, pressed ? '#F07828' : COLORS.orange);
    go.addColorStop(1, COLORS.orangeDeep);
    this.fillRound(x, y, w, h, r, go, 'rgba(255,255,255,0.35)', 1.25);
    ctx.fillStyle = '#fff';
  } else if (style === 'sunny') {
    paintSoftGlow(ctx, rr, x, y, w, h, r, '#FFC857', glowStrength, 0.2);
    var gs = ctx.createLinearGradient(x, y, x, y + h);
    gs.addColorStop(0, pressed ? '#FFD16A' : '#FFE08A');
    gs.addColorStop(1, COLORS.sunny);
    this.fillRound(x, y, w, h, r, gs, 'rgba(255,255,255,0.35)', 1.25);
    ctx.fillStyle = '#7A4E00';
  } else if (style === 'orangeSoft') {
    // 柔和次要入口：浅橙底 + 橙字 + 轻光晕，不抢「开始游戏」的视觉
    paintSoftGlow(ctx, rr, x, y, w, h, r, '#FF8A3D', glowStrength * 0.55, 0.15);
    this.fillRound(x, y, w, h, r, pressed ? '#FFDDC4' : COLORS.orangeSoft, hexRgba(COLORS.orange, 0.4), 1.25);
    ctx.fillStyle = COLORS.orangeDeep;
  } else if (style === 'ghost') {
    ctx.fillStyle = COLORS.accentDeep;
  } else if (style === 'disabled') {
    this.fillRound(x, y, w, h, r, '#F5EDE4', hexRgba('#FFD9B8', 0.55), 1);
    ctx.fillStyle = COLORS.inkFaint;
  } else {
    // secondary / settings-style pill — soft warm halo, orange text (no purple)
    paintSoftGlow(ctx, rr, x, y, w, h, r, '#FFB07A', glowStrength * 0.75, 0.15);
    this.fillRound(x, y, w, h, r, pressed ? '#FFF8F2' : COLORS.card, hexRgba('#FFD9B8', 0.7), 1.25);
    ctx.fillStyle = COLORS.orangeDeep;
  }
  var fpx = fontPx || Math.min(h * 0.38, 20);
  var dispLabel = i18n.tr(label);
  var gapPx = i18n.isEn() ? Math.min(fontPx ? 1.2 : 0.6, 0.6) : (fontPx ? 3 : 1.2);
  var iconReserve = icon ? Math.round(fpx * 1.45 + 10) : 0;
  var maxLabelW = Math.max(24, w - 18 - iconReserve);
  ctx.font = fontSpec(fpx, '700');
  while (fpx > 10 && (ctx.measureText(dispLabel).width + gapPx * Math.max(0, dispLabel.length - 1)) > maxLabelW) {
    fpx--;
    ctx.font = fontSpec(fpx, '700');
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  var textX = x + w / 2;
  if (icon === 'play') {
    // 小播放图标：明确告诉玩家「点这里会播放视频」
    var tw = ctx.measureText(dispLabel).width + gapPx * Math.max(0, dispLabel.length - 1);
    var ir = Math.round(fpx * 0.62);
    var total = ir * 2 + 8 + tw;
    var icx = x + w / 2 - total / 2 + ir;
    var icy = y + h / 2;
    var txtColor = ctx.fillStyle;
    ctx.beginPath();
    ctx.arc(icx, icy, ir, 0, Math.PI * 2);
    ctx.fillStyle = style === 'disabled' ? hexRgba('#D4896A', 0.18) : 'rgba(255,255,255,0.28)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(icx - ir * 0.32, icy - ir * 0.48);
    ctx.lineTo(icx + ir * 0.52, icy);
    ctx.lineTo(icx - ir * 0.32, icy + ir * 0.48);
    ctx.closePath();
    ctx.fillStyle = txtColor;
    ctx.fill();
    textX = icx + ir + 8 + tw / 2;
  } else if (icon === 'undo') {
    // 弯形撤销箭头：跟「撤销」二字一起居中，尺寸随按钮字号缩放
    var twU = ctx.measureText(dispLabel).width + gapPx * Math.max(0, dispLabel.length - 1);
    var isU = Math.round(fpx * 1.05);
    var gapU = Math.max(5, Math.round(fpx * 0.28));
    var totalU = isU + gapU + twU;
    var icyU = y + h / 2;
    var ix0 = x + w / 2 - totalU / 2;
    var txtColorU = ctx.fillStyle;
    this.drawUndoArrowIcon(ix0 + isU / 2, icyU, isU * 0.92, txtColorU);
    ctx.fillStyle = txtColorU;
    textX = ix0 + isU + gapU + twU / 2;
  } else if (icon === 'hint') {
    // 小灯泡：跟「提示」一起居中，暖橙区分功能
    var twH = ctx.measureText(dispLabel).width + gapPx * Math.max(0, dispLabel.length - 1);
    var isH = Math.round(fpx * 1.1);
    var gapH = Math.max(4, Math.round(fpx * 0.22));
    var totalH = isH + gapH + twH;
    var icyH = y + h / 2;
    var ixH = x + w / 2 - totalH / 2;
    var txtColorH = ctx.fillStyle;
    this.drawFluentBulbPlusIcon(ixH + isH / 2, icyH, isH * 0.95, txtColorH, COLORS.orange);
    ctx.fillStyle = txtColorH;
    textX = ixH + isH + gapH + twH / 2;
  }
  fillTextSpaced(ctx, dispLabel, textX, y + h / 2 + 1, gapPx);
  ctx.restore();
  if (id) this.addHit(id, x, y, w, h);
};

/** Round sticker icon button (white disc + soft colored glow), press-scales. */
Render.prototype.drawIconButton = function (x, y, size, glowHex, id, drawGlyph, badge) {
  var ctx = this.ctx;
  var pressed = id && this.pressId === id;
  var scale = pressed ? (this.pressScale == null ? 0.92 : this.pressScale) : 1;
  var cx = x + size / 2;
  var cy = y + size / 2;
  var r = size / 2;
  ctx.save();
  if (pressed && Math.abs(scale - 1) > 0.001) {
    ctx.translate(cx, cy + (1 - scale) * size * 0.06);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
  }
  // True circular soft glow (arc layers — not rounded-square expand)
  var strength = pressed ? 0.5 : 0.95;
  var layers = 14;
  var maxExpand = (15 + 0.2 * 4) * strength;
  var peak = 0.09 * strength;
  var i, t, expand, a;
  for (i = layers; i >= 1; i--) {
    t = i / layers;
    expand = maxExpand * t;
    a = peak * (1 - t) * (1 - t);
    if (a < 0.006) continue;
    ctx.beginPath();
    ctx.arc(cx, cy, r + expand, 0, Math.PI * 2);
    ctx.fillStyle = hexRgba(glowHex, a);
    ctx.fill();
  }
  // Circular white sticker body
  var g = ctx.createLinearGradient(x, y, x, y + size);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(1, pressed ? '#FFF1E6' : '#FFF8F2');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = hexRgba(glowHex, 0.35);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawGlyph.call(this, cx, cy, size * 0.5);
  if (badge != null) {
    var bs = 20;
    ctx.font = fontSpec(TYPE.badge, '700');
    var bwid = Math.max(bs, Math.ceil(ctx.measureText(String(badge.text)).width) + 10);
    var bx = x + size - bs + 5 - (bwid - bs) / 2;
    var by = y - 5;
    this.fillRound(bx, by, bwid, bs, bs / 2, badge.bg || COLORS.accent, '#fff', 2);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(badge.text), bx + bwid / 2, by + bs / 2 + 1);
  }
  ctx.restore();
  // Circular hit target (AABB pad for touch comfort; shape marks circle for hitTest)
  if (id) this.addHit(id, x - 6, y - 6, size + 12, size + 12, { shape: 'circle', cx: cx, cy: cy, r: r + 6 });
};

/** Settings-style row with a label and a trailing soft › (same card look as drawToggleRow). */
Render.prototype.drawLinkRow = function (x, y, w, h, label, id) {
  var ctx = this.ctx;
  this.fillRound(x, y, w, h, 16, COLORS.card, hexRgba(COLORS.orange, 0.4), 2);
  ctx.fillStyle = COLORS.orangeDeep;
  ctx.font = fontSpec(15, '700');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 16, y + h / 2);
  // trailing › : the soft back chevron mirrored (same stroke family as the corner icons)
  ctx.save();
  ctx.translate(x + w - 26, y + h / 2);
  ctx.scale(-1, 1);
  this.drawFluentBackIcon(0, 0, 16, COLORS.orangeDeep);
  ctx.restore();
  this.addHit(id, x, y, w, h);
  return { x: x, y: y, w: w, h: h };
};

Render.prototype.drawToggleRow = function (x, y, w, h, label, on, id) {
  var ctx = this.ctx;
  var pressed = id && this.pressId === id;
  this.fillRound(x, y, w, h, 16, COLORS.card, hexRgba(COLORS.orange, pressed ? 0.75 : 0.4), pressed ? 2.5 : 2);
  ctx.fillStyle = COLORS.orangeDeep;
  ctx.font = fontSpec(15, '700');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 16, y + h / 2);
  var tw = 52, th = 30;
  var tx = x + w - tw - 14;
  var ty = y + (h - th) / 2;
  this.fillRound(tx, ty, tw, th, th / 2, on ? COLORS.teal : '#E8DFD6');
  var knob = 24;
  var kx = on ? (tx + tw - knob - 3) : (tx + 3);
  this.fillRound(kx, ty + 3, knob, knob, knob / 2, '#fff');
  this.addHit(id, x, y, w, h, { on: on });
};

/**
 * Arcade/candy style game action button with 3D bevel depth, glossy highlight,
 * physical push-down feedback, strictly centered typography and optional corner badge.
 */
Render.prototype.drawGameButton = function (x, y, w, h, opts) {
  opts = opts || {};
  var ctx = this.ctx;
  var self = this;
  var id = opts.id;
  var pressed = id && this.pressId === id;
  var theme = opts.theme || 'orange';
  var r = Math.min(22, Math.round(h * 0.34));
  var depth = Math.max(4, Math.min(6, Math.round(h * 0.09)));

  // Physical press-down: surface shifts downward, leaving only thin base visible
  var pushY = pressed ? Math.round(depth * 0.75) : 0;
  var capH = h - depth;

  function rr(rx, ry, rw, rh, rad) { self.roundRect(rx, ry, rw, rh, rad); }

  ctx.save();

  // Glow colors & palette
  var glowHex, baseColor, strokeColor, grad0, gradMid, grad1;
  if (theme === 'teal') {
    glowHex = '#2EC4B6';
    baseColor = '#0F736A';
    strokeColor = '#0A524B';
    grad0 = pressed ? '#3ED4C6' : '#57E5D8';
    gradMid = pressed ? '#22BAAA' : '#2CCBBF';
    grad1 = pressed ? '#16998C' : '#1BA799';
  } else { // orange (default)
    glowHex = '#FF8A3D';
    baseColor = '#B8450A';
    strokeColor = '#8A3205';
    grad0 = pressed ? '#FFA05A' : '#FFB677';
    gradMid = pressed ? '#F57220' : '#FF8533';
    grad1 = pressed ? '#D95207' : '#E85E10';
  }

  // 1. Soft bottom ambient glow
  paintSoftGlow(ctx, rr, x, y + 2, w, h, r, glowHex, pressed ? 0.45 : 0.95, 0.22);

  // 2. 3D Bevel Base (bottom extrusion)
  this.fillRound(x, y + depth, w, capH, r, baseColor, strokeColor, 1.25);

  // 3. Top Face (moves down by pushY on press)
  var faceY = y + pushY;
  var g = ctx.createLinearGradient(x, faceY, x, faceY + capH);
  g.addColorStop(0, grad0);
  g.addColorStop(0.45, gradMid);
  g.addColorStop(1, grad1);
  this.fillRound(x, faceY, w, capH, r, g, 'rgba(255,255,255,0.42)', 1.5);

  // 4. Glossy Specular Arc (upper highlight)
  var specH = Math.max(10, Math.round(capH * 0.38));
  var specGrad = ctx.createLinearGradient(x, faceY + 2, x, faceY + 2 + specH);
  specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.46)');
  specGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0.18)');
  specGrad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
  this.fillRound(x + 3, faceY + 2, w - 6, specH, Math.max(6, r - 3), specGrad);

  // 5. Right-hand feature badge / tag (pinned to right side, does not disturb center alignment)
  if (opts.badge) {
    var bw = 38, bh = 18;
    var bx = x + w - bw - 10;
    var by = faceY + 8;
    this.fillRound(bx, by, bw, bh, 9, '#FFE08A', '#FFB020', 1.2);
    ctx.fillStyle = '#804A00';
    ctx.font = fontSpec(10, '700');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(opts.badge), bx + bw / 2, by + bh / 2 + 0.5);
  }

  // 6. Typography: Strictly centered on the button
  var titleX = x + w / 2;
  ctx.textAlign = 'center';
  var title = i18n.tr(opts.title || '');
  var subtitle = opts.subtitle ? i18n.tr(opts.subtitle) : '';
  var hasSubtitle = !!(subtitle && h >= 56);
  var maxBtnTextW = w - (opts.badge ? 62 : 28);

  if (hasSubtitle) {
    var titleFpx = Math.max(19, Math.min(23, Math.round(capH * 0.38)));
    var subFpx = Math.max(11, Math.min(13, Math.round(capH * 0.21)));
    ctx.font = fontSpec(titleFpx, '700');
    while (titleFpx > 14 && ctx.measureText(title).width > maxBtnTextW) { titleFpx--; ctx.font = fontSpec(titleFpx, '700'); }
    ctx.font = fontSpec(subFpx, '600');
    while (subFpx > 10 && ctx.measureText(subtitle).width > w - 24) { subFpx--; ctx.font = fontSpec(subFpx, '600'); }
    var totalTextH = titleFpx + subFpx + 4;
    var titleY = faceY + (capH - totalTextH) / 2 + titleFpx / 2;
    var subY = titleY + titleFpx / 2 + 4 + subFpx / 2;

    // Title shadow for 3D crispness
    ctx.font = fontSpec(titleFpx, '700');
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    fillTextSpaced(ctx, title, titleX, titleY + 1.2, 1.8);
    ctx.fillStyle = '#FFFFFF';
    fillTextSpaced(ctx, title, titleX, titleY, 1.8);

    // Subtitle
    ctx.font = fontSpec(subFpx, '600');
    ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
    fillTextSpaced(ctx, subtitle, titleX, subY, 0.8);
  } else {
    // Single compact title
    var singleFpx = Math.max(20, Math.min(25, Math.round(capH * 0.46)));
    var midY = faceY + capH / 2;
    ctx.font = fontSpec(singleFpx, '700');
    while (singleFpx > 14 && ctx.measureText(title).width > maxBtnTextW) { singleFpx--; ctx.font = fontSpec(singleFpx, '700'); }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    fillTextSpaced(ctx, title, titleX, midY + 1.2, 2.2);
    ctx.fillStyle = '#FFFFFF';
    fillTextSpaced(ctx, title, titleX, midY, 2.2);
  }

  ctx.restore();

  // 7. Register hit zone for touch interaction
  if (id) this.addHit(id, x, y, w, h);
};

