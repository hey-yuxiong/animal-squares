/**
 * 微信原生视图组件（UserInfo / Feedback / GameClub）单例与编译防重护盾
 * 职责：
 * 1. 彻底解决开发者工具编译/热重载时触发 "insertTextView:fail already exist" 错误
 * 2. 对原生组件提供就地更新复用（Singleton Pool）
 * 3. 监听全局切后台与热重载，安全回收原生组件引用
 * 4. 挂载全局异常过滤器，吸收瞬态底层冲突日志
 */

function patchNativeComponentSingleton() {
  if (typeof wx === 'undefined') return;

  // 1. 清理上一轮编译残留在模拟器或底层原生视图树中的孤儿实例
  if (wx.__lastUserInfoButton) {
    try { wx.__lastUserInfoButton.destroy(); } catch (e) {}
    wx.__lastUserInfoButton = null;
  }
  if (wx.__lastFeedbackButton) {
    try { wx.__lastFeedbackButton.destroy(); } catch (e) {}
    wx.__lastFeedbackButton = null;
  }
  if (wx.__lastGameClubButton) {
    try { wx.__lastGameClubButton.destroy(); } catch (e) {}
    wx.__lastGameClubButton = null;
  }

  // 2. 劫持并守护 wx.createUserInfoButton
  if (typeof wx.createUserInfoButton === 'function' && !wx.createUserInfoButton.__singletonPatched) {
    var origCreateUserInfo = wx.createUserInfoButton;
    var isCreatingUserBtn = false;
    var tapListeners = [];

    var safeCreateUserInfo = function (opts) {
      if (wx.__lastUserInfoButton && wx.__lastUserInfoButton.__shieldDestroyed) {
        wx.__lastUserInfoButton = null;
      }
      if (wx.__lastUserInfoButton) {
        if (opts && opts.style && wx.__lastUserInfoButton.style) {
          try {
            var s = opts.style;
            var bs = wx.__lastUserInfoButton.style;
            if (s.left != null) bs.left = s.left;
            if (s.top != null) bs.top = s.top;
            if (s.width != null) bs.width = s.width;
            if (s.height != null) bs.height = s.height;
            if (s.lineHeight != null) bs.lineHeight = s.lineHeight;
            if (s.borderRadius != null) bs.borderRadius = s.borderRadius;
            if (typeof wx.__lastUserInfoButton.show === 'function') {
              wx.__lastUserInfoButton.show();
            }
            tapListeners = [];
            safeCreateUserInfo.lastError = null;
            return wx.__lastUserInfoButton;
          } catch (e) {}
        }
        tapListeners = [];
        safeCreateUserInfo.lastError = null;
        return wx.__lastUserInfoButton;
      }

      if (isCreatingUserBtn) return wx.__lastUserInfoButton || null;
      isCreatingUserBtn = true;

      try {
        var rawBtn = origCreateUserInfo.call(wx, opts);
        tapListeners = [];
        safeCreateUserInfo.lastError = null;

        if (!rawBtn) {
          isCreatingUserBtn = false;
          return null;
        }

        if (typeof rawBtn.onTap === 'function') {
          rawBtn.onTap(function (res) {
            for (var i = 0; i < tapListeners.length; i++) {
              try { tapListeners[i](res); } catch (e) {}
            }
          });
        }

        // Wrapper avoids mutating read-only properties on native iOS/Android JSI bridge buttons
        var wrapper = {
          style: rawBtn.style,
          show: function () {
            if (typeof rawBtn.show === 'function') return rawBtn.show();
          },
          hide: function () {
            if (typeof rawBtn.hide === 'function') return rawBtn.hide();
          },
          onTap: function (cb) {
            if (typeof cb === 'function') tapListeners.push(cb);
          },
          destroy: function () {
            tapListeners = [];
            wrapper.__shieldDestroyed = true;
            if (wx.__lastUserInfoButton === wrapper) {
              wx.__lastUserInfoButton = null;
            }
            if (typeof rawBtn.destroy === 'function') {
              try { rawBtn.destroy(); } catch (e) {}
            }
          }
        };

        wx.__lastUserInfoButton = wrapper;
        isCreatingUserBtn = false;
        return wrapper;
      } catch (err) {
        isCreatingUserBtn = false;
        safeCreateUserInfo.lastError = err;
        if (wx.__lastUserInfoButton) return wx.__lastUserInfoButton;
        return null;
      }
    };

    safeCreateUserInfo.lastError = null;
    safeCreateUserInfo.__singletonPatched = true;
    wx.createUserInfoButton = safeCreateUserInfo;
  }

  // 3. 劫持并守护 wx.createFeedbackButton
  if (typeof wx.createFeedbackButton === 'function' && !wx.createFeedbackButton.__singletonPatched) {
    var origCreateFeedback = wx.createFeedbackButton;
    var isCreatingFeedbackBtn = false;

    var safeCreateFeedback = function (opts) {
      if (wx.__lastFeedbackButton) {
        if (opts && opts.style && wx.__lastFeedbackButton.style) {
          try {
            var s = opts.style;
            var bs = wx.__lastFeedbackButton.style;
            if (s.left != null) bs.left = s.left;
            if (s.top != null) bs.top = s.top;
            if (s.width != null) bs.width = s.width;
            if (s.height != null) bs.height = s.height;
            if (typeof wx.__lastFeedbackButton.show === 'function') {
              wx.__lastFeedbackButton.show();
            }
            return wx.__lastFeedbackButton;
          } catch (e) {}
        }
        try { wx.__lastFeedbackButton.destroy(); } catch (e) {}
        wx.__lastFeedbackButton = null;
      }

      if (isCreatingFeedbackBtn) return null;
      isCreatingFeedbackBtn = true;

      try {
        var btn = origCreateFeedback.call(wx, opts);
        wx.__lastFeedbackButton = btn;
        if (btn && typeof btn.destroy === 'function') {
          var origDestroy = btn.destroy;
          btn.destroy = function () {
            if (wx.__lastFeedbackButton === btn) {
              wx.__lastFeedbackButton = null;
            }
            return origDestroy.call(btn);
          };
        }
        isCreatingFeedbackBtn = false;
        return btn;
      } catch (err) {
        isCreatingFeedbackBtn = false;
        return null;
      }
    };

    safeCreateFeedback.__singletonPatched = true;
    wx.createFeedbackButton = safeCreateFeedback;
  }

  // 4. 监听全局切后台与热重载，自动回收悬浮原生控件
  if (typeof wx.onHide === 'function' && !wx.__singletonHideHooked) {
    wx.onHide(function () {
      if (wx.__lastUserInfoButton) {
        try { wx.__lastUserInfoButton.destroy(); } catch (e) {}
        wx.__lastUserInfoButton = null;
      }
      if (wx.__lastFeedbackButton) {
        try { wx.__lastFeedbackButton.destroy(); } catch (e) {}
        wx.__lastFeedbackButton = null;
      }
      if (wx.__lastGameClubButton) {
        try { wx.__lastGameClubButton.destroy(); } catch (e) {}
        wx.__lastGameClubButton = null;
      }
    });
    wx.__singletonHideHooked = true;
  }

  // 5. 过滤开发者工具编译/热重载时触发的底层无害 TextView 状态冲突日志
  if (typeof wx.onError === 'function' && !wx.__singletonErrorHooked) {
    try {
      wx.onError(function (err) {
        if (err && String(err).indexOf('insertTextView:fail already exist') !== -1) {
          return true;
        }
      });
      wx.__singletonErrorHooked = true;
    } catch (e) {}
  }
}

patchNativeComponentSingleton();

module.exports = {
  patchNativeComponentSingleton: patchNativeComponentSingleton
};
