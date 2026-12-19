#!/usr/bin/env node
/**
 * Captures authentic English gameplay screenshots directly from dist/animal-squares-youtube
 * using headless Google Chrome + window.__animalSquares.render.hits (zero modification to bundle.js).
 */
'use strict';

var fs = require('fs');
var path = require('path');
var http = require('http');
var cp = require('child_process');

var ROOT = path.resolve(__dirname, '..');
var DIST = path.join(ROOT, 'dist', 'animal-squares-youtube');
var OUT = path.join(ROOT, 'promo', 'youtube');
var CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

var MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

function makeSeedCloud(scene) {
  var today = new Date();
  var ymd = today.getFullYear() +
    String(today.getMonth() + 1).padStart(2, '0') +
    String(today.getDate()).padStart(2, '0');
  var clearedCount = scene === 'atlas' ? 64 : 14;
  var data = {
    shikaku_hint_wallet_v1: {
      day: ymd,
      hints: 8,
      cleared: clearedCount,
      streak: 3,
      hintBank: 0
    },
    animal_squares_guide_v1: { v: 1, done: true, classic: true, poly: true, seen: true },
    animal_squares_mascot_v1: { v: 1, animal: 'fox' },
    animal_squares_companion_v1: { v: 1, animal: 'fox' },
    animal_squares_collection_v1: {
      v: 1,
      order: ['fox', 'panda', 'koala', 'frog', 'lion', 'penguin', 'owl', 'otter', 'tiger', 'giraffe', 'dolphin', 'flamingo', 'hedgehog', 'kangaroo', 'raccoon', 'turtle'],
      announced: 8,
      viewed: ['fox', 'panda', 'koala', 'frog', 'lion', 'penguin', 'owl', 'otter']
    },
    animal_squares_checkin_v1: {
      v: 1,
      streak: 3,
      lastClaimDay: ymd,
      claimedDays: [1, 2, 3],
      popupShownDay: ymd
    },
    animal_squares_stars_v1: { v: 1, levels: { '0': 3, '1': 3, '2': 3, '3': 3, '4': 3, '5': 3, '6': 3, '7': 3, '8': 3, '9': 3, '10': 2, '11': 3, '12': 2, '13': 3 } },
    animal_squares_scene_v1: { seen: 3 }
  };
  return JSON.stringify(data);
}

