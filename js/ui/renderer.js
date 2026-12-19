/**
 * Render core: canvas + layout, image loading, toast, hit zones, path helpers.
 * Scene / widget drawing is added onto Render.prototype by the mixin files (see js/ui/index.js).
 * (Split out of the former js/render.js; code unchanged.)
 */
var logic = require('../core/index.js');
var host = require('../platform/host.js');
var i18n = require('../platform/i18n.js');
var ANIMAL_NAMES = require('./theme.js').ANIMAL_NAMES;

function Render(canvas, ctx) {
  i18n.patchCanvasContext(ctx);
  this.canvas = canvas;
  this.ctx = ctx;
  this.W = canvas.width;
  this.H = canvas.height;
  this.viewW = canvas.width;
  this.viewH = canvas.height;
  this.stageX = 0;
  this.stageY = 0;
  this.stageW = canvas.width;
  this.stageH = canvas.height;
  this.stageScale = 1;
  this.dpr = 1;
  this.insets = {
    statusBarHeight: 20,
    safeTop: 20,
    safeBottom: 0,
    contentTop: 28,
    capsuleLeft: null,
    capsuleBottom: 0,
    menuButton: null
  };
  this.animalImgs = {};
  this.animalsReady = 0;
  this.hitZones = [];
  this.confetti = [];
  this.paradeBodies = [];
  this.paradeRunning = false;
  this.flashBad = null;
  this.flashBorn = 0;
  this.flashUntil = 0;
  this.toast = { text: '', until: 0, soft: false };
  this.boardLayout = null;
  this.pressId = null;
  this.pressScale = 1;
  this.transition = null; // { t, duration, phase, alpha }
  this.mascot = { animal: 'fox', avatarUrl: null };
  this.avatarImg = null;
  this.avatarReady = false;
  this.welcomeAvatarRect = null; // {x,y,w,h} for UserInfoButton
  this._loadAnimals();
}

Render.prototype._createImage = function () {
  if (typeof wx !== 'undefined' && wx.createImage) return wx.createImage();
  if (typeof Image !== 'undefined') return new Image();
  return null;
};

Render.prototype._loadAnimals = function () {
  var self = this;
  ANIMAL_NAMES.forEach(function (name) {
    var img = self._createImage();
    if (!img) return;
    img.onload = function () {
      self.animalsReady++;
    };
    img.onerror = function () {
      self.animalsReady++;
    };
    img.src = 'images/animals/' + name + '.png';
    self.animalImgs[name] = img;
  });
};

Render.prototype.setPress = function (id, scale) {
  this.pressId = id || null;
  this.pressScale = scale == null ? 1 : scale;
};

Render.prototype.setTransition = function (tr) {
  this.transition = tr;
};

Render.prototype.setMascot = function (mascot) {
  mascot = mascot || {};
  var animal = mascot.animal;
  if (ANIMAL_NAMES.indexOf(animal) < 0) animal = ANIMAL_NAMES[0];
  this.mascot = {
    animal: animal,
    avatarUrl: mascot.avatarUrl || null,
    nickName: mascot.nickName || null
  };
  if (this.mascot.avatarUrl) this._loadAvatar(this.mascot.avatarUrl);
};

Render.prototype._loadAvatar = function (url) {
  var self = this;
  if (!url) {
    this.avatarImg = null;
    this.avatarReady = false;
    return;
  }
  var img = this._createImage();
  if (!img) return;
  this.avatarReady = false;
  img.onload = function () {
    self.avatarReady = true;
  };
  img.onerror = function () {
    self.avatarReady = false;
    self.avatarImg = null;
  };
  img.src = url;
  this.avatarImg = img;
};

