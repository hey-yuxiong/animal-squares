/**
 * Settings + privacy sheet scene: tap handlers (the views are in settings-view.js).
 */
var audio = require('../platform/audio.js');

module.exports = function install(G) {
  /* ---- taps: settings ---- */
  var on = G.hitHandlers;
  on.settings_close = function () { G.closeModal(); };
  on.settings_bgm = function (hz) {
    var cur = (hz && hz.meta && hz.meta.on != null) ? hz.meta.on : audio.getSettings().bgm;
    audio.setSetting('bgm', !cur);
  };
  on.settings_sfx = function (hz) {
    var cur = (hz && hz.meta && hz.meta.on != null) ? hz.meta.on : audio.getSettings().sfx;
    audio.setSetting('sfx', !cur);
  };
  on.settings_vibrate = function (hz) {
    var cur = (hz && hz.meta && hz.meta.on != null) ? hz.meta.on : audio.getSettings().vibrate;
    var nextV = !cur;
    audio.setSetting('vibrate', nextV);
    if (nextV) audio.vibrateMedium();
  };

  /* ---- taps: privacy sheet ---- */
  on.privacy_agree = function () { G.resolvePrivacy(true); };
  on.privacy_disagree = function () { G.resolvePrivacy(false); };
  on.privacy_contract = function () { G.openPrivacyContract(); };
};
