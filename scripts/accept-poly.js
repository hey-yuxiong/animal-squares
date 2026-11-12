/**
 * Browser acceptance for every hand-locked 异形拼块 level.
 * Chrome mouse + one touch drag per level. This is not a WeChat device.
 *
 *   node scripts/serve-web.js
 *   node scripts/accept-poly.js
 */
var puppeteer = require('/tmp/pptr/node_modules/puppeteer-core');
var fs = require('fs');

var BASE = process.env.POLY_URL || 'http://127.0.0.1:41773/';
var CHROME = process.env.CHROME || '/usr/local/bin/google-chrome';
var OUT = '/opt/cursor/artifacts';

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

var SHAPES = {
  L3: [[0, 0], [1, 0], [1, 1]],
  L4: [[0, 0], [1, 0], [2, 0], [2, 1]],
  T4: [[0, 0], [0, 1], [0, 2], [1, 1]]
};

async function hits(page) {
  return page.evaluate(function () {
    var g = window.__animalSquares;
    var rect = document.querySelector('canvas').getBoundingClientRect();
    return {
      screen: g.state.screen,
      mode: g.state.mode,
      modal: g.state.modal,
      solved: !!g.state.solved,
      polyIndex: g.state.polyIndex,
      placed: (g.state.placed || []).length,
      history: (g.state.history || []).length,
      tray: (g.state.polyTray || []).map(function (t) {
        return { uid: t.uid, shape: t.shape, rot: t.rot || 0 };
      }),
      zones: (g.render.hitZones || []).map(function (z) {
        return {
          id: z.id,
          x: rect.left + z.x,
          y: rect.top + z.y,
          w: z.w,
          h: z.h,
          index: z.meta && z.meta.index
        };
      })
    };
  });
}

async function clickId(page, id) {
  var h = await hits(page);
  var z = null;
  var i;
  for (i = h.zones.length - 1; i >= 0; i--) if (h.zones[i].id === id) { z = h.zones[i]; break; }
  if (!z) throw new Error('no hit ' + id + ' modal=' + h.modal + ' screen=' + h.screen);
  await page.mouse.click(z.x + z.w / 2, z.y + z.h / 2);
  await sleep(380);
}

async function solutionOf(page) {
  return page.evaluate(function () {
    return window.__animalSquares.state.level.solution.map(function (p) {
      return { shape: p.shape, rot: p.rot, r: p.r, c: p.c };
    });
  });
}

async function aim(page, sol) {
  return page.evaluate(function (sol, shapes) {
    function rot(cells, turns) {
      var cur = cells.map(function (p) { return p.slice(); });
      var k;
      for (k = 0; k < ((turns % 4) + 4) % 4; k++) cur = cur.map(function (p) { return [p[1], -p[0]]; });
      var minR = 1e9, minC = 1e9, i;
      for (i = 0; i < cur.length; i++) {
        if (cur[i][0] < minR) minR = cur[i][0];
        if (cur[i][1] < minC) minC = cur[i][1];
      }
      return cur.map(function (p) { return [p[0] - minR, p[1] - minC]; });
    }
    var local = rot(shapes[sol.shape], sol.rot);
    var sr = 0, sc = 0, i;
    for (i = 0; i < local.length; i++) { sr += local[i][0] + sol.r; sc += local[i][1] + sol.c; }
    var g = window.__animalSquares;
    var bl = g.render.boardLayout;
    var canvas = document.querySelector('canvas').getBoundingClientRect();
    var cell = local[0];
    return {
      x: canvas.left + bl.x + (sc / local.length + 0.5) * bl.cell,
      y: canvas.top + bl.y + (sr / local.length + 0.5) * bl.cell,
      cellX: canvas.left + bl.x + (cell[1] + sol.c + 0.5) * bl.cell,
      cellY: canvas.top + bl.y + (cell[0] + sol.r + 0.5) * bl.cell
    };
  }, sol, SHAPES);
}

async function trayZone(page, shape) {
  var h = await hits(page);
  var piece = null;
  var i;
  for (i = 0; i < h.tray.length; i++) if (h.tray[i].shape === shape) { piece = h.tray[i]; break; }
  if (!piece) throw new Error('tray missing ' + shape + ' ' + JSON.stringify(h.tray));
  var zone = null;
  for (i = 0; i < h.zones.length; i++) {
    var z = h.zones[i];
    if (z.id && z.id.indexOf('poly_piece_') === 0 && h.tray[z.index] && h.tray[z.index].uid === piece.uid) zone = z;
  }
  if (!zone) throw new Error('no zone ' + piece.uid);
  return { h: h, piece: piece, zone: zone };
}

