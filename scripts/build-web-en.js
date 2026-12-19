/**
 * Build standalone English Web static site for GitHub Pages / custom domain hosting.
 * - Uses __HOST_TARGET__ = 'web' and __DEFAULT_LANG__ = 'en' (localStorage save, ad-free clean UI)
 * - CSP-safe static module bundle minified with terser (if installed)
 * - Copies runtime animal/UI sprites, favicon (icon.png), Open Graph cover (og-cover.jpg), .nojekyll
 * - Copies web/CNAME if present for custom domain persistence across GitHub Pages deploys
 *
 * Output:
 *   dist/web-en/index.html
 *   dist/web-en/bundle.js
 *   dist/web-en/icon.png
 *   dist/web-en/og-cover.jpg
 *   dist/web-en/.nojekyll
 *   dist/web-en/images/...
 */
'use strict';

var fs = require('fs');
var path = require('path');
var bundle = require('./bundle-web.js');

var ROOT = path.resolve(__dirname, '..');
var pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
var ver = pkg.version || '1.0.9';
var OUT_DIR = path.join(ROOT, 'dist', 'web-en');

function rmRf(p) {
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}

function copyDir(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  var items = fs.readdirSync(src);
  for (var i = 0; i < items.length; i++) {
    var name = items[i];
    if (name === '.DS_Store') continue;
    var s = path.join(src, name);
    var d = path.join(dst, name);
    var st = fs.statSync(s);
    if (st.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function buildHtml(versionTag) {
  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />',
    '<meta name="theme-color" content="#FFF4E8" />',
    '<title>Animal Squares — Cozy Logic Puzzle</title>',
    '<meta name="description" content="Divide the grid by number to reveal cute animals in this cozy Shikaku &amp; Polyomino logic puzzle." />',
    '<meta property="og:type" content="website" />',
    '<meta property="og:title" content="Animal Squares — Cozy Logic Puzzle" />',
    '<meta property="og:description" content="Divide the grid by number to reveal cute animals in this cozy Shikaku &amp; Polyomino logic puzzle." />',
    '<meta property="og:image" content="og-cover.jpg" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    '<meta name="twitter:title" content="Animal Squares — Cozy Logic Puzzle" />',
    '<meta name="twitter:description" content="Divide the grid by number to reveal cute animals in this cozy logic puzzle." />',
    '<meta name="twitter:image" content="og-cover.jpg" />',
    '<link rel="icon" type="image/png" href="icon.png" />',
    '<link rel="apple-touch-icon" href="icon.png" />',
    '<style>',
    '  html, body {',
    '    margin: 0;',
    '    padding: 0;',
    '    width: 100%;',
    '    height: 100%;',
    '    background: #FFF4E8;',
    '    overflow: hidden;',
    '    -webkit-user-select: none;',
    '    user-select: none;',
    '  }',
    '  canvas {',
    '    display: block;',
    '    touch-action: none;',
    '  }',
    '</style>',
    '<script>',
    "  window.__HOST_TARGET__ = 'web';",
    "  window.__DEFAULT_LANG__ = 'en';",
    '</script>',
    '</head>',
    '<body>',
    '<script src="bundle.js?v=' + encodeURIComponent(versionTag) + '"></script>',
    '</body>',
    '</html>',
    ''
  ].join('\n');
}

function dirStats(dir) {
  var total = 0, count = 0;
  function walk(d) {
    var items = fs.readdirSync(d);
    for (var i = 0; i < items.length; i++) {
      var p = path.join(d, items[i]);
      var st = fs.statSync(p);
      if (st.isDirectory()) walk(p);
      else { count++; total += st.size; }
    }
  }
  walk(dir);
  return { total: total, count: count };
}

async function run() {
  rmRf(OUT_DIR);
  fs.mkdirSync(OUT_DIR, { recursive: true });

  var webStubs = {
    'js/scenes/meta/trait-test-modal.js':
      'function n(){}module.exports={ENABLE_TRAIT_TEST:false,setTraitTestEnabled:n,isTraitTestEnabled:function(){return false},drawDevTraitButton:n,drawDevTraitModal:n,registerDevTraitHitHandlers:n,installDevTraitUI:n};',
    'js/scenes/meta/rescue-card.js':
      'function n(){return null}module.exports={renderRescueShareCard:n,renderRelayShareCard:n};',
    'js/platform/evaluate.js':
      'module.exports=function(G){G.tryShowEvaluate=function(){};G.checkEvaluateMilestone=function(){};};'
  };
  var rawJs = bundle.build('game.js', { stubs: webStubs });
  var finalJs = rawJs;
  var minified = false;
  try {
    var terser = require('terser');
    var res = terser.minify(rawJs, {
      compress: { dead_code: true, drop_debugger: true, passes: 2 },
      mangle: true,
      output: { comments: false }
    });
    if (res && typeof res.then === 'function') res = await res;
    if (res && res.error) throw res.error;
    if (res && typeof res.code === 'string' && res.code.length > 0) {
      finalJs = res.code;
      minified = true;
    }
  } catch (eMin) {
    console.warn('[build-web-en] terser unavailable or failed, using unminified bundle:', eMin && eMin.message);
  }

  fs.writeFileSync(path.join(OUT_DIR, 'bundle.js'), finalJs, 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'index.html'), buildHtml(ver), 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, '.nojekyll'), '', 'utf8');

  copyDir(path.join(ROOT, 'images', 'animals'), path.join(OUT_DIR, 'images', 'animals'));
  copyDir(path.join(ROOT, 'images', 'ui'), path.join(OUT_DIR, 'images', 'ui'));

  var iconSrc = path.join(ROOT, 'promo', 'youtube', 'icon-512.png');
  if (fs.existsSync(iconSrc)) fs.copyFileSync(iconSrc, path.join(OUT_DIR, 'icon.png'));

  var ogSrc = path.join(ROOT, 'promo', 'youtube', 'thumbnail-16x9-1280x720.jpg');
  if (fs.existsSync(ogSrc)) fs.copyFileSync(ogSrc, path.join(OUT_DIR, 'og-cover.jpg'));

  var cnameSrc = path.join(ROOT, 'web', 'CNAME');
  if (fs.existsSync(cnameSrc)) fs.copyFileSync(cnameSrc, path.join(OUT_DIR, 'CNAME'));

  var stats = dirStats(OUT_DIR);
  console.log('[build-web-en] Output dir :', OUT_DIR);
  console.log('[build-web-en] Minified   :', minified ? 'yes (terser)' : 'no');
  console.log('[build-web-en] Bundle size:', (Buffer.byteLength(finalJs, 'utf8') / 1024).toFixed(1), 'KiB');
  console.log('[build-web-en] Files      :', stats.count, '(' + (stats.total / 1024 / 1024).toFixed(2), 'MiB total)');
}

run().catch(function (err) {
  console.error('[build-web-en] FAILED:', err && err.message ? err.message : err);
  process.exit(1);
});
