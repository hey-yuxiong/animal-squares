/**
 * Vector icons: flame, book, gameclub, undo, gear, bulb, calendar, check, home, crown (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var Render = require('./renderer.js').Render;
var COLORS = require('./theme.js').COLORS;
var fontSpec = require('./theme.js').fontSpec;
var hexRgba = require('./theme.js').hexRgba;

/** Small flame glyph for the daily streak (canvas primitives, no emoji). */
Render.prototype.drawFlameIcon = function (cx, cy, size, lit) {
  var ctx = this.ctx;
  var s = size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.5);
  ctx.bezierCurveTo(s * 0.2, -s * 0.22, s * 0.42, -s * 0.06, s * 0.38, s * 0.16);
  ctx.bezierCurveTo(s * 0.34, s * 0.4, s * 0.16, s * 0.5, 0, s * 0.5);
  ctx.bezierCurveTo(-s * 0.16, s * 0.5, -s * 0.36, s * 0.4, -s * 0.38, s * 0.16);
  ctx.bezierCurveTo(-s * 0.4, -s * 0.04, -s * 0.24, -s * 0.12, -s * 0.12, -s * 0.3);
  ctx.bezierCurveTo(-s * 0.06, -s * 0.18, -s * 0.02, -s * 0.12, 0, -s * 0.5);
  ctx.closePath();
  var g = ctx.createLinearGradient(0, -s * 0.5, 0, s * 0.5);
  if (lit) { g.addColorStop(0, '#FFB06A'); g.addColorStop(1, '#FF6A2A'); }
  else { g.addColorStop(0, '#F2DCCB'); g.addColorStop(1, '#E6C6B0'); }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.02);
  ctx.bezierCurveTo(s * 0.16, s * 0.14, s * 0.2, s * 0.26, s * 0.14, s * 0.36);
  ctx.bezierCurveTo(s * 0.08, s * 0.44, -s * 0.08, s * 0.44, -s * 0.14, s * 0.36);
  ctx.bezierCurveTo(-s * 0.2, s * 0.24, -s * 0.1, s * 0.12, 0, -s * 0.02);
  ctx.closePath();
  ctx.fillStyle = lit ? '#FFE08A' : '#FFF4EA';
  ctx.fill();
  ctx.restore();
};

/** Little open-book glyph for the 图鉴 corner icon. */
Render.prototype.drawBookIcon = function (cx, cy, size, color) {
  var ctx = this.ctx;
  var s = size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = color;
  // two pages
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.28);
  ctx.quadraticCurveTo(-s * 0.22, -s * 0.4, -s * 0.48, -s * 0.32);
  ctx.lineTo(-s * 0.48, s * 0.32);
  ctx.quadraticCurveTo(-s * 0.22, s * 0.24, 0, s * 0.38);
  ctx.quadraticCurveTo(s * 0.22, s * 0.24, s * 0.48, s * 0.32);
  ctx.lineTo(s * 0.48, -s * 0.32);
  ctx.quadraticCurveTo(s * 0.22, -s * 0.4, 0, -s * 0.28);
  ctx.closePath();
  ctx.fill();
  // spine + soft text lines (left) + tiny heart (right)
  ctx.strokeStyle = '#FFF8F2';
  ctx.lineWidth = Math.max(1.4, s * 0.07);
  ctx.beginPath(); ctx.moveTo(0, -s * 0.22); ctx.lineTo(0, s * 0.3); ctx.stroke();
  ctx.lineWidth = Math.max(1.2, s * 0.06);
  ctx.beginPath();
  ctx.moveTo(-s * 0.36, -s * 0.12); ctx.lineTo(-s * 0.12, -s * 0.08);
  ctx.moveTo(-s * 0.36, s * 0.04); ctx.lineTo(-s * 0.12, s * 0.08);
  ctx.stroke();
  ctx.fillStyle = '#FFF8F2';
  var hx = s * 0.24, hy = -s * 0.02, hr = s * 0.075;
  ctx.beginPath();
  ctx.moveTo(hx, hy + hr * 1.9);
  ctx.bezierCurveTo(hx - hr * 2.4, hy + hr * 0.4, hx - hr * 1.3, hy - hr * 1.6, hx, hy - hr * 0.4);
  ctx.bezierCurveTo(hx + hr * 1.3, hy - hr * 1.6, hx + hr * 2.4, hy + hr * 0.4, hx, hy + hr * 1.9);
  ctx.fill();
  ctx.restore();
};

