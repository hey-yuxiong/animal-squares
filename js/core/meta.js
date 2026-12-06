/**
 * Retention meta-progress (pure, no wx / canvas): 动物图鉴 + 场景主题.
 * Storage is done by js/store/profile.js; everything here is deterministic math so it can be
 * unit-tested headless (see scripts/test-meta.js).
 */

/* ---------------- 动物图鉴 ----------------
 * Uses the animal art shipped in images/animals (16 Fluent Emoji PNGs).
 * Roster leans toward animals people rarely meet day-to-day (freshness), while
 * the two starters stay cute and welcoming. +1 every UNLOCK_EVERY clears; 16/16
 * at 140 clears. Existing saves remap retired common pets → rarer stand-ins
 * (see ANIMAL_REMAP / normalizeCollection) so unlocked slots are not lost.
 */
var UNLOCK_EVERY = 10;
var STARTER_COUNT = 2;

var ANIMAL_CN = {
  fox: '小狐狸', panda: '熊猫', koala: '考拉', penguin: '企鹅',
  otter: '小水獭', raccoon: '小浣熊', owl: '猫头鹰', frog: '青蛙',
  lion: '小狮', tiger: '小虎', flamingo: '火烈鸟', hedgehog: '小刺猬',
  kangaroo: '小袋鼠', giraffe: '小长颈鹿', dolphin: '小海豚', turtle: '小乌龟'
};

/**
 * 动物小档案: one short, child-friendly, factual line per animal (shown on the
 * 图鉴 detail sheet and on the unlock card). Length target 12–24 chars.
 */
var ANIMAL_FACT = {
  fox: '狐狸睡觉时会用大尾巴裹住自己保暖',
  panda: '熊猫每天要花十多个小时吃竹子',
  koala: '考拉一天要睡将近 20 个小时',
  penguin: '企鹅不会飞，却是游泳高手',
  otter: '水獭喜欢用石头敲开贝壳吃',
  raccoon: '浣熊的小手很灵活，还会清洗食物',
  owl: '猫头鹰的脖子能转动大约 270 度',
  frog: '小蝌蚪慢慢长大，就变成了青蛙',
  lion: '狮子的吼声在几公里外都能听到',
  tiger: '每只老虎身上的条纹都不一样',
  flamingo: '火烈鸟单脚站立，也能睡得很香',
  hedgehog: '刺猬遇危险会蜷成带刺的小球',
  kangaroo: '袋鼠宝宝要在育儿袋里待好几个月',
  giraffe: '长颈鹿的舌头很长，还能够到树叶',
  dolphin: '海豚用叫声交谈，还会给自己取名',
  turtle: '海龟能活过一百岁，游遍大洋'
};

/**
 * Retired common pets → rarer stand-ins (same slot in an old save's order).
 * Kept animals map to themselves. Unknown ids fall through to null.
 */
var ANIMAL_REMAP = {
  bear: 'koala', cat: 'otter', rabbit: 'hedgehog', fox: 'fox',
  chick: 'flamingo', fish: 'dolphin', panda: 'panda', dog: 'raccoon',
  lion: 'lion', tiger: 'tiger', koala: 'koala', penguin: 'penguin',
  pig: 'kangaroo', cow: 'giraffe', owl: 'owl', frog: 'frog',
  otter: 'otter', raccoon: 'raccoon', flamingo: 'flamingo', hedgehog: 'hedgehog',
  kangaroo: 'kangaroo', giraffe: 'giraffe', dolphin: 'dolphin', turtle: 'turtle'
};

function remapAnimal(name) {
  if (!name || typeof name !== 'string') return null;
  if (ANIMAL_REMAP[name]) return ANIMAL_REMAP[name];
  return null;
}

/* ---------------- 选伙伴 ----------------
 * Stored as { v: 1, animal } under animal_squares_companion_v1 (js/store/profile.js).
 * No record → the original home mascot is the companion (nothing changes for
 * players who never pick). A record is only honoured while the animal exists
 * and is unlocked; otherwise we fall back to the default mascot.
 */
var COMPANION_WEIGHT = 1.5; // companion is 1.5× as likely as any other unlocked animal on main-line boards

