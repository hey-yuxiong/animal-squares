/** Headless tests: 图鉴 unlock math, daily streak (Beijing days, reset, rewards, migration), scenes. */
var assert = require('assert');
var path = require('path');
var meta = require(path.join(__dirname, '../js/core/meta.js'));
var logic = require(path.join(__dirname, '../js/core/index.js'));
// NAMES = the original 8-animal list (old saves); NAMES16 = current art list
var NAMES = ['fox', 'panda', 'koala', 'penguin', 'otter', 'raccoon', 'owl', 'frog'];
var NEW8 = ['lion', 'tiger', 'flamingo', 'hedgehog', 'kangaroo', 'giraffe', 'dolphin', 'turtle'];
var NAMES16 = NAMES.concat(NEW8);
var OLD16 = ['bear', 'cat', 'rabbit', 'fox', 'chick', 'fish', 'panda', 'dog', 'lion', 'tiger', 'koala', 'penguin', 'pig', 'cow', 'owl', 'frog'];
var n = 0;
function t(name, fn) { fn(); n++; console.log('  ✓ ' + name); }

console.log('图鉴');
t('unlock count: 2 starters, +1 per 10 clears, capped at 8', function () {
  assert.strictEqual(meta.unlockedCount(0, 8), 2);
  assert.strictEqual(meta.unlockedCount(9, 8), 2);
  assert.strictEqual(meta.unlockedCount(10, 8), 3);
  assert.strictEqual(meta.unlockedCount(59, 8), 7);
  assert.strictEqual(meta.unlockedCount(60, 8), 8);
  assert.strictEqual(meta.unlockedCount(500, 8), 8);
  assert.strictEqual(meta.unlockAtClears(0), 0);
  assert.strictEqual(meta.unlockAtClears(1), 0);
  assert.strictEqual(meta.unlockAtClears(2), 10);
  assert.strictEqual(meta.unlockAtClears(7), 60);
});
t('order: mascot first, all 8 unique', function () {
  var o = meta.collectionOrder(NAMES, 'fox');
  assert.strictEqual(o[0], 'fox');
  assert.strictEqual(o.length, 8);
  assert.strictEqual(new Set(o).size, 8);
});
t('migration (no key): existing player at 37 clears gets 5 animals, no card flood', function () {
  var c = meta.normalizeCollection(null, NAMES, 'panda', 37);
  assert.ok(c.isNew);
  assert.strictEqual(meta.unlockedNames(c, 37).length, 5);
  assert.strictEqual(c.announced, 5);
  assert.deepStrictEqual(meta.pendingUnlocks(c, 37), []);
  assert.strictEqual(c.viewed, 2); // → red dot on the 图鉴 icon
});
t('migration: new player (0 clears) → 2 animals, nothing pending, no dot', function () {
  var c = meta.normalizeCollection(undefined, NAMES, 'otter', 0);
  assert.strictEqual(c.announced, 2); assert.strictEqual(c.viewed, 2);
});
t('broken saved record falls back to migration', function () {
  var c = meta.normalizeCollection({ order: ['bear', 'nope'] }, NAMES, 'koala', 12);
  assert.ok(c.isNew); assert.strictEqual(c.announced, 3);
});
t('clearing level 40 → exactly one pending unlock', function () {
  var c = meta.normalizeCollection(null, NAMES, 'raccoon', 39);
  c = meta.normalizeCollection({ order: c.order, announced: c.announced, viewed: c.viewed }, NAMES, 'raccoon', 39);
  assert.ok(!c.isNew);
  assert.deepStrictEqual(meta.pendingUnlocks(c, 39), []);
  var p = meta.pendingUnlocks(c, 40);
  assert.strictEqual(p.length, 1);
  assert.strictEqual(p[0], c.order[5]);
  c.announced++;
  assert.deepStrictEqual(meta.pendingUnlocks(c, 40), []);
});

