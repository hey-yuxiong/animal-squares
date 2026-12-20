/**
 * Settings + privacy sheet scene: tap handlers (the views are in settings-view.js).
 */
var audio = require('../platform/audio.js');
var i18n = require('../platform/i18n.js');

module.exports = function install(G) {
  /* ---- taps: settings ---- */
  var on = G.hitHandlers;
  on.play_settings = function () {
    if (G.state && G.state.mode === 'daily' && !G.state.solved && typeof G.pauseDailyClock === 'function') {
      G.pauseDailyClock();
    }
    G.openModal('settings');
  };
  on.settings_close = function () {
    G.closeModal();
    if (G.state && G.state.screen === 'play' && G.state.mode === 'daily' && !G.state.solved && typeof G.resumeDailyClock === 'function') {
      G.resumeDailyClock();
    }
  };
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

  on.settings_lang = function () {
    i18n.toggleLang();
    if (G.render && typeof G.render.showToast === 'function') {
      G.render.showToast(i18n.isEn() ? 'Switched to English' : '已切换为中文', true, 1800);
    }
  };

  /* ---- taps: privacy sheet ---- */
  on.privacy_agree = function () { G.resolvePrivacy(true); };
  on.privacy_disagree = function () { G.resolvePrivacy(false); };
  on.privacy_contract = function () { G.openPrivacyContract(); };
};
