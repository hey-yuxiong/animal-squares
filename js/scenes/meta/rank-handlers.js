/**
 * 社交排行榜与星级里程碑事件处理 (Social Rank & Mascot Handlers)
 * 职责：
 * 1. 章节星级里程碑宝箱交互 (star_chest_claim)
 * 2. 微信好友排行榜弹窗打开与关闭 (rank_open, rank_close, rank_dismiss, rank_card_block)
 * 3. 朋友信息权限 (scope.WxFriendInteraction) 检测与引导
 * 4. 开放数据域消息通信与拉取重绘轮询 (rankPollTimer)
 * 5. 好友排行榜微信分享邀请 (rank_invite)
 * 6. 首页吉祥物微信头像授权点击响应与防穿透单例更新 (avatar_welcome)
 * 7. 云存档静默同步、开放数据域冷启动预热、转发分享监听与控制台测试调试挂载
 */

var boost = require('../boost.js');
var toastHelper = require('./toast-helper.js');
var logic = require('../../core/index.js');
var fontMod = require('../../platform/font.js');

function collectMyScore(G) {
  var curStars = boost.getTotalStars((G && G.stars) || (G && G.state && G.state.stars));
  var curCleared = (G && G.wallet && G.wallet.cleared) || (G && G.state && G.state.cleared) || 0;
  var todayKey = logic.dailyKey();
  var dailyRec = G && G.dailyRec;
  var entry = dailyRec ? logic.dailyHistoryEntry(dailyRec, todayKey) : null;
  var streak = dailyRec ? logic.dailyStreakFor(dailyRec, todayKey) : 0;
  // 方案 A：单人与双人接力均同步今日速通榜，通过 dailyRelay 字段打标区分
  var hasDaily = !!(entry && entry.ms > 0);
  return {
    stars: curStars,
    cleared: curCleared,
    todayKey: todayKey,
    dailyDay: hasDaily ? todayKey : '',
    dailyMs: hasDaily ? entry.ms : 0,
    dailyHints: hasDaily ? (entry.h || 0) : 0,
    dailyRelay: !!(hasDaily && entry.relay),
    dailyStreak: streak || 0
  };
}

function showGameToast(G, title) {
  return toastHelper.showGameToast(G, title, true);
}

