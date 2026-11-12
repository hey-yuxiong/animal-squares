/** Previews for 伙伴足迹 + 闪光版: detail sheet w/ footprints, shiny on board + finale, 图鉴 badges → scripts/out/ */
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
var NAMES = RM.ANIMAL_NAMES;
var DEV = [
  { name: '390x844', W: 390, H: 844, status: 47, bottom: 34, menu: { width: 87, height: 32, top: 51, right: 383, bottom: 83, left: 296 } },
  { name: '320x568', W: 320, H: 568, status: 20, bottom: 0, menu: { width: 87, height: 32, top: 24, right: 313, bottom: 56, left: 226 } }];
var out = path.join(root, 'scripts', 'out'); fs.mkdirSync(out, { recursive: true });
function setup(d) { var c = canvasPkg.createCanvas(d.W * 2, d.H * 2), x = c.getContext('2d'); x.scale(2, 2);
  var r = new Render(c, x); r.resize(d.W, d.H, 2, { statusBarHeight: d.status, safeArea: { top: d.status, bottom: d.H - d.bottom, left: 0, right: d.W }, menuButton: d.menu });
  r.setMascot({ animal: 'fox' }); return { c: c, r: r }; }
var cleared = 75;
var col = meta.normalizeCollection(null, NAMES, 'fox', cleared);
var total = col.order.length, un = meta.unlockedCount(cleared, total);
var fp = meta.normalizeFootprints({ a: {
  fox: { comp: 41, seen: 63, shiny: 1 }, panda: { seen: 38 },
  lion: { met: '20261031', comp: 12, seen: 9, shiny: 1 }, koala: { met: '20261012', comp: 3, seen: 27, shiny: 1 }
} }, NAMES);
var shinyList = NAMES.filter(function (n) { return fp.a[n].shiny; });
function sheetInfo(name, comp, view) {
  var k = col.order.indexOf(name), f = fp.a[name];
  return { name: name, index: k, metAt: meta.unlockAtClears(k), isCompanion: name === comp, footprint: meta.footprintParts(f), shiny: !!f.shiny, shinyView: !!view };
}
function save(s, f) { fs.writeFileSync(path.join(out, f + '.png'), s.c.toBuffer()); }
setTimeout(function () {
  DEV.forEach(function (d) {
    var data = { order: col.order, unlocked: un, cleared: cleared, total: total, scroll: 0, companion: 'lion', shiny: shinyList, shinyCount: shinyList.length };
    var s = setup(d); s.r.drawCollection(data); save(s, 'p-shiny-collection-' + d.name);
    [['lion', false, 'p-footprint-sheet-'], ['lion', true, 'p-footprint-sheet-shiny-'], ['panda', false, 'p-footprint-sheet-plain-']].forEach(function (v) {
      s = setup(d); s.r.drawCollection(data); s.r.drawAnimalSheet(sheetInfo(v[0], 'lion', v[1]));
      var rc = s.r.animalSheetRect, ins = s.r.insets || {};
      if (rc.y < (ins.safeTop || 0) || rc.y + rc.h > d.H - d.bottom) throw new Error('sheet outside safe area on ' + d.name + ' ' + v[0]);
      save(s, v[2] + d.name);
      console.log(d.name, v[0], 'sheet', Math.round(rc.y) + '..' + Math.round(rc.y + rc.h), 'of', d.H);
    });
    // cleared board with one shiny (koala)
    s = setup(d);
    var idx = 74, lvl = logic.makePuzzleForIndex(idx);
    var pool = col.order.slice(0, un);
    var placed = (lvl.solution || []).map(function (rc, i) { var o = {}; for (var k in rc) o[k] = rc[k]; o.id = i + 1; o.animalIndex = NAMES.indexOf(pool[i % pool.length]); o.color = i; return o; });
    var si = placed.findIndex(function (p) { return NAMES[p.animalIndex] === 'koala' && p.w * p.h > 2; });
    placed[si >= 0 ? si : 0].shiny = true;
    s.r.drawPlay({ mode: 'main', puzzleIndex: idx, level: lvl, placed: placed, drag: null, history: [] }, { hints: 3, cleared: cleared });
    save(s, 'p-shiny-board-' + d.name);
    // finale with a shiny in the parade + the toast as it appears afterwards on the next board
    s = setup(d);
    s.r.startParade(col.order.slice(0, un), 'lion', 'koala');
    for (var t = 0; t < 40; t++) s.r.updateParade(0.016);
    s.r.drawFinale(80, {});
    save(s, 'p-shiny-finale-' + d.name);
    s = setup(d);
    s.r.showToast('发现闪光' + meta.ANIMAL_CN.koala + '！', true, 60000);
    s.r.drawPlay({ mode: 'main', puzzleIndex: 75, level: logic.makePuzzleForIndex(75), placed: [], drag: null, history: [] }, { hints: 3, cleared: cleared });
    save(s, 'p-shiny-toast-' + d.name);
  });
  var files = ['p-footprint-sheet-390x844', 'p-footprint-sheet-shiny-390x844', 'p-footprint-sheet-plain-390x844', 'p-shiny-collection-390x844', 'p-shiny-board-390x844', 'p-shiny-finale-390x844', 'p-shiny-toast-390x844'];
  var labels = ['详情 · 足迹 + 闪光已收集', '详情 · 预览闪光', '初始伙伴 · 无日期', '图鉴 · 闪光角标 + 闪光 3/16', '通关棋盘 · 闪光考拉', '庆祝 · 闪光考拉', '下一关 · 闪光提示'];
  var imgs = files.map(function (f) { var im = new canvasPkg.Image(); im.src = fs.readFileSync(path.join(out, f + '.png')); return im; });
  var sc = 0.5, gap = 16, Hh = 844 * 2 * sc;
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
  fs.writeFileSync(path.join(out, 'preview-footprints-shiny.png'), c.toBuffer());
  console.log('previews written');
}, 400);
