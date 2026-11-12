/**
 * Render Animal Squares welcome screen to PNG (phone-sized preview).
 */
var path = require('path');
var fs = require('fs');
var canvasPkg = require('canvas');
var createCanvas = canvasPkg.createCanvas;
var registerFont = canvasPkg.registerFont;
var Image = canvasPkg.Image;

var root = path.join(__dirname, '..');
var fontPath = path.join(root, 'fonts', 'KNMaiyuan-UI.ttf');
registerFont(fontPath, { family: '荆南麦圆体', weight: 'bold' });
registerFont(fontPath, { family: '荆南麦圆体', weight: '700' });
registerFont(fontPath, { family: '荆南麦圆体', weight: '600' });
registerFont(fontPath, { family: '荆南麦圆体' });
registerFont(fontPath, { family: 'KNMaiyuan-Regular' });

global.Image = Image;

var Module = require('module');
var origRequire = Module.prototype.require;
Module.prototype.require = function (id) {
  var mod = origRequire.apply(this, arguments);
  if (id === './font.js' || (typeof id === 'string' && id.indexOf('font.js') !== -1 && id.indexOf('node_modules') === -1)) {
    mod.fontSpec = function (sizePx, weight) {
      var w = weight == null ? '700' : String(weight);
      return w + ' ' + Math.round(sizePx) + 'px "荆南麦圆体", sans-serif';
    };
    mod.getFamily = function () { return '荆南麦圆体'; };
    mod.load = function () { return '荆南麦圆体'; };
  }
  return mod;
};

var RenderMod = require('../js/ui/index.js');
var Render = RenderMod.Render;

var W = 390;
var H = 844;
var canvas = createCanvas(W, H);
var ctx = canvas.getContext('2d');

var render = new Render(canvas, ctx);
render.resize(W, H, 2, {
  statusBarHeight: 47,
  safeArea: { top: 47, bottom: H - 34, left: 0, right: W },
  menuButton: { width: 87, height: 32, top: 51, right: W - 7, bottom: 83, left: W - 94 }
});
render.setMascot({ animal: 'fox', avatarUrl: null });

render.drawWelcome({ hints: 2 }, { hidden: true }, {
  dateKey: '20261031', month: 10, day: 31,
  sizeLabel: '9×9', difficultyLabel: '困难',
  cleared: false, streak: 3
});

var out = path.join(root, 'preview-welcome.png');
fs.writeFileSync(out, canvas.toBuffer('image/png'));
console.log('Wrote', out, fs.statSync(out).size, 'bytes');

// Capsule outline for reference (not part of the game — WeChat draws it natively)
var mb = { left: W - 94, top: 51, width: 87, height: 32 };
ctx.save();
ctx.strokeStyle = 'rgba(0,0,0,0.18)';
ctx.fillStyle = 'rgba(255,255,255,0.7)';
render.roundRect(mb.left, mb.top, mb.width, mb.height, 16);
ctx.fill();
ctx.stroke();
ctx.restore();
fs.writeFileSync(out, canvas.toBuffer('image/png'));

// Privacy popup preview
render.drawWelcome({ hints: 2 }, { hidden: true }, {
  dateKey: '20261031', month: 10, day: 31,
  sizeLabel: '9×9', difficultyLabel: '困难',
  cleared: false, streak: 3
});
render.drawPrivacySheet();
var out2 = path.join(root, 'preview-privacy.png');
fs.writeFileSync(out2, canvas.toBuffer('image/png'));
console.log('Wrote', out2);