console.log('图鉴 16 位');
t('shipped art list = classic 8 + 8 new, in append-only order; every name has a CN label + PNG', function () {
  var fs = require('fs');
  var theme = require('../js/ui/theme.js');
  var list = theme.ANIMAL_NAMES;
  assert.deepStrictEqual(list, NAMES16);
  list.forEach(function (nm) {
    assert.ok(meta.ANIMAL_CN[nm], 'cn ' + nm);
    assert.ok(fs.existsSync(path.join(__dirname, '../images/animals/' + nm + '.png')), 'png ' + nm);
  });
});
t('16 animals: all collected at 140 clears, unlock thresholds unchanged', function () {
  assert.strictEqual(meta.unlockedCount(0, 16), 2);
  assert.strictEqual(meta.unlockedCount(60, 16), 8);
  assert.strictEqual(meta.unlockedCount(139, 16), 15);
  assert.strictEqual(meta.unlockedCount(140, 16), 16);
  assert.strictEqual(meta.unlockedCount(999, 16), 16);
  assert.strictEqual(meta.unlockAtClears(8), 70);
  assert.strictEqual(meta.unlockAtClears(15), 140);
});
t('fresh order (16): mascot first, classic 8 before the new 8, unique', function () {
  var o = meta.collectionOrder(NAMES16, 'panda');
  assert.strictEqual(o.length, 16); assert.strictEqual(new Set(o).size, 16);
  assert.strictEqual(o[0], 'panda');
  assert.deepStrictEqual(o.slice(8), NEW8);
});
t('8 → 16 migration: same order, new ones appended, announced/viewed kept, nothing pending', function () {
  var old = meta.normalizeCollection(null, NAMES, 'fox', 37); // as saved by the 8-animal build
  old = { v: 1, order: old.order, announced: 5, viewed: 3 };
  var c = meta.normalizeCollection(old, NAMES16, 'fox', 37);
  assert.ok(!c.isNew); assert.strictEqual(c.added, 8);
  assert.deepStrictEqual(c.order.slice(0, 8), old.order);
  assert.deepStrictEqual(c.order.slice(8), NEW8);
  assert.strictEqual(c.announced, 5); assert.strictEqual(c.viewed, 3);
  assert.deepStrictEqual(meta.unlockedNames(c, 37), old.order.slice(0, 5));
  assert.deepStrictEqual(meta.pendingUnlocks(c, 37), []);
  // re-normalizing the migrated record is stable
  var again = meta.normalizeCollection({ v: 1, order: c.order, announced: c.announced, viewed: c.viewed }, NAMES16, 'fox', 37);
  assert.strictEqual(again.added, 0); assert.deepStrictEqual(again.order, c.order);
});
t('8 → 16: player at 60 clears (8/8) meets the first new friend at 70 via a normal card', function () {
  var o8 = meta.collectionOrder(NAMES, 'raccoon');
  var c = meta.normalizeCollection({ v: 1, order: o8, announced: 8, viewed: 8 }, NAMES16, 'raccoon', 60);
  assert.strictEqual(meta.unlockedCount(60, 16), 8);
  assert.deepStrictEqual(meta.pendingUnlocks(c, 60), []);
  assert.deepStrictEqual(meta.pendingUnlocks(c, 70), ['lion']);
});
t('8 → 16: veteran at 140+ clears gets every new friend, but only ONE catch-up card', function () {
  var o8 = meta.collectionOrder(NAMES, 'fox');
  var c = meta.normalizeCollection({ v: 1, order: o8, announced: 8, viewed: 8 }, NAMES16, 'fox', 152);
  assert.strictEqual(meta.unlockedNames(c, 152).length, 16);
  assert.strictEqual(c.announced, 15);
  assert.deepStrictEqual(meta.pendingUnlocks(c, 152), [c.order[15]]);
  assert.strictEqual(c.viewed, 8); // 图鉴 red dot → the other 7 are revealed there
});
t('8 → 16: veteran at 95 clears (11 earned) → one card, 3 revealed in 图鉴', function () {
  var o8 = meta.collectionOrder(NAMES, 'fox');
  var c = meta.normalizeCollection({ v: 1, order: o8, announced: 8, viewed: 8 }, NAMES16, 'fox', 95);
  assert.strictEqual(meta.unlockedCount(95, 16), 11);
  assert.deepStrictEqual(meta.pendingUnlocks(c, 95), [c.order[10]]);
});
t('unknown names in a saved order still fall back to a fresh build', function () {
  var c = meta.normalizeCollection({ order: ['bear', 'nope', 'cat'] }, NAMES16, 'fox', 0);
  assert.ok(c.isNew); assert.strictEqual(c.order.length, 16);
});

