/**
 * Combo pop, confetti and sparkle effects (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var Render = require('./renderer.js').Render;
var COLORS = require('./theme.js').COLORS;
var fillStickerText = require('./theme.js').fillStickerText;
var fontSpec = require('./theme.js').fontSpec;

/** One soft 4-point twinkle star. */
Render.prototype._drawSparkle = function (x, y, r, alpha, color) {
  if (r <= 0.5 || alpha <= 0.02) return;
  var ctx = this.ctx, k = r * 0.22;
  ctx.save();
  ctx.globalAlpha *= Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = color || '#FFF3B0';
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + k, y - k, x + r, y);
  ctx.quadraticCurveTo(x + k, y + k, x, y + r);
  ctx.quadraticCurveTo(x - k, y + k, x - r, y);
  ctx.quadraticCurveTo(x - k, y - k, x, y - r);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(x, y, r * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
};

/** 连击 pop: text rises from the placed rect + sparkles burst out. */
Render.prototype.spawnComboPop = function (rect, n, text) {
  var bl = this.boardLayout;
  if (!bl || !rect) return;
  if (!this.comboPops) this.comboPops = [];
  var cx = bl.x + (rect.c + rect.w / 2) * bl.cell;
  var cy = bl.y + (rect.r + rect.h / 2) * bl.cell;
  var sparks = [], k = Math.min(10, 4 + n);
  for (var i = 0; i < k; i++) {
    var a = (i / k) * Math.PI * 2 + Math.random() * 0.5;
    sparks.push({ a: a, d: bl.cell * (0.7 + Math.random() * 0.7), r: 3 + Math.random() * 3, c: i % 2 ? '#FFFFFF' : '#FFD35A' });
  }
  this.comboPops.push({ x: cx, y: cy, n: n, text: text, born: Date.now(), life: 900, sparks: sparks });
  if (this.comboPops.length > 4) this.comboPops.shift();
};

Render.prototype.drawComboPops = function () {
  var list = this.comboPops;
  if (!list || !list.length) return;
  var ctx = this.ctx, W = this.W, now = Date.now(), keep = [];
  for (var i = 0; i < list.length; i++) {
    var p = list[i], age = now - p.born;
    if (age > p.life) continue;
    keep.push(p);
    var u = age / p.life;
    // sparkles: quick burst, fade
    for (var j = 0; j < p.sparks.length; j++) {
      var sp = p.sparks[j], e = 1 - Math.pow(1 - Math.min(1, u * 1.6), 3);
      this._drawSparkle(p.x + Math.cos(sp.a) * sp.d * e, p.y + Math.sin(sp.a) * sp.d * e, sp.r * (1 - u * 0.6), 1 - u, sp.c);
    }
    // text: pop scale 0.6 → 1.15 → 1, rise ~34px, fade in the last 35%
    var sc = u < 0.18 ? 0.6 + (u / 0.18) * 0.55 : (u < 0.32 ? 1.15 - ((u - 0.18) / 0.14) * 0.15 : 1);
    var alpha = u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1;
    var ty = p.y - 10 - 34 * (1 - Math.pow(1 - u, 2));
    var fs = Math.min(26, 17 + p.n * 1.2);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = fontSpec(fs, '700');
    var tw = ctx.measureText(p.text).width;
    var tx = Math.max(tw / 2 + 12, Math.min(W - tw / 2 - 12, p.x));
    ctx.translate(tx, ty);
    ctx.scale(sc, sc);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fillStickerText(ctx, p.text, 0, 0, { gap: 1, strokeWidth: 6, fill: p.n >= 6 ? '#E84A6A' : COLORS.orangeDeep });
    ctx.restore();
  }
  this.comboPops = keep;
};

/** Spawn flying crystal shards, frost ring and sparkle stars when an ice cell breaks. */
Render.prototype.spawnIceBreak = function (r, c) {
  if (!this.iceBreaks) this.iceBreaks = [];
  var shards = [], sparks = [];
  var palette = ['#FFFFFF', '#E8F7FF', '#B8E5FF', '#82CCF9'];
  for (var i = 0; i < 10; i++) {
    var ang = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
    shards.push({
      ang: ang,
      dist: 0.52 + Math.random() * 0.62,
      sz: 0.09 + Math.random() * 0.075,
      rot0: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 9,
      grav: 0.25 + Math.random() * 0.22,
      col: palette[i % palette.length]
    });
  }
  for (var s = 0; s < 4; s++) {
    var sa = (s / 4) * Math.PI * 2 + 0.35 + (Math.random() - 0.5) * 0.4;
    sparks.push({ ang: sa, dist: 0.48 + Math.random() * 0.36, sz: 0.11 + Math.random() * 0.06 });
  }
  this.iceBreaks.push({ r: r, c: c, born: Date.now(), life: 480, shards: shards, sparks: sparks });
  if (this.iceBreaks.length > 8) this.iceBreaks.shift();
};

