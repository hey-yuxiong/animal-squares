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
  if (typeof wx === 'undefined' && typeof window !== 'undefined' && typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    var container = document.getElementById('game-container');
    var rawW = (container && container.clientWidth) || window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 375;
    var rawH = (container && container.clientHeight) || window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 667;
    if (rawW <= 0) rawW = 375;
    if (rawH <= 0) rawH = 667;
    m.windowWidth = Math.floor(rawW);
    m.windowHeight = Math.floor(rawH);
    m.pixelRatio = window.devicePixelRatio || 2;
    m.statusBarHeight = 48;
    var hostMenu = null;
    try {
      var hwx = window.__hostWx;
      if (hwx && typeof hwx.getMenuButtonBoundingClientRect === 'function') {
        hostMenu = hwx.getMenuButtonBoundingClientRect();
      }
    } catch (eMenu) {}
    var capBot = (hostMenu && hostMenu.bottom > 0) ? Math.max(92, hostMenu.bottom) : 92;
    m.menuButton = {
      top: (hostMenu && hostMenu.top > 0) ? hostMenu.top : 54,
      bottom: capBot,
      left: (hostMenu && hostMenu.left > 0) ? hostMenu.left : (Math.floor(rawW) - 98),
      right: Math.floor(rawW) - 10,
      width: 88,
      height: 32
    };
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
  if (typeof wx === 'undefined' && typeof document !== 'undefined' && typeof document.createElement === 'function' && typeof document.getElementById === 'function') {
    var c = document.getElementById('game-canvas') || document.querySelector('canvas');
    if (c) return c;
    c = document.createElement('canvas');
    c.id = 'game-canvas';
    var container = document.getElementById('game-container');
    if (container && container.appendChild) container.appendChild(c);
    else if (document.body && document.body.appendChild) document.body.appendChild(c);
    return c;
  }
  if (typeof wx !== 'undefined' && wx.createCanvas) {
    return wx.createCanvas();
  }
  return null;
}

var sys = getSystem();
fontMod.load();
var canvas = createCanvasSafe();
if (typeof window !== 'undefined' && typeof window.__bootLog === 'function') {
  window.__bootLog('● [Canvas] 画布已获取 (W:' + (canvas ? canvas.width : 'null') + ' H:' + (canvas ? canvas.height : 'null') + ')');
}

if (!canvas) {
  dbg.error('[Animal Squares] cannot create canvas');
  if (typeof window !== 'undefined' && typeof window.__bootLog === 'function') {
    window.__bootLog('<span style="color:#FF6B6B;">[ERR] 无法创建 Canvas</span>');
  }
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
    if (typeof window !== 'undefined' && typeof window.__bootLog === 'function') {
      window.__bootLog('● [Game] 主循环已启动 (' + sys.windowWidth + 'x' + sys.windowHeight + ')');
      setTimeout(function () {
        var p = document.getElementById('boot-probe');
        if (p) {
          p.style.transition = 'opacity 0.6s';
          p.style.opacity = '0';
        }
      }, 1200);
    }
  } catch (launchErr) {
    console.error('[Launch Crash Guard] game start failed:', launchErr);
    if (typeof window !== 'undefined' && typeof window.__showLaunchError === 'function') {
      window.__showLaunchError(launchErr);
    }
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
  if (typeof window !== 'undefined') {
    window.__animalSquares = game;
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('resize', function () {
        var s = getSystem();
        sys.windowWidth = s.windowWidth;
        sys.windowHeight = s.windowHeight;
        sys.pixelRatio = s.pixelRatio;
        game.resize();
      });
    }
  }
  dbg.log('[Animal Squares] mini-game started');
}
