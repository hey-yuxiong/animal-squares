/**
 * Settings + privacy sheet views (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var Render = require('../ui/renderer.js').Render;
var host = require('../platform/host.js');
var i18n = require('../platform/i18n.js');
var COLORS = require('../ui/theme.js').COLORS;
var fillStickerText = require('../ui/theme.js').fillStickerText;
var fontSpec = require('../ui/theme.js').fontSpec;
var TYPE = require('../ui/theme.js').TYPE;

/** Custom privacy popup (wx.onNeedPrivacyAuthorization). */
Render.prototype.drawPrivacySheet = function () {
  var ctx = this.ctx, W = this.W, H = this.H;
  var p = 1;
  if (this.transition && this.transition.kind === 'sheet') {
    p = this.transition.progress != null ? this.transition.progress : 1;
  }
  this.drawScrim(p);
  var cw = this.popupWidth();
  var ch = 310;
  var cx = (W - cw) / 2;
  // keep card in the lower half so it never sits under the mascot's native button
  var cy = Math.max(H * 0.42, H - ch - Math.max(40, this.insets.safeBottom + 24)) + (1 - p) * 28;
  this.drawPopupCard(cx, cy, cw, ch, 24, COLORS.orange);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = fontSpec(20, '700');
  fillStickerText(ctx, '隐私保护提示', W / 2, cy + 24, { gap: 1.5, strokeWidth: 6, fill: COLORS.orangeDeep });
  ctx.fillStyle = COLORS.inkBody;
  ctx.font = fontSpec(TYPE.body, '600');
  var body = ['为了在首页动物脸上展示你的头像，', '需要获取你的微信昵称和头像。', '使用前请阅读并同意'];
  for (var i = 0; i < body.length; i++) ctx.fillText(body[i], W / 2, cy + 66 + i * 24);
  // contract link
  var link = '《隐私保护指引》';
  ctx.font = fontSpec(15, '700');
  ctx.fillStyle = COLORS.teal;
  var ly = cy + 66 + body.length * 24 + 4;
  ctx.fillText(link, W / 2, ly);
  var lw = ctx.measureText(link).width;
  this.fillRound(W / 2 - lw / 2, ly + 19, lw, 2, 1, COLORS.teal);
  this.addHit('privacy_contract', W / 2 - lw / 2 - 8, ly - 6, lw + 16, 32);
  var by = cy + ch - 122;
  this.drawButton(cx + 24, by, cw - 48, 48, '同意并继续', 'primary', 'privacy_agree');
  this.drawButton(cx + 24, by + 58, cw - 48, 40, '暂不', 'ghost', 'privacy_disagree');
};

Render.prototype.drawSettings = function (settings) {
  var ctx = this.ctx, W = this.W, H = this.H;
  settings = settings || { bgm: true, sfx: true, vibrate: true };
  var slide = 0;
  var dim = 0.45;
  if (this.transition && this.transition.kind === 'sheet') {
    var p = this.transition.progress != null ? this.transition.progress : 1;
    slide = (1 - p) * 28;
    dim = 0.45 * p;
  }
  this.drawScrim(dim / 0.45);
  var showVibrate = host.isWeChat() || !((this.viewW || W) >= 600 && (this.stageScale || 1) >= 1);
  var rowCount = showVibrate ? 4 : 3;
  var cw = this.popupWidth();
  var rowH = 56;
  var ch = 68 + rowH * rowCount + 28 + 56 + 24;
  var cx = (W - cw) / 2;
  var cy = (H - ch) / 2 + slide;
  this.drawPopupCard(cx, cy, cw, ch, 24, COLORS.orange);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = fontSpec(22, '700');
  fillStickerText(ctx, '设置', W / 2, cy + 24, {
    gap: 3,
    strokeWidth: 7,
    fill: COLORS.orangeDeep
  });
  var ry = cy + 66;
  var rw = cw - 32;
  var rx = cx + 16;
  this.drawToggleRow(rx, ry, rw, rowH - 8, '背景音乐', !!settings.bgm, 'settings_bgm');
  ry += rowH;
  this.drawToggleRow(rx, ry, rw, rowH - 8, '音效', !!settings.sfx, 'settings_sfx');
  ry += rowH;
  if (showVibrate) {
    this.drawToggleRow(rx, ry, rw, rowH - 8, '震动', !!settings.vibrate, 'settings_vibrate');
    ry += rowH;
  }
  // 意见反馈 (微信) / 语言切换 (Web & YouTube Playables)
  if (host.capabilities.langToggle) {
    this.feedbackRect = null;
    this.drawLinkRow(rx, ry, rw, rowH - 8, i18n.isEn() ? 'Language: English' : '语言：中文', 'settings_lang');
  } else {
    this.feedbackRect = this.drawLinkRow(rx, ry, rw, rowH - 8, '意见反馈', 'settings_feedback');
  }
  ry += rowH + 8;
  this.drawButton(cx + 24, ry, cw - 48, 46, '关闭', 'orangeSoft', 'settings_close');
};