function normalizeCompanion(raw, allNames, unlockedList, defaultAnimal) {
  var name = raw && typeof raw === 'object' ? raw.animal : null;
  name = remapAnimal(name) || name;
  var def = remapAnimal(defaultAnimal) || defaultAnimal;
  if (allNames.indexOf(def) < 0) def = allNames[0];
  var chosen = typeof name === 'string' && allNames.indexOf(name) >= 0 &&
    (unlockedList || []).indexOf(name) >= 0;
  return { animal: chosen ? name : def, chosen: !!chosen };
}

/**
 * Pick one name from pool with `favorite` weighted COMPANION_WEIGHT×.
 * Consumes exactly one random number r ∈ [0,1) (same as the old uniform pick),
 * so it never shifts any other random sequence. Board decoration only.
 */
function pickWeighted(pool, favorite, r, weight) {
  if (!pool || !pool.length) return null;
  var w = weight == null ? COMPANION_WEIGHT : weight;
  var fi = pool.indexOf(favorite);
  if (fi < 0 || pool.length === 1) return pool[Math.min(pool.length - 1, Math.floor(r * pool.length))];
  var total = pool.length - 1 + w;
  var x = r * total;
  for (var i = 0; i < pool.length; i++) {
    var wi = i === fi ? w : 1;
    if (x < wi) return pool[i];
    x -= wi;
  }
  return pool[pool.length - 1];
}

/** 严格按章节顺序解锁：草原 → 海洋 → 森林 → 雪地 → 花园 → 隐藏彩蛋，杜绝提前解锁未开章节动物。 */
var CHAPTER_UNLOCK_ORDER = [
  'fox', 'panda', 'hedgehog',      // 第 1 章 草原 (1-20)
  'dolphin', 'turtle', 'otter',    // 第 2 章 海洋 (21-40)
  'owl', 'frog', 'raccoon',        // 第 3 章 森林 (41-60)
  'penguin', 'koala', 'flamingo',  // 第 4 章 雪地 (61-80)
  'lion', 'tiger', 'giraffe',      // 第 5 章 花园 (81-100)
  'kangaroo'                       // 彩蛋伙伴
];

/** Unlock order: strict chapter order (mascot first only if in chapter 1), then any remaining art names. */
function collectionOrder(allNames, mascotAnimal) {
  var order = [];
  if (CHAPTER_UNLOCK_ORDER.slice(0, 3).indexOf(mascotAnimal) >= 0 && allNames.indexOf(mascotAnimal) >= 0) {
    order.push(mascotAnimal);
  }
  for (var c = 0; c < CHAPTER_UNLOCK_ORDER.length; c++) {
    var cn = CHAPTER_UNLOCK_ORDER[c];
    if (allNames.indexOf(cn) >= 0 && order.indexOf(cn) < 0) order.push(cn);
  }
  for (var i = 0; i < allNames.length; i++) {
    if (order.indexOf(allNames[i]) < 0) order.push(allNames[i]);
  }
  return order;
}

function unlockedCount(cleared, total) {
  var n = STARTER_COUNT + Math.floor(Math.max(0, cleared | 0) / UNLOCK_EVERY);
  return Math.max(0, Math.min(total, n));
}

/** Clears needed to unlock the k-th animal (0-based) in order. */
function unlockAtClears(k) {
  return k < STARTER_COUNT ? 0 : (k - STARTER_COUNT + 1) * UNLOCK_EVERY;
}

/**
 * Normalize / migrate the stored collection record.
 * Missing or broken record → built from the current level progress, every animal
 * already earned is unlocked and treated as announced (no barrage of cards);
 * `isNew` lets the UI show a one-time "图鉴开放" note and the unseen dot.
 *
 * Older record with fewer animals (e.g. the 8-animal v1 save) → its order is kept
 * exactly, the new animals are appended in art order, `viewed` is kept and
 * `announced` is kept too, except that a long-time player who has already earned
 * several of the appended friends gets at most ONE catch-up unlock card (the most
 * recent); the others are revealed in the 图鉴 and flagged by the unseen dot.
 * `added` = how many animals were appended (0 when nothing changed).
 */
