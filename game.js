/**
 * 微信小游戏启动异常防护与首帧秒开卫士 (Launch Guard & Fast Splash)
 * 1. 顶层全局捕获未捕获异常与 Promise 拒绝，防止冷启动由于环境差异/低端机异常直接闪退判定为启动失败
 * 2. 建立首帧极速渲染通道，在获取 Canvas 的 0ms 瞬间提交第一帧，消除黑屏流失与启动超时
 */
(function () {
  if (typeof wx !== 'undefined') {
    if (typeof wx.onError === 'function') {
      try {
        wx.onError(function (err) {
          try {
            console.error('[Launch Guard] Uncaught startup/runtime error:', err);
          } catch (_) {}
        });
      } catch (_) {}
    }
    if (typeof wx.onUnhandledRejection === 'function') {
      try {
        wx.onUnhandledRejection(function (res) {
          try {
            console.warn('[Launch Guard] Unhandled promise rejection:', res && res.reason);
          } catch (_) {}
        });
      } catch (_) {}
    }
  }
})();

var dbg = require('./js/platform/debug.js');
var host = require('./js/platform/host.js');
var i18n = require('./js/platform/i18n.js');
var fontMod = require('./js/platform/font.js');
var main = require('./js/main.js');

function getSystem() {
  var m = {
    windowWidth: 375,
    windowHeight: 667,
    pixelRatio: 2,
    statusBarHeight: 20,
    safeArea: null,
    menuButton: null
  };
  if (typeof window !== 'undefined' && typeof wx === 'undefined') {
    var dw = (typeof document !== 'undefined' && document.documentElement && document.documentElement.clientWidth) || window.innerWidth;
    var dh = (typeof document !== 'undefined' && document.documentElement && document.documentElement.clientHeight) || window.innerHeight;
    if (dw) m.windowWidth = dw;
    if (dh) m.windowHeight = dh;
    m.pixelRatio = window.devicePixelRatio || 1;
    m.statusBarHeight = 0;
    return m;
  }
  if (typeof wx === 'undefined') return m;
  try {
    var n = null;
    if (wx.getWindowInfo) {
      n = wx.getWindowInfo();
    } else if (wx.getSystemInfoSync) {
      n = wx.getSystemInfoSync();
    }
    if (n) {
      m.windowWidth = n.windowWidth || m.windowWidth;
      m.windowHeight = n.windowHeight || m.windowHeight;
      m.pixelRatio = n.pixelRatio || m.pixelRatio;
      m.statusBarHeight = n.statusBarHeight != null ? n.statusBarHeight : m.statusBarHeight;
      if (n.safeArea) m.safeArea = n.safeArea;
    }
  } catch (e) {}
  try {
    if (wx.getMenuButtonBoundingClientRect) {
      m.menuButton = wx.getMenuButtonBoundingClientRect();
    }
  } catch (e) {}
  return m;
}

function createCanvasSafe() {
  if (typeof wx !== 'undefined' && wx.createCanvas) {
    return wx.createCanvas();
  }
  var c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (c && typeof document !== 'undefined' && document.body) {
    document.body.appendChild(c);
  }
  return c;
}

var sys = getSystem();
fontMod.load();
var canvas = createCanvasSafe();

if (!canvas) {
  dbg.error('[Animal Squares] cannot create canvas');
} else {
  var ctx = canvas.getContext('2d');
  (function (_cv, _cx, _sys) {
    if (!_cx || typeof _cx.fillRect !== 'function') return;
    try {
      var _w = (_sys && _sys.windowWidth) || (_cv && _cv.width) || 375;
      var _h = (_sys && _sys.windowHeight) || (_cv && _cv.height) || 667;
      var _dpr = (_sys && _sys.pixelRatio) || 1;
      if (_cv && !_cv.__fastSplashDone) {
        if (!_cv.width || _cv.width < 10) {
          _cv.width = Math.floor(_w * _dpr);
          _cv.height = Math.floor(_h * _dpr);
        }
        if (_cv.style) {
          _cv.style.width = _w + 'px';
          _cv.style.height = _h + 'px';
        }
      }
      _cx.save();
      if (_cx.setTransform) _cx.setTransform(_dpr, 0, 0, _dpr, 0, 0);
      _cx.fillStyle = '#FFFDF8';
      _cx.fillRect(0, 0, _w, _h);
      _cx.fillStyle = '#5D4037';
      _cx.font = 'bold 22px -apple-system, sans-serif';
      _cx.textAlign = 'center';
      _cx.textBaseline = 'middle';
      _cx.fillText(i18n.t('动物方格', 'Animal Squares'), _w / 2, _h / 2 - 20);
      _cx.fillStyle = '#8D6E63';
      _cx.font = '13px -apple-system, sans-serif';
      _cx.fillText(i18n.t('森林冒险开启中...', 'Loading forest puzzles...'), _w / 2, _h / 2 + 20);
      _cx.restore();
      _cv.__fastSplashDone = true;
      host.firstFrameReady();
    } catch (e) {}
  })(canvas, ctx, sys);

  var game;
  host.hydrateStorage(function () {
    try {
      game = main.createGame(canvas, ctx, sys);
      game.start();
      host.gameReady();
    } catch (launchErr) {
      console.error('[Launch Crash Guard] game start failed:', launchErr);
    }

    if (typeof window !== 'undefined' && typeof wx === 'undefined') {
      window.__animalSquares = game;
      window.__animalSquaresI18n = i18n;
      window.__animalSquaresHost = host;
    }
    dbg.log('[Animal Squares] mini-game started');
  });

  var clearAllData = function () {
    try {
      if (typeof wx !== 'undefined' && wx.clearStorageSync) wx.clearStorageSync();
    } catch (e) {}
    try {
      if (typeof localStorage !== 'undefined') localStorage.clear();
    } catch (e) {}
    dbg.log('[Animal Squares] 存档已全部清空！请点击重新编译');
  };

  if (typeof wx !== 'undefined') wx.__clearData = clearAllData;
  if (typeof globalThis !== 'undefined') globalThis.clearAllData = clearAllData;
  if (typeof window !== 'undefined') window.clearAllData = clearAllData;
}
