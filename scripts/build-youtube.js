/**
 * Build standalone English YouTube Playables bundle + zip archive.
 * - CSP-safe static module bundle (zero eval / new Function)
 * - Minified via terser (< 512 KiB single-file target)
 * - Automated post-build CSP & compliance gate
 *
 * Output:
 *   dist/animal-squares-youtube/index.html
 *   dist/animal-squares-youtube/bundle.js
 *   dist/animal-squares-youtube/images/...
 *   dist/animal-squares-youtube-v<version>.zip (root index.html, ready for YouTube Playables Portal)
 */
'use strict';

var fs = require('fs');
var path = require('path');
var childProcess = require('child_process');
var bundle = require('./bundle-web.js');

var ROOT = path.resolve(__dirname, '..');
var pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
var ver = pkg.version || '1.0.9';
var OUT_DIR = path.join(ROOT, 'dist', 'animal-squares-youtube');
var ZIP_PATH = path.join(ROOT, 'dist', 'animal-squares-youtube-v' + ver + '.zip');

function rmRf(p) {
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}

function copyDir(src, dst, filterFn) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  var items = fs.readdirSync(src);
  for (var i = 0; i < items.length; i++) {
    var name = items[i];
    if (name === '.DS_Store') continue;
    var s = path.join(src, name);
    var d = path.join(dst, name);
    if (filterFn && !filterFn(s, name)) continue;
    var st = fs.statSync(s);
    if (st.isDirectory()) copyDir(s, d, filterFn);
    else fs.copyFileSync(s, d);
  }
}

function dirStats(dir) {
  var total = 0, maxFile = 0, maxPath = '', count = 0;
  function walk(d) {
    var items = fs.readdirSync(d);
    for (var i = 0; i < items.length; i++) {
      var p = path.join(d, items[i]);
      var st = fs.statSync(p);
      if (st.isDirectory()) walk(p);
      else {
        count++;
        total += st.size;
        if (st.size > maxFile) { maxFile = st.size; maxPath = path.relative(dir, p); }
      }
    }
  }
  walk(dir);
  return { total: total, maxFile: maxFile, maxPath: maxPath, count: count };
}

async function run() {
  rmRf(OUT_DIR);
  rmRf(ZIP_PATH);
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 1. Entry HTML (YouTube Playables SDK v1 loaded first)
  fs.copyFileSync(path.join(ROOT, 'web', 'youtube.html'), path.join(OUT_DIR, 'index.html'));

  // 2. CSP-safe static module JS bundle + Terser minification (supports terser v4 sync & v5 async)
  var ytStubs = {
    'js/scenes/meta/trait-test-modal.js':
      'function n(){}module.exports={ENABLE_TRAIT_TEST:false,setTraitTestEnabled:n,isTraitTestEnabled:function(){return false},drawDevTraitButton:n,drawDevTraitModal:n,registerDevTraitHitHandlers:n,installDevTraitUI:n};',
    'js/scenes/meta/rescue-card.js':
      'function n(){return null}module.exports={renderRescueShareCard:n,renderRelayShareCard:n};',
    'js/platform/evaluate.js':
      'module.exports=function(G){G.tryShowEvaluate=function(){};G.checkEvaluateMilestone=function(){};};',
    'js/platform/game-club.js':
      'module.exports=function(G){function n(){}G.syncGameClubButton=n;G.destroyGameClubBtn=n;G.gameClubSupported=function(){return false};G._gameClubDiag=function(){return{}};};',
    'js/platform/feedback.js':
      'module.exports=function(G){function n(){}G.syncFeedbackButton=n;G.destroyFeedbackBtn=n;G.feedbackSupported=function(){return false};G._feedbackDiag=function(){return{}};};'
  };
  var rawJs = bundle.build('game.js', { stubs: ytStubs });
  var finalJs = rawJs;
  var minified = false;
  try {
    var terser = require('terser');
    var res = terser.minify(rawJs, {
      compress: {
        dead_code: true,
        drop_debugger: true,
        passes: 2
      },
      mangle: true,
      output: {
        comments: false
      }
    });
    if (res && typeof res.then === 'function') res = await res;
    if (res && res.error) throw res.error;
    if (res && typeof res.code === 'string' && res.code.length > 0) {
      finalJs = res.code;
      minified = true;
    }
  } catch (eMin) {
    console.warn('[build-youtube] terser minification failed:', eMin && eMin.message);
  }

  // 3. Automated CSP & Playables compliance gate
  if (/\bnew\s+Function\s*\(|\beval\s*\(/.test(finalJs)) {
    throw new Error('CSP violation: eval / new Function detected in YouTube bundle');
  }
  if (/navigator\.language/.test(finalJs)) {
    throw new Error('YouTube Playables policy violation: navigator.language detected in bundle');
  }

  fs.writeFileSync(path.join(OUT_DIR, 'bundle.js'), finalJs, 'utf8');

  // 4. Copy only runtime images needed by English Web/YouTube (exclude WeChat-only share cards & CJK font)
  copyDir(path.join(ROOT, 'images', 'animals'), path.join(OUT_DIR, 'images', 'animals'));
  copyDir(path.join(ROOT, 'images', 'ui'), path.join(OUT_DIR, 'images', 'ui'));

  // 5. Zip with index.html directly at archive root (YouTube Playables requirement)
  childProcess.execFileSync('zip', ['-rq', ZIP_PATH, '.'], { cwd: OUT_DIR });

  var stats = dirStats(OUT_DIR);
  var zipSize = fs.statSync(ZIP_PATH).size;

  console.log('[build-youtube] Output dir :', OUT_DIR);
  console.log('[build-youtube] Zip archive:', ZIP_PATH);
  console.log('[build-youtube] Minified   :', minified ? 'yes (terser)' : 'no');
  console.log('[build-youtube] CSP check  : PASS (0 eval / 0 new Function / 0 navigator.language)');
  console.log('[build-youtube] Files      :', stats.count);
  console.log('[build-youtube] Unpacked   :', (stats.total / 1024 / 1024).toFixed(2), 'MiB (YouTube limit: 30 MiB hard / 15 MiB recommended)');
  console.log('[build-youtube] Zip size   :', (zipSize / 1024 / 1024).toFixed(2), 'MiB');
  console.log('[build-youtube] Max file   :', stats.maxPath, (stats.maxFile / 1024).toFixed(1), 'KiB (YouTube recommended: < 512 KiB)');
}

run().catch(function (err) {
  console.error('[build-youtube] FAILED:', err && err.message ? err.message : err);
  process.exit(1);
});