Render.prototype.resize = function (w, h, dpr, sys) {
  this.viewW = w;
  this.viewH = h;
  if (!host.isWeChat() && w > 0 && h > 0) {
    var aspect = w / h;
    if (aspect > 0.65 || (w >= 520 && h > 840)) {
      // Desktop / YouTube Playables / landscape / tall monitor:
      // Uniformly scale a crisp portrait design canvas (~460x680) to fill viewport height cleanly.
      var designH = 680;
      var scale = h / designH;
      var logicalW = Math.min(460, Math.floor(w / scale));
      var logicalH = designH;
      if (logicalW < 360) {
        scale = w / 360;
        logicalW = 360;
        logicalH = Math.max(560, Math.floor(h / scale));
      }
      this.stageScale = scale;
      this.stageW = logicalW;
      this.stageH = logicalH;
      this.stageX = Math.floor((w - logicalW * scale) / 2);
      this.stageY = Math.floor((h - logicalH * scale) / 2);
      this.W = logicalW;
      this.H = logicalH;
    } else if (w < 340) {
      // Extreme ultra-narrow portrait (e.g. 9:32): scale down cleanly to 360 logical width
      var narrowScale = w / 360;
      this.stageScale = narrowScale;
      this.stageW = 360;
      this.stageH = Math.floor(h / narrowScale);
      this.stageX = 0;
      this.stageY = 0;
      this.W = this.stageW;
      this.H = this.stageH;
    } else {
      this.stageScale = 1;
      this.stageW = w;
      this.stageH = h;
      this.stageX = 0;
      this.stageY = 0;
      this.W = w;
      this.H = h;
    }
  } else {
    this.stageScale = 1;
    this.stageW = w;
    this.stageH = h;
    this.stageX = 0;
    this.stageY = 0;
    this.W = w;
    this.H = h;
  }
  this.dpr = dpr || 1;
  if (sys) this.setInsets(sys);
};

Render.prototype.setInsets = function (sys) {
  sys = sys || {};
  var W = this.W;
  var H = this.H;
  var status = sys.statusBarHeight != null ? sys.statusBarHeight : 20;
  var safeTop = status;
  var safeBottom = 0;
  if (sys.safeArea) {
    if (sys.safeArea.top != null) safeTop = sys.safeArea.top;
    if (sys.safeArea.bottom != null) safeBottom = Math.max(0, H - sys.safeArea.bottom);
  }
  var menu = sys.menuButton || null;
  var capsuleBottom = 0;
  var capsuleLeft = null;
  if (menu && typeof menu.bottom === 'number') {
    capsuleBottom = menu.bottom;
    if (typeof menu.left === 'number') capsuleLeft = menu.left;
  }
  var contentTop = Math.max(status, safeTop, capsuleBottom) + 10;
  // Fallback when menu rect unavailable: leave room for WeChat capsule (~96px wide)
  if (capsuleLeft == null) capsuleLeft = W - 100;
  this.insets = {
    statusBarHeight: status,
    safeTop: safeTop,
    safeBottom: safeBottom,
    contentTop: contentTop,
    capsuleLeft: capsuleLeft,
    capsuleBottom: capsuleBottom,
    menuButton: menu
  };
};

Render.prototype.showToast = function (msg, soft, ms) {
  var dur = ms === 0 ? 0 : 3500;
  this.toast = { text: String(msg || ''), until: Date.now() + dur, soft: !!soft };
};

Render.prototype.flashInvalid = function (rect) {
  this.flashBad = rect;
  this.flashBorn = Date.now();
  this.flashUntil = this.flashBorn + 420;
};

Render.prototype.clearHitZones = function () {
  this.hitZones = [];
};

Render.prototype.addHit = function (id, x, y, w, h, meta) {
  this.hitZones.push({ id: id, x: x, y: y, w: w, h: h, meta: meta || null });
};

Render.prototype.hitTest = function (x, y) {
  for (var i = this.hitZones.length - 1; i >= 0; i--) {
    var z = this.hitZones[i];
    if (z.meta && z.meta.shape === 'circle' && z.meta.cx != null) {
      var dx = x - z.meta.cx;
      var dy = y - z.meta.cy;
      var rr = z.meta.r != null ? z.meta.r : Math.min(z.w, z.h) / 2;
      if (dx * dx + dy * dy <= rr * rr) return z;
      continue;
    }
    if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z;
  }
  return null;
};

Render.prototype.roundRect = function (x, y, w, h, r) {
  var ctx = this.ctx;
  var rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
};