async function selectAndRotate(page, sol) {
  for (var guard = 0; guard < 8; guard++) {
    var found = await trayZone(page, sol.shape);
    var selected = await page.evaluate(function () { return window.__animalSquares.state.polySelected; });
    if (selected !== found.piece.uid) {
      await page.mouse.click(found.zone.x + found.zone.w / 2, found.zone.y + found.zone.h / 2);
      await sleep(90);
      continue;
    }
    if ((found.piece.rot || 0) !== sol.rot) {
      await clickId(page, 'poly_rotate');
      continue;
    }
    return found;
  }
  throw new Error('could not orient ' + sol.shape + ' to rot ' + sol.rot);
}

async function mousePlace(page, sol) {
  var found = await selectAndRotate(page, sol);
  var point = await aim(page, sol);
  var zx = found.zone.x + found.zone.w / 2;
  var zy = found.zone.y + found.zone.h / 2;
  await page.mouse.move(zx, zy);
  await page.mouse.down();
  await page.mouse.move(zx + 36, zy - 48, { steps: 4 });
  await page.mouse.move(point.x, point.y, { steps: 8 });
  await sleep(40);
  await page.mouse.up();
  await sleep(180);
}

async function touchPlace(page, sol) {
  var found = await selectAndRotate(page, sol);
  var point = await aim(page, sol);
  var zx = found.zone.x + found.zone.w / 2;
  var zy = found.zone.y + found.zone.h / 2;
  var client = await page.createCDPSession();
  async function touch(type, x, y) {
    var points = type === 'touchEnd' ? [] : [{ x: x, y: y, id: 1, radiusX: 1, radiusY: 1 }];
    await client.send('Input.dispatchTouchEvent', { type: type, touchPoints: points });
  }
  await touch('touchStart', zx, zy);
  await sleep(30);
  await touch('touchMove', zx + 40, zy - 50);
  await sleep(30);
  await touch('touchMove', point.x, point.y);
  await sleep(30);
  await touch('touchEnd', point.x, point.y);
  await client.detach();
  // The canvas ignores the compatibility mouse events for a short window after touch.
  await sleep(900);
}

async function snapSave(page) {
  return page.evaluate(function () {
    return {
      wallet: localStorage.getItem('shikaku_hint_wallet_v1'),
      stars: localStorage.getItem('animal_squares_stars_v1'),
      board: localStorage.getItem('animal_squares_board_v1'),
      cleared: window.__animalSquares.wallet.cleared,
      reached: window.__animalSquares.wallet.reached,
      hints: window.__animalSquares.wallet.hints
    };
  });
}

async function shot(page, file) {
  await page.screenshot({ path: file, type: 'png' });
}

