/**
 * Load 荆南麦圆体 (KNMaiyuan, SIL OFL 1.1) — ultra-rounded cute handwritten CJK.
 * Package embeds a UI glyph subset. Mini-game API: wx.loadFont(path) → family name.
 */
var dbg = require('./debug.js');
var host = require('./host.js');
var i18n = require('./i18n.js');
var FONT_PATH = 'fonts/KNMaiyuan-UI.ttf';
var FONT_FAMILY_NAME = '荆南麦圆体';
var FALLBACK_STACK = '"PingFang SC","Hiragino Sans GB",sans-serif';
var EN_FONT_STACK = '"Fredoka","Nunito","SF Pro Rounded","Segoe UI","Helvetica Neue",system-ui,sans-serif';

var family = null;
var ready = false;

function load() {
  if (ready && family) return family;
  if (typeof wx !== 'undefined' && wx.loadFont) {
    try {
      var name = wx.loadFont(FONT_PATH);
      if (name) {
        family = name;
        ready = true;
        dbg.log('[Animal Squares] font loaded:', name);
        return family;
      }
      dbg.warn('[Animal Squares] wx.loadFont returned null');
    } catch (e) {
      dbg.warn('[Animal Squares] wx.loadFont failed', e);
    }
  }
  if (host.isYouTube() || (!host.isWeChat() && i18n.isEn())) {
    ready = true;
    family = EN_FONT_STACK;
    return family;
  }
  try {
    if (typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
      var ff = new FontFace(FONT_FAMILY_NAME, 'url(' + FONT_PATH + ')');
      ff.load().then(function (loaded) {
        document.fonts.add(loaded);
        family = FONT_FAMILY_NAME;
        ready = true;
      }).catch(function () {});
    }
  } catch (e2) {}
  family = family || FONT_FAMILY_NAME;
  return family;
}

function getFamily() {
  return family || FONT_FAMILY_NAME;
}

function isReady() {
  return ready;
}

function fontSpec(sizePx, weight) {
  // Embedded cut is KNMaiyuan Regular; weight hint kept for fallback stack.
  var w = weight == null ? '700' : String(weight);
  if (i18n.isEn()) {
    return w + ' ' + Math.round(sizePx) + 'px ' + EN_FONT_STACK;
  }
  var fam = getFamily();
  return w + ' ' + Math.round(sizePx) + 'px "' + fam + '", ' + FALLBACK_STACK;
}

function _splitGlyphs(text) {
  if (Array.from) return Array.from(text);
  var chars = [];
  var i = 0;
  while (i < text.length) {
    var code = text.charCodeAt(i);
    if (code >= 0xD800 && code <= 0xDBFF && i + 1 < text.length) {
      var next = text.charCodeAt(i + 1);
      if (next >= 0xDC00 && next <= 0xDFFF) {
        chars.push(text.slice(i, i + 2));
        i += 2;
        continue;
      }
    }
    chars.push(text.charAt(i));
    i++;
  }
  return chars;
}

function _layoutSpaced(ctx, text, x, gapPx) {
  text = String(text == null ? '' : text);
  gapPx = gapPx || 0;
  var align = ctx.textAlign || 'left';
  var glyphs = _splitGlyphs(text);
  var widths = [];
  var total = 0;
  var i;
  for (i = 0; i < glyphs.length; i++) {
    var w = ctx.measureText(glyphs[i]).width;
    widths.push(w);
    total += w;
  }
  total += gapPx * Math.max(0, glyphs.length - 1);
  var cursor;
  if (align === 'center') cursor = x - total / 2;
  else if (align === 'right' || align === 'end') cursor = x - total;
  else cursor = x;
  return { glyphs: glyphs, widths: widths, cursor: cursor, gapPx: gapPx };
}

/**
 * Draw text with extra tracking (canvas has no letter-spacing).
 */
function fillTextSpaced(ctx, text, x, y, gapPx) {
  text = i18n.tr(text == null ? '' : text);
  if (!text) return;
  gapPx = gapPx || 0;
  if (i18n.isEn() && gapPx > 0.6) gapPx = 0.6;
  if (!gapPx) {
    ctx.fillText(text, x, y);
    return;
  }
  var layout = _layoutSpaced(ctx, text, x, gapPx);
  var prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  var cursor = layout.cursor;
  var i;
  for (i = 0; i < layout.glyphs.length; i++) {
    ctx.fillText(layout.glyphs[i], cursor, y);
    cursor += layout.widths[i] + gapPx;
  }
  ctx.textAlign = prevAlign;
}

function strokeTextSpaced(ctx, text, x, y, gapPx) {
  text = i18n.tr(text == null ? '' : text);
  if (!text) return;
  gapPx = gapPx || 0;
  if (i18n.isEn() && gapPx > 0.6) gapPx = 0.6;
  if (!gapPx) {
    ctx.strokeText(text, x, y);
    return;
  }
  var layout = _layoutSpaced(ctx, text, x, gapPx);
  var prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  var cursor = layout.cursor;
  var i;
  for (i = 0; i < layout.glyphs.length; i++) {
    ctx.strokeText(layout.glyphs[i], cursor, y);
    cursor += layout.widths[i] + gapPx;
  }
  ctx.textAlign = prevAlign;
}

/**
 * Sticker / bubble title: soft drop shadow + thick white outline + fill.
 * Mimics 厚圆泡泡字 (e.g. 猫猫方块 style). Body UI should use fillTextSpaced instead.
 *
 * opts: { gap, strokeWidth, shadow, fill }
 */
function fillStickerText(ctx, text, x, y, opts) {
  text = i18n.tr(text == null ? '' : text);
  if (!text) return;
  opts = opts || {};
  var gap = opts.gap || 0;
  var strokeW = opts.strokeWidth != null ? opts.strokeWidth : 7;
  var useShadow = opts.shadow !== false;
  var fill = opts.fill || ctx.fillStyle;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = strokeW;
  ctx.strokeStyle = '#FFFFFF';

  if (useShadow) {
    ctx.save();
    ctx.shadowColor = 'rgba(110, 90, 80, 0.38)';
    ctx.shadowBlur = Math.max(3, strokeW * 0.55);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(2, Math.round(strokeW * 0.45));
    // Draw white outline once with shadow so the lift sits under the sticker
    strokeTextSpaced(ctx, text, x, y, gap);
    ctx.restore();
  }

  // Crisp white rim (no shadow)
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  strokeTextSpaced(ctx, text, x, y, gap);

  ctx.fillStyle = fill;
  fillTextSpaced(ctx, text, x, y, gap);
  ctx.restore();
}

module.exports = {
  load: load,
  getFamily: getFamily,
  isReady: isReady,
  fontSpec: fontSpec,
  fillTextSpaced: fillTextSpaced,
  strokeTextSpaced: strokeTextSpaced,
  fillStickerText: fillStickerText,
  FONT_PATH: FONT_PATH,
  FONT_FAMILY_NAME: FONT_FAMILY_NAME
};