console.log('每日打卡');
var D = function (y, m, d) { return String(y) + (m < 10 ? '0' : '') + m + (d < 10 ? '0' : '') + d; };
t('Beijing day key: 16:00 UTC on 10-31 is already 11-01 00:00 in Beijing', function () {
  assert.strictEqual(logic.dailyKey(Date.UTC(2026, 9, 31, 15, 59)), '20261031');
  assert.strictEqual(logic.dailyKey(Date.UTC(2026, 9, 31, 16, 0)), '20261101');
});
t('consecutive days count up, rewards at 3 and 7 only once', function () {
  var rec = null, all = [];
  for (var d = 1; d <= 8; d++) {
    var r = logic.applyDailyCompletion(rec, D(2026, 10, d), 60000, 0);
    rec = r.rec; all.push(r.rewards.join(','));
  }
  assert.strictEqual(rec.streak, 8);
  assert.deepStrictEqual(all, ['', '', '3', '', '', '', '7', '']);
  // replay same day: no change, no reward
  var again = logic.applyDailyCompletion(rec, D(2026, 10, 8), 1000, 0);
  assert.strictEqual(again.changed, false); assert.deepStrictEqual(again.rewards, []);
});
t('missed Beijing day resets streak to 1 and a new run can earn 3 again', function () {
  var rec = null;
  [1, 2, 3].forEach(function (d) { rec = logic.applyDailyCompletion(rec, D(2026, 10, d), 1, 0).rec; });
  assert.strictEqual(rec.streak, 3);
  assert.strictEqual(logic.dailyStreakFor(rec, D(2026, 10, 4)), 3); // yesterday done → still alive today
  assert.strictEqual(logic.dailyStreakFor(rec, D(2026, 10, 5)), 0); // missed 10-04 → shows 0
  var r = logic.applyDailyCompletion(rec, D(2026, 10, 5), 1, 0);
  assert.strictEqual(r.rec.streak, 1);
  assert.deepStrictEqual(r.rec.runRewards, []);
  assert.strictEqual(r.rec.best, 3);
  rec = r.rec;
  rec = logic.applyDailyCompletion(rec, D(2026, 10, 6), 1, 0).rec;
  var r3 = logic.applyDailyCompletion(rec, D(2026, 10, 7), 1, 0);
  assert.deepStrictEqual(r3.rewards, [3]);
});
t('month boundary counts as consecutive (10-31 → 11-01)', function () {
  var rec = logic.applyDailyCompletion(null, '20261031', 1, 0).rec;
  rec = logic.applyDailyCompletion(rec, '20261101', 1, 0).rec;
  assert.strictEqual(rec.streak, 2);
});
t('migration: old record (lenient rule, no runRewards) with streak 4 → reward 3 paid on next clear', function () {
  var old = { lastKey: '20261029', streak: 4, best: 6, history: [{ k: '20261029', ms: 5, h: 0 }] };
  var norm = logic.normalizeDailyRecord(old);
  assert.deepStrictEqual(norm.runRewards, []);
  var r = logic.applyDailyCompletion(old, '20261030', 1, 0);
  assert.strictEqual(r.rec.streak, 5);
  assert.deepStrictEqual(r.rewards, [3]);
  assert.strictEqual(r.rec.best, 6);
});
t('clock moved back: older key only adds history', function () {
  var rec = logic.applyDailyCompletion(null, '20261010', 1, 0).rec;
  var r = logic.applyDailyCompletion(rec, '20261005', 1, 0);
  assert.strictEqual(r.rec.lastKey, '20261010'); assert.strictEqual(r.rec.streak, 1); assert.deepStrictEqual(r.rewards, []);
});
t('next reward goal text math', function () {
  var rec = logic.applyDailyCompletion(null, '20261001', 1, 0).rec;
  assert.deepStrictEqual(logic.nextStreakReward(rec, '20261001'), { days: 3, left: 2 });
  rec = logic.applyDailyCompletion(rec, '20261002', 1, 0).rec;
  rec = logic.applyDailyCompletion(rec, '20261003', 1, 0).rec;
  assert.deepStrictEqual(logic.nextStreakReward(rec, '20261003'), { days: 7, left: 4 });
  assert.deepStrictEqual(logic.nextStreakReward(rec, '20261010'), { days: 3, left: 3 }); // broken streak
});
t('reward respects HINT_CAP: overflow is banked, flushed when there is room', function () {
  var w = { hints: 5, hintBank: 0 };
  var g = logic.grantBankedHints(w, 1);
  assert.deepStrictEqual(g, { gained: 0, banked: 1 });
  assert.strictEqual(w.hints, logic.HINT_CAP);
  assert.strictEqual(logic.flushHintBank(w), 0);
  w.hints = 3;
  assert.strictEqual(logic.flushHintBank(w), 1);
  assert.strictEqual(w.hints, 4); assert.strictEqual(w.hintBank, 0);
  var w2 = { hints: 2 };
  assert.deepStrictEqual(logic.grantBankedHints(w2, 1), { gained: 1, banked: 0 });
  assert.strictEqual(w2.hints, 3);
  var w3 = { hints: 5, hintBank: logic.HINT_BANK_CAP };
  assert.deepStrictEqual(logic.grantBankedHints(w3, 1), { gained: 0, banked: 0 });
});