Render.prototype.drawIceBreaks = function () {
  var list = this.iceBreaks;
  var bl = this.boardLayout;
  if (!list || !list.length || !bl || !bl.cell) return;
  var ctx = this.ctx, cs = bl.cell, now = Date.now(), keep = [];
  for (var i = 0; i < list.length; i++) {
    var b = list[i], age = now - b.born;
    if (age < 0 || age > b.life) continue;
    keep.push(b);
    var u = age / b.life;
    var cx = bl.x + (b.c + 0.5) * cs;
    var cy = bl.y + (b.r + 0.5) * cs;

    // 1. Frost mist puff + shockwave ring (first 70% of animation)
    if (u < 0.72) {
      var ru = u / 0.72;
      var easeR = 1 - Math.pow(1 - ru, 3);
      var rad = cs * (0.28 + 0.55 * easeR);
      ctx.save();
      ctx.globalAlpha = (1 - ru) * 0.55;
      ctx.fillStyle = '#E6F7FF';
      ctx.beginPath(); ctx.arc(cx, cy, rad * 0.78, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7EC8F5';
      ctx.lineWidth = Math.max(1.2, cs * 0.06 * (1 - ru));
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // 2. Flying triangular ice shards with gentle gravity & spin
    var easeOut = 1 - Math.pow(1 - u, 2.4);
    var shardAlpha = u < 0.55 ? 1 : Math.max(0, 1 - (u - 0.55) / 0.45);
    for (var j = 0; j < b.shards.length; j++) {
      var sh = b.shards[j];
      var d = sh.dist * cs * easeOut;
      var sx = cx + Math.cos(sh.ang) * d;
      var sy = cy + Math.sin(sh.ang) * d + sh.grav * cs * u * u;
      var sr = Math.max(2, sh.sz * cs * (1 - u * 0.35));
      ctx.save();
      ctx.globalAlpha = shardAlpha * 0.92;
      ctx.translate(sx, sy);
      ctx.rotate(sh.rot0 + sh.vr * u);
      ctx.fillStyle = sh.col;
      ctx.strokeStyle = 'rgba(110, 182, 232, 0.72)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, -sr);
      ctx.lineTo(sr * 0.85, sr * 0.7);
      ctx.lineTo(-sr * 0.75, sr * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3. Sparkle 4-point ice stars
    for (var k = 0; k < b.sparks.length; k++) {
      var sp = b.sparks[k];
      var sd = sp.dist * cs * easeOut;
      this._drawSparkle(cx + Math.cos(sp.ang) * sd, cy + Math.sin(sp.ang) * sd,
        Math.max(2, sp.sz * cs * (1 - u * 0.5)), 1 - u, '#FFFFFF');
    }
  }
  this.iceBreaks = keep;
};

Render.prototype.spawnConfetti = function (n, soft) {
  n = n || 90;
  var W = this.W;
  var speed = soft ? 0.55 : 1;
  var sizeMul = soft ? 0.7 : 1;
  var lifeMul = soft ? 0.75 : 1;
  var alpha = soft ? 0.72 : 1;
  for (var i = 0; i < n; i++) {
    this.confetti.push({
      x: Math.random() * W,
      y: -20 - Math.random() * 60,
      vx: (Math.random() - 0.5) * 120 * speed,
      vy: (60 + Math.random() * 180) * speed,
      size: (3.5 + Math.random() * 5) * sizeMul,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 5 * speed,
      color: 'hsl(' + Math.floor(Math.random() * 360) + ',85%,68%)',
      life: (2.2 + Math.random() * 1.6) * lifeMul,
      alpha: alpha
    });
  }
};

Render.prototype.updateConfetti = function (dt) {
  var H = this.H;
  var next = [];
  for (var i = 0; i < this.confetti.length; i++) {
    var p = this.confetti[i];
    p.life -= dt;
    if (p.life <= 0 || p.y > H + 40) continue;
    p.vy += 280 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    next.push(p);
  }
  this.confetti = next;
};

Render.prototype.drawConfetti = function () {
  var ctx = this.ctx;
  for (var i = 0; i < this.confetti.length; i++) {
    var p = this.confetti[i];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.min(1, p.life) * (p.alpha != null ? p.alpha : 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
};

