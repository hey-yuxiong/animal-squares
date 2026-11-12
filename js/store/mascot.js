/**
 * Home mascot record (key animal_squares_mascot_v1).
 * (Split out of the former js/main.js; code unchanged.)
 */
var meta = require('../core/meta.js');
var ANIMAL_NAMES = require('../ui/theme.js').ANIMAL_NAMES;
var CLASSIC_ANIMALS = require('../ui/theme.js').CLASSIC_ANIMALS;
var MASCOT_KEY = require('./keys.js').MASCOT_KEY;
var storageGet = require('./storage.js').storageGet;
var storageSet = require('./storage.js').storageSet;

function loadOrCreateMascot() {
  var raw = storageGet(MASCOT_KEY);
  if (raw && typeof raw === 'object') {
    var mapped = meta.remapAnimal(raw.animal) || raw.animal;
    if (ANIMAL_NAMES.indexOf(mapped) >= 0) {
      var kept = {
        animal: mapped,
        avatarUrl: raw.avatarUrl || null,
        nickName: raw.nickName || null,
        seed: raw.seed != null ? raw.seed : Math.floor(Math.random() * 1e9)
      };
      // Persist remap so a retired pet id (cat/dog/…) never comes back
      if (mapped !== raw.animal) storageSet(MASCOT_KEY, kept);
      return kept;
    }
  }
  var seed = Math.floor(Math.random() * 1e9);
  var animal = CLASSIC_ANIMALS[seed % CLASSIC_ANIMALS.length];
  var mascot = { animal: animal, avatarUrl: null, nickName: null, seed: seed };
  storageSet(MASCOT_KEY, mascot);
  return mascot;
}

function saveMascot(mascot) {
  storageSet(MASCOT_KEY, {
    animal: mascot.animal,
    avatarUrl: mascot.avatarUrl || null,
    nickName: mascot.nickName || null,
    seed: mascot.seed
  });
}

module.exports = {
  loadOrCreateMascot: loadOrCreateMascot,
  saveMascot: saveMascot
};