console.log('选伙伴 / 动物小档案');
t('every one of the 16 animals has a short Chinese fact (12–24 chars, no stray spaces at ends)', function () {
  NAMES16.forEach(function (nm) {
    var f = meta.ANIMAL_FACT[nm];
    assert.ok(typeof f === 'string', 'fact for ' + nm);
    var len = Array.from(f).length;
    assert.ok(len >= 12 && len <= 24, nm + ' fact length ' + len);
    assert.strictEqual(f, f.trim());
    assert.ok(/[\u4e00-\u9fff]/.test(f));
  });
  assert.strictEqual(Object.keys(meta.ANIMAL_FACT).length, 16);
});
t('companion: missing / broken / unknown / still-locked → default mascot; valid unlocked pick kept', function () {
  var un = ['fox', 'panda', 'otter'];
  assert.deepStrictEqual(meta.normalizeCompanion('', NAMES16, un, 'fox'), { animal: 'fox', chosen: false });
  assert.deepStrictEqual(meta.normalizeCompanion(null, NAMES16, un, 'fox'), { animal: 'fox', chosen: false });
  assert.deepStrictEqual(meta.normalizeCompanion('otter', NAMES16, un, 'fox'), { animal: 'fox', chosen: false });
  assert.deepStrictEqual(meta.normalizeCompanion({ v: 1, animal: 'dragon' }, NAMES16, un, 'fox'), { animal: 'fox', chosen: false });
  assert.deepStrictEqual(meta.normalizeCompanion({ v: 1, animal: 'lion' }, NAMES16, un, 'fox'), { animal: 'fox', chosen: false });
  assert.deepStrictEqual(meta.normalizeCompanion({ v: 1, animal: 'otter' }, NAMES16, un, 'fox'), { animal: 'otter', chosen: true });
  assert.deepStrictEqual(meta.normalizeCompanion({ animal: 'otter' }, NAMES16, un, 'fox'), { animal: 'otter', chosen: true });
});
t('weighted pick: one r per pick, companion ≈1.5×, others even; weight 1 == old uniform pick', function () {
  var pool = ['fox', 'panda', 'otter', 'raccoon'];
  var cnt = {}, N = 40000;
  for (var i = 0; i < N; i++) { var r = (i + 0.5) / N; var p = meta.pickWeighted(pool, 'otter', r); cnt[p] = (cnt[p] || 0) + 1; }
  var share = cnt.otter / N; // 1.5 / 4.5
  assert.ok(Math.abs(share - 1.5 / 4.5) < 0.001, 'otter share ' + share);
  ['fox', 'panda', 'raccoon'].forEach(function (nm) { assert.ok(Math.abs(cnt[nm] / N - 1 / 4.5) < 0.001, nm); });
  for (var j = 0; j < 1000; j++) {
    var rr = j / 1000;
    assert.strictEqual(meta.pickWeighted(pool, 'otter', rr, 1), pool[Math.floor(rr * pool.length)]);
    assert.strictEqual(meta.pickWeighted(pool, 'lion', rr), pool[Math.floor(rr * pool.length)]); // companion not in pool
    assert.strictEqual(meta.pickWeighted(pool, null, rr), pool[Math.floor(rr * pool.length)]);
  }
  assert.strictEqual(meta.pickWeighted(['otter'], 'otter', 0.99), 'otter');
  assert.strictEqual(meta.pickWeighted(pool, 'otter', 0.999999), 'raccoon');
  assert.strictEqual(meta.pickWeighted([], 'otter', 0.5), null);
  assert.strictEqual(meta.COMPANION_WEIGHT, 1.5);
});
t('choosing a companion does not touch puzzle generation (logic has no companion input)', function () {
  // every gameplay-core file except meta.js (which owns the companion rules)
  var fs = require('fs'), coreDir = path.join(__dirname, '../js/core');
  var src = fs.readdirSync(coreDir).filter(function (f) { return /\.js$/.test(f) && f !== 'meta.js'; })
    .map(function (f) { return fs.readFileSync(path.join(coreDir, f), 'utf8'); }).join('\n');
  assert.ok(!/companion/i.test(src));
});

