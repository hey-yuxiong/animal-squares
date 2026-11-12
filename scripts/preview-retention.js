/** Static previews: every scene board, 图鉴 page, unlock card, 选伙伴 detail sheet + companion home on 4 device sizes → scripts/out/ */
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
var Render = require('../js/ui/index.js').Render, logic = require('../js/core/index.js'), meta = require('../js/core/meta.js');
var DEV = [
  { name: '390x844', W: 390, H: 844, status: 47, bottom: 34, menu: { width: 87, height: 32, top: 51, right: 383, bottom: 83, left: 296 } },
  { name: '375x667', W: 375, H: 667, status: 20, bottom: 0, menu: { width: 87, height: 32, top: 24, right: 368, bottom: 56, left: 281 } },
  { name: '320x568', W: 320, H: 568, status: 20, bottom: 0, menu: { width: 87, height: 32, top: 24, right: 313, bottom: 56, left: 226 } },
  { name: '430x932', W: 430, H: 932, status: 59, bottom: 34, menu: { width: 87, height: 32, top: 62, right: 423, bottom: 94, left: 336 } }];
var out = path.join(root, 'scripts', 'out'); fs.mkdirSync(out, { recursive: true });
function setup(d) { var c = canvasPkg.createCanvas(d.W * 2, d.H * 2), x = c.getContext('2d'); x.scale(2, 2);
  var r = new Render(c, x); r.resize(d.W, d.H, 2, { statusBarHeight: d.status, safeArea: { top: d.status, bottom: d.H - d.bottom, left: 0, right: d.W }, menuButton: d.menu });
  r.setMascot({ animal: 'fox' }); return { c: c, r: r }; }
