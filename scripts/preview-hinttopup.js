/** Static previews for 提示补给（两阶段）: 阶段一可领取 / 阶段一今日已领 / 阶段二看视频 (+ 首页查看) → scripts/out/ph-*.png
 *  Button states come from the real js/scenes/hints.js rewardUi() with a wx storage / ad stub. */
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
var mem = {};
global.wx = {
  createCanvas: function () { return canvasPkg.createCanvas(300, 150); },
  getStorageSync: function (k) { return mem.hasOwnProperty(k) ? mem[k] : ''; },
  setStorageSync: function (k, v) { mem[k] = v; },
  createRewardedVideoAd: function () { return { onLoad: function () {}, onError: function () {}, onClose: function () {},
    show: function () { return Promise.resolve(); }, load: function () { return Promise.resolve(); } }; }
};
var navMod = require('../js/scenes/nav.js');
var Render = require('../js/ui/index.js').Render, logic = require('../js/core/index.js');
var ads = require('../js/platform/ads.js');
var DEV = [
  { name: '390x844', W: 390, H: 844, status: 47, bottom: 34, menu: { width: 87, height: 32, top: 51, right: 383, bottom: 83, left: 296 } },
  { name: '375x667', W: 375, H: 667, status: 20, bottom: 0, menu: { width: 87, height: 32, top: 24, right: 368, bottom: 56, left: 281 } },
  { name: '320x568', W: 320, H: 568, status: 20, bottom: 0, menu: { width: 87, height: 32, top: 24, right: 313, bottom: 56, left: 226 } }];
var out = path.join(root, 'scripts', 'out'); fs.mkdirSync(out, { recursive: true });
function setup(d) { var c = canvasPkg.createCanvas(d.W * 2, d.H * 2), x = c.getContext('2d'); x.scale(2, 2);
  var r = new Render(c, x); r.resize(d.W, d.H, 2, { statusBarHeight: d.status, safeArea: { top: d.status, bottom: d.H - d.bottom, left: 0, right: d.W }, menuButton: d.menu });
  r.setMascot({ animal: 'fox' }); return { c: c, r: r }; }

function hintsModule(adUnit) {
  ads.CONFIG.REWARDED_AD_UNIT_ID = adUnit; ads.CONFIG.ENABLE_INTERSTITIAL = false; ads.init({});
  var wallet = { hints: 0, cleared: 12 };
  var G = { state: { modal: 'hint' }, wallet: wallet, hitHandlers: {}, openModal: function () {}, closeModal: function () {},
    render: { showToast: function () {} } };
  delete require.cache[require.resolve('../js/scenes/hints.js')];
  require('../js/scenes/hints.js')(G);
  return G;
}
function placedOf(lvl, n) { return lvl.solution.slice(0, n).map(function (rc, i) { return { r: rc.r, c: rc.c, h: rc.h, w: rc.w, id: i + 1, animalIndex: i, colorIndex: i }; }); }

setTimeout(function () {
  var lv = logic.makePuzzleForIndex(11);
  // phase 1: claimable → claimed. Phase 2 (ad unit set): free first, then video.
  var G1 = hintsModule('');
  var ui1 = G1.rewardUi();
  G1.hitHandlers.hint_free(); G1.wallet.hints = 0;
  var ui1b = G1.rewardUi();
  for (var k in mem) delete mem[k];
  var G2 = hintsModule('adunit-preview');
  G2.hitHandlers.hint_free(); G2.wallet.hints = 0;
  var ui2 = G2.rewardUi();
  G2.wallet.hints = 2;
  var ui2info = G2.rewardUi();
  console.log('phase1:', ui1.label, '→', ui1b.label, '| phase2:', ui2.label);
  if (ui1.kind !== 'free' || ui1b.kind !== 'claimed' || ui2.kind !== 'video') throw new Error('unexpected states');
  var shots = [
    ['ph-phase1-claimable', 'empty', 0, ui1],
    ['ph-phase1-claimed', 'empty', 0, ui1b],
    ['ph-phase2-video', 'empty', 0, ui2],
    ['ph-phase2-info', 'info', 2, ui2info]
  ];
  DEV.forEach(function (d) {
    shots.forEach(function (sh) {
      var s = setup(d);
      var st = { mode: 'main', puzzleIndex: 11, level: lv, placed: placedOf(lv, 3), drag: null, history: [], playReturn: 'welcome' };
      s.r.nav = navMod.getNavButton('play', st);
      s.r.drawPlay(st, { hints: sh[2], cleared: 12 });
      s.r.drawHintSheet(sh[1], { hints: sh[2] }, sh[3]);
      fs.writeFileSync(path.join(out, sh[0] + '-' + d.name + '.png'), s.c.toBuffer());
    });
  });
  // combined sheet (390×844)
  var labels = ['阶段一 · 可领取', '阶段一 · 今日已领', '阶段二 · 看视频', '阶段二 · 首页查看'];
  var imgs = shots.map(function (sh) { var im = new canvasPkg.Image(); im.src = fs.readFileSync(path.join(out, sh[0] + '-390x844.png')); return im; });
  var sc = 0.5, gap = 16, w = 780 * sc, h = 1688 * sc;
  var c = canvasPkg.createCanvas(gap + 4 * (w + gap), h + gap * 2 + 28), x = c.getContext('2d');
  x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, c.width, c.height);
  imgs.forEach(function (im, i) {
    var ox = gap + i * (w + gap), oy = gap;
    x.drawImage(im, ox, oy, w, h);
    x.fillStyle = '#B86B9A'; x.font = '600 16px "荆南麦圆体"'; x.textAlign = 'center';
    x.fillText(labels[i], ox + w / 2, oy + h + 22);
  });
  fs.writeFileSync(path.join(out, 'preview-hinttopup.png'), c.toBuffer());
  console.log('previews written');
  process.exit(0);
}, 400);
