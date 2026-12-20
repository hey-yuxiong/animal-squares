/**
 * Daily challenge win / result / share-card views (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var logic = require('../core/index.js');
var Render = require('../ui/renderer.js').Render;
var host = require('../platform/host.js');
var i18n = require('../platform/i18n.js');
var COLORS = require('../ui/theme.js').COLORS;
var fillStickerText = require('../ui/theme.js').fillStickerText;
var fontSpec = require('../ui/theme.js').fontSpec;
var TYPE = require('../ui/theme.js').TYPE;
var fitFont = require('../ui/theme.js').fitFont;
var hexRgba = require('../ui/theme.js').hexRgba;
var paintSoftGlow = require('../ui/theme.js').paintSoftGlow;

/** Stat tiles: sides small (streak / hints), center large time to spark challenge desire. */
Render.prototype._drawDailyStats = function (x, y, w, result) {
  var ctx = this.ctx;
  var gap = 8;
  var sideW = Math.floor((w - gap * 2) * 0.22);
  var midW = w - gap * 2 - sideW * 2;
  var th = 70;
  var streak = result.streak || 0;
  var hints = result.hints || 0;
  var timeStr = logic.formatDuration(result.ms);
  var lx = x;
  var mx = x + sideW + gap;
  var rx = mx + midW + gap;

  this.fillRound(lx, y, sideW, th, 16, COLORS.orangeSoft, hexRgba(COLORS.orange, 0.3), 1.5);
  this.fillRound(mx, y, midW, th, 18, COLORS.sunnySoft, hexRgba(COLORS.sunny, 0.75), 2);
  this.fillRound(rx, y, sideW, th, 16, COLORS.orangeSoft, hexRgba(COLORS.orange, 0.3), 1.5);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Left — 「N 天连续」
  ctx.fillStyle = COLORS.orangeDeep;
  ctx.font = fontSpec(20, '700');
  var snW = ctx.measureText(String(streak)).width;
  var fsz = 15;
  this.drawFlameIcon(lx + sideW / 2 - (snW + fsz + 2) / 2 + fsz / 2, y + 25, fsz, streak > 0);
  ctx.fillStyle = COLORS.orangeDeep;
  ctx.textAlign = 'center';
  ctx.fillText(String(streak), lx + sideW / 2 + (fsz + 2) / 2, y + 26);
  ctx.fillStyle = hexRgba(COLORS.orangeDeep, 0.72);
  fitFont(ctx, '天连续', TYPE.caption, '700', sideW - 10, 9);
  ctx.fillText('天连续', lx + sideW / 2, y + 50);

  // Center — 用时 (hero, larger; 接力完成且无耗时时显示「已接力」不显 0:00)
  ctx.fillStyle = '#B07A10';
  ctx.font = fontSpec(result.relay && !(result.ms > 0) ? 24 : 30, '700');
  ctx.fillText(result.relay && !(result.ms > 0) ? '已接力' : timeStr, mx + midW / 2, y + 28);
  ctx.fillStyle = hexRgba('#B07A10', 0.72);
  ctx.font = fontSpec(TYPE.caption, '700');
  ctx.fillText(result.relay ? '联手用时' : '用时', mx + midW / 2, y + 52);

  // Right — 「提示 N 次」
  ctx.fillStyle = COLORS.orangeDeep;
  fitFont(ctx, '提示', TYPE.caption, '700', sideW - 10, 9);
  ctx.fillText('提示', rx + sideW / 2, y + 22);
  var hintVal = i18n.isEn() ? String(hints) : (String(hints) + ' 次');
  fitFont(ctx, hintVal, 18, '700', sideW - 10, 12);
  ctx.fillText(hintVal, rx + sideW / 2, y + 48);

  return th;
};

