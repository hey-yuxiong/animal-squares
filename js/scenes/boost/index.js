/**
 * Boost 模块聚合导出 (Boost Package Index)
 * 将 core、settlement-view、modal-view、rank-view 四大解耦模块聚合成统一对外接口
 */

var core = require('./core.js');
var settlementView = require('./settlement-view.js');
var modalView = require('./modal-view.js');
var rankView = require('./rank-view.js');

module.exports = {
  // 数据与核心算法 (core)
  getStorage: core.getStorage,
  setStorage: core.setStorage,
  addHintsToWallet: core.addHintsToWallet,
  STORAGE_KEY_SHIELD: core.STORAGE_KEY_SHIELD,
  STORAGE_KEY_AUTO_PLACE: core.STORAGE_KEY_AUTO_PLACE,
  STORAGE_KEY_BOOSTED: core.STORAGE_KEY_BOOSTED,
  STORAGE_KEY_STAR_CHEST: core.STORAGE_KEY_STAR_CHEST,
  STAR_CHEST_MILESTONES: core.STAR_CHEST_MILESTONES,
  isChestClaimedForClear: core.isChestClaimedForClear,
  markChestClaimedForClear: core.markChestClaimedForClear,
  isPolyChestClaimed: core.isPolyChestClaimed,
  markPolyChestClaimed: core.markPolyChestClaimed,
  getBoostedBonus: core.getBoostedBonus,
  addBoostedBonus: core.addBoostedBonus,
  setBoostedBonus: core.setBoostedBonus,
  getNextAnimalProgress: core.getNextAnimalProgress,
  getPolyChestRewards: core.getPolyChestRewards,
  openPolyLuckyChest: core.openPolyLuckyChest,
  CHEST_REWARDS: core.getAdaptiveChestRewards(0, 0),
  getAdaptiveChestRewards: core.getAdaptiveChestRewards,
  openLuckyChest: core.openLuckyChest,
  getActiveChestReward: core.getActiveChestReward,
  setActiveChestReward: core.setActiveChestReward,
  clearActiveChestReward: core.clearActiveChestReward,
  getTotalStars: core.getTotalStars,
  getClaimedStarMilestones: core.getClaimedStarMilestones,
  getStarMilestoneProgress: core.getStarMilestoneProgress,
  claimStarMilestone: core.claimStarMilestone,
  getUnlockedHats: core.getUnlockedHats,
  getEquippedHat: core.getEquippedHat,
  setEquippedHat: core.setEquippedHat,
  unlockNextHat: core.unlockNextHat,
  drawHatOnMascot: core.drawHatOnMascot,

  // 结算页视图渲染 (settlementView)
  fillRoundRect: settlementView.fillRoundRect,
  drawChestButtonIcon: settlementView.drawChestButtonIcon,
  drawOpenedGiftIcon: settlementView.drawOpenedGiftIcon,
  drawWinBoostInside: settlementView.drawWinBoostInside,
  drawWinBoostCard: settlementView.drawWinBoostCard,

  // 弹窗视图渲染 (modalView)
  drawSolidShield: modalView.drawSolidShield,
  drawSolidPaw: modalView.drawSolidPaw,
  drawSolidBulb: modalView.drawSolidBulb,
  drawSolidLightning: modalView.drawSolidLightning,
  drawRewardSubjectBadge: modalView.drawRewardSubjectBadge,
  drawChestRewardModal: modalView.drawChestRewardModal,
  drawStarMilestoneBar: modalView.drawStarMilestoneBar,
  drawChapterStarChest: modalView.drawChapterStarChest,

  // 好友排行与云同步 (rankView)
  syncCloudScore: rankView.syncCloudScore,
  drawRankButton: rankView.drawRankButton,
  drawTrophyIcon: rankView.drawTrophyIcon,
  drawHomeRankButton: rankView.drawHomeRankButton,
  drawRankModal: rankView.drawRankModal
};