function registerRankHandlers(G) {
  if (!G) return;

  var rankPollTimer = null;

  function stopRankPoll() {
    if (rankPollTimer) {
      clearInterval(rankPollTimer);
      rankPollTimer = null;
    }
  }

  function closeRankModal() {
    stopRankPoll();
    if (G.state) {
      if (typeof G.closeModal === 'function') {
        G.closeModal();
      } else {
        G.state.modal = null;
      }
    }
    if (G && typeof G.render === 'function') {
      try { G.render(); } catch (e) {}
    }
  }

  if (G.MODAL_PREFIX) {
    G.MODAL_PREFIX['rank'] = 'rank_';
  }

  if (G.hitHandlers) {
    // 1. 星级里程碑宝箱领取交互
    G.hitHandlers.star_chest_claim = function () {
      var starsObj = (G.stars) || (G.state && G.state.stars);
      var res = boost.claimStarMilestone(G, starsObj);
      if (res) {
        if (G && typeof G.render === 'function') {
          try { G.render(); } catch (e) {}
        }
      } else {
        var prog = boost.getStarMilestoneProgress(starsObj);
        var msg = prog.isMax ? '已领完所有星级宝箱！' : ('集满 ' + prog.target + ' 颗星即可开启！');
        showGameToast(G, msg);
      }
    };

    // 2. 好友排行榜打开与权限检测引导
    G.hitHandlers.rank_open = function () {
      G._rankTab = G._rankTab || 'daily';
      if (G.state) {
        if (typeof G.openModal === 'function') {
          G.openModal('rank');
        } else {
          G.state.modal = 'rank';
        }
      }

      var score = collectMyScore(G);

      // 实时上报自身最新战绩（含今日速通与连胜）到微信云存档
      try {
        boost.syncCloudScore(score);
      } catch (e) {}

      // 标准化检测并申请微信好友互动权限 (scope.WxFriendInteraction)，兼顾微信最新隐私协议保护规范
      if (typeof wx !== 'undefined') {
        var friendScope = 'scope.WxFriendInteraction';
        var triggerOpenDataRefresh = function () {
          try {
            var od = wx.getOpenDataContext();
            if (od && typeof od.postMessage === 'function') {
              od.postMessage({
                command: 'refresh',
                tab: G._rankTab || 'daily',
                todayKey: score.todayKey,
                myScore: score
              });
            }
          } catch (e) {}
        };

        var doAuthorize = function () {
          if (typeof wx.getSetting === 'function') {
            try {
              wx.getSetting({
                success: function (res) {
                  var setting = res.authSetting || {};
                  if (setting[friendScope] === true) {
                    triggerOpenDataRefresh();
                  } else if (setting[friendScope] === false) {
                    if (typeof wx.showModal === 'function') {
                      wx.showModal({
                        title: '需要朋友信息权限',
                        content: '需要获取微信朋友信息以展示好友排行榜，是否前往设置开启？',
                        confirmText: '去设置',
                        cancelText: '取消',
                        success: function (modalRes) {
                          if (modalRes.confirm && typeof wx.openSetting === 'function') {
                            wx.openSetting({
                              success: function (setRes) {
                                if (setRes.authSetting && setRes.authSetting[friendScope]) {
                                  triggerOpenDataRefresh();
                                  if (G && typeof G.render === 'function') {
                                    try { G.render(); } catch (e) {}
                                  }
                                }
                              }
                            });
                          }
                        }
                      });
                    }
                  } else {
                    if (typeof wx.authorize === 'function') {
                      wx.authorize({
                        scope: friendScope,
                        success: triggerOpenDataRefresh,
                        fail: function (err) {
                          console.warn('[auth] scope.WxFriendInteraction fail:', err);
                        }
                      });
                    }
                  }
                },
                fail: function () {
                  if (typeof wx.authorize === 'function') {
                    wx.authorize({
                      scope: friendScope,
                      success: triggerOpenDataRefresh
                    });
                  }
                }
              });
            } catch (e) {}
          }
        };

        // 优先进行微信隐私保护协议校验，避免 errno 112 (api scope need privacy agreement) 拦截
        if (typeof wx.requirePrivacyAuthorize === 'function') {
          try {
            wx.requirePrivacyAuthorize({
              success: doAuthorize,
              fail: function (privErr) {
                console.warn('[privacy] wx.requirePrivacyAuthorize fail:', privErr);
                doAuthorize();
              }
            });
          } catch (e) {
            doAuthorize();
          }
        } else {
          doAuthorize();
        }
      }

      if (typeof wx !== 'undefined' && typeof wx.getOpenDataContext === 'function') {
        try {
          var openData = wx.getOpenDataContext();
          if (openData && typeof openData.postMessage === 'function') {
            var msgPayload = {
              command: 'show',
              tab: G._rankTab || 'daily',
              todayKey: score.todayKey,
              myScore: score,
              fontFamily: (fontMod && typeof fontMod.getFamily === 'function') ? fontMod.getFamily() : ''
            };
            openData.postMessage(msgPayload);
            setTimeout(function () {
              try {
                openData.postMessage(msgPayload);
              } catch (e) {}
            }, 180);
          }
        } catch (e) {}
      }

      if (G && typeof G.render === 'function') {
        try { G.render(); } catch (e) {}
      }

      // 开放数据域网络拉取异步完成时，定时触发帧重绘（最多 10 轮/2.5 秒）
      stopRankPoll();
      if (typeof setInterval !== 'undefined') {
        var pollCount = 0;
        rankPollTimer = setInterval(function () {
          pollCount++;
          if (!G.state || G.state.modal !== 'rank' || pollCount > 10) {
            stopRankPoll();
            return;
          }
          if (G && typeof G.render === 'function') {
            try { G.render(); } catch (e) {}
          }
        }, 250);
      }
    };

    // 3. 排行榜关闭、双 Tab 切换与跳转今日挑战
    G.hitHandlers.rank_close = closeRankModal;
    G.hitHandlers.rank_dismiss = closeRankModal;
    G.hitHandlers.rank_card_block = function () {};

    function switchRankTab(tab) {
      G._rankTab = tab === 'history' ? 'history' : 'daily';
      var score = collectMyScore(G);
      if (typeof wx !== 'undefined' && typeof wx.getOpenDataContext === 'function') {
        try {
          var openData = wx.getOpenDataContext();
          if (openData && typeof openData.postMessage === 'function') {
            openData.postMessage({
              command: 'tab',
              tab: G._rankTab,
              todayKey: score.todayKey,
              myScore: score,
              fontFamily: (fontMod && typeof fontMod.getFamily === 'function') ? fontMod.getFamily() : ''
            });
          }
        } catch (e) {}
      }
      if (G && typeof G.render === 'function') {
        try { G.render(); } catch (e) {}
      }
    }

    G.hitHandlers.rank_tab_daily = function () { switchRankTab('daily'); };
    G.hitHandlers.rank_tab_history = function () { switchRankTab('history'); };
    G.hitHandlers.rank_go_daily = function () {
      closeRankModal();
      if (G && typeof G.startDaily === 'function') {
        try { G.startDaily(); } catch (e) {}
      }
    };

    // 4. 排行榜好友比拼邀请分享
    G.hitHandlers.rank_invite = function () {
      var score = collectMyScore(G);
      if (typeof wx !== 'undefined' && typeof wx.shareAppMessage === 'function') {
        try {
          var shareTitle;
          var shareQuery;
          if (G._rankTab !== 'history' && score.dailyMs > 0) {
            shareTitle = '⚡ 我今天仅用 ' + logic.formatDurationCn(score.dailyMs) + ' 解开了动物方格每日挑战，快来速通榜一较高下！';
            shareQuery = 'from=daily&d=' + score.todayKey;
          } else if (G._rankTab !== 'history') {
            shareTitle = '⚡ 动物方格每日挑战速通榜开了！快来比比谁用时更短～';
            shareQuery = 'from=daily&d=' + score.todayKey;
          } else {
            shareTitle = score.stars > 0
              ? ('快来和我比拼！我已经在动物方格收集了 ' + score.stars + ' 颗星⭐')
              : '超治愈的动物益智拼图！快来和我一起收集全图鉴小动物 🐾';
            shareQuery = 'from=rank&stars=' + score.stars;
          }

          wx.shareAppMessage({
            title: shareTitle,
            imageUrl: 'images/share/share-default.jpg',
            query: shareQuery
          });
        } catch (e) {}
      } else {
        try {
          showGameToast(G, '快去邀请好友一起挑战速通榜吧！');
        } catch (e) {}
      }
    };

    // 5. 首页吉祥物微信头像授权响应
    var origAvatarWelcome = G.hitHandlers.avatar_welcome;
    G.hitHandlers.avatar_welcome = function () {
      var mascot = G.mascot || (G.renderer && G.renderer.mascot);
      if (mascot && mascot.avatarUrl) {
        showGameToast(G, '微信头像已就位啦～');
        return;
      }

      if (typeof wx === 'undefined') {
        if (origAvatarWelcome) origAvatarWelcome();
        return;
      }

      if (typeof wx.createUserInfoButton !== 'function') {
        showGameToast(G, '当前微信版本不支持头像授权');
        return;
      }

      var r = G.renderer && G.renderer.welcomeAvatarRect;
      if (r && r.w > 0 && r.h > 0) {
        var pad = 16;
        var left = Math.max(0, Math.round(r.x - pad));
        var top = Math.max(0, Math.round(r.y - pad));
        var width = Math.round(r.w + pad * 2);
        var height = Math.round(r.h + pad * 2);

        try {
          var btn = wx.createUserInfoButton({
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
              color: '#ffffff',
              textAlign: 'center',
              fontSize: 14,
              borderRadius: Math.round(width / 2),
              borderWidth: 0
            }
          });
          if (btn) {
            G.userInfoButton = btn;
            if (typeof btn.show === 'function') btn.show();
            btn.onTap(function (res) {
              if (res && res.userInfo) {
                var u = res.userInfo;
                if (G.mascot) {
                  if (u.avatarUrl) G.mascot.avatarUrl = u.avatarUrl;
                  if (u.nickName) G.mascot.nickName = u.nickName;
                  try {
                    var saveMascot = require('../../store/mascot.js').saveMascot;
                    if (saveMascot) saveMascot(G.mascot);
                  } catch (e) {}
                }
                if (G.renderer && typeof G.renderer.setMascot === 'function') {
                  G.renderer.setMascot(G.mascot);
                }
                if (typeof G.render === 'function') {
                  try { G.render(); } catch (e) {}
                }
                showGameToast(G, '微信头像已同步！');
                try { btn.destroy(); } catch (e) {}
                G.userInfoButton = null;
              } else {
                showGameToast(G, '已取消授权，先用可爱脸蛋');
              }
            });
            showGameToast(G, '请再次点击头像以授权微信');
            return;
          }
        } catch (e) {}
      }

      if (origAvatarWelcome) origAvatarWelcome();
    };
  }

  // 6. 启动即静默同步当前存档（含今日速通与连胜）至微信云存储（不触发好友授权）
  try {
    var initScore = collectMyScore(G);
    boost.syncCloudScore(initScore);
  } catch (e) {}

  // 7. 开放数据域采用按需懒加载：仅在用户点击首页「速通榜」时才向开放数据域请求好友列表，
  //    避免冷启动立刻弹出微信「获取好友信息」授权框。

  // 8. 统一微信右上角菜单转发分享与被动转发卡片
  if (typeof wx !== 'undefined' && typeof wx.onShareAppMessage === 'function') {
    try {
      wx.onShareAppMessage(function () {
        var curStars = 0;
        try {
          var starsObj = (G && G.stars) || (G && G.state && G.state.stars);
          curStars = boost.getTotalStars(starsObj);
        } catch (e) {}
        return {
          title: curStars > 0 ? ('快来和我比拼！我已经在动物方块收集了 ' + curStars + ' 颗星⭐') : '超治愈的动物益智拼图！快来和我一起收集全图鉴小动物 🐾',
          imageUrl: 'images/share/share-default.jpg',
          query: 'from=menu&stars=' + curStars
        };
      });
    } catch (e) {}
  }

  // 9. 挂载控制台测试指令
  if (typeof wx !== 'undefined') {
    wx.testOpenChest = function () {
      var res = boost.openLuckyChest(G, G && G.wallet);
      console.log('[chest] 已开启幸运百宝箱:', res.reward.name, res.reward.desc);
      return res;
    };
    wx.testUnlockHat = wx.testOpenChest;
    wx.testBoostProgress = function () {
      if (G && G.hitHandlers && G.hitHandlers.win_boost_progress) {
        G.hitHandlers.win_boost_progress();
      }
    };
    wx.metaBoost = boost;
  }
}

module.exports = {
  registerRankHandlers: registerRankHandlers,
  showGameToast: showGameToast
};
