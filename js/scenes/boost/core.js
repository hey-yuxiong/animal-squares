/**
 * Boost 核心数据层与道具奖池系统 (Core Data & Reward Pool)
 * 职责：
 * 1. 伙伴亲密度直冲加速点数管理与持久化 (Boosted Bonus)
 * 2. 离下一只动物的进度条精确计算 (Next Animal Progress)
 * 3. 经典模式与异形模式动态自适应百宝箱算法 (Adaptive Chest Rewards)
 * 4. 星级里程碑宝箱逻辑 (Star Milestone Chest Progress & Claim)
 * 5. 背包道具增减与防刷状态标记
 */

var meta = require('../../core/meta.js');
var theme = require('../../ui/theme.js');

var STORAGE_KEY_BOOSTED = 'animal_squares_boosted_levels_v1';
var STORAGE_KEY_SHIELD = 'animal_squares_streak_shield_v1';
var STORAGE_KEY_AUTO_PLACE = 'animal_squares_auto_place_v1';
var STORAGE_KEY_STAR_CHEST = 'animal_squares_star_chest_claimed_v1';

var STAR_CHEST_MILESTONES = [30, 60, 100, 150];

function getStorage(k) {
  try {
    var raw = null;
    if (typeof wx !== 'undefined' && typeof wx.getStorageSync === 'function') {
      raw = wx.getStorageSync(k);
    } else if (typeof localStorage !== 'undefined') {
      raw = localStorage.getItem(k);
    }
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw);
      } catch (e) {
        return raw;
      }
    }
    return raw;
  } catch (e) {}
  return null;
}

