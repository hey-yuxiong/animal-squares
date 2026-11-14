/**
 * WeChat avatar / nickname authorization + privacy contract (wx APIs).
 * (Split out of the former js/main.js createGame closure; code unchanged.)
 */
var dbg = require('./debug.js');
var ads = require('./ads.js');
var saveMascot = require('../store/mascot.js').saveMascot;

module.exports = function install(G) {
  var beginTransition = G.beginTransition, closeModal = G.closeModal, mascot = G.mascot,
      mascotView = G.mascotView, render = G.render, state = G.state;

  G.userInfoButton = null;

  /* ---- Avatar / nick (WeChat mini-GAME userInfo) ----
   * Mini-game rules (developers.weixin.qq.com/minigame/dev/guide/open-ability/user-info):
   *   - wx.getUserProfile is a mini-PROGRAM API (no mini-game doc page) → never used.
   *   - wx.authorize({scope:'scope.userInfo'}) never pops a dialog.
   *   - The ONLY first-grant path is a native wx.createUserInfoButton the user taps.
   *   - Since base lib 2.32.3 user-info is a privacy API: needs 用户隐私保护指引 declared
   *     in MP admin + a privacy popup (custom via wx.onNeedPrivacyAuthorization, or the
   *     official 隐私授权弹窗 component). Otherwise onTap returns errno 112 / 1025 / 1026.
   * Flow here:
   *   1) getSetting → scope.userInfo true → wx.getUserInfo silently.
   *   2) Else a transparent UserInfoButton sits exactly over the mascot (CSS px,
   *      same space as canvas touches; NOT multiplied by pixelRatio). Created when
   *      the welcome screen shows, hidden under modals, destroyed when leaving.
   *   3) Canvas taps on the mascot never touch the native button (both receive the
   *      tap; old code destroyed/recreated the button mid-tap → dialog never opened).
   *   4) Failures: details only via dbg.warn (DEBUG builds); players see a friendly toast.
   */
  G.lastAuthBtnRect = null;
  var authBtnHidden = false;
  var privacyResolve = null;
  var authDiag = { created: false, createError: null, lastErr: null };

  function log() {
    dbg.log.apply(null, ['[Animal Squares]'].concat([].slice.call(arguments)));
  }

  var FALLBACK_AVATAR_TOAST = '暂时无法获取头像，先用漂亮脸蛋';

  /** Player-facing, friendly copy only — never echoes errMsg / exception text. */
  function explainErr(msg, errno) {
    msg = String(msg || '');
    if (msg.indexOf('auth deny') >= 0 || msg.indexOf('auth denied') >= 0 || msg.indexOf('cancel') >= 0 || errno === 103) {
      return '已取消授权，先用漂亮脸蛋';
    }
    if (errno === 104 || msg.indexOf('privacy permission is not authorized') >= 0) {
      return '同意隐私保护指引后才能用头像哦';
    }
    return FALLBACK_AVATAR_TOAST;
  }

  function isAnonymous(userInfo) {
    return !!userInfo && userInfo.nickName === '微信用户';
  }

  function applyUserInfo(userInfo, fromTap) {
    if (!userInfo) {
      if (fromTap) render.showToast(FALLBACK_AVATAR_TOAST, true, 2600);
      return;
    }
    if (isAnonymous(userInfo)) {
      // Newer WeChat may hand back the anonymous profile (微信用户 + gray avatar).
      render.showToast('微信只返回了匿名头像，先用漂亮脸蛋', true, 2600);
      return;
    }
    if (!userInfo.avatarUrl) {
      // MP admin disabled userInfo or returned partial/empty payload without an avatar
      if (fromTap) render.showToast(FALLBACK_AVATAR_TOAST, true, 2600);
      return;
    }
    mascot.avatarUrl = userInfo.avatarUrl;
    if (userInfo.nickName) mascot.nickName = userInfo.nickName;
    saveMascot(mascot);
    render.setMascot(mascotView());
    if (fromTap) render.showToast('头像已就位', true);
    destroyUserInfoBtn();
  }

  function tryGetUserInfoSilent(fromTap) {
    if (typeof wx === 'undefined' || !wx.getUserInfo) {
      if (fromTap) render.showToast(FALLBACK_AVATAR_TOAST, true, 2600);
      return;
    }
    try {
      wx.getUserInfo({
        withCredentials: false,
        lang: 'zh_CN',
        success: function (r) { applyUserInfo(r && r.userInfo, !!fromTap); },
        fail: function (e) {
          log('getUserInfo fail', e && e.errMsg, e && e.errno);
          if (fromTap) render.showToast(explainErr(e && e.errMsg, e && e.errno), true, 2600);
        }
      });
    } catch (e) {
      if (fromTap) render.showToast(FALLBACK_AVATAR_TOAST, true, 2600);
    }
  }

  /** Register the custom privacy popup (mini-game, base lib ≥ 2.32.3). */
  function setupPrivacy() {
    if (typeof wx === 'undefined') return;
    if (wx.onNeedPrivacyAuthorization) {
      try {
        wx.onNeedPrivacyAuthorization(function (resolve, eventInfo) {
          log('onNeedPrivacyAuthorization', eventInfo && eventInfo.referrer);
          privacyResolve = resolve;
          state.modal = 'privacy';
          beginTransition({ kind: 'sheet', opening: true, apply: null, duration: 220 });
          try { resolve({ event: 'exposureAuthorization' }); } catch (e) { log('exposure resolve err', e); }
        });
      } catch (e) { log('onNeedPrivacyAuthorization err', e); }
    }
    if (wx.getPrivacySetting) {
      try {
        wx.getPrivacySetting({
          success: function (r) { log('privacySetting', JSON.stringify(r)); },
          fail: function (e) { log('getPrivacySetting fail', e && e.errMsg); }
        });
      } catch (e2) {}
    }
  }

  function resolvePrivacy(agree) {
    var r = privacyResolve;
    privacyResolve = null;
    closeModal();
    if (!r) return;
    try {
      if (agree) r({ event: 'agree' }); // mini-game guide form
      else r({ event: 'disagree' });
    } catch (e) {
      dbg.warn('[Animal Squares] privacy resolve err', e && e.message);
      render.showToast('隐私确认没成功，稍后再试试', false, 2600);
    }
  }

  function openPrivacyContract() {
    if (typeof wx === 'undefined' || !wx.openPrivacyContract) return;
    wx.openPrivacyContract({
      fail: function (e) {
        var m = e && e.errMsg ? e.errMsg : 'fail';
        dbg.warn('[Animal Squares] openPrivacyContract fail', m);
        render.showToast('隐私保护指引暂时打不开，稍后再试', false, 2600);
      }
    });
  }

  /** Enter: restore cache / silent refresh only. Never auto-prompt. */
  function promptUserInfoOnEnter() {
    if (typeof wx === 'undefined') return;
    try {
      if (wx.getSetting) {
        wx.getSetting({
          success: function (res) {
            log('authSetting', JSON.stringify(res.authSetting || {}));
            if (res.authSetting && res.authSetting['scope.userInfo']) tryGetUserInfoSilent();
          },
          fail: function (e) { log('getSetting fail', e && e.errMsg); }
        });
      }
    } catch (e) {}
  }

  /** Canvas tap on the mascot or auth pill. Native button (when live) does the real work in WeChat; on TapTap/Web, opens collection. */
  function requestAvatarAuthorize() {
    if (typeof wx === 'undefined') {
      if (typeof G.showCollection === 'function') {
        G.showCollection('welcome');
      }
      return;
    }
    if (mascot.avatarUrl) return;
    if (G.userInfoButton && G.userInfoButton.__shieldDestroyed) destroyUserInfoBtn();
    if (!wx.createUserInfoButton) {
      render.showToast('当前微信版本不支持头像授权', true, 2600);
      return;
    }
    if (!G.userInfoButton) syncMascotAuthButton(true);
    if (!G.userInfoButton || authDiag.createError) {
      render.showToast(FALLBACK_AVATAR_TOAST, true, 2600);
    }
  }

  function rectsClose(a, b) {
    if (!a || !b) return false;
    return Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1
      && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1;
  }

  /** Transparent UserInfoButton covering welcome mascot +「点击头像授权」pill (CSS px). */
  function syncMascotAuthButton(forceRecreate) {
    if (G.userInfoButton && G.userInfoButton.__shieldDestroyed) {
      destroyUserInfoBtn();
    }
    if (mascot.avatarUrl || state.screen !== 'welcome') {
      destroyUserInfoBtn();
      return;
    }
    if (typeof wx === 'undefined' || !wx.createUserInfoButton) return;
    var rect = render.welcomeAvatarRect;
    if (!rect || !(rect.w > 0) || !(rect.h > 0)) return;

    // Hide (not destroy) under a modal / fade so it can't steal taps; keep the
    // instance alive while a privacy popup is pending for its tap.
    var shouldHide = !!((state.modal && state.modal !== 'privacy') || (state.transition && state.transition.kind === 'fade') || ads.isBusy());
    if (G.userInfoButton) {
      if (shouldHide && !authBtnHidden) {
        try { G.userInfoButton.hide(); } catch (e) {}
        authBtnHidden = true;
      } else if (!shouldHide && authBtnHidden) {
        try { G.userInfoButton.show(); } catch (e) {}
        authBtnHidden = false;
      }
    }
    if (G.userInfoButton && !forceRecreate && rectsClose(rect, G.lastAuthBtnRect)) return;
    if (!G.userInfoButton && !forceRecreate && authDiag.createError) return;
    if (shouldHide) return; // create once things settle
    // Layout moved (e.g. resize/font load) → move the existing button instead of recreating.
    if (G.userInfoButton && !forceRecreate && G.userInfoButton.style) {
      try {
        G.userInfoButton.style.left = Math.round(rect.x);
        G.userInfoButton.style.top = Math.round(rect.y);
        G.userInfoButton.style.width = Math.round(rect.w);
        G.userInfoButton.style.height = Math.round(rect.h);
        G.lastAuthBtnRect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
        return;
      } catch (e0) {}
    }
    destroyUserInfoBtn();
    var left = Math.max(0, Math.round(rect.x));
    var top = Math.max(0, Math.round(rect.y));
    var width = Math.round(rect.w);
    var height = Math.round(rect.h);
    try {
      G.userInfoButton = wx.createUserInfoButton({
        type: 'text',
        text: '',
        withCredentials: false,
        lang: 'zh_CN',
        style: {
          left: left,
          top: top,
          width: width,
          height: height,
          lineHeight: height,
          backgroundColor: 'rgba(0,0,0,0)',
          color: '#ffffff', // docs: 6-digit hex only
          textAlign: 'center',
          fontSize: 12,
          borderRadius: Math.min(20, Math.round(Math.min(width, height) / 2)),
          borderWidth: 0
        }
      });
      if (!G.userInfoButton) {
        var shieldErr = wx.createUserInfoButton && wx.createUserInfoButton.lastError;
        authDiag.created = false;
        authDiag.createError = shieldErr ? String(shieldErr.message || shieldErr) : 'createUserInfoButton unavailable';
        dbg.warn('[Animal Squares][auth] createUserInfoButton returned null:', authDiag.createError);
        return;
      }
      authDiag.created = true;
      authDiag.createError = null;
      authBtnHidden = false;
      G.lastAuthBtnRect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
      log('UserInfoButton created', left, top, width, height, 'window', render.W, render.H);
      try { G.userInfoButton.show(); } catch (eShow) {}
      G.userInfoButton.onTap(function (res) {
        var msg = res && res.errMsg ? String(res.errMsg) : '';
        var errno = res && res.errno;
        log('onTap', msg, errno);
        if (res && res.userInfo && msg.indexOf('fail') < 0 && !(typeof errno === 'number' && errno !== 0)) {
          applyUserInfo(res.userInfo, true);
          return;
        }
        if (msg.indexOf('fail') >= 0 || (typeof errno === 'number' && errno !== 0)) {
          dbg.warn('[Animal Squares][auth] UserInfoButton fail:', msg, errno);
          render.showToast(explainErr(msg, errno), true, 2600);
        } else if (msg.indexOf(':ok') >= 0) {
          tryGetUserInfoSilent(true);
        } else {
          render.showToast(FALLBACK_AVATAR_TOAST, true, 2600);
        }
        // Button stays in place for another try — no destroy/recreate.
      });
    } catch (e2) {
      G.userInfoButton = null;
      authDiag.created = false;
      authDiag.createError = (e2 && e2.message) ? e2.message : String(e2);
      dbg.warn('[Animal Squares][auth] createUserInfoButton threw', e2 && e2.message);
    }
  }

  function destroyUserInfoBtn() {
    G.lastAuthBtnRect = null;
    authBtnHidden = false;
    if (!G.userInfoButton) return;
    try { G.userInfoButton.destroy(); } catch (e) {}
    G.userInfoButton = null;
  }

  G.destroyUserInfoBtn = destroyUserInfoBtn;
  G.log = log;
  G.openPrivacyContract = openPrivacyContract;
  G.promptUserInfoOnEnter = promptUserInfoOnEnter;
  G.requestAvatarAuthorize = requestAvatarAuthorize;
  G.resolvePrivacy = resolvePrivacy;
  G.setupPrivacy = setupPrivacy;
  G.syncMascotAuthButton = syncMascotAuthButton;
};
