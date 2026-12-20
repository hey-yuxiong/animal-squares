/**
 * Home mascot / avatar logo drawing (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var Render = require('./renderer.js').Render;
var host = require('../platform/host.js');
var MASCOT_PALETTE = require('./theme.js').MASCOT_PALETTE;
var hexRgba = require('./theme.js').hexRgba;

/** Draw cartoon animal body; on non-WeChat hosts render crisp 3D animal medallion badge. */
Render.prototype.drawMascotLogo = function (cx, cy, size, animalName) {
  var ctx = this.ctx;
  var name = animalName || (this.mascot && this.mascot.animal) || 'fox';
  var pal = MASCOT_PALETTE[name] || MASCOT_PALETTE.fox;
  var s = size;

  // Non-WeChat hosts (YouTube Playables / Web): crisp 3D companion animal inside a creamy medallion
  if (!host.isWeChat()) {
    var img = this.animalImgs && this.animalImgs[name];
    var imgOk = !!(img && (img.naturalWidth || img.width) > 0 && img.complete !== false);
    if (imgOk) {
      ctx.save();
      ctx.translate(cx, cy);
      var outerR = s * 0.47;
      var innerR = s * 0.41;
      // soft bottom drop shadow
      ctx.beginPath();
      ctx.arc(0, s * 0.05, outerR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(180, 108, 60, 0.14)';
      ctx.fill();
      // white tactile badge ring
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = hexRgba(pal.body || '#FF8A4C', 0.32);
      ctx.lineWidth = Math.max(1.5, s * 0.025);
      ctx.stroke();
      // soft tinted pastel interior
      ctx.beginPath();
      ctx.arc(0, 0, innerR, 0, Math.PI * 2);
      ctx.fillStyle = hexRgba(pal.body || '#FF8A4C', 0.14);
      ctx.fill();
      // 3D companion sprite (aspect-preserving centered fit)
      var iw = img.naturalWidth || img.width || 1;
      var ih = img.naturalHeight || img.height || 1;
      var maxSide = innerR * 1.56;
      var scale = Math.min(maxSide / iw, maxSide / ih);
      var dw = iw * scale;
      var dh = ih * scale;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
      return;
    }
  }

  ctx.save();
  ctx.translate(cx, cy);

  // soft ground shadow
  this.ellipsePath(0, s * 0.42, s * 0.34, s * 0.08);
  ctx.fillStyle = 'rgba(232,93,117,0.14)';
  ctx.fill();

  // ears / fins / species features (face circle geometry stays fixed below)
  if (name === 'fox') {
    this._mascotTriEar(-s * 0.28, -s * 0.18, s * 0.2, pal);
    this._mascotTriEar(s * 0.28, -s * 0.18, s * 0.2, pal);
  } else if (name === 'owl') {
    this._mascotTriEar(-s * 0.24, -s * 0.22, s * 0.15, pal);
    this._mascotTriEar(s * 0.24, -s * 0.22, s * 0.15, pal);
  } else if (name === 'kangaroo') {
    this._mascotEar(-s * 0.22, -s * 0.26, s * 0.11, s * 0.3, -0.2, pal);
    this._mascotEar(s * 0.22, -s * 0.26, s * 0.11, s * 0.3, 0.2, pal);
  } else if (name === 'lion') {
    ctx.fillStyle = pal.mane;
    ctx.beginPath();
    for (var mi = 0; mi < 12; mi++) {
      var ma = (mi / 12) * Math.PI * 2;
      ctx.moveTo(Math.cos(ma) * s * 0.4 + s * 0.11, s * 0.04 + Math.sin(ma) * s * 0.38);
      ctx.arc(Math.cos(ma) * s * 0.4, s * 0.04 + Math.sin(ma) * s * 0.38, s * 0.11, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-s * 0.26, -s * 0.24, s * 0.1, 0, Math.PI * 2);
    ctx.moveTo(s * 0.36, -s * 0.24);
    ctx.arc(s * 0.26, -s * 0.24, s * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = pal.ear;
    ctx.fill();
  } else if (name === 'koala') {
    ctx.beginPath();
    ctx.arc(-s * 0.34, -s * 0.2, s * 0.19, 0, Math.PI * 2);
    ctx.moveTo(s * 0.53, -s * 0.2);
    ctx.arc(s * 0.34, -s * 0.2, s * 0.19, 0, Math.PI * 2);
    ctx.fillStyle = pal.ear; ctx.fill();
    ctx.strokeStyle = pal.outline; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath();
    ctx.arc(-s * 0.34, -s * 0.2, s * 0.1, 0, Math.PI * 2);
    ctx.moveTo(s * 0.44, -s * 0.2);
    ctx.arc(s * 0.34, -s * 0.2, s * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = pal.inner; ctx.fill();
  } else if (name === 'frog') {
    for (var fe = -1; fe <= 1; fe += 2) {
      ctx.beginPath(); ctx.arc(fe * s * 0.2, -s * 0.27, s * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = pal.ear; ctx.fill();
      ctx.strokeStyle = pal.outline; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(fe * s * 0.2, -s * 0.28, s * 0.075, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ctx.beginPath(); ctx.arc(fe * s * 0.2, -s * 0.275, s * 0.04, 0, Math.PI * 2);
      ctx.fillStyle = '#3B3B3B'; ctx.fill();
    }
  } else if (name === 'penguin') {
    for (var pf = -1; pf <= 1; pf += 2) {
      ctx.save(); ctx.translate(pf * s * 0.36, s * 0.1); ctx.rotate(pf * 0.35);
      this.ellipsePath(0, 0, s * 0.08, s * 0.2); ctx.fillStyle = pal.ear; ctx.fill(); ctx.restore();
      this.ellipsePath(pf * s * 0.13, s * 0.42, s * 0.1, s * 0.045); ctx.fillStyle = pal.feet; ctx.fill();
    }
  } else if (name === 'flamingo') {
    // long S-neck peeking above the hoodie (beak tip)
    ctx.beginPath();
    ctx.moveTo(-s * 0.06, -s * 0.28);
    ctx.quadraticCurveTo(-s * 0.2, -s * 0.5, -s * 0.02, -s * 0.58);
    ctx.quadraticCurveTo(s * 0.12, -s * 0.62, s * 0.16, -s * 0.5);
    ctx.quadraticCurveTo(s * 0.08, -s * 0.4, s * 0.04, -s * 0.28);
    ctx.closePath();
    ctx.fillStyle = pal.body; ctx.fill();
    ctx.strokeStyle = pal.outline; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.14, -s * 0.52); ctx.lineTo(s * 0.28, -s * 0.48); ctx.lineTo(s * 0.14, -s * 0.44);
    ctx.closePath(); ctx.fillStyle = pal.beak; ctx.fill();
  } else if (name === 'dolphin') {
    // dorsal fin
    ctx.beginPath();
    ctx.moveTo(-s * 0.04, -s * 0.3); ctx.quadraticCurveTo(0, -s * 0.55, s * 0.1, -s * 0.3);
    ctx.closePath(); ctx.fillStyle = pal.ear; ctx.fill();
    ctx.strokeStyle = pal.outline; ctx.lineWidth = 1.5; ctx.stroke();
  } else if (name === 'giraffe') {
    for (var gf = -1; gf <= 1; gf += 2) {
      ctx.beginPath();
      ctx.moveTo(gf * s * 0.12, -s * 0.28);
      ctx.lineTo(gf * s * 0.12, -s * 0.46);
      ctx.lineTo(gf * s * 0.2, -s * 0.46);
      ctx.lineTo(gf * s * 0.2, -s * 0.28);
      ctx.closePath(); ctx.fillStyle = pal.horn; ctx.fill();
      ctx.strokeStyle = pal.outline; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.arc(gf * s * 0.16, -s * 0.48, s * 0.045, 0, Math.PI * 2);
      ctx.fillStyle = pal.ear; ctx.fill();
      this._mascotEar(gf * s * 0.3, -s * 0.18, s * 0.1, s * 0.18, gf * 0.4, pal);
    }
  } else if (name === 'hedgehog') {
    // spiky back peeking above
    ctx.fillStyle = pal.spike;
    for (var hi = -3; hi <= 3; hi++) {
      ctx.beginPath();
      ctx.moveTo(hi * s * 0.07 - s * 0.03, -s * 0.22);
      ctx.lineTo(hi * s * 0.07, -s * 0.42 - Math.abs(hi) * s * 0.01);
      ctx.lineTo(hi * s * 0.07 + s * 0.03, -s * 0.22);
      ctx.closePath(); ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(-s * 0.26, -s * 0.2, s * 0.1, 0, Math.PI * 2);
    ctx.moveTo(s * 0.36, -s * 0.2);
    ctx.arc(s * 0.26, -s * 0.2, s * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = pal.ear; ctx.fill();
  } else if (name === 'turtle') {
    // no ears — shell ridge drawn with body markings
  } else {
    // panda / otter / raccoon / tiger round ears
    ctx.beginPath();
    ctx.arc(-s * 0.28, -s * 0.26, s * 0.14, 0, Math.PI * 2);
    ctx.moveTo(s * 0.42, -s * 0.26);
    ctx.arc(s * 0.28, -s * 0.26, s * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = pal.ear; ctx.fill();
    ctx.strokeStyle = pal.outline; ctx.lineWidth = 2; ctx.stroke();
    if (name === 'panda') {
      ctx.beginPath();
      ctx.arc(-s * 0.28, -s * 0.26, s * 0.14, 0, Math.PI * 2);
      ctx.moveTo(s * 0.42, -s * 0.26);
      ctx.arc(s * 0.28, -s * 0.26, s * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = '#5B3A8C'; ctx.fill();
    }
  }

  // body
  this.ellipsePath(0, s * 0.06, s * 0.38, s * 0.36);
  ctx.fillStyle = pal.body;
  ctx.fill();
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // body markings (under belly / face so the avatar circle is untouched)
  if (name === 'tiger') {
    ctx.strokeStyle = pal.stripe; ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.5, s * 0.035);
    ctx.beginPath();
    ctx.moveTo(-s * 0.07, -s * 0.27); ctx.lineTo(-s * 0.05, -s * 0.18);
    ctx.moveTo(0, -s * 0.29); ctx.lineTo(0, -s * 0.19);
    ctx.moveTo(s * 0.07, -s * 0.27); ctx.lineTo(s * 0.05, -s * 0.18);
    ctx.moveTo(-s * 0.36, s * 0.0); ctx.lineTo(-s * 0.27, s * 0.03);
    ctx.moveTo(s * 0.36, s * 0.0); ctx.lineTo(s * 0.27, s * 0.03);
    ctx.stroke(); ctx.lineCap = 'butt';
  } else if (name === 'giraffe') {
    ctx.fillStyle = pal.spot;
    this.ellipsePath(-s * 0.22, -s * 0.14, s * 0.07, s * 0.06); ctx.fill();
    this.ellipsePath(s * 0.24, s * 0.1, s * 0.08, s * 0.06); ctx.fill();
    this.ellipsePath(-s * 0.08, s * 0.22, s * 0.06, s * 0.05); ctx.fill();
  } else if (name === 'raccoon') {
    ctx.fillStyle = pal.mask;
    this.ellipsePath(-s * 0.14, -s * 0.18, s * 0.1, s * 0.06); ctx.fill();
    this.ellipsePath(s * 0.14, -s * 0.18, s * 0.1, s * 0.06); ctx.fill();
  } else if (name === 'turtle') {
    ctx.fillStyle = pal.shell;
    this.ellipsePath(0, -s * 0.02, s * 0.28, s * 0.18); ctx.fill();
    ctx.strokeStyle = pal.outline; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.14, -s * 0.02); ctx.lineTo(s * 0.14, -s * 0.02);
    ctx.moveTo(0, -s * 0.14); ctx.lineTo(0, s * 0.1);
    ctx.stroke();
  }

  // belly patch
  this.ellipsePath(0, s * 0.14, s * 0.22, s * 0.2);
  ctx.fillStyle = pal.belly;
  ctx.fill();

  // face circle region — slightly below geometric center so WeChat avatar
  // sits in the body's upper pocket instead of floating too high
  var fr = s * 0.24;
  var fy = s * 0.12;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, fy, fr, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (this.avatarReady && this.avatarImg && this.avatarImg.width) {
    var iw = this.avatarImg.width;
    var ih = this.avatarImg.height;
    var side = Math.min(iw, ih);
    var sx = (iw - side) / 2;
    var sy = (ih - side) / 2;
    ctx.drawImage(this.avatarImg, sx, sy, side, side, -fr, fy - fr, fr * 2, fr * 2);
  } else {
    // placeholder cute face
    ctx.fillStyle = '#FFE8D6';
    ctx.fillRect(-fr, fy - fr, fr * 2, fr * 2);
    ctx.fillStyle = '#5C4A3A';
    ctx.beginPath();
    ctx.arc(-fr * 0.35, fy - fr * 0.1, fr * 0.13, 0, Math.PI * 2);
    ctx.arc(fr * 0.35, fy - fr * 0.1, fr * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, fy + fr * 0.22, fr * 0.24, 0.1, Math.PI - 0.1);
    ctx.strokeStyle = '#E07A5F';
    ctx.lineWidth = Math.max(2, fr * 0.1);
    ctx.stroke();
  }
  ctx.restore();

  // face ring
  ctx.beginPath();
  ctx.arc(0, fy, fr, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, fy, fr, 0, Math.PI * 2);
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // fish eye sparkle / chick beak accents outside face for non-avatar readability when tiny — skip

  ctx.restore();
};

Render.prototype._mascotEar = function (x, y, w, h, rot, pal) {
  var ctx = this.ctx;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  this.ellipsePath(0, -h * 0.35, w * 0.55, h * 0.5);
  ctx.fillStyle = pal.ear;
  ctx.fill();
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 2;
  ctx.stroke();
  this.ellipsePath(0, -h * 0.32, w * 0.28, h * 0.32);
  ctx.fillStyle = '#FFB4C4';
  ctx.fill();
  ctx.restore();
};

Render.prototype._mascotTriEar = function (x, y, size, pal) {
  var ctx = this.ctx;
  ctx.beginPath();
  ctx.moveTo(x - size * 0.45, y + size * 0.2);
  ctx.lineTo(x, y - size * 0.85);
  ctx.lineTo(x + size * 0.45, y + size * 0.2);
  ctx.closePath();
  ctx.fillStyle = pal.ear;
  ctx.fill();
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 2;
  ctx.stroke();
};

