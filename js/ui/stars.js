/**
 * Star shape + star row (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var Render = require('./renderer.js').Render;
var COLORS = require('./theme.js').COLORS;
var hexRgba = require('./theme.js').hexRgba;

/* ================= 星星 / 连击 / 特别关 ================= */

/** Rounded 5-point star. filled=false → soft empty slot. */
Render.prototype.drawStar = function (cx, cy, r, filled, fill, stroke) {
  var ctx = this.ctx;
  if (r <= 0.5) return;
  ctx.save();
  ctx.beginPath();
  for (var i = 0; i < 10; i++) {
    var ang = -Math.PI / 2 + i * Math.PI / 5;
    var rad = i % 2 === 0 ? r : r * 0.48;
    var px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  if (filled) {
    var g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    g.addColorStop(0, '#FFE07A');
    g.addColorStop(1, fill || COLORS.sunny);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.14);
    ctx.strokeStyle = stroke || '#F0A020';
    ctx.stroke();
    // tiny gloss
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.arc(cx - r * 0.2, cy - r * 0.22, r * 0.13, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255,232,214,0.9)';
    ctx.fill();
    ctx.lineWidth = Math.max(1.25, r * 0.1);
    ctx.strokeStyle = hexRgba(COLORS.orange, 0.32);
    ctx.stroke();
  }
  ctx.restore();
};

/** Three stars (middle one larger and raised). bornAt>0 → pop in one after another. */
Render.prototype.drawStarRow = function (cx, cy, n, r, bornAt) {
  var age = bornAt ? (Date.now() - bornAt) / 1000 : 99;
  var xs = [-r * 2.3, 0, r * 2.3], dy = [r * 0.25, -r * 0.2, r * 0.25], rs = [r * 0.88, r * 1.1, r * 0.88];
  for (var i = 0; i < 3; i++) {
    this.drawStar(cx + xs[i], cy + dy[i], rs[i], false);
    if (i >= n) continue;
    var t = (age - 0.22 - i * 0.2) / 0.32;
    if (t <= 0) continue;
    var sc = t >= 1 ? 1 : (t < 0.6 ? (t / 0.6) * 1.25 : 1.25 - 0.25 * ((t - 0.6) / 0.4));
    this.drawStar(cx + xs[i], cy + dy[i], rs[i] * sc, true);
    if (t < 1.6) {
      var sa = 1 - Math.min(1, t / 1.6);
      this._drawSparkle(cx + xs[i] + rs[i] * 0.95, cy + dy[i] - rs[i] * 0.8, rs[i] * 0.42 * (0.6 + t * 0.4), sa, '#FFFFFF');
      this._drawSparkle(cx + xs[i] - rs[i] * 0.9, cy + dy[i] + rs[i] * 0.5, rs[i] * 0.3, sa, '#FFE27A');
    }
  }
};

