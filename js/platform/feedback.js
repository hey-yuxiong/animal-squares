/**
 * 意见反馈: WeChat's official feedback page (无法打开小程序 / 闪退 / 卡顿 / 黑屏白屏 / 死机 / 界面错位 / …).
 *
 * WeChat only opens that page from a native FeedbackButton the user taps (wx.createFeedbackButton,
 * base library ≥ 2.1.2) — there is no programmatic "open feedback" call. So we draw the 「意见反馈」
 * row on the canvas and lay a transparent native button exactly over it:
 *   - exists only while the settings sheet is fully open (no sheet animation running);
 *   - covers only the row rect (render.feedbackRect), so 关闭 / toggles stay tappable;
 *   - hidden during sheet transitions / fades / ads, destroyed when settings closes or the window resizes.
 * Older clients (no wx.createFeedbackButton, or it returns undefined): the canvas row stays, and its
 * canvas hit shows a toast pointing to the capsule menu (··· → 反馈与投诉).
 * Submissions show up in 微信公众平台 → 管理 → 用户反馈.
 */
var ads = require('./ads.js');

function isSupported() {
  return typeof wx !== 'undefined' && typeof wx.createFeedbackButton === 'function';
}

function rectsClose(a, b) {
  if (!a || !b) return false;
  return Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1
    && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1;
}

module.exports = function install(G) {
  var state = G.state, render = G.render;
  var btn = null, btnRect = null, hidden = false, failed = false;

  function destroyFeedbackBtn() {
    if (btn) {
      try { btn.hide(); } catch (e0) {}
      try { btn.destroy(); } catch (e1) {}
    }
    btn = null;
    btnRect = null;
    hidden = false;
  }

  function wanted() {
    return state.modal === 'settings';
  }

  /** Called every frame after the modal layer is drawn (render.feedbackRect is fresh). */
  function syncFeedbackButton() {
    if (!wanted()) { if (btn) destroyFeedbackBtn(); return; }
    if (!isSupported() || failed) return;
    var rect = render.feedbackRect;
    if (!rect || !(rect.w > 0) || !(rect.h > 0)) return;
    // Hide while the sheet slides (rect is moving) or anything covers the card.
    var busy = !!(state.transition || (ads.isBusy && ads.isBusy()));
    if (btn) {
      if (busy && !hidden) { try { btn.hide(); } catch (e) {} hidden = true; }
      else if (!busy && hidden) { try { btn.show(); } catch (e2) {} hidden = false; }
    }
    if (busy) return;
    if (btn && rectsClose(rect, btnRect)) return;
    if (btn && btn.style) {
      // Layout moved (safe area / font) → move instead of recreate.
      try {
        btn.style.left = Math.round(rect.x);
        btn.style.top = Math.round(rect.y);
        btn.style.width = Math.round(rect.w);
        btn.style.height = Math.round(rect.h);
        btn.style.lineHeight = Math.round(rect.h);
        btnRect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
        return;
      } catch (eMove) {}
    }
    destroyFeedbackBtn();
    try {
      var h = Math.round(rect.h);
      btn = wx.createFeedbackButton({
        type: 'text',
        text: '',
        style: {
          left: Math.max(0, Math.round(rect.x)),
          top: Math.max(0, Math.round(rect.y)),
          width: Math.round(rect.w),
          height: h,
          lineHeight: h,
          backgroundColor: 'rgba(0,0,0,0)', // transparent: the canvas row shows through
          borderColor: 'rgba(0,0,0,0)',
          borderWidth: 0,
          borderRadius: 16,
          color: '#ffffff', // docs: 6-digit hex
          textAlign: 'center',
          fontSize: 14
        }
      });
      if (!btn) { failed = true; return; } // base lib < 2.1.2 returns undefined
      btnRect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
      hidden = false;
      try { btn.show(); } catch (eShow) {}
      if (typeof btn.onTap === 'function') {
        btn.onTap(function () { if (G.log) G.log('feedback tap'); });
      }
    } catch (e3) {
      btn = null;
      failed = true;
      if (G.log) G.log('createFeedbackButton failed', e3 && e3.message);
    }
  }

  // Canvas hit under the native button: only reached when there is no native button.
  G.hitHandlers.settings_feedback = function () {
    if (btn) return;
    if (typeof wx !== 'undefined') {
      if (render && render.showToast) render.showToast('当前微信版本暂不支持，可点右上角 ··· → 反馈与投诉', false, 2600);
    } else {
      if (render && render.showToast) render.showToast('可点击右上角 ··· →「问题回传」或在 TapTap 社区反馈', true, 2600);
    }
  };

  G.syncFeedbackButton = syncFeedbackButton;
  G.destroyFeedbackBtn = destroyFeedbackBtn;
  G.feedbackSupported = isSupported;
  G._feedbackDiag = function () { return { btn: btn, rect: btnRect, hidden: hidden, failed: failed }; };
};
