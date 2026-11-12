/** Side-by-side before/after sheet from scripts/out/cap-{before,after}-*.png → scripts/out/caption-compare.png
 *  (+ one cap-compare-<screen>.png per screen). Run preview-caption.js for both tags first. */
var path = require('path'), fs = require('fs'), canvasPkg = require('canvas');
var root = path.join(__dirname, '..'), out = path.join(root, 'scripts', 'out');
canvasPkg.registerFont(path.join(root, 'fonts', 'KNMaiyuan-UI.ttf'), { family: '荆南麦圆体', weight: '700' });
var SCREENS = [['levels', '选关'], ['settings', '设置'], ['win', '过关'], ['dailyintro', '每日引导'], ['hint', '提示面板'], ['collection', '图鉴'], ['welcome', '首页'], ['dailywin', '每日结果']];
var COLS = [['before', '390x844', '改前 390×844'], ['after', '390x844', '改后 390×844'], ['before', '320x568', '改前 320×568'], ['after', '320x568', '改后 320×568']];
var k = 0.38, gap = 14, head = 30, colW = [390, 390, 320, 320].map(function (w) { return Math.round(w * 2 * k); });
var rowH = Math.round(844 * 2 * k) + head;
function load(f) { var im = new canvasPkg.Image(); im.src = fs.readFileSync(path.join(out, f)); return im; }
function sheet(list, file) {
  var W = gap + colW.reduce(function (a, b) { return a + b + gap; }, 0) + 70, H = gap + list.length * (rowH + gap) + 24;
  var c = canvasPkg.createCanvas(W, H), x = c.getContext('2d');
  x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, W, H);
  list.forEach(function (s, ri) {
    var oy = gap + ri * (rowH + gap), ox = gap;
    x.fillStyle = '#E85D04'; x.font = '700 18px "荆南麦圆体"'; x.textAlign = 'left'; x.fillText(s[1], ox, oy + rowH / 2);
    ox += 70;
    COLS.forEach(function (cl, ci) {
      var im = load('cap-' + cl[0] + '-' + s[0] + '-' + cl[1] + '.png');
      x.fillStyle = cl[0] === 'after' ? '#E85D04' : '#9B6BB8'; x.font = '700 14px "荆南麦圆体"'; x.textAlign = 'center';
      x.fillText(cl[2], ox + colW[ci] / 2, oy + 20);
      x.drawImage(im, ox, oy + head, colW[ci], im.height * colW[ci] / im.width);
      x.strokeStyle = '#EEE'; x.strokeRect(ox, oy + head, colW[ci], im.height * colW[ci] / im.width);
      ox += colW[ci] + gap;
    });
  });
  fs.writeFileSync(path.join(out, file), c.toBuffer());
}
sheet(SCREENS, 'caption-compare.png');
SCREENS.forEach(function (s) { sheet([s], 'cap-compare-' + s[0] + '.png'); });
console.log('wrote scripts/out/caption-compare.png +', SCREENS.length, 'per-screen sheets');
