/**
 * Collection (动物图鉴) scene: unlocks, companion, footprints / shiny, scene toasts.
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */
var logic = require('../core/index.js');
var audio = require('../platform/audio.js');
var ads = require('../platform/ads.js');
var meta = require('../core/meta.js');
var ANIMAL_NAMES = require('../ui/theme.js').ANIMAL_NAMES;
var CLASSIC_ANIMALS = require('../ui/theme.js').CLASSIC_ANIMALS;
var COMPANION_KEY = require('../store/keys.js').COMPANION_KEY;
var SCENE_KEY = require('../store/keys.js').SCENE_KEY;
var storageSet = require('../store/storage.js').storageSet;

module.exports = function install(G) {
  var beginTransition = G.beginTransition, collection = G.collection,
      destroyUserInfoBtn = G.destroyUserInfoBtn, footprints = G.footprints,
      mascotView = G.mascotView, openModal = G.openModal, render = G.render,
      saveCollection = G.saveCollection, saveFootprints = G.saveFootprints, shinyRng = G.shinyRng,
      state = G.state, wallet = G.wallet;

  function pickAnimalIndex() {
    // Main line: only animals already met in the 图鉴.
    // Daily challenge: the fixed classic 8 for everyone (same pool every date, so it never
    // spoils locked 图鉴 friends); puzzle generation itself does not involve animals.
    var daily = state.mode === 'daily';
    var pool = !daily ? meta.unlockedNames(collection, wallet.cleared || 0) : CLASSIC_ANIMALS;
    if (!pool.length) pool = CLASSIC_ANIMALS;
    // Main line: the companion shows up a bit more often (one random draw, as before).
    // Daily: plain uniform over the classic 8.
    var pick = meta.pickWeighted(pool, daily ? null : G.companion.animal, Math.random(), daily ? 1 : meta.COMPANION_WEIGHT);
    var idx = ANIMAL_NAMES.indexOf(pick);
    return idx >= 0 ? idx : 0;
  }
  /**
   * Block mascot for a freshly placed rect: a 点名任务 token inside it wins (the block "is" that
   * animal), otherwise the usual random pick.
   */
  function pickAnimalIndexFor(rect) {
    var rc = state.level && state.level.rollcall;
    if (rc && rc.tokens && rect) {
      for (var i = 0; i < rc.tokens.length; i++) {
        var t = rc.tokens[i];
        if (t.name && t.r >= rect.r && t.r < rect.r + rect.h && t.c >= rect.c && t.c < rect.c + rect.w) {
          var ti = ANIMAL_NAMES.indexOf(t.name);
          if (ti >= 0) return ti;
        }
      }
      // keep 点名 animals unmistakable: a plain block never wears a token's animal (if the pool allows)
      var taken = {};
      rc.tokens.forEach(function (tk) { if (tk.name) taken[tk.name] = 1; });
      for (var tries = 0; tries < 16; tries++) {
        var pi = pickAnimalIndex();
        if (!taken[ANIMAL_NAMES[pi]]) return pi;
      }
    }
    return pickAnimalIndex();
  }
  /** Give the 点名任务 tokens their animals (图鉴 order up to this level + current 伙伴). */
  function resolveRollcall(level, index) {
    if (!level || !level.rollcall) return;
    var pool = meta.unlockedNames(collection, Math.max(0, index | 0));
    logic.resolveRollcallNames(level, pool.length ? pool : CLASSIC_ANIMALS, G.companion && G.companion.animal);
  }
  function boardAnimalNames() {
    return (state.placed || []).map(function (r) {
      return ANIMAL_NAMES[(r.animalIndex != null ? r.animalIndex : 0) % ANIMAL_NAMES.length];
    });
  }
  /** Footprints + shiny roll for one main-line clear. Returns the shiny name (or null). */
  function recordClearFootprints(prevCleared) {
    var names = boardAnimalNames();
    meta.recordClear(footprints, collection, prevCleared, wallet.cleared || 0, logic.dailyKey(),
      G.companion.animal, names);
    var unlocked = meta.unlockedNames(collection, wallet.cleared || 0);
    var shiny = meta.rollShiny(shinyRng(), shinyRng(), names, unlocked, meta.SHINY_CHANCE);
    if (shiny) {
      for (var i = 0; i < state.placed.length; i++) {
        if (names[i] === shiny) { state.placed[i].shiny = true; break; }
      }
      var f = footprints.a[shiny];
      if (f && !f.shiny) {
        f.shiny = 1;
        G.pendingShinyToast = '发现闪光' + (meta.ANIMAL_CN[shiny] || shiny) + '！';
      }
    }
    saveFootprints();
    return shiny;
  }
  /** Gentle first-shiny toast — never over the finale, always after any unlock card. */
  function flushShinyToast(fromUnlock) {
    if (!G.pendingShinyToast) return;
    if (state.screen === 'finale' || state.unlockAfterContinue || pendingNewAnimals().length) return;
    if (state.modal === 'unlock' && !fromUnlock) return; // the card being acknowledged right now is fine
    render.showToast(G.pendingShinyToast, true, 2400);
    G.pendingShinyToast = null;
    audio.playShinySound();
  }

  function collectionData() {
    return {
      order: collection.order,
      unlocked: meta.unlockedCount(wallet.cleared || 0, collection.order.length),
      cleared: wallet.cleared || 0,
      total: collection.order.length,
      companion: G.companion.animal,
      shiny: ANIMAL_NAMES.filter(function (n) { return footprints.a[n] && footprints.a[n].shiny; }),
      shinyCount: meta.shinyCount(footprints)
    };
  }

  /* ---- 选伙伴 / 动物小档案 ---- */
  function openAnimalSheet(k) {
    var name = collection.order[k];
    if (!name) return;
    state.animalSheet = { name: name, index: k };
    openModal('animal');
  }
  function animalSheetInfo() {
    var a = state.animalSheet || {};
    var f = footprints.a[a.name] || null;
    return {
      name: a.name, index: a.index, metAt: meta.unlockAtClears(a.index | 0), isCompanion: a.name === G.companion.animal,
      footprint: meta.footprintParts(f), shiny: !!(f && f.shiny), shinyView: !!a.shinyView
    };
  }
  function setCompanion(name) {
    if (meta.unlockedNames(collection, wallet.cleared || 0).indexOf(name) < 0) return;
    G.companion = { animal: name, chosen: true };
    storageSet(COMPANION_KEY, { v: 1, animal: name });
    render.setMascot(mascotView());
    render.showToast((meta.ANIMAL_CN[name] || name) + ' 成为你的伙伴啦', true, 1800);
    audio.playSparkleSound();
  }
  /** Tap on a 图鉴 card (only fired by the tap-vs-scroll logic below). */
  function tapCollectionCard(hz) {
    var m = hz.meta || {};
    if (m.unlocked) {
      audio.playClickSound();
      openAnimalSheet(m.index);
    } else {
      render.showToast('通关 ' + meta.unlockAtClears(m.index) + ' 关解锁', true, 1400);
    }
  }

  /** Show one pending unlock card when the play screen is calm (no drag / transition / modal). */
  function pendingNewAnimals() {
    return meta.pendingUnlocks(collection, wallet.cleared || 0);
  }

  /**
   * Show the unlock card once the board is calm. Main-line only (never daily).
   * force=true is only for doGoNext.after (finale/win already dismissed).
   * NEVER open while a clear celebration is pending: after checkWin the screen
   * stays `play` for ~180ms before the finale fade, and a tick poll here used
   * to pop unlock first → flash to finale → unlock again (modal nulled without
   * acknowledge). Gate on unlockAfterContinue / solved until continue loads
   * the next board.
   */
  function maybeShowUnlock(force) {
    if (state.screen !== 'play' || state.mode === 'daily' || state.modal || state.drag) return;
    if (!force) {
      if (state.transition) return;
      // Hold unlock until finale/win is dismissed and next board is ready.
      if (state.unlockAfterContinue || state.solved) return;
    }
    if (ads.isBusy()) return;
    var pending = pendingNewAnimals();
    if (!pending.length) return;
    state.unlockName = pending[0];
    openModal('unlock');
    audio.playUnlockSound();
  }

  function acknowledgeUnlock() {
    var total = collection.order.length;
    var idx = state.unlockName ? collection.order.indexOf(state.unlockName) : -1;
    // Advance announced so this animal (and any before it) can never reappear as a card
    var next = idx >= 0 ? idx + 1 : collection.announced + 1;
    collection.announced = Math.max(collection.announced, Math.min(total, next));
    // Viewing the unlock card also counts as having seen the animal in the 图鉴
    collection.viewed = Math.max(collection.viewed, collection.announced);
    saveCollection();
    state.unlockName = null;
    flushShinyToast(true); // queued 「发现闪光…」 waits for the unlock card
  }

  function showCollection(from) {
    state.collectionReturn = from || 'welcome';
    var unlockedNow = meta.unlockedCount(wallet.cleared || 0, collection.order.length);
    // Land on the first friend not seen yet (or the newest one when coming from an unlock card)
    var focus = from === 'play' ? Math.max(0, unlockedNow - 1)
      : (collection.viewed < unlockedNow ? collection.viewed : null);
    state.coll = { y: 0, v: 0, drag: null, focus: focus };
    if (state.screen === 'welcome') destroyUserInfoBtn();
    beginTransition({
      kind: 'fade',
      apply: function () {
        state.screen = 'collection';
        state.modal = null;
        state.drag = null;
        collection.viewed = meta.unlockedCount(wallet.cleared || 0, collection.order.length);
        saveCollection();
      }
    });
  }

  function leaveCollection() {
    if (state.collectionReturn === 'play' && state.level && state.mode !== 'daily') {
      beginTransition({ kind: 'fade', apply: function () { state.screen = 'play'; state.modal = null; } });
    } else {
      state.collectionReturn = 'welcome';
      beginTransition({ kind: 'fade', apply: function () { state.screen = 'welcome'; state.modal = null; } });
      G.flushBankSoon();
    }
  }

  /** Scene name pill once per newly reached 20-level scene (main line only). */
  function maybeSceneToast() {
    if (state.mode === 'daily') return;
    var info = meta.sceneInfo(state.puzzleIndex || 0);
    if (info.serial <= G.sceneSeen) return;
    var first = G.sceneSeen < 0 && info.serial === 0;
    G.sceneSeen = info.serial;
    storageSet(SCENE_KEY, { seen: G.sceneSeen });
    if (first) { render.showScenePill('场景 · ' + info.name); return; }
    var cd = logic.chapterDifficulty(info.serial * meta.SCENE_SPAN, meta.SCENE_SPAN);
    render.showScenePill('新场景 · ' + info.name + ' · 新难度 ' + cd.size, 3400);
  }

  /* ---- taps: 图鉴 / animal sheet / unlock card ---- */
  var on = G.hitHandlers;
  on.coll_home = function () {
    render.collClubRect = null;
    G.navigateUp();
  };
  on.animal_set = function () { if (state.animalSheet) setCompanion(state.animalSheet.name); G.closeModal(); };
  on.animal_shiny = function () { if (state.animalSheet) { state.animalSheet.shinyView = !state.animalSheet.shinyView; audio.playClickSound(); } };
  on.animal_close = on.animal_backdrop = function () { G.closeModal(); };
  on.unlock_ok = function () { acknowledgeUnlock(); G.closeModal(); };
  on.unlock_view = function () {
    acknowledgeUnlock();
    // Animate the card closed first; only then open 图鉴 (avoids a play-board flash
    // and guarantees the card cannot reappear when returning from 图鉴).
    G.beginTransition({
      kind: 'sheet',
      opening: false,
      duration: 200,
      after: function () {
        state.modal = null;
        showCollection('play');
      }
    });
  };


  G.acknowledgeUnlock = acknowledgeUnlock;
  G.animalSheetInfo = animalSheetInfo;
  G.collectionData = collectionData;
  G.flushShinyToast = flushShinyToast;
  G.leaveCollection = leaveCollection;
  G.maybeSceneToast = maybeSceneToast;
  G.maybeShowUnlock = maybeShowUnlock;
  G.pendingNewAnimals = pendingNewAnimals;
  G.pickAnimalIndex = pickAnimalIndex;
  G.pickAnimalIndexFor = pickAnimalIndexFor;
  G.resolveRollcall = resolveRollcall;
  G.recordClearFootprints = recordClearFootprints;
  G.setCompanion = setCompanion;
  G.showCollection = showCollection;
  G.tapCollectionCard = tapCollectionCard;
};
