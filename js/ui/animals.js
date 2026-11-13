/**
 * Animal sticker / shiny / mystery-badge drawing shared by board and 图鉴 (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var Render = require('./renderer.js').Render;
var ANIMAL_NAMES = require('./theme.js').ANIMAL_NAMES;
var COLORS = require('./theme.js').COLORS;
var fontSpec = require('./theme.js').fontSpec;
var hexRgba = require('./theme.js').hexRgba;

/* ================= 闪光版 (canvas only, no new assets) ================= */

/** Gold-tinted copy of an animal sticker, cached per name (null if offscreen canvas unsupported). */
Render.prototype._shinyImg = function (name) {
  if (!this._shinyCache) this._shinyCache = {};
  if (this._shinyCache[name] !== undefined) return this._shinyCache[name];
  var img = this.animalImgs[name];
  if (!img || !img.width) return null; // not loaded yet: retry next frame
  var out = null;
  try {
    var off = (typeof wx !== 'undefined' && typeof wx.createCanvas === 'function')
      ? wx.createCanvas()
      : ((typeof document !== 'undefined' && document.createElement) ? document.createElement('canvas') : null);
    var S = Math.min(256, img.width);
    if (off) { off.width = S; off.height = S; } // size first, then grab the context
    var c = off && off.getContext ? off.getContext('2d') : null;
    if (c && off.width === S && off.height === S) {
      try { c.setTransform(1, 0, 0, 1, 0, 0); } catch (e0) {}
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, S, S);
      c.drawImage(img, 0, 0, S, S);
      c.globalCompositeOperation = 'source-atop';
      var g = c.createLinearGradient(0, 0, S, S);
      g.addColorStop(0, 'rgba(255,232,130,0.6)');
      g.addColorStop(0.5, 'rgba(255,192,50,0.5)');
      g.addColorStop(1, 'rgba(255,165,30,0.56)');
      c.fillStyle = g;
      c.fillRect(0, 0, S, S);
      // soft diagonal sheen
      var sh = c.createLinearGradient(S * 0.15, 0, S * 0.65, S);
      sh.addColorStop(0, 'rgba(255,255,255,0)');
      sh.addColorStop(0.45, 'rgba(255,255,255,0.38)');
      sh.addColorStop(0.55, 'rgba(255,255,255,0.38)');
      sh.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = sh;
      c.fillRect(0, 0, S, S);
      c.globalCompositeOperation = 'source-over';
      out = off;
    }
  } catch (e) { out = null; }
  this._shinyCache[name] = out;
  return out;
};

/** Twinkling sparkles around a shiny animal (centre cx, cy; sticker size). */
Render.prototype._drawShinySparkles = function (cx, cy, size, t) {
  var spots = [[-0.42, -0.36, 0.16, 0], [0.44, -0.18, 0.12, 1.7], [0.30, 0.42, 0.10, 3.1], [-0.36, 0.34, 0.08, 4.4]];
  for (var i = 0; i < spots.length; i++) {
    var sp = spots[i];
    var tw = 0.5 + 0.5 * Math.sin(t * 3.2 + sp[3]);
    this._drawSparkle(cx + sp[0] * size, cy + sp[1] * size, size * sp[2] * (0.55 + 0.45 * tw), 0.35 + 0.65 * tw,
      i % 2 ? '#FFFFFF' : '#FFE27A');
  }
};

