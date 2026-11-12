/** 小字号（caption）前后对比预览：选关 / 设置 / 过关 / 每日引导 / 提示面板 / 图鉴 / 首页 / 每日结果。
 *  Usage: node scripts/preview-caption.js [projectRoot] [tag]
 *    projectRoot defaults to this repo; tag (e.g. before / after) prefixes outputs in scripts/out/cap-<tag>-*.png
 *  Also flags any fillText that runs outside the screen (x < 0 or > W). */
var path = require('path'), fs = require('fs');
var canvasPkg = require('canvas');
var here = path.join(__dirname, '..');
var root = path.resolve(process.argv[2] || here);
var tag = process.argv[3] || 'after';
var fontPath = path.join(root, 'fonts', 'KNMaiyuan-UI.ttf');
['bold', '700', '600'].forEach(function (w) { canvasPkg.registerFont(fontPath, { family: '荆南麦圆体', weight: w }); });
var Module = require('module'); var orig = Module.prototype.require;
Module.prototype.require = function (id) { var m = orig.apply(this, arguments);
  if (typeof id === 'string' && id.indexOf('font.js') !== -1 && id.indexOf('node_modules') === -1) {
    m.fontSpec = function (s, w) { return (w == null ? '700' : String(w)) + ' ' + Math.round(s) + 'px "荆南麦圆体", sans-serif'; }; m.load = function () { return '荆南麦圆体'; } }
  return m; };
process.chdir(root);
global.Image = canvasPkg.Image;
global.wx = { createCanvas: function () { return canvasPkg.createCanvas(300, 150); }, getStorageSync: function () { return ''; }, setStorageSync: function () {} };
function R(p) { return require(path.join(root, p)); }
var navMod = R('js/scenes/nav.js');
var Render = R('js/ui/index.js').Render, logic = R('js/core/index.js'), meta = R('js/core/meta.js');
var DEV = [
  { name: '390x844', W: 390, H: 844, status: 47, bottom: 34, menu: { width: 87, height: 32, top: 51, right: 383, bottom: 83, left: 296 } },
  { name: '320x568', W: 320, H: 568, status: 20, bottom: 0, menu: { width: 87, height: 32, top: 24, right: 313, bottom: 56, left: 226 } },
  { name: '375x667', W: 375, H: 667, status: 20, bottom: 0, menu: { width: 87, height: 32, top: 24, right: 368, bottom: 56, left: 281 } },
  { name: '430x932', W: 430, H: 932, status: 59, bottom: 34, menu: { width: 87, height: 32, top: 62, right: 423, bottom: 94, left: 336 } }];
var out = path.join(here, 'scripts', 'out'); fs.mkdirSync(out, { recursive: true });
var issues = [];
function setup(d, screen) {
  var c = canvasPkg.createCanvas(d.W * 2, d.H * 2), x = c.getContext('2d'); x.scale(2, 2);
  var of = x.fillText.bind(x);
  x.fillText = function (t, tx, ty) {
    var w = x.measureText(String(t)).width, al = x.textAlign;
    var x0 = al === 'center' ? tx - w / 2 : (al === 'right' || al === 'end') ? tx - w : tx;
    if (x0 < -0.5 || x0 + w > d.W + 0.5) issues.push(d.name + ' ' + screen + ': "' + t + '" x ' + Math.round(x0) + '..' + Math.round(x0 + w));
    return of.apply(null, arguments);
  };
  var r = new Render(c, x); r.resize(d.W, d.H, 2, { statusBarHeight: d.status, safeArea: { top: d.status, bottom: d.H - d.bottom, left: 0, right: d.W }, menuButton: d.menu });
  r.setMascot({ animal: 'fox' }); return { c: c, r: r }; }
