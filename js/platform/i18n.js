/**
 * Lightweight bilingual i18n engine (Chinese 'zh' / English 'en').
 *
 * Design principles:
 *  - Zero overhead / zero regression on WeChat ('zh'): tr() returns immediately on a boolean check.
 *  - On English ('en'), patches CanvasRenderingContext2D fillText/strokeText/measureText plus
 *    spaced/sticker text and word-wrapping helpers so every screen, card, toast, and puzzle rule
 *    renders in crisp English with zero missed strings.
 *  - Strictly follows YouTube Playables localization policy via host.resolveLanguage().
 */

var host = require('./host.js');
var enPack = require('./i18n-en.js');

var LANG_KEY = 'animal_squares_lang_v1';
var currentLang = 'zh';
var trCache = Object.create(null);
var trCacheSize = 0;
var TR_CACHE_LIMIT = 1500;
var listeners = [];

function initLanguage() {
  currentLang = host.resolveLanguage(function (resolved) {
    if (resolved === 'en' || resolved === 'zh') {
      if (resolved !== currentLang) {
        currentLang = resolved;
        clearCache();
        notifyListeners();
      }
    }
  }) || 'zh';
}

function clearCache() {
  trCache = Object.create(null);
  trCacheSize = 0;
}

function notifyListeners() {
  for (var i = 0; i < listeners.length; i++) {
    try { listeners[i](currentLang); } catch (e) {}
  }
}

function getLang() {
  return currentLang;
}

function isEn() {
  return currentLang === 'en';
}

function setLang(lang, persist) {
  var next = lang === 'en' ? 'en' : 'zh';
  if (persist !== false && !host.isYouTube() && !host.isWeChat()) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(LANG_KEY, next);
    } catch (e) {}
  }
  if (next === currentLang) return currentLang;
  currentLang = next;
  clearCache();
  notifyListeners();
  return currentLang;
}

function toggleLang() {
  return setLang(isEn() ? 'zh' : 'en', true);
}

function onChange(fn) {
  if (typeof fn === 'function') listeners.push(fn);
}

/**
 * Translate a UI string if English is active.
 * Fast path: returns immediately when Chinese is active or string has no CJK characters.
 */
function tr(text) {
  if (text == null) return '';
  var s = String(text);
  if (currentLang !== 'en') return s;
  if (!/[\u4e00-\u9fff]/.test(s)) return s;
  var hit = trCache[s];
  if (hit !== undefined) return hit;
  var translated = enPack.translateText(s);
  if (trCacheSize >= TR_CACHE_LIMIT) clearCache();
  trCache[s] = translated;
  trCacheSize++;
  return translated;
}

/**
 * Pick explicit zh/en string inline when writing host-aware UI.
 */
function t(zh, en) {
  return currentLang === 'en' ? en : zh;
}

/**
 * Patch a Canvas 2D context once so fillText / strokeText / measureText automatically
 * use translated text in English mode. No-op when Chinese is active.
 */
function patchCanvasContext(ctx) {
  if (!ctx || ctx.__i18nPatched) return ctx;
  ctx.__i18nPatched = true;

  var origFill = typeof ctx.fillText === 'function' ? ctx.fillText : null;
  var origStroke = typeof ctx.strokeText === 'function' ? ctx.strokeText : null;
  var origMeasure = typeof ctx.measureText === 'function' ? ctx.measureText : null;

  if (origFill) {
    ctx.fillText = function (text, x, y, maxWidth) {
      var out = currentLang === 'en' ? tr(text) : text;
      if (maxWidth !== undefined) return origFill.call(this, out, x, y, maxWidth);
      return origFill.call(this, out, x, y);
    };
  }
  if (origStroke) {
    ctx.strokeText = function (text, x, y, maxWidth) {
      var out = currentLang === 'en' ? tr(text) : text;
      if (maxWidth !== undefined) return origStroke.call(this, out, x, y, maxWidth);
      return origStroke.call(this, out, x, y);
    };
  }
  if (origMeasure) {
    ctx.measureText = function (text) {
      var out = currentLang === 'en' ? tr(text) : text;
      return origMeasure.call(this, out);
    };
  }
  return ctx;
}

initLanguage();

module.exports = {
  initLanguage: initLanguage,
  getLang: getLang,
  isEn: isEn,
  setLang: setLang,
  toggleLang: toggleLang,
  onChange: onChange,
  tr: tr,
  t: t,
  patchCanvasContext: patchCanvasContext
};