/** 每日挑战 完成弹窗（在棋盘上方）。 */
Render.prototype.drawDailyWinOverlay = function (result) {
  var ctx = this.ctx, W = this.W, H = this.H;
  result = result || { ms: 0, hints: 0, streak: 1, label: '' };
  this.drawScrim(1);
  var cw = this.popupWidth();
  var ch = 372;
  var cx = (W - cw) / 2;
  var cy = (H - ch) / 2;
  this.drawPopupCard(cx, cy, cw, ch, 26, COLORS.sunny);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = fontSpec(34, '700');
  fillStickerText(ctx, '挑战完成', W / 2, cy + 26, { gap: 3, strokeWidth: 8, fill: COLORS.orangeDeep });
  ctx.fillStyle = hexRgba(COLORS.orangeDeep, 0.75);
  ctx.font = fontSpec(TYPE.label, '700');
  ctx.fillText('每日挑战 · ' + result.label + (result.size ? ' · ' + result.size : ''), W / 2, cy + 76);
  this._drawDailyStats(cx + 20, cy + 108, cw - 40, result);
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLORS.inkMuted;
  ctx.font = fontSpec(TYPE.caption, '600');
  if (result.rewardText) {
    // streak reward (+1 hint) — soft sunny pill
    fitFont(ctx, result.rewardText, TYPE.caption, '700', cw - 68);
    var rt = result.rewardText;
    var rw = Math.min(cw - 40, ctx.measureText(rt).width + 28);
    this.fillRound((W - rw) / 2, cy + 186, rw, 26, 13, COLORS.sunnySoft, hexRgba(COLORS.sunny, 0.9), 1.5);
    ctx.fillStyle = '#B07A10';
    ctx.textBaseline = 'middle';
    ctx.fillText(rt, W / 2, cy + 199 + 1);
    ctx.textBaseline = 'top';
  } else {
    var note = (result.best > result.streak ? ('最长连续 ' + result.best + ' 天 · ') : '') + '明天 0 点上新题';
    if (result.goalText) {
      var withGoal = result.goalText + ' · 明天 0 点上新题';
      note = ctx.measureText(withGoal).width <= cw - 36 ? withGoal : result.goalText;
    }
    ctx.fillText(note, W / 2, cy + 192);
  }
  var by = cy + 222;
  if (host.capabilities.share) {
    this.drawButton(cx + 24, by, cw - 48, 48, '分享战绩', 'orange', 'dailywin_share');
    this.drawButton(cx + 24, by + 60, cw - 48, 46, '回首页', 'orangeSoft', 'dailywin_home');
  } else {
    this.drawButton(cx + 24, by + 24, cw - 48, 48, '回首页', 'orange', 'dailywin_home');
  }
  this.drawConfetti();
};

/** 首页点开已完成的今日挑战 → 结果卡片 + 轻提示「明天再来」。 */
Render.prototype.drawDailyResultSheet = function (result) {
  var ctx = this.ctx, W = this.W, H = this.H;
  var p = 1;
  if (this.transition && this.transition.kind === 'sheet') {
    p = this.transition.progress != null ? this.transition.progress : 1;
  }
  this.drawScrim(p);
  result = result || { ms: 0, hints: 0, streak: 0, label: '' };
  var cw = this.popupWidth();
  var ch = 360;
  var cx = (W - cw) / 2;
  var cy = (H - ch) / 2 + (1 - p) * 28;
  this.drawPopupCard(cx, cy, cw, ch, 24, COLORS.orange);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = fontSpec(22, '700');
  fillStickerText(ctx, '今日挑战已完成', W / 2, cy + 26, { gap: 1.5, strokeWidth: 6, fill: COLORS.orangeDeep });
  ctx.fillStyle = hexRgba(COLORS.orangeDeep, 0.75);
  ctx.font = fontSpec(TYPE.label, '700');
  ctx.fillText(result.label + (result.size ? ' · ' + result.size : '') + (result.diff ? ' · ' + result.diff : ''), W / 2, cy + 66);
  this._drawDailyStats(cx + 20, cy + 96, cw - 40, result);
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLORS.inkBody;
  ctx.font = fontSpec(TYPE.body, '600');
  var footerMsg = result.relay
    ? ('🤝 与 ' + (result.helper || '好友') + ' 联手完成 · 明天 0 点上新题')
    : '明天再来，0 点会有新的一题';
  ctx.fillText(footerMsg, W / 2, cy + 182);
  var by = cy + 216;
  if (host.capabilities.share) {
    this.drawButton(cx + 24, by, cw - 48, 48, '分享战绩', 'orange', 'daily_share');
    this.drawButton(cx + 24, by + 60, cw - 48, 46, '知道了', 'orangeSoft', 'daily_close');
  } else {
    this.drawButton(cx + 24, by + 24, cw - 48, 48, '知道了', 'orange', 'daily_close');
  }
};