function placedOf(lvl, n) { return lvl.solution.slice(0, n).map(function (rc, i) { return { r: rc.r, c: rc.c, h: rc.h, w: rc.w, id: i + 1, animalIndex: i, colorIndex: i }; }); }
function play(s, idx, lvl, extra) {
  var st = { mode: 'main', puzzleIndex: idx, level: lvl, placed: placedOf(lvl, 3), drag: null, history: [], playReturn: 'welcome' };
  for (var k in extra || {}) st[k] = extra[k];
  s.r.nav = navMod.getNavButton('play', st);
  s.r.drawPlay(st, wallet);
  return st;
}
var wallet = { hints: 3, cleared: 48 };
var starsMap = {}; for (var i = 0; i < 31; i++) starsMap[String(i)] = i < 16 ? 0 : (i < 28 ? 3 : 2);
var daily = { key: '20261102', label: logic.dailyLabel('20261102'), size: '7×7', diff: '普通', streak: 3, status: 'new', ms: 0 };
var ru = { hidden: false, enabled: true, id: 'hint_free', label: '今日免费领取', note: '每天可免费领 1 次提示', kind: 'free' };
var SCREENS = ['levels', 'settings', 'win', 'dailyintro', 'hint', 'collection', 'welcome', 'dailywin'];
var written = [];
setTimeout(function () {
  DEV.forEach(function (d) {
    SCREENS.forEach(function (sc) {
      var s = setup(d, sc);
      if (sc === 'levels') {
        s.r.drawLevelSelect({ count: 31, current: 31, stars: starsMap, total: 49, variants: logic.variantForIndex, scroll: 24 });
      } else if (sc === 'settings') {
        s.r.levelsUi = { show: true, stars: 49 }; s.r.collectionUi = { dot: false };
        s.r.drawWelcome(wallet, ru, daily); s.r.hitZones = [];
        s.r.drawSettings({ bgm: true, sfx: true, vibrate: false });
      } else if (sc === 'win') {
        var lv = logic.makePuzzleForIndex(30);
        play(s, 30, lv, { placed: placedOf(lv, lv.solution.length), solved: true });
        s.r.drawWinOverlay({ hintGained: 1, capped: false, hintsNow: 3, stars: 3, best: 3, mistakes: 1, maxCombo: 6, ms: 64000, at: 0 }, wallet);
      } else if (sc === 'dailyintro') {
        var cfg = logic.dailyConfig('20261102');
        s.r.levelsUi = { show: true, stars: 49 }; s.r.collectionUi = { dot: false };
        s.r.drawWelcome(wallet, ru, daily);
        s.r.drawDailyIntroSheet({ kind: 'howto', label: logic.dailyLabel('20261102'), size: cfg.cols + '×' + cfg.rows, diff: cfg.diff, msText: null });
      } else if (sc === 'hint') {
        play(s, 11, logic.makePuzzleForIndex(11));
        s.r.drawHintSheet('empty', { hints: 0 }, ru);
      } else if (sc === 'collection') {
        var order = meta.ANIMAL_NAMES ? meta.ANIMAL_NAMES.slice() : R('js/ui/theme.js').ANIMAL_NAMES.slice();
        s.r.drawCollection({ order: order, unlocked: 6, cleared: 48, total: order.length, scroll: 0, companion: 'fox', shiny: ['panda'], shinyCount: 1 });
      } else if (sc === 'welcome') {
        s.r.levelsUi = { show: true, stars: 49 }; s.r.collectionUi = { dot: false };
        s.r.drawWelcome(wallet, ru, daily);
      } else if (sc === 'dailywin') {
        var key = '20261102', dl = logic.generateDaily(key);
        var st = { mode: 'daily', dailyKey: key, level: dl, placed: placedOf(dl, dl.solution.length), solved: true, drag: null, history: [] };
        s.r.nav = navMod.getNavButton('play', st);
        s.r.drawPlay(st, wallet);
        s.r.drawDailyWinOverlay({ key: key, label: logic.dailyLabel(key), size: '7×7', diff: '普通', ms: 83000, hints: 1, streak: 3, best: 3, rewardText: '连续 3 天 · 提示 +1' });
      }
      var f = 'cap-' + tag + '-' + sc + '-' + d.name + '.png';
      fs.writeFileSync(path.join(out, f), s.c.toBuffer());
      written.push(f);
    });
  });
  console.log(tag, 'wrote', written.length, 'previews from', root);
  if (issues.length) { console.log('OFFSCREEN TEXT:'); issues.forEach(function (m) { console.log('  ' + m); }); }
  else console.log('offscreen text: none');
  process.exit(0);
}, 400);
