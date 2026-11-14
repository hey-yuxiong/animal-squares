/**
 * 评价与推荐 (WeChat Mini Game Recommendation Component):
 * 使用微信官方 PageManager 组件，提供真实评分与好友圈层推荐能力。
 * 官方文档规范: https://developers.weixin.qq.com/minigame/dev/guide/open-ability/game-evaluate.html
 */

var RECOMMEND_OPENLINK = 'TWFRCqV5WeM2AkMXhKwJ03MhfPOieJfAsvXKUbWvQFQtLyyA5etMPabBehga950uzfZcH3Vi3QeEh41xRGEVFw';
var STORAGE_KEY_PROMPTED = 'animal_squares_recommend_prompted_v1';
var STORAGE_KEY_RECOMMENDED = 'animal_squares_is_recommended';

var pageManager = null;
var isInitialized = false;

function isDevtools() {
  try {
    if (typeof wx !== 'undefined') {
      var info = null;
      if (typeof wx.getSystemInfoSync === 'function') {
        info = wx.getSystemInfoSync();
      } else if (typeof wx.getWindowInfo === 'function') {
        info = wx.getWindowInfo();
      }
      if (info && info.platform === 'devtools') return true;
    }
  } catch (e) {}
  return false;
}

function isSupported() {
  // 微信开发者工具（devtools 模拟器）未内置该原生组件的网络解析环境，
  // 调用 createPageManager 会在内部触发 JSON.parse 异常。因此仅在真机环境（iOS/Android）启用。
  if (isDevtools()) return false;
  return typeof wx !== 'undefined' && typeof wx.createPageManager === 'function';
}

function getStorage(key) {
  try {
    if (typeof wx !== 'undefined' && typeof wx.getStorageSync === 'function') {
      return wx.getStorageSync(key);
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch (e) {}
  return null;
}

function setStorage(key, val) {
  try {
    if (typeof wx !== 'undefined' && typeof wx.setStorageSync === 'function') {
      wx.setStorageSync(key, val);
      return;
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, String(val));
    }
  } catch (e) {}
}

function init() {
  if (isInitialized) return pageManager;
  if (!isSupported()) return null;

  try {
    pageManager = wx.createPageManager();
    // 预加载推荐组件资源
    pageManager.load({
      openlink: RECOMMEND_OPENLINK
    });

    pageManager.on('show', function () {
      console.log('[evaluate] 微信小游戏推荐组件已展示');
    });

    pageManager.on('destroy', function (res) {
      var isRec = res && res.isRecommended;
      console.log('[evaluate] 推荐组件已关闭，用户推荐状态：', isRec);
      if (isRec) {
        setStorage(STORAGE_KEY_RECOMMENDED, true);
      }
    });

    pageManager.on('error', function (err) {
      console.warn('[evaluate] 推荐组件出现错误：', err);
    });

    isInitialized = true;
  } catch (e) {
    console.warn('[evaluate] 初始化 PageManager 失败：', e);
    pageManager = null;
  }

  return pageManager;
}

/**
 * 打开推荐组件弹窗
 * @param {Object} [opts]
 * @param {boolean} [opts.force] - 是否强制展示
 * @param {string} [opts.source] - 触发来源 ('milestone' | 'manual')
 */
function showRecommend(opts) {
  opts = opts || {};
  if (!isSupported()) {
    if (opts.source === 'manual') {
      try {
        if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') {
          wx.showToast({ title: '点右上角···推荐给好友', icon: 'none', duration: 3500 });
        }
      } catch (e) {}
    }
    return false;
  }

  try {
    if (!pageManager) init();
    if (!pageManager) return false;

    pageManager.show({
      openlink: RECOMMEND_OPENLINK
    });
    return true;
  } catch (err) {
    console.warn('[evaluate] 展示推荐组件异常：', err);
    return false;
  }
}

/**
 * 里程碑高光时刻触发推荐（如第 10 关大通关庆祝后）
 * 严格频控保护：全生命周期对同一玩家只主动触发 1 次，杜绝任何打扰
 * @param {number} clearedCount 当前已通关的关卡数
 */
function maybePromptMilestone(clearedCount) {
  if (!isSupported()) return false;
  if (clearedCount == null || clearedCount < 10) return false;

  var prompted = getStorage(STORAGE_KEY_PROMPTED);
  if (prompted) return false;

  setStorage(STORAGE_KEY_PROMPTED, true);

  setTimeout(function () {
    showRecommend({ source: 'milestone' });
  }, 400);

  return true;
}

/**
 * 玩家主动点击入口触发
 */
function openManualRecommend() {
  if (isDevtools()) {
    try {
      if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') {
        wx.showToast({ title: '开发者工具不支持推荐组件，请在真机预览', icon: 'none', duration: 3500 });
      }
    } catch (e) {}
    return false;
  }
  return showRecommend({ source: 'manual', force: true });
}

function install(G) {
  // 仅在非 devtools 且支持的真机环境下按需初始化，避免在开发者工具模拟器中启动即报错
  if (isSupported()) {
    init();
  }

  if (G) {
    G.evaluate = {
      isSupported: isSupported,
      init: init,
      showRecommend: showRecommend,
      maybePromptMilestone: maybePromptMilestone,
      openManualRecommend: openManualRecommend,
      getStorage: getStorage,
      setStorage: setStorage,
      RECOMMEND_OPENLINK: RECOMMEND_OPENLINK
    };

    if (G.hitHandlers) {
      G.hitHandlers.settings_recommend = function () {
        openManualRecommend();
      };

      // 劫持 finale_continue：在第 10 关里程碑大庆祝完成点击「继续」时温和调起推荐组件
      var prevFinale = G.hitHandlers.finale_continue;
      if (typeof prevFinale === 'function') {
        G.hitHandlers.finale_continue = function () {
          prevFinale();
          try {
            var cleared = G.wallet ? G.wallet.cleared : 0;
            maybePromptMilestone(cleared);
          } catch (e) {}
        };
      }
    }

    // 挂载控制台测试方法，方便在微信开发者工具或真机中随时调试查看
    if (typeof wx !== 'undefined') {
      wx.triggerRecommend = function () {
        console.log('[evaluate] 手动触发推荐组件测试');
        return openManualRecommend();
      };
      wx.testRecommendMilestone = function () {
        console.log('[evaluate] 模拟通关第 10 关里程碑触发推荐测试');
        // 清除频控标记以供反复测试
        setStorage(STORAGE_KEY_PROMPTED, null);
        return maybePromptMilestone(10);
      };
      wx.evaluate = G.evaluate;
    }
  }
}

module.exports = install;
module.exports.install = install;
module.exports.isSupported = isSupported;
module.exports.init = init;
module.exports.showRecommend = showRecommend;
module.exports.maybePromptMilestone = maybePromptMilestone;
module.exports.openManualRecommend = openManualRecommend;
module.exports.RECOMMEND_OPENLINK = RECOMMEND_OPENLINK;
module.exports.STORAGE_KEY_PROMPTED = STORAGE_KEY_PROMPTED;
module.exports.STORAGE_KEY_RECOMMENDED = STORAGE_KEY_RECOMMENDED;
