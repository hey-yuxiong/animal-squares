/**
 * Data layer facade: storage keys, storage helpers, hint wallet, stars, mascot.
 * Every storage key is unchanged, so existing saves keep working.
 * (The per-session profile objects are created by js/store/profile.js.)
 */
var keys = require('./keys.js');
var storage = require('./storage.js');
var wallet = require('./wallet.js');
var stars = require('./stars.js');
var mascot = require('./mascot.js');

module.exports = {
  keys: keys,
  storageGet: storage.storageGet,
  storageSet: storage.storageSet,
  storageRemove: storage.storageRemove,
  WALLET_KEY: wallet.LS_KEY,
  loadWallet: wallet.loadWallet,
  saveWallet: wallet.saveWallet,
  refreshWalletDay: wallet.refreshWalletDay,
  STARS_KEY: stars.STARS_KEY,
  loadStars: stars.loadStars,
  saveStars: stars.saveStars,
  loadOrCreateMascot: mascot.loadOrCreateMascot,
  saveMascot: mascot.saveMascot
};
