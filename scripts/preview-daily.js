/** Render daily-challenge previews (welcome card / daily play / win / result sheet / share card). */
var path = require('path');
var fs = require('fs');
var canvasPkg = require('canvas');
var createCanvas = canvasPkg.createCanvas;
var registerFont = canvasPkg.registerFont;
global.Image = canvasPkg.Image;
var root = path.join(__dirname, '..');
var fontPath = path.join(root, 'fonts', 'KNMaiyuan-UI.ttf');
['bold', '700', '600'].forEach(function (w) { registerFont(fontPath, { family: '荆南麦圆体', weight: w }); });
registerFont(fontPath, { family: '荆南麦圆体' });
var Module = require('module');
var origRequire = Module.prototype.require;
Module.prototype.require = function (id) {
  var mod = origRequire.apply(this, arguments);
  if (typeof id === 'string' && id.indexOf('font.js') !== -1 && id.indexOf('node_modules') === -1) {
    mod.fontSpec = function (sizePx, weight) { return (weight == null ? '700' : String(weight)) + ' ' + Math.round(sizePx) + 'px "荆南麦圆体", sans-serif'; };
    mod.load = function () { return '荆南麦圆体'; };
  }
  return mod;
};
process.chdir(root); // images/animals/*.png relative paths
var Render = require('../js/ui/index.js').Render;
var logic = require('../js/core/index.js');

var DEVICES = [
  { name: '390x844', W: 390, H: 844, status: 47, bottom: 34, menu: { width: 87, height: 32, top: 51, right: 383, bottom: 83, left: 296 } },
  { name: '375x667', W: 375, H: 667, status: 20, bottom: 0, menu: { width: 87, height: 32, top: 24, right: 368, bottom: 56, left: 281 } },
  { name: '430x932', W: 430, H: 932, status: 59, bottom: 34, menu: { width: 87, height: 32, top: 62, right: 423, bottom: 94, left: 336 } }
];
var key = process.argv[2] || logic.dailyKey();
var level = logic.generateDaily(key);
var cfg = logic.dailyConfig(key);
var rewardUi = { hidden: false, enabled: true, label: '看视频领 1 次提示', note: '' };
var wallet = { hints: 3, cleared: 26, reached: 26 };
var result = { key: key, ms: 133000, hints: 1, streak: 5, best: 7, label: logic.dailyLabel(key), size: cfg.cols + '×' + cfg.rows, diff: cfg.diff };

function overlaps(zones) {
  var bad = [];
  for (var i = 0; i < zones.length; i++) for (var j = i + 1; j < zones.length; j++) {
    var a = zones[i], b = zones[j];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) bad.push(a.id + ' x ' + b.id);
  }
  return bad;
}

function setup(dev) {
  var canvas = createCanvas(dev.W * 2, dev.H * 2);
  var ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  var r = new Render(canvas, ctx);
  r.resize(dev.W, dev.H, 2, { statusBarHeight: dev.status, safeArea: { top: dev.status, bottom: dev.H - dev.bottom, left: 0, right: dev.W }, menuButton: dev.menu });
  r.setMascot({ animal: 'otter', avatarUrl: null });
  return { canvas: canvas, ctx: ctx, r: r };
}
function capsule(s, dev) {
  s.ctx.save(); s.ctx.fillStyle = 'rgba(255,255,255,0.75)'; s.ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  s.r.roundRect(dev.menu.left, dev.menu.top, dev.menu.width, dev.menu.height, 16); s.ctx.fill(); s.ctx.stroke(); s.ctx.restore();
}
function out(s, name) {
  var f = path.join(root, 'preview-daily-' + name + '.png');
  fs.writeFileSync(f, s.canvas.toBuffer('image/png'));
  console.log('wrote', f);
}

setTimeout(function () { // let animal images load
  DEVICES.forEach(function (dev) {
    ['new', 'progress', 'done'].forEach(function (st) {
      var s = setup(dev);
      s.r.drawWelcome(wallet, rewardUi, { key: key, label: logic.dailyLabel(key), size: cfg.cols + '×' + cfg.rows, diff: cfg.diff, streak: st === 'new' ? 0 : 5, status: st, ms: 133000 });
      var ov = overlaps(s.r.hitZones);
      var dz = s.r.hitZones.filter(function (z) { return z.id === 'welcome_daily'; })[0];
      var st2 = s.r.hitZones.filter(function (z) { return z.id === 'welcome_start'; })[0];
      console.log(dev.name, 'welcome', st, 'daily card y=' + Math.round(dz.y) + '..' + Math.round(dz.y + dz.h), 'start bottom=' + Math.round(st2.y + st2.h), 'H=' + dev.H, ov.length ? 'OVERLAP ' + ov.join(',') : 'no overlap');
      capsule(s, dev);
      if (st !== 'progress' || dev.name !== '430x932') out(s, 'welcome-' + st + '-' + dev.name);
    });
    // daily intro cards (howto / ready / resume)
    if (dev.name === '390x844') {
      ['howto', 'ready', 'resume'].forEach(function (kind) {
        var si = setup(dev);
        si.r.drawWelcome(wallet, rewardUi, { key: key, label: logic.dailyLabel(key), size: cfg.cols + '×' + cfg.rows, diff: cfg.diff, streak: 0, status: 'new', ms: 0 });
        si.r.drawDailyIntroSheet({ kind: kind, label: logic.dailyLabel(key), size: cfg.cols + '×' + cfg.rows, diff: cfg.diff, msText: kind === 'resume' ? '1:23' : null });
        capsule(si, dev); out(si, 'intro-' + kind + '-' + dev.name);
      });
    }
    // daily play with a few pieces placed
    var s2 = setup(dev);
    var state = { mode: 'daily', dailyKey: key, dailyClockMs: 83000, puzzleIndex: 26, level: level,
      placed: level.solution.slice(0, 5).map(function (p, i) { return { r: p.r, c: p.c, h: p.h, w: p.w, colorIndex: i, animalIndex: i, id: i + 1 }; }),
      history: [1], drag: null, solved: false };
    s2.r.drawPlay(state, wallet); capsule(s2, dev); out(s2, 'play-' + dev.name);
    // win overlay
    var s3 = setup(dev);
    state.placed = level.solution.map(function (p, i) { return { r: p.r, c: p.c, h: p.h, w: p.w, colorIndex: i % 10, animalIndex: i % 8, id: i + 1 }; });
    state.solved = true;
    s3.r.drawPlay(state, wallet); s3.r.drawDailyWinOverlay(result); capsule(s3, dev); out(s3, 'win-' + dev.name);
    // result sheet over welcome
    if (dev.name !== '430x932') {
      var s4 = setup(dev);
      s4.r.drawWelcome(wallet, rewardUi, { key: key, label: result.label, size: result.size, diff: result.diff, streak: 5, status: 'done', ms: 133000 });
      s4.r.drawDailyResultSheet(result); capsule(s4, dev); out(s4, 'sheet-' + dev.name);
    }
  });
  var sc = createCanvas(500, 400);
  var s5 = setup(DEVICES[0]);
  s5.r.drawDailyShareCard(sc.getContext('2d'), 500, 400, result, { animal: 'otter' });
  fs.writeFileSync(path.join(root, 'preview-daily-share.png'), sc.toBuffer('image/png'));
  console.log('wrote share');
}, 300);
