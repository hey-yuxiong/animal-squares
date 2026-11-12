/** Static previews for 可玩性: 特别关 intro / 障碍格 + 连击 / 限时 HUD / 三星过关 / 选关 / 终场星星 on 4 device sizes → scripts/out/ */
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
var navMod = require('../js/scenes/nav.js');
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
var realNow = Date.now;
function placedOf(lvl, n) { return lvl.solution.slice(0, n).map(function (rc, i) { return { r: rc.r, c: rc.c, h: rc.h, w: rc.w, id: i + 1, animalIndex: i, colorIndex: i }; }); }
function play(s, idx, lvl, extra) {
  var st = { mode: 'main', puzzleIndex: idx, level: lvl, placed: placedOf(lvl, 3), drag: null, history: [] };
  for (var k in extra || {}) st[k] = extra[k];
  s.r.nav = navMod.getNavButton('play', st);
  s.r.drawPlay(st, wallet);
  return st;
}
var starsMap = {}; for (var i = 0; i < 37; i++) starsMap[String(i)] = 1 + ((i * 7) % 3);
var outs = [];
setTimeout(function () {
  DEV.forEach(function (d) {
    // 1) 障碍格 level 18: intro card over the board
    var s = setup(d), lv18 = logic.makePuzzleForIndex(17);
    play(s, 17, lv18, { placed: [] });
    s.r.drawVariantIntro('block');
    fs.writeFileSync(path.join(out, 'pp-variant-intro-' + d.name + '.png'), s.c.toBuffer());
    // 2) 障碍格 board + 连击 ×4 pop mid-animation
    s = setup(d);
    s.r.computeBoardLayout(lv18);
    var t0 = realNow();
    Date.now = function () { return t0 - 260; };
    s.r.spawnComboPop(lv18.solution[2], 4, logic.comboLabel(4));
    Date.now = realNow;
    play(s, 17, lv18);
    fs.writeFileSync(path.join(out, 'pp-combo-block-' + d.name + '.png'), s.c.toBuffer());
    // 3) 限时 HUD (urgent < 10s) on level 23 + 2×2+ level 28 board
    s = setup(d);
    var lv23 = logic.makePuzzleForIndex(22);
    play(s, 22, lv23, { timer: { limitMs: 75000, leftMs: 8200, relaxed: false } });
    fs.writeFileSync(path.join(out, 'pp-timed-hud-' + d.name + '.png'), s.c.toBuffer());
    s = setup(d);
    var lv28 = logic.makePuzzleForIndex(27);
    play(s, 27, lv28);
    fs.writeFileSync(path.join(out, 'pp-big-board-' + d.name + '.png'), s.c.toBuffer());
    // 4) win card with stars (main + replay)
    s = setup(d);
    var lv = logic.makePuzzleForIndex(30);
    play(s, 30, lv, { placed: placedOf(lv, lv.solution.length), solved: true });
    s.r.drawWinOverlay({ hintGained: 0, capped: false, hintsNow: 3, stars: 3, best: 3, mistakes: 1, maxCombo: 6, ms: 64000, at: 0 }, { hints: 3, cleared: 31 });
    fs.writeFileSync(path.join(out, 'pp-win-stars-' + d.name + '.png'), s.c.toBuffer());
    s = setup(d);
    play(s, 12, logic.makePuzzleForIndex(12), { replay: true, solved: true });
    s.r.drawWinOverlay({ replay: true, stars: 2, best: 3, improved: false, mistakes: 3, maxCombo: 2, ms: 81000, hinted: true, at: 0 }, { hints: 3, cleared: 37 });
    fs.writeFileSync(path.join(out, 'pp-win-replay-' + d.name + '.png'), s.c.toBuffer());
    // 5) 选关 (37 cleared) top + scrolled to the end
    s = setup(d);
    s.r.drawLevelSelect({ count: 37, current: 37, stars: starsMap, total: logic.totalStars({ s: starsMap }), variants: logic.variantForIndex, scroll: 0 });
    var max = s.r.collectionView.maxScroll;
    fs.writeFileSync(path.join(out, 'pp-level-select-' + d.name + '.png'), s.c.toBuffer());
    s = setup(d);
    s.r.drawLevelSelect({ count: 37, current: 37, stars: starsMap, total: logic.totalStars({ s: starsMap }), variants: logic.variantForIndex, scroll: max });
    fs.writeFileSync(path.join(out, 'pp-level-select-end-' + d.name + '.png'), s.c.toBuffer());
    // 6) welcome with the 选关 star button, finale with stars, time-up card
    s = setup(d);
    s.r.levelsUi = { show: true, stars: 74 };
    s.r.collectionUi = { dot: false };
    s.r.drawWelcome(wallet, { hidden: false, enabled: true, label: '看视频领 1 次提示', note: '' },
      { key: '20261101', label: logic.dailyLabel('20261101'), size: '6×6', diff: '普通', streak: 3, status: 'new', ms: 0 });
    fs.writeFileSync(path.join(out, 'pp-welcome-levels-' + d.name + '.png'), s.c.toBuffer());
    // 6b) settings with the 意见反馈 row; native FeedbackButton rect must not overlap other hits
    s = setup(d);
    s.r.levelsUi = { show: true, stars: 74 };
    s.r.collectionUi = { dot: false };
    s.r.drawWelcome(wallet, { hidden: false, enabled: true, label: '看视频领 1 次提示', note: '' },
      { key: '20261101', label: logic.dailyLabel('20261101'), size: '6×6', diff: '普通', streak: 3, status: 'new', ms: 0 });
    s.r.hitZones = [];
    s.r.drawSettings({ bgm: true, sfx: true, vibrate: false });
    var fr = s.r.feedbackRect;
    s.r.hitZones.forEach(function (z) {
      if (z.id === 'settings_feedback') return;
      var ov = !(z.x + z.w <= fr.x || fr.x + fr.w <= z.x || z.y + z.h <= fr.y || fr.y + fr.h <= z.y);
      if (ov) throw new Error('feedback native rect overlaps ' + z.id + ' on ' + d.name);
    });
    fs.writeFileSync(path.join(out, 'pp-settings-feedback-' + d.name + '.png'), s.c.toBuffer());
    s.c.getContext('2d').save();
    var dx = s.c.getContext('2d'); dx.setLineDash([5, 4]); dx.lineWidth = 2; dx.strokeStyle = '#1E88E5';
    dx.strokeRect(fr.x, fr.y, fr.w, fr.h); dx.restore();
    fs.writeFileSync(path.join(out, 'pp-settings-feedback-native-' + d.name + '.png'), s.c.toBuffer());
    console.log(d.name + ' feedback native rect', Math.round(fr.x), Math.round(fr.y), Math.round(fr.w) + 'x' + Math.round(fr.h), '(no overlap)');
    s = setup(d);
    s.r.startParade(['fox', 'panda', 'koala', 'penguin'], 'fox', null);
    s.r.drawFinale(40, { stars: 3, starsAt: 0 });
    fs.writeFileSync(path.join(out, 'pp-finale-stars-' + d.name + '.png'), s.c.toBuffer());
    s = setup(d);
    play(s, 22, lv23, { timer: { limitMs: 75000, leftMs: 0, relaxed: false } });
    s.r.drawTimeUpSheet();
    fs.writeFileSync(path.join(out, 'pp-timeup-' + d.name + '.png'), s.c.toBuffer());
    // 7) header nav by depth: level from 选关 (depth 3 ‹) vs from welcome (depth 2 house); 图鉴 from home (depth 2 house)
    s = setup(d);
    play(s, 30, lv, { playReturn: 'levels' });
    var hz = s.r.hitZones.filter(function (z) { return z.id === 'home'; })[0];
    fs.writeFileSync(path.join(out, 'pp-level-toolbar-back-' + d.name + '.png'), s.c.toBuffer());
    s = setup(d);
    play(s, 30, lv, { playReturn: 'welcome' });
    fs.writeFileSync(path.join(out, 'pp-level-toolbar-home-' + d.name + '.png'), s.c.toBuffer());
    s = setup(d);
    s.r.drawCollection({ order: ['fox', 'panda', 'koala', 'penguin', 'cat', 'rabbit', 'otter', 'lion'], unlocked: 4, cleared: 37, total: 16, scroll: 0, companion: 'fox', shiny: [], shinyCount: 0 });
    fs.writeFileSync(path.join(out, 'pp-collection-home-' + d.name + '.png'), s.c.toBuffer());
    console.log(d.name, 'level select scroll range', Math.round(max), 'px', '· back hit', Math.round(hz.w) + 'x' + Math.round(hz.h));
  });
  // combined sheet (390×844)
  var files = ['pp-variant-intro', 'pp-combo-block', 'pp-timed-hud', 'pp-big-board', 'pp-win-stars', 'pp-win-replay', 'pp-level-select', 'pp-welcome-levels', 'pp-finale-stars', 'pp-timeup'];
  var labels = ['特别关介绍', '障碍格 + 连击', '限时 HUD', '2×2+ 关', '过关三星', '重玩过关', '选关', '首页选关入口', '终场星星', '时间到'];
  var imgs = files.map(function (f) { var im = new canvasPkg.Image(); im.src = fs.readFileSync(path.join(out, f + '-390x844.png')); return im; });
  var sc = 0.42, gap = 14, w = 780 * sc, h = 1688 * sc;
  var c = canvasPkg.createCanvas(gap + 5 * (w + gap), 2 * (h + gap + 26) + gap), x = c.getContext('2d');
  x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, c.width, c.height);
  imgs.forEach(function (im, i) {
    var ox = gap + (i % 5) * (w + gap), oy = gap + Math.floor(i / 5) * (h + gap + 26);
    x.drawImage(im, ox, oy, w, h);
    x.fillStyle = '#B86B9A'; x.font = '600 15px "荆南麦圆体"'; x.textAlign = 'center';
    x.fillText(labels[i], ox + w / 2, oy + h + 19);
  });
  fs.writeFileSync(path.join(out, 'preview-playability.png'), c.toBuffer());
  console.log('previews written');
}, 400);