t('remap: retired pets map to rarer stand-ins; kept animals stay', function () {
  assert.strictEqual(meta.remapAnimal('bear'), 'koala');
  assert.strictEqual(meta.remapAnimal('cat'), 'otter');
  assert.strictEqual(meta.remapAnimal('dog'), 'raccoon');
  assert.strictEqual(meta.remapAnimal('pig'), 'kangaroo');
  assert.strictEqual(meta.remapAnimal('fox'), 'fox');
  assert.strictEqual(meta.remapAnimal('turtle'), 'turtle');
  assert.strictEqual(meta.remapAnimal('dragon'), null);
});
t('collection migrate: old 16 common pets → remapped rarer roster, no unlock spam', function () {
  var raw = { v: 1, order: OLD16.slice(), announced: 11, viewed: 8 };
  var col = meta.normalizeCollection(raw, NAMES16, 'fox', 95);
  assert.strictEqual(col.order.length, 16);
  assert.strictEqual(col.order[0], 'koala'); // remapped from bear, order preserved
  assert.ok(col.order.indexOf('otter') >= 0);
  assert.ok(col.order.indexOf('bear') < 0);
  assert.ok(col.order.indexOf('turtle') >= 0); // filled in
  assert.ok(col.announced >= 10); // at most one catch-up card
  assert.ok(meta.unlockedCount(95, 16) - col.announced <= 1);
});
t('companion migrate: stored cat → otter if unlocked, else default', function () {
  var un = ['fox', 'panda', 'otter'];
  assert.deepStrictEqual(meta.normalizeCompanion({ v: 1, animal: 'cat' }, NAMES16, un, 'fox'), { animal: 'otter', chosen: true });
  assert.deepStrictEqual(meta.normalizeCompanion({ v: 1, animal: 'dog' }, NAMES16, un, 'fox'), { animal: 'fox', chosen: false });
});