function normalizeCollection(raw, allNames, mascotAnimal, cleared) {
  var total = allNames.length;
  var unlocked = unlockedCount(cleared, total);
  mascotAnimal = remapAnimal(mascotAnimal) || mascotAnimal;
  if (allNames.indexOf(mascotAnimal) < 0) mascotAnimal = allNames[0];
  var stored = null;
  if (raw && typeof raw === 'object' && Array.isArray(raw.order)) {
    stored = [];
    var broken = false;
    for (var i = 0; i < raw.order.length; i++) {
      var nm = remapAnimal(raw.order[i]) || raw.order[i];
      // Unknown id that we cannot remap → whole record is untrusted
      if (allNames.indexOf(nm) < 0) { broken = true; break; }
      // Remap may collapse two old pets onto one rarer stand-in; first wins, slot
      // count is restored when we append missing names below.
      if (stored.indexOf(nm) < 0) stored.push(nm);
    }
    if (broken || !stored.length) stored = null;
  }
  if (!stored) {
    return {
      v: 2,
      order: collectionOrder(allNames, mascotAnimal),
      announced: unlocked,
      viewed: Math.min(unlocked, STARTER_COUNT),
      isNew: true,
      added: 0
    };
  }
  var oldTotal = stored.length;
  // v2 迁移：老存档若按旧美术顺序打乱了章节动物，统一切换为严格章节顺序，保留已解锁/已读数量
  var order = (raw.v === 2) ? stored.slice() : collectionOrder(allNames, mascotAnimal);
  for (var j = 0; j < allNames.length; j++) if (order.indexOf(allNames[j]) < 0) order.push(allNames[j]);
  var announced = Math.max(0, Math.min(order.length, raw.announced | 0));
  var viewed = Math.max(0, Math.min(order.length, raw.viewed | 0));
  var added = Math.max(0, order.length - oldTotal);
  if (added > 0 && unlocked - announced > 1) announced = unlocked - 1;
  return {
    v: 2,
    order: order,
    announced: announced,
    viewed: viewed,
    isNew: false,
    added: added
  };
}

/** Animals newly unlocked but not yet shown in an unlock card. */
function pendingUnlocks(col, cleared) {
  var total = col.order.length;
  var n = unlockedCount(cleared, total);
  var out = [];
  for (var k = col.announced; k < n; k++) out.push(col.order[k]);
  return out;
}

function unlockedNames(col, cleared) {
  return col.order.slice(0, unlockedCount(cleared, col.order.length));
}

/* ---------------- 场景主题 ----------------
 * Levels 1-20 → scene 0, 21-40 → scene 1, … cycling through SCENES.
 * Each later cycle rotates hues by CYCLE_HUE_STEP so repeats feel fresh while
 * staying in the warm, soft palette. Daily challenge and home keep the default look.
 */
var SCENE_SPAN = 20;
var CYCLE_HUE_STEP = 14; // degrees per full cycle, alternating ±
var SCENES = [
  { id: 'meadow', name: '草原', motif: 'grass',
    bg: '#FFF6E6', blobs: ['#FFD36E', '#B8E07A', '#FFB07A'],
    cellA: '#FFFAEF', cellB: '#F7F6E2', line: '#EBDDB0', frame: '#E9C46A' },
  { id: 'ocean', name: '海洋', motif: 'bubbles',
    bg: '#FFF4EC', blobs: ['#FFC48A', '#8FD8E8', '#7FC8F0'],
    cellA: '#FAFCFC', cellB: '#EEF7F8', line: '#CDE6EA', frame: '#7EC8D8' },
  { id: 'forest', name: '森林', motif: 'leaves',
    bg: '#FBF5E8', blobs: ['#F6C87A', '#9DCC8F', '#C9A27A'],
    cellA: '#FBFBF2', cellB: '#F0F4E6', line: '#D8E2C4', frame: '#9CC08A' },
  { id: 'snow', name: '雪地', motif: 'snow',
    bg: '#FFF7F2', blobs: ['#FFD2B0', '#C9D6FF', '#E4D4FF'],
    cellA: '#FFFFFF', cellB: '#F4F5FB', line: '#DEDFF0', frame: '#AFB8E8' },
  { id: 'garden', name: '花园', motif: 'flowers',
    bg: '#FFF3EE', blobs: ['#FFC0B8', '#FFD86E', '#F5A8C8'],
    cellA: '#FFFAF7', cellB: '#FFF0EE', line: '#F8D4CF', frame: '#F29AAE' }
];