(async function main() {
  var browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none']
  });
  var page = await browser.newPage();
  var logs = [];
  page.on('pageerror', function (err) { logs.push('PAGE ' + err.message); });
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.evaluateOnNewDocument(function () {
    localStorage.setItem('shikaku_hint_wallet_v1', JSON.stringify({
      day: '20990101', hints: 4, adsToday: 1, cleared: 7, reached: 11, clearsSinceHintUse: 3, hintBank: 0
    }));
    localStorage.setItem('animal_squares_stars_v1', JSON.stringify({ v: 1, s: { '0': 3, '4': 2 } }));
    localStorage.setItem('animal_squares_board_v1', JSON.stringify({
      v: 1, puzzleIndex: 11, marker: 'mainline-sentinel'
    }));
  });
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await sleep(600);
  var h = await hits(page);
  if (h.screen !== 'welcome') throw new Error('not on welcome');
  var before = await snapSave(page);

  await clickId(page, 'welcome_poly');
  await sleep(700);
  h = await hits(page);
  if (h.modal === 'variant') await clickId(page, 'variant_ok');
  await sleep(300);
  h = await hits(page);
  if (h.mode !== 'poly' || h.polyIndex !== 0 || h.modal) throw new Error('sample 1 not open ' + JSON.stringify(h));

  var files = [];
  var level = 0;
  while (level < 40) {
    h = await hits(page);
    if (h.polyIndex !== level || h.modal || h.placed !== 0) {
      throw new Error('level ' + level + ' not clean ' + JSON.stringify({ polyIndex: h.polyIndex, modal: h.modal, placed: h.placed }));
    }
    var solution = await solutionOf(page);
    if (level === 0) {
      var exercise = solution[0];
      for (var i = 0; i < solution.length; i++) if (solution[i].rot) { exercise = solution[i]; break; }
      await touchPlace(page, exercise);
      h = await hits(page);
      if (h.placed !== 1) throw new Error('touch place failed placed=' + h.placed);
      await clickId(page, 'undo');
      h = await hits(page);
      if (h.placed !== 0) throw new Error('undo after touch failed placed=' + h.placed + ' history=' + h.history);
      await mousePlace(page, exercise);
      h = await hits(page);
      if (h.placed !== 1) throw new Error('mouse place failed');
      var back = await aim(page, exercise);
      await page.mouse.click(back.cellX, back.cellY);
      await sleep(200);
      h = await hits(page);
      if (h.placed !== 0) throw new Error('retrieve failed placed=' + h.placed);
      await mousePlace(page, exercise);
      await clickId(page, 'undo');
      h = await hits(page);
      if (h.placed !== 0) throw new Error('undo after mouse failed');
      await clickId(page, 'reset');
      h = await hits(page);
      if (h.placed !== 0) throw new Error('reset left pieces');
      for (var t = 0; t < h.tray.length; t++) {
        if (h.tray[t].rot !== 0) throw new Error('reset left rot ' + h.tray[t].shape);
      }
      var found = await trayZone(page, solution[0].shape);
      await page.mouse.move(found.zone.x + found.zone.w / 2, found.zone.y + found.zone.h / 2);
      await page.mouse.down();
      await page.mouse.move(found.zone.x + 40, found.zone.y - 30, { steps: 3 });
      await page.mouse.up();
      await sleep(150);
      h = await hits(page);
      if (h.placed !== 0) throw new Error('off-board drop placed a piece');
    }
    if (level === 7) {
      var boardShot = OUT + '/poly-board-08.png';
      await shot(page, boardShot);
      files.push(boardShot);
    }
    for (var s = 0; s < solution.length; s++) await mousePlace(page, solution[s]);
    await sleep(400);
    h = await hits(page);
    if (!h.solved || h.modal !== 'polywin' || h.polyIndex !== level) {
      throw new Error('win failed ' + JSON.stringify({ solved: h.solved, modal: h.modal, polyIndex: h.polyIndex, placed: h.placed }));
    }
    var shotThis = level === 0 || h.zones.some(function (z) { return z.id === 'polywin_home'; });
    if (shotThis) {
      var file = OUT + '/poly-clear-' + String(level + 1).padStart(2, '0') + '.png';
      await shot(page, file);
      files.push(file);
    }
    console.log('CLEARED', 'poly-' + (level + 1), 'placed', h.placed);
    var hasNext = h.zones.some(function (z) { return z.id === 'polywin_next'; });
    if (!hasNext) break;
    await clickId(page, 'polywin_next');
    await sleep(350);
    h = await hits(page);
    if (h.modal === 'variant') {
      await clickId(page, 'variant_ok');
      await sleep(200);
    }
    level++;
  }

  await clickId(page, 'polywin_home');
  await sleep(500);
  h = await hits(page);
  if (h.screen !== 'welcome') throw new Error('home failed ' + h.screen);
  var after = await snapSave(page);
  if (before.wallet !== after.wallet) throw new Error('wallet changed\n' + before.wallet + '\n' + after.wallet);
  if (before.stars !== after.stars) throw new Error('stars changed\n' + before.stars + '\n' + after.stars);
  if (before.board !== after.board) throw new Error('board save changed\n' + before.board + '\n' + after.board);
  if (before.cleared !== after.cleared || before.hints !== after.hints || before.reached !== after.reached) {
    throw new Error('progress fields changed ' + JSON.stringify({ before: before, after: after }));
  }
  if (logs.length) throw new Error('page errors ' + logs.join(' | '));
  console.log('SAVE', 'unchanged', 'cleared=' + after.cleared, 'hints=' + after.hints, 'reached=' + after.reached);
  console.log('SHOTS');
  files.forEach(function (f) { console.log(f); });
  await browser.close();
})().catch(function (err) {
  console.error('FAIL', err && err.stack ? err.stack : err);
  process.exit(1);
});
