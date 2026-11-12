/**
 * Player profile, loaded once per createGame: hint wallet, mascot, daily record,
 * 动物图鉴 collection, companion, footprints, scene progress, stars, variant intros.
 * All storage keys unchanged (see js/store/keys.js).
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */
var logic = require('../core/index.js');
var store = require('./index.js');
var meta = require('../core/meta.js');
var ANIMAL_NAMES = require('../ui/theme.js').ANIMAL_NAMES;
var COLLECTION_KEY = require('./keys.js').COLLECTION_KEY;
var COMPANION_KEY = require('./keys.js').COMPANION_KEY;
var DAILY_KEY = require('./keys.js').DAILY_KEY;
var FOOTPRINT_KEY = require('./keys.js').FOOTPRINT_KEY;
var SCENE_KEY = require('./keys.js').SCENE_KEY;
var loadOrCreateMascot = require('./mascot.js').loadOrCreateMascot;
var storageGet = require('./storage.js').storageGet;
var storageSet = require('./storage.js').storageSet;

module.exports = function install(G) {
  var render = G.render;

  var wallet = store.loadWallet();
  var mascot = loadOrCreateMascot();
  render.setMascot(mascot);
  G.dailyRec = logic.normalizeDailyRecord(storageGet(DAILY_KEY));
  var dailyCache = { key: null, cfg: null, inProgress: false, progressMs: 0 };
  // 动物图鉴: migrate from current level progress if missing (existing players keep what they earned)
  var collection = meta.normalizeCollection(storageGet(COLLECTION_KEY), ANIMAL_NAMES, mascot.animal, wallet.cleared || 0);
  var collectionIntro = collection.isNew && (wallet.cleared || 0) > 0;
  // 选伙伴: chosen companion (if still valid & unlocked) replaces the home mascot everywhere
  G.companion = meta.normalizeCompanion(storageGet(COMPANION_KEY), ANIMAL_NAMES,
    meta.unlockedNames(collection, wallet.cleared || 0), mascot.animal);
  function mascotView() {
    return { animal: G.companion.animal, avatarUrl: mascot.avatarUrl || null, nickName: mascot.nickName || null };
  }
  render.setMascot(mascotView());
  // Existing 图鉴 grew (8 → 16): one gentle note, nothing reshuffled
  var collectionGrew = !collection.isNew && collection.added > 0;
  saveCollection();
  // 伙伴足迹 + 闪光版 (own key; corrupt/missing → fresh, never touches 图鉴 progress)
  var footprints = meta.normalizeFootprints(storageGet(FOOTPRINT_KEY), ANIMAL_NAMES);
  // Dedicated RNG for the shiny roll: never Math.random, never the puzzle RNG
  var shinyRng = logic.mulberry32(((Date.now() % 2147483647) ^ 0x5bd1e995) >>> 0);
  G.pendingShinyToast = null;
  function saveFootprints() { storageSet(FOOTPRINT_KEY, footprints); }
  saveFootprints(); // rewrite normalized (repairs corrupt / partial records)
  var sceneRec = storageGet(SCENE_KEY);
  G.sceneSeen = (sceneRec && typeof sceneRec.seen === 'number') ? sceneRec.seen : -1;
  // 三星评价 (best per level) + which 特别关 rules already had their intro card
  var starsRec = store.loadStars();
  var VARIANT_SEEN_KEY = 'animal_squares_variants_v1';
  G.variantSeenRec = storageGet(VARIANT_SEEN_KEY);
  if (!G.variantSeenRec || typeof G.variantSeenRec !== 'object' || !G.variantSeenRec.seen || typeof G.variantSeenRec.seen !== 'object') G.variantSeenRec = { seen: {} };

  /* ---- 动物图鉴 / 场景 / 打卡奖励 helpers ---- */
  function saveCollection() {
    storageSet(COLLECTION_KEY, { v: 1, order: collection.order, announced: collection.announced, viewed: collection.viewed });
  }

  G.VARIANT_SEEN_KEY = VARIANT_SEEN_KEY;
  G.collection = collection;
  G.collectionGrew = collectionGrew;
  G.collectionIntro = collectionIntro;
  G.dailyCache = dailyCache;
  G.footprints = footprints;
  G.mascot = mascot;
  G.mascotView = mascotView;
  G.saveCollection = saveCollection;
  G.saveFootprints = saveFootprints;
  G.shinyRng = shinyRng;
  G.starsRec = starsRec;
  G.wallet = wallet;
};