console.log('场景');
t('every 20 levels a new scene; 5 scenes cycle', function () {
  assert.strictEqual(meta.sceneInfo(0).name, '草原');
  assert.strictEqual(meta.sceneInfo(19).name, '草原');   // level 20
  assert.strictEqual(meta.sceneInfo(20).name, '海洋');   // level 21
  assert.strictEqual(meta.sceneInfo(40).name, '森林');
  assert.strictEqual(meta.sceneInfo(60).name, '雪地');
  assert.strictEqual(meta.sceneInfo(80).name, '花园');
  assert.strictEqual(meta.sceneInfo(100).name, '草原');  // level 101: cycle 2
  assert.strictEqual(meta.sceneInfo(20).startLevel, 21);
  assert.strictEqual(meta.sceneInfo(20).endLevel, 40);
});
t('later cycles hue-shift subtly (|hue| ≤ 42°), first cycle unshifted', function () {
  assert.strictEqual(meta.sceneInfo(0).hue, 0);
  assert.notStrictEqual(meta.sceneInfo(100).hue, 0);
  for (var i = 0; i < 5000; i += 20) assert.ok(Math.abs(meta.sceneInfo(i).hue) <= 42, 'hue at ' + i);
  assert.notStrictEqual(meta.sceneTheme(0).cellB, meta.sceneTheme(100).cellB);
  assert.strictEqual(meta.shiftHue('#FF8A3D', 0), '#FF8A3D');
  assert.strictEqual(meta.shiftHue('#ff0000', 120).toLowerCase(), '#00ff00');
});
t('board stays readable: checker cells stay light (luma > 225) in every scene/cycle', function () {
  function luma(h) { var r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16); return 0.299 * r + 0.587 * g + 0.114 * b; }
  for (var i = 0; i < 1000; i += 20) { var th = meta.sceneTheme(i); assert.ok(luma(th.cellA) > 225 && luma(th.cellB) > 225, th.name + ' ' + i); }
});