/** Draw an animal sticker at (x, y, size); shiny → gold tint + glow + twinkles. */
Render.prototype._drawAnimalSticker = function (name, x, y, size, shiny) {
  var ctx = this.ctx;
  var img = this.animalImgs[name];
  if (!img || !img.width) {
    ctx.font = Math.round(size * 0.6) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🐾', x + size / 2, y + size / 2);
    return;
  }
  if (!shiny) {
    try { ctx.drawImage(img, x, y, size, size); } catch (e) {}
    return;
  }
  var simg = this._shinyImg(name) || img;
  // soft gold halo (radial gradient — cheaper and more portable than shadowBlur)
  var hcx = x + size / 2, hcy = y + size / 2, pulse = 0.85 + 0.15 * Math.sin(Date.now() / 420);
  var halo = ctx.createRadialGradient(hcx, hcy, size * 0.22, hcx, hcy, size * 0.62);
  halo.addColorStop(0, 'rgba(255,214,90,' + (0.42 * pulse).toFixed(3) + ')');
  halo.addColorStop(1, 'rgba(255,214,90,0)');
  ctx.save();
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(hcx, hcy, size * 0.62, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  try { ctx.drawImage(simg, x, y, size, size); } catch (e2) {}
  this._drawShinySparkles(x + size / 2, y + size / 2, size, Date.now() / 1000);
};

Render.prototype._drawAnimalInRect = function (rect, rx, ry, rw, rh, cs) {
  var name = ANIMAL_NAMES[(rect.animalIndex != null ? rect.animalIndex : 0) % ANIMAL_NAMES.length];
  var img = this.animalImgs[name];
  var minSide = Math.min(rw, rh);
  var size = Math.round(minSide * 0.62);
  size = Math.max(16, Math.min(size, Math.round(cs * 1.45), Math.floor(minSide * 0.82)));
  if (rect.w === 1 && rect.h === 1) size = Math.max(12, Math.min(Math.round(minSide * 0.62), cs - 10));
  var ax = rx + rw / 2 - size / 2;
  var ay = ry + rh / 2 - size / 2;
  var ctx = this.ctx;
  ctx.save();
  if (rect.w === 1 && rect.h === 1 && !rect.shiny) ctx.globalAlpha = 0.82;
  if (img && img.width) {
    this._drawAnimalSticker(name, ax, ay, size, !!rect.shiny);
  } else {
    ctx.font = size * 0.7 + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🐾', rx + rw / 2, ry + rh / 2);
  }
  ctx.restore();
};

/* ================= 动物图鉴 ================= */

/**
 * Locked 图鉴 slot: one uniform "mystery friend" badge, identical for every animal
 * so nothing about the shape is given away. Warm tinted disc + soft paw print + a
 * small "?" tag. Pure vector, no offscreen canvas.
 */
Render.prototype._drawMysteryBadge = function (cx, cy, size) {
  var ctx = this.ctx;
  var r = size * 0.46;
  ctx.save();
  // disc
  var g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  g.addColorStop(0, '#FFEBD6');
  g.addColorStop(1, '#FFD9BA');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = Math.max(1.5, size * 0.03);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(cx, cy, r - ctx.lineWidth * 0.5, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = hexRgba(COLORS.orange, 0.28);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  // paw print
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  var pcx = cx, pcy = cy + size * 0.07;
  this.ellipsePath(pcx, pcy, size * 0.15, size * 0.125);
  ctx.fill();
  var toes = [[-0.17, -0.12, 0.062], [-0.065, -0.205, 0.068], [0.065, -0.205, 0.068], [0.17, -0.12, 0.062]];
  for (var i = 0; i < toes.length; i++) {
    ctx.beginPath();
    ctx.arc(pcx + toes[i][0] * size, pcy + toes[i][1] * size, toes[i][2] * size, 0, Math.PI * 2);
    ctx.fill();
  }
  // "?" tag at the lower right
  var tr = Math.max(8, size * 0.15);
  var tx = cx + r * 0.68, ty = cy + r * 0.68;
  ctx.fillStyle = COLORS.orange;
  ctx.beginPath(); ctx.arc(tx, ty, tr, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = fontSpec(Math.round(tr * 1.3), '700');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', tx, ty + tr * 0.06);
  ctx.restore();
};

/** Draw one unlocked animal, or the shared mystery badge when locked. */
Render.prototype._drawCollectionAnimal = function (name, cx, cy, size, unlocked, shiny) {
  var ctx = this.ctx;
  if (!unlocked) { this._drawMysteryBadge(cx, cy, size); return; }
  var img = this.animalImgs[name];
  if (img && img.width) { this._drawAnimalSticker(name, cx - size / 2, cy - size / 2, size, !!shiny); return; }
  ctx.font = Math.round(size * 0.6) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🐾', cx, cy);
};