function setStorage(k, v) {
  try {
    if (typeof wx !== 'undefined' && typeof wx.setStorageSync === 'function') {
      wx.setStorageSync(k, v);
      return;
    }
    if (typeof localStorage !== 'undefined') localStorage.setItem(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
  } catch (e) {}
}

function addHintsToWallet(count, G, wallet) {
  try {
    var walletMod = require('../../store/wallet.js');
    var w = wallet || (G && G.wallet) || (walletMod && walletMod.loadWallet && walletMod.loadWallet());
    if (w) {
      var add = Math.max(0, count | 0);
      var prevBank = Math.max(0, w.hintBank | 0);
      var before = Math.max(0, w.hints | 0);
      // 主动兑换（饼干屋）或看激励视频获得的提示直接突破 5 上限可见累加（上限 99），并顺手释放旧存档 hintBank
      var nextHints = Math.min(99, before + prevBank + add);
      w.hints = nextHints;
      w.hintBank = 0;
      if (walletMod && walletMod.saveWallet) {
        walletMod.saveWallet(w);
      }
      if (G && G.wallet) {
        G.wallet.hints = w.hints;
        G.wallet.hintBank = 0;
      }
      return { hints: w.hints, hintBank: 0, gained: nextHints - before, banked: 0 };
    }
  } catch (e) {}
  return { hints: count, hintBank: 0, gained: count, banked: 0 };
}

// 单关单次开箱防刷机制
var lastClaimedClearIndex = -1;
var lastClaimedPolyIndex = -1;

function isChestClaimedForClear(clearIndex) {
  return clearIndex != null && clearIndex >= 0 && lastClaimedClearIndex === clearIndex;
}

function markChestClaimedForClear(clearIndex) {
  if (clearIndex != null && clearIndex >= 0) {
    lastClaimedClearIndex = clearIndex;
  }
}

function isPolyChestClaimed(polyIndex) {
  return polyIndex != null && polyIndex >= 0 && lastClaimedPolyIndex === polyIndex;
}

function markPolyChestClaimed(polyIndex) {
  if (polyIndex != null && polyIndex >= 0) {
    lastClaimedPolyIndex = polyIndex;
  }
}

function getBoostedBonus() {
  try {
    var raw = getStorage(STORAGE_KEY_BOOSTED);
    if (raw) return parseInt(raw, 10) || 0;
  } catch (e) {}
  return 0;
}

function addBoostedBonus(n) {
  var cur = getBoostedBonus();
  var next = cur + (n || 2);
  setStorage(STORAGE_KEY_BOOSTED, next);
  return next;
}

function setBoostedBonus(n) {
  var val = Math.max(0, n || 0);
  setStorage(STORAGE_KEY_BOOSTED, val);
  return val;
}

function getNextAnimalProgress(clearedCount) {
  var effectiveClears = Math.max(0, (clearedCount || 0) + getBoostedBonus());
  var starter = meta.STARTER_COUNT || 2;
  var every = meta.UNLOCK_EVERY || 10;
  var maxAnimals = 16;

  var unlockedCount = Math.min(maxAnimals, starter + Math.floor(effectiveClears / every));
  if (unlockedCount >= maxAnimals) {
    return { isMax: true, animalName: '全部伙伴已解锁', progress: 10, total: 10 };
  }

  var currentInTier = effectiveClears % every;

  var order = meta.collectionOrder(theme.ANIMAL_NAMES, 'fox');
  var nextAnimalKey = order[unlockedCount] || 'turtle';
  var nextAnimalCn = meta.ANIMAL_CN[nextAnimalKey] || '神秘新伙伴';

  return {
    isMax: false,
    animalKey: nextAnimalKey,
    animalName: nextAnimalCn,
    current: currentInTier,
    total: every,
    canBoost: currentInTier < (every - 1)
  };
}

// 异形模式（Polyomino）专属百宝箱奖池
function getPolyChestRewards(polyIndex, currentHints) {
  var isHintsFull = (currentHints || 0) >= 5;

  if (isHintsFull) {
    return [
      {
        id: 'boost_2',
        name: '🐾 伙伴亲密度 +2',
        desc: '神秘新动物更快解锁',
        weight: 100,
        apply: function () {
          var next = addBoostedBonus(2);
          return { boosted: next };
        }
      }
    ];
  }

  return [
    {
      id: 'hints_2',
      name: '💡 提示锦囊 +2',
      desc: '直接补充 2 次免费提示',
      weight: 50,
      apply: function (G, wallet) {
        return addHintsToWallet(2, G, wallet);
      }
    },
    {
      id: 'boost_2',
      name: '🐾 伙伴亲密度 +2',
      desc: '神秘新动物更快解锁',
      weight: 35,
      apply: function () {
        var next = addBoostedBonus(2);
        return { boosted: next };
      }
    },
    {
      id: 'hints_1',
      name: '💡 提示锦囊 +1',
      desc: '直接补充 1 次免费提示',
      weight: 15,
      apply: function (G, wallet) {
        return addHintsToWallet(1, G, wallet);
      }
    }
  ];
}

// 幸运百宝箱当前激活展示的奖赏弹窗数据
var activeChestReward = null;

function getActiveChestReward() {
  return activeChestReward;
}

function setActiveChestReward(reward) {
  activeChestReward = reward;
}

function clearActiveChestReward() {
  activeChestReward = null;
}

function openPolyLuckyChest(G, wallet, polyIndex) {
  var hints = (wallet && wallet.hints) || (G && G.wallet && G.wallet.hints) || 0;
  var rewards = getPolyChestRewards(polyIndex, hints);

  var totalWeight = rewards.reduce(function (sum, r) { return sum + r.weight; }, 0);
  var roll = Math.random() * totalWeight;
  var accumulated = 0;
  var picked = rewards[0];

  for (var i = 0; i < rewards.length; i++) {
    accumulated += rewards[i].weight;
    if (roll < accumulated) {
      picked = rewards[i];
      break;
    }
  }

  var effect = picked.apply(G, wallet);
  markPolyChestClaimed(polyIndex);
  setActiveChestReward(picked);

  return { reward: picked, effect: effect };
}

// 分阶段动态自适应奖池
function getAdaptiveChestRewards(clearedCount, currentHints) {
  var isEarlyStage = (clearedCount || 0) <= 10;
  var isHintsFull = (currentHints || 0) >= 5;

  return [
    {
      id: 'boost_2',
      name: '🐾 伙伴亲密度 +2',
      desc: '神秘新动物更快解锁',
      weight: isEarlyStage ? 50 : (isHintsFull ? 45 : 15),
      apply: function () {
        var next = addBoostedBonus(2);
        return { boosted: next };
      }
    },
    {
      id: 'hints_2',
      name: '💡 提示锦囊 +2',
      desc: '直接补充 2 次免费提示',
      weight: isHintsFull ? 0 : (isEarlyStage ? 5 : 35),
      apply: function (G, wallet) {
        return addHintsToWallet(2, G, wallet);
      }
    },
    {
      id: 'hints_1',
      name: '💡 提示锦囊 +1',
      desc: '直接补充 1 次免费提示',
      weight: isHintsFull ? 0 : (isEarlyStage ? 20 : 25),
      apply: function (G, wallet) {
        return addHintsToWallet(1, G, wallet);
      }
    },
    {
      id: 'auto_place',
      name: '⚡ 闪电开局',
      desc: '下一关首只动物自动归位',
      weight: isEarlyStage ? 10 : (isHintsFull ? 25 : 15),
      apply: function () {
        setStorage(STORAGE_KEY_AUTO_PLACE, 1);
        return { autoPlace: true };
      }
    },
    {
      id: 'shield',
      name: '🛡️ 连胜守护盾',
      desc: '下一关失误守护三星记录',
      weight: isEarlyStage ? 15 : (isHintsFull ? 30 : 10),
      apply: function () {
        setStorage(STORAGE_KEY_SHIELD, 1);
        return { shield: true };
      }
    }
  ];
}

function openLuckyChest(G, wallet, clearedCount) {
  var hints = (wallet && wallet.hints) || (G && G.wallet && G.wallet.hints) || 0;
  var rewards = getAdaptiveChestRewards(clearedCount, hints);

  var totalWeight = rewards.reduce(function (sum, r) { return sum + r.weight; }, 0);
  var roll = Math.random() * totalWeight;
  var accumulated = 0;
  var picked = rewards[0];

  for (var i = 0; i < rewards.length; i++) {
    accumulated += rewards[i].weight;
    if (roll < accumulated) {
      picked = rewards[i];
      break;
    }
  }

  var result = picked.apply(G, wallet);
  setActiveChestReward(picked);
  markChestClaimedForClear(clearedCount);

  return {
    reward: picked,
    result: result
  };
}

function getTotalStars(starsObj) {
  if (typeof starsObj === 'number') return starsObj;
  if (!starsObj) {
    try {
      var starsStore = require('../../store/stars.js');
      if (starsStore && typeof starsStore.loadStars === 'function') {
        starsObj = starsStore.loadStars();
      }
    } catch (e) {}
  }
  if (!starsObj) {
    try {
      var raw = getStorage('animal_squares_stars_v1');
      if (raw) starsObj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (e) {}
  }
  if (!starsObj) return 0;
  var map = starsObj.s || (starsObj.stars && starsObj.stars.s) || (starsObj.stars) || starsObj;
  var total = 0;
  for (var k in map) {
    if (Object.prototype.hasOwnProperty.call(map, k)) {
      var val = Number(map[k]) || 0;
      total += Math.max(0, Math.min(3, val));
    }
  }
  return total;
}

function getClaimedStarMilestones() {
  var raw = getStorage(STORAGE_KEY_STAR_CHEST);
  if (Array.isArray(raw)) return raw;
  return [];
}

function getStarMilestoneProgress(starsObj) {
  var total = getTotalStars(starsObj);
  var claimed = getClaimedStarMilestones();
  var nextTarget = null;

  for (var i = 0; i < STAR_CHEST_MILESTONES.length; i++) {
    var m = STAR_CHEST_MILESTONES[i];
    if (claimed.indexOf(m) < 0) {
      nextTarget = m;
      break;
    }
  }

  if (nextTarget == null) {
    return {
      total: total,
      target: STAR_CHEST_MILESTONES[STAR_CHEST_MILESTONES.length - 1],
      isMax: true,
      canClaim: false,
      claimed: claimed
    };
  }

  return {
    total: total,
    target: nextTarget,
    isMax: false,
    canClaim: total >= nextTarget,
    claimed: claimed
  };
}

function claimStarMilestone(G, starsObj) {
  var prog = getStarMilestoneProgress(starsObj);
  if (!prog.canClaim || prog.isMax) return null;

  var claimed = getClaimedStarMilestones();
  claimed.push(prog.target);
  setStorage(STORAGE_KEY_STAR_CHEST, claimed);

  var hintRes = addHintsToWallet(3, G, G && G.wallet);
  setStorage(STORAGE_KEY_SHIELD, 1);
  addBoostedBonus(3);

  var hintDesc = '提示+3';
  if (hintRes && hintRes.banked > 0) {
    if ((hintRes.gained || 0) === 0) {
      hintDesc = '提示已满，+3 已存入提示银行(消耗后自动补满)';
    } else {
      hintDesc = '提示+' + hintRes.gained + '(溢出+' + hintRes.banked + '存入提示银行)';
    }
  }

  var reward = {
    id: 'star_chest_' + prog.target,
    name: '⭐ 豪华星级宝箱 (' + prog.target + '★)',
    desc: '已获得 ' + hintDesc + '、守护盾+1、亲密度+3！'
  };

  setActiveChestReward(reward);

  try {
    var audio = require('../../platform/audio.js');
    if (audio && audio.playSparkleSound) audio.playSparkleSound();
  } catch (e) {}

  return reward;
}

// 兼容接口
function getUnlockedHats() { return []; }
function getEquippedHat() { return null; }
function setEquippedHat() {}
function unlockNextHat(G, wallet) { return openLuckyChest(G, wallet); }
function drawHatOnMascot() {}

module.exports = {
  getStorage: getStorage,
  setStorage: setStorage,
  addHintsToWallet: addHintsToWallet,
  STORAGE_KEY_SHIELD: STORAGE_KEY_SHIELD,
  STORAGE_KEY_AUTO_PLACE: STORAGE_KEY_AUTO_PLACE,
  STORAGE_KEY_BOOSTED: STORAGE_KEY_BOOSTED,
  STORAGE_KEY_STAR_CHEST: STORAGE_KEY_STAR_CHEST,
  STAR_CHEST_MILESTONES: STAR_CHEST_MILESTONES,
  isChestClaimedForClear: isChestClaimedForClear,
  markChestClaimedForClear: markChestClaimedForClear,
  isPolyChestClaimed: isPolyChestClaimed,
  markPolyChestClaimed: markPolyChestClaimed,
  getBoostedBonus: getBoostedBonus,
  addBoostedBonus: addBoostedBonus,
  setBoostedBonus: setBoostedBonus,
  getNextAnimalProgress: getNextAnimalProgress,
  getPolyChestRewards: getPolyChestRewards,
  openPolyLuckyChest: openPolyLuckyChest,
  getAdaptiveChestRewards: getAdaptiveChestRewards,
  openLuckyChest: openLuckyChest,
  getActiveChestReward: getActiveChestReward,
  setActiveChestReward: setActiveChestReward,
  clearActiveChestReward: clearActiveChestReward,
  getTotalStars: getTotalStars,
  getClaimedStarMilestones: getClaimedStarMilestones,
  getStarMilestoneProgress: getStarMilestoneProgress,
  claimStarMilestone: claimStarMilestone,
  getUnlockedHats: getUnlockedHats,
  getEquippedHat: getEquippedHat,
  setEquippedHat: setEquippedHat,
  unlockNextHat: unlockNextHat,
  drawHatOnMascot: drawHatOnMascot
};