var wallet = { hints: 3, cleared: 37 };
var col = meta.normalizeCollection(null, require('../js/ui/index.js').ANIMAL_NAMES, 'fox', 37);
setTimeout(function () {
  DEV.forEach(function (d) {
    var s = setup(d);
    var total = col.order.length;
    s.r.drawCollection({ order: col.order, unlocked: meta.unlockedCount(37, total), cleared: 37, total: total, scroll: 0 });
    fs.writeFileSync(path.join(out, 'p-collection-' + d.name + '.png'), s.c.toBuffer());
    // 75 clears: classic 8 + 小狮 unlocked, 7 mystery cards — top and scrolled to the end
    var cl = 75, un = meta.unlockedCount(cl, total);
    s = setup(d);
    s.r.drawCollection({ order: col.order, unlocked: un, cleared: cl, total: total, scroll: 0 });
    var max = s.r.collectionView.maxScroll;
    fs.writeFileSync(path.join(out, 'p-collection16-top-' + d.name + '.png'), s.c.toBuffer());
    s = setup(d);
    s.r.drawCollection({ order: col.order, unlocked: un, cleared: cl, total: total, scroll: max });
    fs.writeFileSync(path.join(out, 'p-collection16-end-' + d.name + '.png'), s.c.toBuffer());
    console.log(d.name, 'collection scroll range', Math.round(max), 'px');
    s = setup(d);
    var idx = 40, lvl = logic.makePuzzleForIndex(idx);
    s.r.drawPlay({ mode: 'main', puzzleIndex: idx, level: lvl, placed: [], drag: null, history: [] }, wallet);
    s.r.drawUnlockSheet('lion', 9, 16);
    fs.writeFileSync(path.join(out, 'p-unlock-' + d.name + '.png'), s.c.toBuffer());
    // 选伙伴 detail sheet over the 图鉴 (75 clears, lion unlocked, fox = default companion)
    s = setup(d);
    s.r.drawCollection({ order: col.order, unlocked: un, cleared: cl, total: total, scroll: 0, companion: 'lion' });
    var lk = col.order.indexOf('lion');
    s.r.drawAnimalSheet({ name: 'lion', index: lk, metAt: meta.unlockAtClears(lk), isCompanion: false });
    var rc = s.r.animalSheetRect, ins = s.r.insets || {};
    if (rc.y < (ins.safeTop || 0) || rc.y + rc.h > d.H - d.bottom) throw new Error('sheet outside safe area on ' + d.name);
    fs.writeFileSync(path.join(out, 'p-animal-sheet-' + d.name + '.png'), s.c.toBuffer());
    s = setup(d);
    s.r.drawCollection({ order: col.order, unlocked: un, cleared: cl, total: total, scroll: 0, companion: 'fox' });
    s.r.drawAnimalSheet({ name: 'fox', index: 0, metAt: 0, isCompanion: true });
    fs.writeFileSync(path.join(out, 'p-animal-sheet-current-' + d.name + '.png'), s.c.toBuffer());
    // home with a non-default companion (lion)
    s = setup(d);
    s.r.setMascot({ animal: 'lion' });
    s.r.drawWelcome(wallet, { hidden: false, enabled: true, label: '看视频得 2 次提示', note: '' },
      { key: '20261031', label: logic.dailyLabel('20261031'), size: '6×6', diff: '普通', streak: 3, status: 'new', ms: 0 });
    fs.writeFileSync(path.join(out, 'p-welcome-companion-' + d.name + '.png'), s.c.toBuffer());
    console.log(d.name, 'animal sheet', Math.round(rc.y) + '..' + Math.round(rc.y + rc.h), 'of', d.H);
  });
  // all 16 mascot bodies (home logo) — placeholder face, as before an avatar is set
  (function () {
    var cw = 4 * 120, chh = 4 * 130, c = canvasPkg.createCanvas(cw * 2, chh * 2), x = c.getContext('2d'); x.scale(2, 2);
    var r = new Render(c, x); r.resize(cw, chh, 2, { statusBarHeight: 0, safeArea: { top: 0, bottom: chh, left: 0, right: cw }, menuButton: DEV[0].menu });
    x.fillStyle = '#FFF4E8'; x.fillRect(0, 0, cw, chh);
    require('../js/ui/index.js').ANIMAL_NAMES.forEach(function (nm, i) {
      r.setMascot({ animal: nm }); r.drawMascotLogo(60 + (i % 4) * 120, 62 + Math.floor(i / 4) * 130, 84, nm);
      x.fillStyle = '#B86B9A'; x.font = '600 12px "荆南麦圆体"'; x.textAlign = 'center'; x.fillText(nm, 60 + (i % 4) * 120, 122 + Math.floor(i / 4) * 130);
    });
    fs.writeFileSync(path.join(out, 'p-mascots16.png'), c.toBuffer());
  })();
  // one combined image: detail sheet · current companion · home with lion · unlock card with fact
  (function () {
    var files = ['p-animal-sheet-390x844', 'p-animal-sheet-current-390x844', 'p-welcome-companion-390x844', 'p-unlock-390x844', 'p-animal-sheet-320x568'];
    var imgs = files.map(function (f) { var im = new canvasPkg.Image(); im.src = fs.readFileSync(path.join(out, f + '.png')); return im; });
    var sc = 0.5, gap = 16, Hh = 844 * 2 * sc;
    var widths = imgs.map(function (im) { return im.width * sc; });
    var Wt = widths.reduce(function (a, b) { return a + b + gap; }, gap);
    var c = canvasPkg.createCanvas(Wt, Hh + 2 * gap + 22), x = c.getContext('2d');
    x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, c.width, c.height);
    var labels = ['图鉴详情 · 设为伙伴', '已是伙伴 · 当前伙伴', '首页 · 伙伴小狮', '解锁卡 · 小档案', '320×568 详情'];
    var ox = gap;
    imgs.forEach(function (im, i) {
      x.drawImage(im, ox, gap, widths[i], im.height * sc);
      x.fillStyle = '#B86B9A'; x.font = '600 16px "荆南麦圆体"'; x.textAlign = 'center';
      x.fillText(labels[i], ox + widths[i] / 2, Hh + gap + 18);
      ox += widths[i] + gap;
    });
    fs.writeFileSync(path.join(out, 'preview-companion-mix.png'), c.toBuffer());
  })();

  [0, 20, 40, 60, 80, 100, 120, 180].forEach(function (idx) {
    var s = setup(DEV[0]); var lvl = logic.makePuzzleForIndex(idx);
    var placed = (lvl.solution || []).slice(0, 3).map(function (rc, i) { var o = {}; for (var k in rc) o[k] = rc[k]; o.id = i + 1; o.animalIndex = i; o.color = i; return o; });
    s.r.showScenePill('新场景 · ' + meta.sceneInfo(idx).name);
    s.r.drawPlay({ mode: 'main', puzzleIndex: idx, level: lvl, placed: placed, drag: null, history: [] }, wallet);
    fs.writeFileSync(path.join(out, 'p-scene-' + (idx + 1) + '.png'), s.c.toBuffer());
  });
  var s2 = setup(DEV[0]); s2.r.drawBookIcon(100, 100, 120, '#E86A1A'); s2.r.drawFlameIcon(260, 100, 120, true);
  fs.writeFileSync(path.join(out, 'p-icons.png'), s2.c.toBuffer());
  console.log('previews written');
}, 400);
