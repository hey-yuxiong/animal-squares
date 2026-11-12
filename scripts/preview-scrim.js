/** Preview: popup over board with 浅奶油雾面 scrim → scripts/out/p-scrim-*.png */
var path = require('path'), fs = require('fs');
var canvasPkg = require('canvas');
var root = path.join(__dirname, '..');
var fontPath = path.join(root, 'fonts', 'KNMaiyuan-UI.ttf');
['bold', '700', '600'].forEach(function (w) { canvasPkg.registerFont(fontPath, { family: '荆南麦圆体', weight: w }); });
var Module = require('module'); var orig = Module.prototype.require;
Module.prototype.require = function (id) { var m = orig.apply(this, arguments);
  if (typeof id === 'string' && id.indexOf('font.js') !== -1 && id.indexOf('node_modules') === -1) {
    m.fontSpec = function (s, w) { return (w == null ? '700' : String(w)) + ' ' + Math.round(s) + 'px "荆南麦圆体", sans-serif'; }; m.load = function () { return '荆南麦圆体'; } }
  return m; };
process.chdir(root);
global.Image = canvasPkg.Image;
global.wx = { createCanvas: function () { return canvasPkg.createCanvas(300, 150); } };
var RM = require('../js/ui/index.js'), Render = RM.Render, logic = require('../js/core/index.js'), meta = require('../js/core/meta.js');
var DEV = { name: '390x844', W: 390, H: 844, status: 47, bottom: 34, menu: { width: 87, height: 32, top: 51, right: 383, bottom: 83, left: 296 } };
var out = path.join(root, 'scripts', 'out'); fs.mkdirSync(out, { recursive: true });
function setup() {
  var c = canvasPkg.createCanvas(DEV.W * 2, DEV.H * 2), x = c.getContext('2d'); x.scale(2, 2);
  var r = new Render(c, x);
  r.resize(DEV.W, DEV.H, 2, { statusBarHeight: DEV.status, safeArea: { top: DEV.status, bottom: DEV.H - DEV.bottom, left: 0, right: DEV.W }, menuButton: DEV.menu });
  r.setMascot({ animal: 'fox' });
  return { c: c, r: r };
}
setTimeout(function () {
  var wallet = { hints: 3, cleared: 20 };
  var lvl = logic.makePuzzleForIndex(19);
  var placed = (lvl.solution || []).slice(0, 4).map(function (rc, i) {
    var o = {}; for (var k in rc) o[k] = rc[k]; o.id = i + 1; o.animalIndex = i; o.color = i; return o;
  });
  // 1) unlock card over play board
  var s = setup();
  s.r.drawPlay({ mode: 'main', puzzleIndex: 19, level: lvl, placed: placed, drag: null, history: [] }, wallet);
  s.r.drawUnlockSheet('penguin', 4, 16);
  fs.writeFileSync(path.join(out, 'p-scrim-unlock.png'), s.c.toBuffer());
  // 2) settings over welcome
  s = setup();
  s.r.drawWelcome(wallet, { hidden: false, enabled: true, label: '看视频得 2 次提示', note: '' },
    { key: '20261101', label: logic.dailyLabel('20261101'), size: '6×6', diff: '普通', streak: 2, status: 'new', ms: 0 });
  s.r.drawSettings({ bgm: true, sfx: true, vibrate: true });
  fs.writeFileSync(path.join(out, 'p-scrim-settings.png'), s.c.toBuffer());
  // 3) win overlay over board
  s = setup();
  s.r.drawPlay({ mode: 'main', puzzleIndex: 19, level: lvl, placed: lvl.solution.map(function (rc, i) {
    var o = {}; for (var k in rc) o[k] = rc[k]; o.id = i + 1; o.animalIndex = i % 8; o.color = i; return o;
  }), drag: null, history: [] }, wallet);
  s.r.drawWinOverlay({ hintGained: 0, capped: false, hintsNow: 3 }, wallet);
  fs.writeFileSync(path.join(out, 'p-scrim-win.png'), s.c.toBuffer());
  // combined strip
  var files = ['p-scrim-unlock', 'p-scrim-settings', 'p-scrim-win'];
  var labels = ['解锁卡 · 浅奶油雾面', '设置 · 浅奶油雾面', '过关 · 浅奶油雾面'];
  var imgs = files.map(function (f) { var im = new canvasPkg.Image(); im.src = fs.readFileSync(path.join(out, f + '.png')); return im; });
  var sc = 0.5, gap = 16, Hh = DEV.H * 2 * sc;
  var widths = imgs.map(function (im) { return im.width * sc; });
  var Wt = widths.reduce(function (a, b) { return a + b + gap; }, gap);
  var c = canvasPkg.createCanvas(Wt, Hh + 2 * gap + 22), x = c.getContext('2d');
  x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, c.width, c.height);
  var ox = gap;
  imgs.forEach(function (im, i) {
    x.drawImage(im, ox, gap, widths[i], im.height * sc);
    x.fillStyle = '#B86B9A'; x.font = '600 16px "荆南麦圆体"'; x.textAlign = 'center';
    x.fillText(labels[i], ox + widths[i] / 2, Hh + gap + 18);
    ox += widths[i] + gap;
  });
  fs.writeFileSync(path.join(out, 'preview-scrim-cream.png'), c.toBuffer());
  console.log('previews written');
}, 400);