/** Two soft people silhouettes — 游戏圈 community entry on the home icon row. */
Render.prototype.drawGameClubIcon = function (cx, cy, size, color) {
  var ctx = this.ctx;
  var s = size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  // left person (slightly behind)
  ctx.beginPath();
  ctx.arc(-s * 0.18, -s * 0.18, s * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, s * 0.38);
  ctx.quadraticCurveTo(-s * 0.42, s * 0.08, -s * 0.18, s * 0.08);
  ctx.quadraticCurveTo(s * 0.06, s * 0.08, s * 0.06, s * 0.38);
  ctx.closePath();
  ctx.fill();
  // right person (front)
  ctx.beginPath();
  ctx.arc(s * 0.2, -s * 0.14, s * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.02, s * 0.42);
  ctx.quadraticCurveTo(-s * 0.02, s * 0.06, s * 0.2, s * 0.06);
  ctx.quadraticCurveTo(s * 0.46, s * 0.06, s * 0.46, s * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

/** Soft curved undo arrow (counterclockwise U-turn / ↪-style), for toolbar pills. */
Render.prototype.drawUndoArrowIcon = function (cx, cy, size, color) {
  var ctx = this.ctx;
  var s = size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  var lw = Math.max(2, s * 0.2);
  ctx.lineWidth = lw;
  // 270° counterclockwise stem: bottom → right → top → left tip
  var r = s * 0.36;
  var ox = s * 0.04;
  var oy = s * 0.06;
  var startA = Math.PI * 0.52;
  var endA = Math.PI * 0.98;
  ctx.beginPath();
  ctx.arc(ox, oy, r, startA, endA, true);
  ctx.stroke();
  // Filled arrowhead pointing left at the arc end
  var ex = ox + Math.cos(endA) * r;
  var ey = oy + Math.sin(endA) * r;
  var ah = s * 0.34;
  ctx.beginPath();
  ctx.moveTo(ex - ah * 0.08, ey);
  ctx.lineTo(ex + ah * 0.7, ey - ah * 0.52);
  ctx.lineTo(ex + ah * 0.52, ey);
  ctx.lineTo(ex + ah * 0.7, ey + ah * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

/** Fluent-style settings gear (8 rounded teeth + hub). */
Render.prototype.drawFluentGearIcon = function (cx, cy, size, color) {
  var ctx = this.ctx;
  var s = size;
  var teeth = 8;
  var rOut = s * 0.5;
  var rIn = s * 0.37;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  var i, a0, step = (Math.PI * 2) / teeth;
  for (i = 0; i < teeth; i++) {
    a0 = i * step - Math.PI / 2;
    var tw = step * 0.26; // half tooth width (angle)
    var pts = [
      [a0 - step / 2 + tw * 0.2, rIn],
      [a0 - tw, rIn],
      [a0 - tw * 0.72, rOut],
      [a0 + tw * 0.72, rOut],
      [a0 + tw, rIn]
    ];
    for (var k = 0; k < pts.length; k++) {
      var px = Math.cos(pts[k][0]) * pts[k][1];
      var py = Math.sin(pts[k][0]) * pts[k][1];
      if (i === 0 && k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  ctx.lineWidth = s * 0.08;
  ctx.fill();
  ctx.stroke();
  // hub hole (cream) + soft inner ring
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.17, 0, Math.PI * 2);
  ctx.fillStyle = '#FFF8F2';
  ctx.fill();
  ctx.restore();
};

/** Fluent-style lightbulb with a small "+" badge. */
Render.prototype.drawFluentBulbPlusIcon = function (cx, cy, size, color, plusColor) {
  var ctx = this.ctx;
  var s = size;
  ctx.save();
  ctx.translate(cx - s * 0.06, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // glass bulb
  ctx.beginPath();
  ctx.arc(0, -s * 0.12, s * 0.34, Math.PI * 0.78, Math.PI * 2.22);
  ctx.lineTo(s * 0.15, s * 0.24);
  ctx.lineTo(-s * 0.15, s * 0.24);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  // highlight
  ctx.beginPath();
  ctx.arc(-s * 0.1, -s * 0.2, s * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fill();
  // screw base
  ctx.strokeStyle = '#C98A00';
  ctx.lineWidth = Math.max(2, s * 0.08);
  ctx.beginPath();
  ctx.moveTo(-s * 0.13, s * 0.33);
  ctx.lineTo(s * 0.13, s * 0.33);
  ctx.moveTo(-s * 0.08, s * 0.43);
  ctx.lineTo(s * 0.08, s * 0.43);
  ctx.stroke();
  ctx.restore();
  // plus badge (top-right)
  var px = cx + s * 0.34;
  var py = cy - s * 0.3;
  var pr = s * 0.2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fillStyle = plusColor || COLORS.teal;
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = '#fff';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.8, s * 0.07);
  ctx.beginPath();
  ctx.moveTo(px - pr * 0.5, py);
  ctx.lineTo(px + pr * 0.5, py);
  ctx.moveTo(px, py - pr * 0.5);
  ctx.lineTo(px, py + pr * 0.5);
  ctx.stroke();
  ctx.restore();
};

/** Little calendar glyph (rounded page + two rings + day number). */
Render.prototype.drawCalendarIcon = function (cx, cy, size, color, dayText) {
  var ctx = this.ctx;
  var s = size;
  var w = s * 0.86, h = s * 0.8;
  var x = cx - w / 2, y = cy - h / 2 + s * 0.04;
  ctx.save();
  this.fillRound(x, y, w, h, s * 0.16, '#FFFFFF', color, Math.max(1.6, s * 0.08));
  ctx.save();
  this.roundRect(x, y, w, h, s * 0.16);
  ctx.clip();
  ctx.fillStyle = hexRgba(color, 0.9);
  ctx.fillRect(x, y, w, h * 0.3);
  ctx.restore();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.6, s * 0.09);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.3, y - s * 0.08); ctx.lineTo(x + w * 0.3, y + s * 0.1);
  ctx.moveTo(x + w * 0.7, y - s * 0.08); ctx.lineTo(x + w * 0.7, y + s * 0.1);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec(Math.round(s * 0.42), '700');
  ctx.fillText(String(dayText), cx, y + h * 0.65 + 1);
  ctx.restore();
};

/** Soft round check mark disc (avoids emoji differences across devices). */
Render.prototype.drawCheckDisc = function (cx, cy, r, bg, fg) {
  var ctx = this.ctx;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = fg;
  ctx.lineWidth = Math.max(1.8, r * 0.26);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.45, cy + r * 0.02);
  ctx.lineTo(cx - r * 0.1, cy + r * 0.36);
  ctx.lineTo(cx + r * 0.48, cy - r * 0.3);
  ctx.stroke();
  ctx.restore();
};

Render.prototype.drawFluentHomeIcon = function (cx, cy, size, color) {
  var ctx = this.ctx;
  var s = size || 18;
  color = color || COLORS.orangeDeep;
  var lw = Math.max(1.75, s * 0.11);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Soft outline cottage (细线小屋): roof + walls stroke only, tiny door
  var roofTop = -s * 0.44;
  var eavesY = -s * 0.04;
  var left = -s * 0.32;
  var right = s * 0.32;
  var bodyBot = s * 0.40;
  var overhang = s * 0.08;
  ctx.beginPath();
  ctx.moveTo(left, bodyBot);
  ctx.lineTo(left, eavesY);
  ctx.lineTo(left - overhang, eavesY);
  ctx.lineTo(0, roofTop);
  ctx.lineTo(right + overhang, eavesY);
  ctx.lineTo(right, eavesY);
  ctx.lineTo(right, bodyBot);
  ctx.closePath();
  ctx.stroke();
  // short door — soft rounded stroke (not a filled block)
  var dw = s * 0.2;
  var dh = s * 0.24;
  this.roundRect(-dw / 2, bodyBot - dh, dw, dh, Math.max(1.2, s * 0.05));
  ctx.stroke();
  ctx.restore();
};

/** Small gold crown (centered at cx, cy; w = width). */
Render.prototype._drawCrown = function (cx, cy, w) {
  var ctx = this.ctx, h = w * 0.72;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy - h * 0.2);
  ctx.lineTo(cx - w * 0.22, cy + h * 0.06);
  ctx.lineTo(cx, cy - h / 2);
  ctx.lineTo(cx + w * 0.22, cy + h * 0.06);
  ctx.lineTo(cx + w / 2, cy - h * 0.2);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.closePath();
  ctx.fillStyle = COLORS.sunny;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.2, w * 0.1);
  ctx.strokeStyle = '#E8962A';
  ctx.stroke();
  ctx.restore();
};

/** Sub-page back: soft chevron (‹). Same stroke / caps / optical size as the house.
 *  Tip is slightly less acute + rounded (arcTo) so it is not knife-sharp; not an undo arc. Icon-only. */
Render.prototype.drawFluentBackIcon = function (cx, cy, size, color) {
  var ctx = this.ctx;
  var s = size || 18;
  color = color || COLORS.orangeDeep;
  var lw = Math.max(1.75, s * 0.11); // match 细线小屋
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Softened chevron vs the sharp ‹: tip pulled in a little, small round at the point
  var armX = s * 0.20;
  var armY = s * 0.34;
  var tipX = -s * 0.20; // was -0.28 on the sharp version — less acute
  var tipR = Math.max(lw * 1.1, s * 0.09);
  ctx.beginPath();
  ctx.moveTo(armX, -armY);
  ctx.arcTo(tipX, 0, armX, armY, tipR);
  ctx.lineTo(armX, armY);
  ctx.stroke();
  ctx.restore();
};