function sceneInfo(puzzleIndex) {
  var idx = Math.max(0, puzzleIndex | 0);
  var serial = Math.floor(idx / SCENE_SPAN);         // 0,1,2,… never repeats
  var n = SCENES.length;
  var sceneIdx = serial % n;
  var cycle = Math.floor(serial / n);
  // 0, +14, -14, +28, -28, … (bounded so colors stay warm/soft)
  var mag = Math.ceil(cycle / 2) * CYCLE_HUE_STEP;
  var hue = cycle === 0 ? 0 : (cycle % 2 === 1 ? mag : -mag);
  hue = ((hue + 180) % 360 + 360) % 360 - 180;
  if (Math.abs(hue) > 42) hue = (hue > 0 ? 1 : -1) * (14 + (Math.abs(hue) % 28)); // keep shifts subtle
  return {
    serial: serial,
    index: sceneIdx,
    cycle: cycle,
    hue: hue,
    id: SCENES[sceneIdx].id,
    name: SCENES[sceneIdx].name,
    startLevel: serial * SCENE_SPAN + 1,
    endLevel: serial * SCENE_SPAN + SCENE_SPAN
  };
}

/* color helpers (hex ↔ hsl) */
function hexToRgb(hex) {
  hex = String(hex).replace('#', '');
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}
function rgbToHex(r, g, b) {
  function h(v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }
  return '#' + h(r) + h(g) + h(b);
}
function shiftHue(hex, deg) {
  if (!deg) return hex;
  var c = hexToRgb(hex), r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
  var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, h = 0, s = 0, d = max - min;
  if (d) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  h = ((h + deg) % 360 + 360) % 360;
  function f(n) {
    var k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  }
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
}

var _themeCache = {};
/** Resolved theme colors for a puzzle index (hue-shifted on later cycles). */
function sceneTheme(puzzleIndex) {
  var info = sceneInfo(puzzleIndex);
  var ck = info.index + ':' + info.hue;
  if (_themeCache[ck]) return _themeCache[ck];
  var base = SCENES[info.index];
  var hue = info.hue;
  var t = {
    id: base.id, name: base.name, motif: base.motif, hue: hue,
    bg: shiftHue(base.bg, hue * 0.4),
    blobs: base.blobs.map(function (c) { return shiftHue(c, hue); }),
    cellA: shiftHue(base.cellA, hue * 0.5),
    cellB: shiftHue(base.cellB, hue),
    line: shiftHue(base.line, hue),
    frame: shiftHue(base.frame, hue)
  };
  _themeCache[ck] = t;
  return t;
}

/* ---------------- 伙伴足迹 + 闪光版 ----------------
 * Stored as { v: 1, a: { <name>: { met, comp, seen, shiny } } } under
 * animal_squares_footprints_v1 (js/store/profile.js). Separate key so a corrupt / missing
 * record can never touch 图鉴 progress.
 *   met   — Beijing date YYYYMMDD the animal was unlocked by a clear. Starters
 *           and animals already unlocked before this feature stay '' (we don't
 *           know the real date; a migration date would be made up).
 *   comp  — main-line clears while it was the companion (「陪你通关 N 关」)
 *   seen  — cleared main-line boards it appeared on
 *   shiny — 1 once its 闪光版 has been found
 */
var SHINY_CHANCE = 0.03;         // per main-line clear (tunable)
var FOOTPRINT_MAX = 999999;

function blankFootprint() { return { met: '', comp: 0, seen: 0, shiny: 0 }; }

function _count(v) {
  var n = typeof v === 'number' && isFinite(v) ? Math.floor(v) : 0;
  return Math.max(0, Math.min(FOOTPRINT_MAX, n));
}

function normalizeFootprints(raw, allNames) {
  var out = { v: 1, a: {} };
  for (var i = 0; i < allNames.length; i++) out.a[allNames[i]] = blankFootprint();
  var src = raw && typeof raw === 'object' && raw.a && typeof raw.a === 'object' && !Array.isArray(raw.a) ? raw.a : null;
  if (!src) return out;
  Object.keys(src).forEach(function (k) {
    var name = remapAnimal(k);
    if (!name || !out.a[name]) return;
    var r = src[k];
    if (!r || typeof r !== 'object') return;
    var f = out.a[name];
    var met = typeof r.met === 'string' && /^\d{8}$/.test(r.met) ? r.met : '';
    if (met && (!f.met || met < f.met)) f.met = met;          // two old ids → earliest date
    f.comp = Math.min(FOOTPRINT_MAX, f.comp + _count(r.comp)); // … and summed counters
    f.seen = Math.min(FOOTPRINT_MAX, f.seen + _count(r.seen));
    if (r.shiny === 1 || r.shiny === true) f.shiny = 1;
  });
  return out;
}

