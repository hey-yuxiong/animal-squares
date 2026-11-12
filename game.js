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
  if (typeof window !== 'undefined' && window.innerWidth && typeof wx === 'undefined') {
    m.windowWidth = window.innerWidth;
    m.windowHeight = window.innerHeight;
    m.pixelRatio = window.devicePixelRatio || 1;
    m.statusBarHeight = 20;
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
      var _w = (_cv && _cv.width) || (_sys && _sys.windowWidth) || 375;
      var _h = (_cv && _cv.height) || (_sys && _sys.windowHeight) || 667;
      if (_sys && _sys.pixelRatio && _cv && !_cv.__fastSplashDone) {
        if (!_cv.width || _cv.width < 10) {
          _cv.width = (_sys.windowWidth || 375) * _sys.pixelRatio;
          _cv.height = (_sys.windowHeight || 667) * _sys.pixelRatio;
        }
      }
      _cx.save();
      _cx.fillStyle = '#FFFDF8';
      _cx.fillRect(0, 0, _cv.width || _w, _cv.height || _h);
      _cx.fillStyle = '#5D4037';
      _cx.font = 'bold 22px -apple-system, sans-serif';
      _cx.textAlign = 'center';
      _cx.textBaseline = 'middle';
      _cx.fillText('动物方块', (_cv.width || _w) / 2, (_cv.height || _h) / 2 - 20);
      _cx.fillStyle = '#8D6E63';
      _cx.font = '13px -apple-system, sans-serif';
      _cx.fillText('森林冒险开启中...', (_cv.width || _w) / 2, (_cv.height || _h) / 2 + 20);
      _cx.restore();
      _cv.__fastSplashDone = true;
    } catch (e) {}
  })(canvas, ctx, sys);

  var game;
  try {
    game = main.createGame(canvas, ctx, sys);
    game.start();
  } catch (launchErr) {
    console.error('[Launch Crash Guard] game start failed:', launchErr);
  }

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
  if (typeof window !== 'undefined' && typeof wx === 'undefined') {
    window.__animalSquares = game;
    window.addEventListener('resize', function () {
      sys.windowWidth = window.innerWidth || sys.windowWidth;
      sys.windowHeight = window.innerHeight || sys.windowHeight;
      sys.pixelRatio = window.devicePixelRatio || sys.pixelRatio;
      game.resize();
    });
  }
  dbg.log('[Animal Squares] mini-game started');
}