/** Onboarding / ready / resume card before the daily stopwatch starts. */
Render.prototype.drawDailyIntroSheet = function (info) {
  info = info || {};
  var kind = info.kind || 'howto';
  var title, body, buttons;
  var sizeLine = (info.size || '') + (info.diff ? (' · ' + info.diff) : '');
  var label = info.label || '';
  if (kind === 'resume') {
    title = '继续挑战';
    body = [
      label ? ('每日挑战 · ' + label) : '每日挑战',
      sizeLine || '全国同一题',
      info.msText ? ('已用时 ' + info.msText + ' · 点继续后再计') : '用时已暂停，点继续后再计'
    ];
    buttons = [
      { id: 'dintro_start', label: '继续', style: 'orange' },
      { id: 'dintro_home', label: '回首页', style: 'secondary' }
    ];
  } else if (kind === 'ready') {
    title = '准备好了吗？';
    body = [
      label ? ('今日挑战 · ' + label) : '今日挑战',
      sizeLine ? (sizeLine + ' · 全国同一题') : '今天全国同一题',
      '点 开始挑战 后才开始计时，成绩只看用时'
    ];
    buttons = [
      { id: 'dintro_start', label: '开始挑战', style: 'orange' },
      { id: 'dintro_practice', label: '先随便玩玩', style: 'secondary' }
    ];
  } else {
    // howto — first-time / share-card newcomers (elapsed clock only; no deadline)
    title = '每日挑战';
    body = [
      '框出矩形：面积 = 框内数字',
      sizeLine ? ('今日 ' + sizeLine + ' 棋盘较大 · 建议先热身') : '今日棋盘较大 · 建议先练第 1 关',
      '点 开始挑战 后计时，点提示看解法'
    ];
    buttons = [
      { id: 'dintro_start', label: '开始挑战', style: 'orange' },
      { id: 'dintro_practice', label: '先练第 1 关热身', style: 'secondary' }
    ];
  }
  this.drawModalCard(title, body, buttons);
};