console.log('伙伴足迹 + 闪光版');
t('footprints: missing / corrupt data → clean blank record for all 16', function () {
  [undefined, null, 'x', 42, [], { a: 'bad' }, { a: [] }, { v: 9 }].forEach(function (raw) {
    var fp = meta.normalizeFootprints(raw, NAMES16);
    assert.deepStrictEqual(Object.keys(fp.a), NAMES16);
    NAMES16.forEach(function (nm) { assert.deepStrictEqual(fp.a[nm], { met: '', comp: 0, seen: 0, shiny: 0 }); });
  });
});
t('footprints: field validation, clamping, unknown ids dropped, legacy ids remapped (earliest met, summed)', function () {
  var fp = meta.normalizeFootprints({ v: 1, a: {
    fox: { met: '20261031', comp: 12.7, seen: -3, shiny: true },
    panda: { met: '2026-10-31', comp: 'lots', seen: 1e12, shiny: 'yes' },
    unicorn: { met: '20260101', comp: 5 },
    owl: null,
    lion: 'junk'
  } }, NAMES16);
  assert.deepStrictEqual(fp.a.fox, { met: '20261031', comp: 12, seen: 0, shiny: 1 });
  assert.deepStrictEqual(fp.a.panda, { met: '', comp: 0, seen: 999999, shiny: 0 });
  assert.ok(!fp.a.unicorn);
  assert.deepStrictEqual(fp.a.owl, { met: '', comp: 0, seen: 0, shiny: 0 });
  // two retired ids that remap onto the same animal merge sanely
  var from = Object.keys(meta.ANIMAL_REMAP).filter(function (k) { return meta.ANIMAL_REMAP[k] === meta.ANIMAL_REMAP[Object.keys(meta.ANIMAL_REMAP)[0]]; });
  var target = meta.ANIMAL_REMAP[from[0]];
  var raw = { a: {} };
  raw.a[from[0]] = { met: '20261020', comp: 2, seen: 3 };
  raw.a[target] = { met: '20261025', comp: 1, seen: 1, shiny: 1 };
  var m = meta.normalizeFootprints(raw, NAMES16).a[target];
  assert.deepStrictEqual(m, { met: '20261020', comp: 3, seen: 4, shiny: 1 });
});
t('footprints persist round-trip (JSON) unchanged', function () {
  var fp = meta.normalizeFootprints(null, NAMES16);
  fp.a.fox.comp = 7; fp.a.koala.met = '20261031'; fp.a.koala.shiny = 1; fp.a.owl.seen = 4;
  var again = meta.normalizeFootprints(JSON.parse(JSON.stringify(fp)), NAMES16);
  assert.deepStrictEqual(again, fp);
});
t('recordClear: met date stamped only for the animal unlocked by this clear; starters stay blank', function () {
  var col = meta.normalizeCollection(null, NAMES16, 'fox', 0);
  var fp = meta.normalizeFootprints(null, NAMES16);
  var nine = meta.recordClear(fp, col, 8, 9, '20261030', 'fox', ['fox', 'fox', col.order[1]]);
  assert.deepStrictEqual(nine, []);
  assert.strictEqual(fp.a.fox.comp, 1);
  assert.strictEqual(fp.a.fox.seen, 1, 'counted once per board, not per rect');
  assert.strictEqual(fp.a[col.order[1]].seen, 1);
  var ten = meta.recordClear(fp, col, 9, 10, '20261031', 'fox', []);
  assert.deepStrictEqual(ten, [col.order[2]]);
  assert.strictEqual(fp.a[col.order[2]].met, '20261031');
  assert.strictEqual(fp.a.fox.met, '', 'starter keeps blank date');
  assert.strictEqual(fp.a[col.order[1]].met, '');
  // already stamped → not overwritten later
  meta.recordClear(fp, col, 9, 10, '20261105', 'fox', []);
  assert.strictEqual(fp.a[col.order[2]].met, '20261031');
  assert.deepStrictEqual(meta.footprintParts(fp.a[col.order[2]]), ['2026-10-31 相遇', '陪你通关 0 关']);
  assert.deepStrictEqual(meta.footprintParts(fp.a.fox), ['陪你通关 3 关', '出场 1 次']);
});
t('rollShiny: chance math (tunable, default 3%), unlocked-only, uniform over distinct board animals', function () {
  assert.strictEqual(meta.SHINY_CHANCE, 0.03);
  var board = ['fox', 'fox', 'panda', 'lion'];
  var unl = ['fox', 'panda'];
  assert.strictEqual(meta.rollShiny(0.0299, 0, board, unl), 'fox');
  assert.strictEqual(meta.rollShiny(0.03, 0, board, unl), null);
  assert.strictEqual(meta.rollShiny(0.5, 0, board, unl, 0.6), 'fox');
  assert.strictEqual(meta.rollShiny(0.01, 0.99, board, unl), 'panda');
  assert.strictEqual(meta.rollShiny(0.01, 0.5, ['lion', 'tiger'], unl), null, 'locked animals never shine');
  assert.strictEqual(meta.rollShiny(0.01, 0.5, [], unl), null);
  // empirical rate with a seeded RNG ≈ 3%
  var rng = logic.mulberry32(12345), hits = 0, N = 200000;
  for (var i = 0; i < N; i++) if (meta.rollShiny(rng(), rng(), board, unl)) hits++;
  assert.ok(Math.abs(hits / N - 0.03) < 0.002, 'rate ' + hits / N);
  // shinyCount
  var fp = meta.normalizeFootprints({ a: { fox: { shiny: 1 }, owl: { shiny: 1 } } }, NAMES16);
  assert.strictEqual(meta.shinyCount(fp), 2);
});
t('shiny roll never touches Math.random and leaves puzzle generation unchanged', function () {
  var orig = Math.random;
  function gen(withRolls) {
    var puzzleRng = logic.mulberry32(2026); // same seeded puzzle RNG stream for both runs
    var shiny = logic.mulberry32(99), out = [];
    try {
      [1, 2, 7, 15, 33, 60].forEach(function (k) {
        out.push(JSON.stringify(logic.generateLevel(k, { rng: puzzleRng })));
        if (withRolls) {
          for (var i = 0; i < 50; i++) meta.rollShiny(shiny(), shiny(), ['fox', 'panda'], ['fox', 'panda'], 1);
          var fp = meta.normalizeFootprints(null, NAMES16);
          meta.recordClear(fp, meta.normalizeCollection(null, NAMES16, 'fox', 0), 9, 10, '20261031', 'fox', ['fox']);
        }
      });
    } finally { Math.random = orig; }
    return out;
  }
  assert.deepStrictEqual(gen(true), gen(false));
  Math.random = function () { throw new Error('Math.random used'); };
  try {
    var rng = logic.mulberry32(5);
    for (var i = 0; i < 1000; i++) meta.rollShiny(rng(), rng(), ['fox'], ['fox'], 1);
  } finally { Math.random = orig; }
});
console.log('\n' + n + ' tests passed');