/** Ellipse path (WeChat canvas may lack ctx.ellipse). */
Render.prototype.ellipsePath = function (cx, cy, rx, ry) {
  var ctx = this.ctx;
  if (ctx.ellipse) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2);
    return;
  }
  // approximate via scaled arc; path must be built after restore for fill to work —
  // use manual bezier ellipse instead
  var kappa = 0.5522848;
  var ox = Math.abs(rx) * kappa;
  var oy = Math.abs(ry) * kappa;
  var rxn = Math.abs(rx);
  var ryn = Math.abs(ry);
  ctx.beginPath();
  ctx.moveTo(cx, cy - ryn);
  ctx.bezierCurveTo(cx + ox, cy - ryn, cx + rxn, cy - oy, cx + rxn, cy);
  ctx.bezierCurveTo(cx + rxn, cy + oy, cx + ox, cy + ryn, cx, cy + ryn);
  ctx.bezierCurveTo(cx - ox, cy + ryn, cx - rxn, cy + oy, cx - rxn, cy);
  ctx.bezierCurveTo(cx - rxn, cy - oy, cx - ox, cy - ryn, cx, cy - ryn);
  ctx.closePath();
};

Render.prototype.fillRound = function (x, y, w, h, r, fill, stroke, sw) {
  var ctx = this.ctx;
  this.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = sw || 2; ctx.stroke(); }
};

Render.prototype.fmtMs = function (ms) { return logic.formatDuration(ms); };

/** Top-left corner icon slot shared by welcome settings gear and play/subpage home/back button.
 *  On WeChat Mini Game, align vertically with the native capsule (menuButton) to reclaim ~55px top space,
 *  reserve 16px before menu.left so corner badges never touch the capsule, and auto-scale icon size for
 *  320px~430px+ Android/iOS screens. */
Render.prototype.cornerIconPos = function () {
  var W = this.W;
  var insets = this.insets || {};
  var x = Math.max(12, Math.min(18, Math.round(W * 0.042)));
  var menu = insets.menuButton;
  if (menu && menu.top != null && menu.height > 0 && menu.left > 0) {
    // 预留 16px 胶囊安全距，防止右上角提示红点蹭到微信胶囊
    var rightLimit = Math.max(x + 150, Math.round(menu.left - 16));
    var availW = rightLimit - x;
    // 按真实可用宽度自适应按钮尺寸（宽屏 42px，360px 安卓 38px，超窄屏最低 34px）
    var size = availW >= 245 ? 42 : (availW >= 215 ? 38 : Math.max(34, Math.floor((availW - 22) / 4.8)));
    var y = Math.max(6, Math.round(menu.top + (menu.height - size) / 2));
    return {
      x: x,
      y: y,
      size: size,
      rightLimit: rightLimit,
      alignedWithCapsule: true
    };
  }
  var fallbackX = Math.max(16, Math.round(Math.max(20, W * 0.06) - 4));
  return {
    x: fallbackX,
    y: Math.max(14, (insets.contentTop || 28) + 8),
    size: 46,
    rightLimit: W - fallbackX,
    alignedWithCapsule: false
  };
};

Render.prototype.pointerToCell = function (x, y, level) {
  var bl = this.boardLayout;
  if (!bl || !level) return null;
  if (x < bl.x || y < bl.y || x >= bl.x + bl.w || y >= bl.y + bl.h) return null;
  var c = Math.floor((x - bl.x) / bl.cell);
  var r = Math.floor((y - bl.y) / bl.cell);
  if (r < 0 || c < 0 || r >= level.rows || c >= level.cols) return null;
  return { r: r, c: c };
};

/** Split CJK/English text into ≤ maxLines lines that fit maxW (words stay whole). */
Render.prototype._wrapLines = function (text, maxW, maxLines) {
  var ctx = this.ctx;
  var src = i18n.tr(text == null ? '' : text);
  var tokens = String(src || '').match(/[A-Za-z0-9.'’\-]+ ?|[\s\S]/g) || [];
  var lines = [], cur = '';
  for (var i = 0; i < tokens.length; i++) {
    var t = tokens[i];
    if (cur && ctx.measureText(cur + t).width > maxW) {
      // keep closing punctuation on the line it belongs to
      if (/^[，。！？、；：]$/.test(t)) { cur += t; continue; }
      lines.push(cur.replace(/\s+$/, ''));
      cur = t.replace(/^\s+/, '');
      if (lines.length === maxLines - 1) {
        cur += tokens.slice(i + 1).join('');
        break;
      }
    } else cur += t;
  }
  if (cur) lines.push(cur);
  return lines;
};

module.exports = {
  Render: Render
};
