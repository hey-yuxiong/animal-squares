/**
 * Shared popup card, scrim, modal card and toast (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var Render = require('./renderer.js').Render;
var i18n = require('../platform/i18n.js');
var COLORS = require('./theme.js').COLORS;
var fillStickerText = require('./theme.js').fillStickerText;
var fontSpec = require('./theme.js').fontSpec;
var TYPE = require('./theme.js').TYPE;
var fitFont = require('./theme.js').fitFont;
var hexRgba = require('./theme.js').hexRgba;
var paintSoftGlow = require('./theme.js').paintSoftGlow;

Render.prototype.drawToast = function () {
  if (!this.toast.text || Date.now() > this.toast.until) return;
  var ctx = this.ctx, W = this.W, H = this.H;
  var tw = Math.min(300, W * 0.8);
  ctx.font = fontSpec(TYPE.body, '700');
  // wrap into up to 3 lines (word-aware for English, character-aware for CJK)
  var rawToast = i18n.tr(this.toast.text);
  var paras = rawToast.split('\n');
  var lines = [];
  for (var pi = 0; pi < paras.length; pi++) {
    var wrappedPara = this._wrapLines(paras[pi], tw - 28, 3);
    for (var wi = 0; wi < wrappedPara.length; wi++) lines.push(wrappedPara[wi]);
  }
  if (lines.length > 3) { lines = lines.slice(0, 3); lines[2] = lines[2].slice(0, -1) + '…'; }
  var th = 20 + lines.length * 20;
  var tx = (W - tw) / 2;
  var ty = H * 0.42;
  this.fillRound(tx, ty, tw, th, Math.min(20, th / 2), this.toast.soft ? COLORS.toastSoft : COLORS.accentDeep);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (var j = 0; j < lines.length; j++) {
    ctx.fillText(lines[j], W / 2, ty + 20 + j * 20);
  }
};

/** Shared 浅奶油雾面 scrim for every popup (matches the win overlay). p = 0..1 */
/** Unified popup width: ~82% of screen, capped, leaves gap vs wide boards. */
Render.prototype.popupWidth = function () {
  var W = this.W;
  return Math.min(300, Math.round(W * 0.82), W - 56);
};

/**
 * Floating popup card: soft orange glow + light drop shadow + warm stroke.
 * Keeps all sheets visually above the board without a hard ring.
 */
Render.prototype.drawPopupCard = function (cx, cy, cw, ch, radius, strokeHex) {
  var ctx = this.ctx;
  var self = this;
  radius = radius == null ? 24 : radius;
  strokeHex = strokeHex || COLORS.orange;
  // Soft warm bloom (wide, low-alpha) — no hard drop / bottom offset shadow
  var rr = function (rx, ry, rw, rh, r) { self.roundRect(rx, ry, rw, rh, r); };
  // Extra-wide faint wash first
  var i, t, expand, a, layers = 18, maxE = 28, peak = 0.055;
  for (i = layers; i >= 1; i--) {
    t = i / layers;
    expand = maxE * t;
    a = peak * (1 - t) * (1 - t);
    if (a < 0.004) continue;
    rr(cx - expand, cy - expand, cw + expand * 2, ch + expand * 2, radius + expand * 0.55);
    ctx.fillStyle = hexRgba(COLORS.orangeBright, a);
    ctx.fill();
  }
  paintSoftGlow(ctx, rr, cx, cy, cw, ch, radius, COLORS.sunny, 0.85, 0.12);
  paintSoftGlow(ctx, rr, cx, cy, cw, ch, radius, COLORS.orange, 0.55, 0.08);
  // Thin cream-warm rim (~1.5px); bloom / soft glow above stay the same
  this.fillRound(cx, cy, cw, ch, radius, COLORS.card, hexRgba(strokeHex, 0.45), 1.5);
};

Render.prototype.drawScrim = function (p) {
  if (p == null) p = 1;
  var sc = this.stageScale || 1;
  var ox = (this.stageX || 0) / sc;
  var oy = (this.stageY || 0) / sc;
  var fullW = (this.viewW || this.W) / sc;
  var fullH = (this.viewH || this.H) / sc;
  // 浅奶油雾面: soft cream frosted wash — spans full viewport seamlessly on desktop
  this.ctx.fillStyle = 'rgba(255,248,240,' + (0.72 * Math.max(0, Math.min(1, p))) + ')';
  this.ctx.fillRect(-ox, -oy, fullW, fullH);
};

Render.prototype.drawModalCard = function (title, bodyLines, buttons) {
  var ctx = this.ctx, W = this.W, H = this.H;
  var slide = 0;
  var dim = 0.45;
  if (this.transition && this.transition.kind === 'sheet') {
    var p = this.transition.progress != null ? this.transition.progress : 1;
    slide = (1 - p) * 28;
    dim = 0.45 * p;
  }
  this.drawScrim(dim / 0.45);
  var cw = this.popupWidth();
  // Body copy at TYPE.body; a line too wide for the card wraps (at ' · ' first) instead of overflowing.
  ctx.font = fontSpec(TYPE.body, '600');
  var maxBodyW = cw - 36, wrapped = [];
  for (var bi = 0; bi < bodyLines.length; bi++) {
    var bl = i18n.tr(String(bodyLines[bi]));
    if (ctx.measureText(bl).width <= maxBodyW) { wrapped.push(bl); continue; }
    var parts = bl.split(' · ');
    if (parts.length > 1) {
      var cur = parts[0];
      for (var pj = 1; pj < parts.length; pj++) {
        if (ctx.measureText(cur + ' · ' + parts[pj]).width <= maxBodyW) cur += ' · ' + parts[pj];
        else { wrapped.push(cur); cur = parts[pj]; }
      }
      wrapped.push(cur);
    } else {
      wrapped = wrapped.concat(this._wrapLines(bl, maxBodyW, 2));
    }
  }
  bodyLines = wrapped;
  // Extra vertical padding so title / body / buttons don't feel cramped
  var ch = 72 + bodyLines.length * 24 + buttons.length * 58 + 28;
  var cx = (W - cw) / 2;
  var cy = (H - ch) / 2 + slide;
  this.drawPopupCard(cx, cy, cw, ch, 24, COLORS.orange);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = fontSpec(20, '700');
  fillStickerText(ctx, title, W / 2, cy + 26, {
    gap: 1.5,
    strokeWidth: 6,
    fill: COLORS.orangeDeep
  });
  ctx.fillStyle = COLORS.inkBody;
  var i;
  for (i = 0; i < bodyLines.length; i++) {
    fitFont(ctx, bodyLines[i], TYPE.body, '600', cw - 36, TYPE.caption);
    ctx.fillText(bodyLines[i], W / 2, cy + 64 + i * 24);
  }
  var by = cy + 64 + bodyLines.length * 24 + 20;
  for (i = 0; i < buttons.length; i++) {
    var b = buttons[i];
    this.drawButton(cx + 24, by, cw - 48, 46, b.label, b.style || 'secondary', b.id, null, b.icon);
    by += 58;
  }
};