/** Draw the 5:4 share card onto any 2D context (used for the offscreen share image). */
Render.prototype.drawDailyShareCard = function (ctx2, w, h, result, mascot) {
  var saved = { ctx: this.ctx, W: this.W, H: this.H };
  this.ctx = ctx2; this.W = w; this.H = h;
  var ctx = ctx2;
  try {
    var bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#FFF4E8');
    bg.addColorStop(1, '#FFE3CC');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // soft blobs
    ctx.fillStyle = hexRgba(COLORS.sunny, 0.25);
    ctx.beginPath(); ctx.arc(w * 0.9, h * 0.1, h * 0.28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hexRgba(COLORS.orangeBright, 0.18);
    ctx.beginPath(); ctx.arc(w * 0.05, h * 0.95, h * 0.3, 0, Math.PI * 2); ctx.fill();
    var k = w / 500;
    var pad = 28 * k;
    var self = this;
    paintSoftGlow(ctx, function (rx, ry, rw, rh, rr) { self.roundRect(rx, ry, rw, rh, rr); },
      pad, pad, w - pad * 2, h - pad * 2, 30 * k, COLORS.orange, 0.8, 0.1);
    this.fillRound(pad, pad, w - pad * 2, h - pad * 2, 30 * k, '#FFFFFF', hexRgba(COLORS.sunny, 0.6), 3 * k);
    this.drawMascotLogo(w / 2, pad + 62 * k, 84 * k, (mascot && mascot.animal) || 'fox');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = fontSpec(Math.round(34 * k), '700');
    fillStickerText(ctx, '挑战完成', w / 2, pad + 110 * k, { gap: 3 * k, strokeWidth: 8 * k, fill: COLORS.orangeDeep });
    ctx.fillStyle = hexRgba(COLORS.orangeDeep, 0.8);
    ctx.font = fontSpec(Math.round(17 * k), '700');
    ctx.fillText('动物方格 · 每日挑战 · ' + (result.label || ''), w / 2, pad + 156 * k);
    // stats row — sides small, center time hero (same story as in-game)
    var gapS = 8 * k;
    var innerW = w - pad * 2 - 40 * k;
    var sideW = Math.floor((innerW - gapS * 2) * 0.22);
    var midW = innerW - gapS * 2 - sideW * 2;
    var sy = pad + 190 * k;
    var sh = 88 * k;
    var lx = pad + 20 * k;
    var mx = lx + sideW + gapS;
    var rx = mx + midW + gapS;
    var streak = result.streak || 1;
    var hintsN = result.hints || 0;
    this.fillRound(lx, sy, sideW, sh, 18 * k, COLORS.orangeSoft, hexRgba(COLORS.orange, 0.3), 2 * k);
    this.fillRound(mx, sy, midW, sh, 20 * k, COLORS.sunnySoft, hexRgba(COLORS.sunny, 0.75), 2 * k);
    this.fillRound(rx, sy, sideW, sh, 18 * k, COLORS.orangeSoft, hexRgba(COLORS.orange, 0.3), 2 * k);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.orangeDeep;
    ctx.font = fontSpec(Math.round(26 * k), '700');
    ctx.fillText(String(streak), lx + sideW / 2, sy + 34 * k);
    ctx.fillStyle = hexRgba(COLORS.orangeDeep, 0.7);
    ctx.font = fontSpec(Math.round(13 * k), '700');
    ctx.fillText('天连续', lx + sideW / 2, sy + 64 * k);
    ctx.fillStyle = '#B07A10';
    ctx.font = fontSpec(Math.round(36 * k), '700');
    ctx.fillText(logic.formatDuration(result.ms), mx + midW / 2, sy + 36 * k);
    ctx.fillStyle = hexRgba('#B07A10', 0.7);
    ctx.font = fontSpec(Math.round(14 * k), '700');
    ctx.fillText('用时', mx + midW / 2, sy + 68 * k);
    ctx.fillStyle = COLORS.orangeDeep;
    ctx.font = fontSpec(Math.round(15 * k), '700');
    ctx.fillText('提示', rx + sideW / 2, sy + 28 * k);
    ctx.font = fontSpec(Math.round(24 * k), '700');
    ctx.fillText(String(hintsN) + ' 次', rx + sideW / 2, sy + 60 * k);
    ctx.fillStyle = COLORS.inkMuted;
    ctx.font = fontSpec(Math.round(15 * k), '700');
    ctx.textBaseline = 'middle';
    ctx.fillText('今天全国同一题，来比比谁更快', w / 2, h - pad - 24 * k);
  } finally {
    this.ctx = saved.ctx; this.W = saved.W; this.H = saved.H;
  }
};

/** Offscreen 500×400 share image → temp file path (or null when unsupported).
 *  One offscreen canvas is created lazily and reused for every share. */
Render.prototype.makeDailyShareImage = function (result, mascot) {
  if (typeof wx === 'undefined' || typeof wx.createCanvas !== 'function') return null;
  var w = 500, h = 400;
  if (!this._shareCanvas) {
    var off = wx.createCanvas();
    if (!off || typeof off.getContext !== 'function') return null;
    off.width = w;
    off.height = h;
    this._shareCanvas = off;
    this._shareCtx = off.getContext('2d');
  }
  var c2 = this._shareCtx;
  if (!c2) return null;
  try { c2.setTransform(1, 0, 0, 1, 0, 0); } catch (e) {}
  c2.clearRect(0, 0, w, h);
  c2.save();
  try {
    this.drawDailyShareCard(c2, w, h, result || {}, mascot);
  } finally {
    c2.restore();
  }
  if (typeof this._shareCanvas.toTempFilePathSync === 'function') {
    return this._shareCanvas.toTempFilePathSync({ x: 0, y: 0, width: w, height: h, destWidth: w, destHeight: h, fileType: 'png' });
  }
  return null;
};

