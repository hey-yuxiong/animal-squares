/**
 * Scene background + motif drawing (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var Render = require('./renderer.js').Render;
var COLORS = require('./theme.js').COLORS;
var hexRgba = require('./theme.js').hexRgba;

Render.prototype.drawBg = function (theme) {
  var ctx = this.ctx;
  var W = Number(this.W) || (this.canvas && Number(this.canvas.width)) || 375;
  var H = Number(this.H) || (this.canvas && Number(this.canvas.height)) || 667;
  if (isNaN(W) || W <= 0) W = 375;
  if (isNaN(H) || H <= 0) H = 667;

  var blobs = theme ? theme.blobs : ['#FFC857', '#9B7BFF', '#2EC4B6'];
  var blobA = theme ? [0.38, 0.26, 0.24] : [0.35, 0.22, 0.16];
  ctx.fillStyle = theme ? theme.bg : COLORS.bg;
  ctx.fillRect(0, 0, W, H);

  // soft blobs (safe against non-finite or zero-radius errors on iOS WebKit)
  try {
    var r1 = Math.max(1, W * 0.55);
    var g1 = ctx.createRadialGradient(W * 0.12, 0, 0, W * 0.12, 0, r1);
    g1.addColorStop(0, hexRgba(blobs[0], blobA[0]));
    g1.addColorStop(1, hexRgba(blobs[0], 0));
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    var r2 = Math.max(1, W * 0.5);
    var g2 = ctx.createRadialGradient(W * 0.88, H * 0.08, 0, W * 0.88, H * 0.08, r2);
    g2.addColorStop(0, hexRgba(blobs[1], blobA[1]));
    g2.addColorStop(1, hexRgba(blobs[1], 0));
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    var r3 = Math.max(1, W * 0.55);
    var g3 = ctx.createRadialGradient(W * 0.5, H, 0, W * 0.5, H, r3);
    g3.addColorStop(0, hexRgba(blobs[2], blobA[2]));
    g3.addColorStop(1, hexRgba(blobs[2], 0));
    ctx.fillStyle = g3;
    ctx.fillRect(0, 0, W, H);
  } catch (eGrad) {}

  if (theme && theme.motif) {
    try { this.drawSceneMotif(theme); } catch (eMotif) {}
  }
};

/* Fixed (deterministic) motif spots, normalized; kept near edges so the board stays clean. */
var MOTIF_SPOTS = [
  [0.06, 0.30, 1.0], [0.93, 0.26, 0.8], [0.04, 0.55, 0.7], [0.95, 0.50, 1.1],
  [0.07, 0.78, 0.9], [0.92, 0.74, 0.75], [0.18, 0.90, 1.2], [0.36, 0.95, 0.8],
  [0.62, 0.93, 1.0], [0.82, 0.90, 0.85], [0.50, 0.985, 0.7], [0.03, 0.42, 0.6],
  [0.97, 0.62, 0.6], [0.28, 0.17, 0.6], [0.72, 0.15, 0.7]
];

/** Light decorative motif drawn with canvas primitives (no images). */
Render.prototype.drawSceneMotif = function (theme) {
  var ctx = this.ctx, W = this.W, H = this.H;
  var base = Math.max(10, Math.min(18, W * 0.04));
  var col = theme.frame;
  var col2 = theme.blobs[0];
  ctx.save();
  for (var i = 0; i < MOTIF_SPOTS.length; i++) {
    var sp = MOTIF_SPOTS[i];
    var x = sp[0] * W, y = sp[1] * H, s = base * sp[2];
    var rot = (i * 0.9) % (Math.PI * 2);
    ctx.globalAlpha = 0.30;
    if (theme.motif === 'grass') {
      // little grass tuft: three soft blades
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.6, s * 0.16); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - s * 0.3, y + s * 0.4); ctx.quadraticCurveTo(x - s * 0.35, y - s * 0.1, x - s * 0.55, y - s * 0.4);
      ctx.moveTo(x, y + s * 0.4); ctx.quadraticCurveTo(x + s * 0.02, y - s * 0.2, x, y - s * 0.6);
      ctx.moveTo(x + s * 0.3, y + s * 0.4); ctx.quadraticCurveTo(x + s * 0.35, y - s * 0.1, x + s * 0.55, y - s * 0.35);
      ctx.stroke();
    } else if (theme.motif === 'bubbles') {
      // cluster of soft bubbles (filled, with a white shine) — no strokes/tails
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, s * 0.36, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x - s * 0.5, y - s * 0.55, s * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + s * 0.12, y - s * 0.9, s * 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.55; ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(x - s * 0.12, y - s * 0.13, s * 0.1, 0, Math.PI * 2); ctx.fill();
    } else if (theme.motif === 'leaves') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.55);
      ctx.quadraticCurveTo(s * 0.45, 0, 0, s * 0.55);
      ctx.quadraticCurveTo(-s * 0.45, 0, 0, -s * 0.55);
      ctx.fill();
      ctx.globalAlpha = 0.5; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(1, s * 0.07);
      ctx.beginPath(); ctx.moveTo(0, -s * 0.4); ctx.lineTo(0, s * 0.45); ctx.stroke();
      ctx.restore();
    } else if (theme.motif === 'snow') {
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.4, s * 0.1); ctx.lineCap = 'round';
      ctx.beginPath();
      for (var k = 0; k < 3; k++) {
        var a = rot + k * Math.PI / 3;
        ctx.moveTo(x - Math.cos(a) * s * 0.45, y - Math.sin(a) * s * 0.45);
        ctx.lineTo(x + Math.cos(a) * s * 0.45, y + Math.sin(a) * s * 0.45);
      }
      ctx.stroke();
    } else if (theme.motif === 'flowers') {
      ctx.fillStyle = col;
      for (var pk = 0; pk < 5; pk++) {
        var pa = rot + pk * Math.PI * 2 / 5;
        ctx.beginPath(); ctx.arc(x + Math.cos(pa) * s * 0.28, y + Math.sin(pa) * s * 0.28, s * 0.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 0.5; ctx.fillStyle = col2;
      ctx.beginPath(); ctx.arc(x, y, s * 0.15, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
};