/**
 * Apply one main-line clear to the footprints (mutates fp).
 * prevCleared/cleared: clears before/after; boardNames: animals on the board.
 * Returns the names whose first-met date was stamped now.
 */
function recordClear(fp, col, prevCleared, cleared, dayKey, companion, boardNames) {
  var total = col.order.length;
  var met = [];
  for (var k = unlockedCount(prevCleared, total); k < unlockedCount(cleared, total); k++) {
    var nm = col.order[k];
    if (fp.a[nm] && !fp.a[nm].met) { fp.a[nm].met = dayKey; met.push(nm); }
  }
  if (companion && fp.a[companion]) fp.a[companion].comp = Math.min(FOOTPRINT_MAX, fp.a[companion].comp + 1);
  var seenNow = {};
  (boardNames || []).forEach(function (nm) {
    if (seenNow[nm] || !fp.a[nm]) return;
    seenNow[nm] = true;
    fp.a[nm].seen = Math.min(FOOTPRINT_MAX, fp.a[nm].seen + 1);
  });
  return met;
}

/**
 * Shiny roll for one clear. Uses exactly the two numbers it is given (from a
 * dedicated RNG in js/store/profile.js — never Math.random / the puzzle RNG).
 * Candidates = distinct board animals that are unlocked. Returns a name or null.
 */
function rollShiny(r1, r2, boardNames, unlocked, chance) {
  var c = typeof chance === 'number' ? chance : SHINY_CHANCE;
  if (!(r1 < c)) return null;
  var cand = [];
  (boardNames || []).forEach(function (nm) {
    if (cand.indexOf(nm) < 0 && (unlocked || []).indexOf(nm) >= 0) cand.push(nm);
  });
  if (!cand.length) return null;
  return cand[Math.min(cand.length - 1, Math.floor(r2 * cand.length))];
}

function shinyCount(fp) {
  var n = 0;
  Object.keys(fp.a).forEach(function (k) { if (fp.a[k].shiny) n++; });
  return n;
}

/** 「2026-10-31 相遇 · 陪你通关 12 关 · 出场 30 次」 parts (caller joins / trims to fit). */
function footprintParts(f) {
  var parts = [];
  if (!f) return parts;
  if (f.met) parts.push(f.met.slice(0, 4) + '-' + f.met.slice(4, 6) + '-' + f.met.slice(6, 8) + ' 相遇');
  parts.push('陪你通关 ' + (f.comp | 0) + ' 关');
  if (f.seen > 0) parts.push('出场 ' + f.seen + ' 次');
  return parts;
}

module.exports = {
  UNLOCK_EVERY: UNLOCK_EVERY,
  STARTER_COUNT: STARTER_COUNT,
  ANIMAL_CN: ANIMAL_CN,
  ANIMAL_FACT: ANIMAL_FACT,
  ANIMAL_REMAP: ANIMAL_REMAP,
  remapAnimal: remapAnimal,
  COMPANION_WEIGHT: COMPANION_WEIGHT,
  normalizeCompanion: normalizeCompanion,
  pickWeighted: pickWeighted,
  collectionOrder: collectionOrder,
  unlockedCount: unlockedCount,
  unlockAtClears: unlockAtClears,
  normalizeCollection: normalizeCollection,
  pendingUnlocks: pendingUnlocks,
  unlockedNames: unlockedNames,
  SCENE_SPAN: SCENE_SPAN,
  SCENES: SCENES,
  sceneInfo: sceneInfo,
  sceneTheme: sceneTheme,
  shiftHue: shiftHue,
  SHINY_CHANCE: SHINY_CHANCE,
  normalizeFootprints: normalizeFootprints,
  recordClear: recordClear,
  rollShiny: rollShiny,
  shinyCount: shinyCount,
  footprintParts: footprintParts
};