function buildCaptureHtml(scene) {
  var seedJson = JSON.stringify(makeSeedCloud(scene));
  return [
    '<!DOCTYPE html>',
    '<html lang="en"><head><meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />',
    '<link rel="icon" href="data:," />',
    '<style>html,body{margin:0;padding:0;width:100%;height:100%;background:#FFF4E8;overflow:hidden}canvas{display:block}</style>',
    '<script>',
    '(function(){',
    '  var seed = ' + seedJson + ';',
    '  window.__HOST_TARGET__ = "youtube";',
    '  var __t = 0;',
    '  var __origRaf = window.requestAnimationFrame.bind(window);',
    '  var __origCancel = window.cancelAnimationFrame.bind(window);',
    '  var __fast = ' + JSON.stringify(scene !== 'home') + ';',
    '  var __fastLimit = ' + JSON.stringify(scene === 'atlas' ? 1400 : 5400) + ';',
    '  window.requestAnimationFrame = function(cb) {',
    '    if (!__fast || __t >= __fastLimit) return __origRaf(cb);',
    '    return setTimeout(function(){ __t += 16; cb(__t); }, 16);',
    '  };',
    '  window.cancelAnimationFrame = function(id) { clearTimeout(id); __origCancel(id); };',
    '  function clickHit(id) {',
    '    var g = window.__animalSquares;',
    '    if (!g || !g.render || !g.render.hitZones) return false;',
    '    var hits = g.render.hitZones;',
    '    var hit = null;',
    '    for (var i = hits.length - 1; i >= 0; i--) {',
    '      if (hits[i] && hits[i].id === id) { hit = hits[i]; break; }',
    '    }',
    '    if (!hit) return false;',
    '    var r = g.render;',
    '    var sx = (r.stageX || 0) + (hit.x + hit.w / 2) * (r.stageScale || 1);',
    '    var sy = (r.stageY || 0) + (hit.y + hit.h / 2) * (r.stageScale || 1);',
    '    var c = document.querySelector("canvas");',
    '    var rect = c.getBoundingClientRect();',
    '    var cx = rect.left + sx;',
    '    var cy = rect.top + sy;',
    '    c.dispatchEvent(new MouseEvent("mousedown", { clientX: cx, clientY: cy, button: 0, buttons: 1, bubbles: true }));',
    '    setTimeout(function(){',
    '      c.dispatchEvent(new MouseEvent("mouseup", { clientX: cx, clientY: cy, button: 0, buttons: 0, bubbles: true }));',
    '    }, 30);',
    '    return true;',
    '  }',
    '  function dismissAnyModal() {',
    '    clickHit("modal_ok") || clickHit("modal_close") || clickHit("guide_ok") || clickHit("checkin_close");',
    '  }',
    '  function runScene() {',
    '    var scene = ' + JSON.stringify(scene) + ';',
    '    if (scene === "home") return;',
    '    if (scene === "classic") {',
    '      setTimeout(function(){ clickHit("welcome_start"); }, 200);',
    '      setTimeout(dismissAnyModal, 1000);',
    '      setTimeout(function(){ clickHit("hint"); }, 1350);',
    '      setTimeout(function(){ clickHit("hint"); }, 1750);',
    '      setTimeout(function(){ clickHit("hint"); }, 2150);',
    '      setTimeout(function(){ clickHit("hint"); }, 2550);',
    '      setTimeout(function(){ if (window.__animalSquares && window.__animalSquares.render && window.__animalSquares.render.toast) window.__animalSquares.render.toast.until = 0; }, 5100);',
    '    } else if (scene === "poly") {',
    '      setTimeout(function(){ clickHit("welcome_poly"); }, 200);',
    '      setTimeout(dismissAnyModal, 1000);',
    '      setTimeout(function(){ clickHit("poly_hint") || clickHit("hint"); }, 1400);',
    '      setTimeout(function(){ clickHit("poly_hint") || clickHit("hint"); }, 1900);',
    '      setTimeout(function(){ if (window.__animalSquares && window.__animalSquares.render && window.__animalSquares.render.toast) window.__animalSquares.render.toast.until = 0; }, 5100);',
    '    } else if (scene === "atlas") {',
    '      setTimeout(function(){ clickHit("welcome_collection") || clickHit("welcome_avatar"); }, 200);',
    '    }',
    '  }',
    '  window.ytgame = {',
    '    SDK_VERSION: "1.0-capture",',
    '    IN_PLAYABLES_ENV: true,',
    '    game: {',
    '      firstFrameReady: function(){},',
    '      gameReady: function(){ setTimeout(runScene, 200); },',
    '      saveData: function(){ return Promise.resolve(); },',
    '      loadData: function(){ return Promise.resolve(seed); }',
    '    },',
    '    system: {',
    '      isAudioEnabled: function(){ return false; },',
    '      onAudioEnabledChange: function(){ return function(){}; },',
    '      onPause: function(){ return function(){}; },',
    '      onResume: function(){ return function(){}; },',
    '      getLanguage: function(){ return Promise.resolve("en-US"); }',
    '    },',
    '    ads: {',
    '      requestInterstitialAd: function(){ return Promise.resolve(); },',
    '      requestRewardedAd: function(){ return Promise.resolve(); }',
    '    },',
    '    engagement: { sendScore: function(){ return Promise.resolve(); } }',
    '  };',
    '})();',
    '</script></head><body><script src="/bundle.js"></script></body></html>'
  ].join('\n');
}

function captureOne(port, job) {
  return new Promise(function (resolve, reject) {
    var outPath = path.join(OUT, job.file);
    var url = 'http://127.0.0.1:' + port + '/capture?scene=' + job.scene;
    var args = [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--window-size=' + job.w + ',' + job.h,
      '--virtual-time-budget=' + job.budget,
      '--screenshot=' + outPath,
      url
    ];
    cp.execFile(CHROME, args, { timeout: 30000 }, function (err, stdout, stderr) {
      if (err) return reject(new Error(job.file + ': ' + err.message + ' ' + stderr));
      resolve(outPath);
    });
  });
}

function main() {
  fs.mkdirSync(OUT, { recursive: true });
  var server = http.createServer(function (req, res) {
    var u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname === '/capture') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(buildCaptureHtml(u.searchParams.get('scene') || 'home'));
      return;
    }
    var rel = u.pathname.replace(/^\/+/, '');
    var filePath = path.join(DIST, rel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    var ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });

  server.listen(0, '127.0.0.1', function () {
    var port = server.address().port;
    var jobs = [
      { file: 'screenshot-desktop-home-16x9.png', scene: 'home', w: 1280, h: 720, budget: 1500 },
      { file: 'screenshot-desktop-classic-16x9.png', scene: 'classic', w: 1280, h: 720, budget: 6000 },
      { file: 'screenshot-desktop-poly-16x9.png', scene: 'poly', w: 1280, h: 720, budget: 6000 },
      { file: 'screenshot-desktop-atlas-16x9.png', scene: 'atlas', w: 1280, h: 720, budget: 2200 },
      { file: 'screenshot-mobile-classic-9x16.png', scene: 'classic', w: 720, h: 1280, budget: 6000 }
    ];
    Promise.all(jobs.map(function (j) { return captureOne(port, j); }))
      .then(function (files) {
        server.close();
        console.log('CAPTURED_SCREENSHOTS:', JSON.stringify(files, null, 2));
      })
      .catch(function (err) {
        server.close();
        console.error(err);
        process.exit(1);
      });
  });
}

main();
