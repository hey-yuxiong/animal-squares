/**
 * 微信小游戏开放数据域脚本 (Open Data Context)
 * 支持双 Tab 好友排行榜：
 *   - daily: 今日每日挑战速通榜（按用时 ms 升序，0 提示带 💎 徽章）
 *   - history: 连胜 & 历史星数榜（按连胜天数 -> 总星数 -> 通关数降序）
 *
 * 严格遵循纯 ES5 与零 require 约束：
 *   - 使用 Object.prototype.toString 检测对象（防止 miniprogram-ci Babel 注入 ../@babel/runtime/helpers/typeof 导致开放域崩溃）
 *   - 不修改只读的 sharedCanvas.width / height（由主域在绘制前设置）
 *   - 列表为空时调用 selfOpenId 兜底渲染当前玩家真实头像
 */

var sharedCanvas = (typeof wx !== 'undefined' && wx.getSharedCanvas) ? wx.getSharedCanvas() : null;
var ctx = sharedCanvas ? sharedCanvas.getContext('2d') : null;

var rawFriends = [];
var displayList = [];
var isLoading = false;
var activeTab = 'daily'; // 'daily' | 'history'
var todayKey = '';
var myScore = null;
var selfProfile = null;
var selfProfileFetched = false;
var avatarCache = {};
var currentScrollY = 0;
var maxScrollY = 0;
var renderDpr = 2;
var fontFamily = '荆南麦圆体';

function loadGameFont() {
  if (typeof wx !== 'undefined' && wx.loadFont) {
    try {
      var loaded = wx.loadFont('fonts/KNMaiyuan-UI.ttf');
      if (loaded) fontFamily = loaded;
    } catch (e) {}
  }
}
loadGameFont();

function odFont(sizePx, weight) {
  var w = weight || '700';
  return w + ' ' + Math.round(sizePx) + 'px "' + fontFamily + '", "PingFang SC", sans-serif';
}

function detectDpr() {
  var d = renderDpr || 2;
  try {
    if (typeof wx !== 'undefined') {
      if (typeof wx.getWindowInfo === 'function') {
        var wi = wx.getWindowInfo();
        if (wi && wi.pixelRatio) d = wi.pixelRatio;
      } else if (typeof wx.getSystemInfoSync === 'function') {
        var si = wx.getSystemInfoSync();
        if (si && si.pixelRatio) d = si.pixelRatio;
      }
    }
  } catch (e) {}
  renderDpr = Math.min(3, Math.max(1, d || 2));
  return renderDpr;
}
detectDpr();

function isPlainObject(v) {
  return Object.prototype.toString.call(v) === '[object Object]';
}

function formatMs(ms) {
  var totalSec = Math.max(0, Math.floor((ms || 0) / 1000));
  var m = Math.floor(totalSec / 60);
  var s = totalSec % 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

function getBeijingTodayKey() {
  var d = new Date(Date.now() + 8 * 3600 * 1000);
  var y = d.getUTCFullYear();
  var m = d.getUTCMonth() + 1;
  var day = d.getUTCDate();
  return String(y) + (m < 10 ? '0' : '') + m + (day < 10 ? '0' : '') + day;
}

function ensureTodayKey() {
  if (todayKey && /^\d{8}$/.test(todayKey)) return todayKey;
  todayKey = getBeijingTodayKey();
  return todayKey;
}

function fetchSelfProfile() {
  if (selfProfileFetched) return;
  if (typeof wx === 'undefined' || !wx.getUserInfo) return;
  selfProfileFetched = true;
  try {
    wx.getUserInfo({
      openIdList: ['selfOpenId'],
      lang: 'zh_CN',
      success: function (res) {
        var list = res && res.data;
        if (list && list.length > 0 && list[0]) {
          var u = list[0];
          selfProfile = {
            avatarUrl: u.avatarUrl || '',
            nickname: u.nickname || u.nickName || '我'
          };
          rebuildDisplayList();
          render();
        }
      },
      fail: function () {}
    });
  } catch (e) {}
}

function parseFriendItem(item) {
  var stars = 0;
  var cleared = 0;
  var dailyDay = '';
  var dailyMs = 0;
  var dailyHints = 0;
  var dailyStreak = 0;
  var dailyRelay = false;

  var kvs = item && item.KVDataList;
  if (kvs && kvs.length) {
    for (var i = 0; i < kvs.length; i++) {
      var kv = kvs[i];
      if (!kv || !kv.key) continue;
      var key = kv.key;
      var val = kv.value;
      if (key === 'daily_best') {
        if (val && typeof val === 'string' && val.indexOf('{') !== -1) {
          try {
            var obj = JSON.parse(val);
            if (isPlainObject(obj)) {
              if (obj.day) dailyDay = String(obj.day);
              if (obj.ms != null) dailyMs = parseInt(obj.ms, 10) || 0;
              if (obj.hints != null) dailyHints = parseInt(obj.hints, 10) || 0;
              if (obj.streak != null) dailyStreak = Math.max(dailyStreak, parseInt(obj.streak, 10) || 0);
              if (obj.relay) dailyRelay = true;
            }
          } catch (e1) {}
        }
      } else if (key === 'daily_streak') {
        dailyStreak = Math.max(dailyStreak, parseInt(val, 10) || 0);
      } else if (key === 'stars') {
        if (val && typeof val === 'string' && val.indexOf('{') !== -1) {
          try {
            var ps = JSON.parse(val);
            if (isPlainObject(ps)) {
              if (ps.stars != null) val = ps.stars;
              else if (ps.score != null) val = ps.score;
            }
          } catch (e2) {}
        }
        stars = parseInt(val, 10) || 0;
      } else if (key === 'cleared') {
        cleared = parseInt(val, 10) || 0;
      }
    }
  }

  return {
    avatarUrl: (item && item.avatarUrl) || '',
    nickname: (item && (item.nickname || item.nickName)) || '微信玩家',
    openid: (item && item.openid) || '',
    stars: stars,
    cleared: cleared,
    dailyDay: dailyDay,
    dailyMs: dailyMs,
    dailyHints: dailyHints,
    dailyRelay: dailyRelay,
    dailyStreak: dailyStreak
  };
}

function buildSelfFallback() {
  if (!myScore) return null;
  var name = (selfProfile && selfProfile.nickname) ? selfProfile.nickname : '我';
  var avatar = (selfProfile && selfProfile.avatarUrl) ? selfProfile.avatarUrl : '';
  return {
    avatarUrl: avatar,
    nickname: name,
    openid: 'self',
    stars: parseInt(myScore.stars, 10) || 0,
    cleared: parseInt(myScore.cleared, 10) || 0,
    dailyDay: myScore.dailyDay ? String(myScore.dailyDay) : '',
    dailyMs: parseInt(myScore.dailyMs, 10) || 0,
    dailyHints: parseInt(myScore.dailyHints, 10) || 0,
    dailyRelay: !!myScore.dailyRelay,
    dailyStreak: parseInt(myScore.dailyStreak, 10) || 0
  };
}

function rebuildDisplayList() {
  var tk = ensureTodayKey();
  var list = [];
  var i;

  if (activeTab === 'daily') {
    for (i = 0; i < rawFriends.length; i++) {
      var f = rawFriends[i];
      if (f && f.dailyDay === tk && f.dailyMs > 0) {
        list.push(f);
      }
    }
    if (list.length === 0) {
      var selfDaily = buildSelfFallback();
      if (selfDaily && selfDaily.dailyDay === tk && selfDaily.dailyMs > 0) {
        list.push(selfDaily);
        fetchSelfProfile();
      }
    }
    list.sort(function (a, b) {
      if (a.dailyMs !== b.dailyMs) return a.dailyMs - b.dailyMs;
      if (a.dailyHints !== b.dailyHints) return a.dailyHints - b.dailyHints;
      return b.dailyStreak - a.dailyStreak;
    });
  } else {
    for (i = 0; i < rawFriends.length; i++) {
      var h = rawFriends[i];
      if (h && (h.dailyStreak > 0 || h.stars > 0 || h.cleared > 0)) {
        list.push(h);
      }
    }
    if (list.length === 0) {
      var selfHist = buildSelfFallback();
      if (selfHist && (selfHist.dailyStreak > 0 || selfHist.stars > 0 || selfHist.cleared > 0)) {
        list.push(selfHist);
        fetchSelfProfile();
      }
    }
    list.sort(function (a, b) {
      if (b.dailyStreak !== a.dailyStreak) return b.dailyStreak - a.dailyStreak;
      if (b.stars !== a.stars) return b.stars - a.stars;
      return b.cleared - a.cleared;
    });
  }

  displayList = list;
}

function fetchFriendData() {
  if (typeof wx === 'undefined' || !wx.getFriendCloudStorage) return;

  isLoading = true;
  render();

  wx.getFriendCloudStorage({
    keyList: ['daily_best', 'daily_streak', 'stars', 'cleared'],
    success: function (res) {
      isLoading = false;
      var list = (res && res.data) || [];
      rawFriends = [];
      for (var i = 0; i < list.length; i++) {
        rawFriends.push(parseFriendItem(list[i]));
      }
      rebuildDisplayList();
      render();
    },
    fail: function () {
      isLoading = false;
      rebuildDisplayList();
      render();
    }
  });
}

function drawRoundedRect(c, x, y, w, h, r) {
  var rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function render() {
  if (!ctx || !sharedCanvas) return;

  var physW = sharedCanvas.width;
  var physH = sharedCanvas.height;
  if (!physW || !physH) return;

  var dpr = renderDpr || 2;
  var width = physW / dpr;
  var height = physH / dpr;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, physW, physH);

  var itemHeight = 62;
  var startY = 8;
  var totalContentHeight = displayList.length * itemHeight;
  maxScrollY = Math.max(0, totalContentHeight + startY + 8 - height);
  if (currentScrollY > maxScrollY) currentScrollY = maxScrollY;

  // 列表为空时保持透明，由主域呈现统一的高品质空态引导
  if (displayList.length === 0) {
    return;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 有好友数据时铺满不透明浅底色，彻底遮住主域底层的空态占位文案
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();

  for (var index = 0; index < displayList.length; index++) {
    var item = displayList[index];
    var y = startY + index * itemHeight - currentScrollY;
    if (y + itemHeight < 0 || y > height) continue;

    var rowH = itemHeight - 8;
    var rowMidY = y + rowH / 2;

    // 卡片底色（前三名带淡淡暖金高光）
    ctx.fillStyle = index === 0
      ? 'rgba(255, 248, 225, 0.96)'
      : (index % 2 === 0 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(255, 250, 242, 0.88)');
    drawRoundedRect(ctx, 10, y, width - 20, rowH, 12);
    ctx.fill();
    ctx.strokeStyle = index === 0 ? 'rgba(255, 179, 0, 0.55)' : 'rgba(230, 210, 190, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 排名标号
    var rankNum = index + 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (rankNum === 1) {
      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = '#FF9800';
      ctx.fillText('🥇', 32, rowMidY);
    } else if (rankNum === 2) {
      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = '#9E9E9E';
      ctx.fillText('🥈', 32, rowMidY);
    } else if (rankNum === 3) {
      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = '#B87333';
      ctx.fillText('🥉', 32, rowMidY);
    } else {
      ctx.font = odFont(16, '700');
      ctx.fillStyle = '#795548';
      ctx.fillText(String(rankNum), 32, rowMidY);
    }

    // 头像
    var avatarSize = 38;
    var avatarX = 54;
    var avatarY = y + (rowH - avatarSize) / 2;

    if (item.avatarUrl) {
      var cached = avatarCache[item.avatarUrl];
      if (cached && cached.loaded) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
        ctx.clip();
        try {
          ctx.drawImage(cached.img, avatarX, avatarY, avatarSize, avatarSize);
        } catch (eImg) {}
        ctx.restore();
      } else {
        ctx.fillStyle = '#FFE0B2';
        ctx.beginPath();
        ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
        ctx.fill();
        if (!cached && typeof wx !== 'undefined' && wx.createImage) {
          var img = wx.createImage();
          avatarCache[item.avatarUrl] = { img: img, loaded: false, failed: false };
          (function (url) {
            img.onload = function () {
              if (avatarCache[url]) avatarCache[url].loaded = true;
              render();
            };
            img.onerror = function () {
              if (avatarCache[url]) avatarCache[url].failed = true;
            };
          })(item.avatarUrl);
          img.src = item.avatarUrl;
        }
      }
    } else {
      ctx.fillStyle = '#FFE0B2';
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🐾', avatarX + avatarSize / 2, avatarY + avatarSize / 2 + 1);
    }

    // 昵称
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = odFont(15, '700');
    ctx.fillStyle = '#3E2723';
    var name = item.nickname || '微信玩家';
    if (name.length > 7) name = name.substring(0, 6) + '...';
    ctx.fillText(name, 102, y + 18);

    // 副标题 & 右侧核心成绩
    if (activeTab === 'daily') {
      ctx.font = odFont(12, '700');
      if (item.dailyRelay) {
        ctx.fillStyle = '#E65100';
        ctx.fillText('🤝 双人接力', 102, y + 38);
      } else {
        ctx.fillStyle = item.dailyHints === 0 ? '#00897B' : '#8D6E63';
        var subText = item.dailyHints === 0 ? '💎 零提示纯净通关' : ('使用提示 ' + item.dailyHints + ' 次');
        ctx.fillText(subText, 102, y + 38);
      }

      ctx.textAlign = 'right';
      ctx.font = odFont(20, '700');
      ctx.fillStyle = index === 0 ? '#E65100' : '#F57F17';
      ctx.fillText(formatMs(item.dailyMs), width - 22, rowMidY);
    } else {
      ctx.font = odFont(12, '700');
      ctx.fillStyle = '#8D6E63';
      ctx.fillText('第 ' + item.cleared + ' 关 · ★ ' + item.stars + ' 星', 102, y + 38);

      ctx.textAlign = 'right';
      ctx.font = odFont(17, '700');
      ctx.fillStyle = item.dailyStreak > 0 ? '#E65100' : '#F57F17';
      var rightText = item.dailyStreak > 0 ? ('🔥 ' + item.dailyStreak + ' 天') : ('★ ' + item.stars);
      ctx.fillText(rightText, width - 22, rowMidY);
    }
  }

  ctx.restore();
}

if (typeof wx !== 'undefined' && wx.onMessage) {
  wx.onMessage(function (data) {
    if (!data) return;
    if (data.todayKey) todayKey = String(data.todayKey);
    if (data.fontFamily && typeof data.fontFamily === 'string') {
      fontFamily = data.fontFamily;
    }
    if (data.dpr && data.dpr >= 1 && data.dpr <= 4) {
      renderDpr = data.dpr;
    }
    if (data.tab === 'daily' || data.tab === 'history') {
      activeTab = data.tab;
    }
    if (data.myScore) {
      myScore = data.myScore;
    }
    if (data.command === 'dpr') {
      render();
    } else if (data.command === 'show' || data.command === 'refresh') {
      currentScrollY = 0;
      fetchFriendData();
    } else if (data.command === 'tab') {
      currentScrollY = 0;
      rebuildDisplayList();
      render();
    } else if (data.command === 'preload') {
      fetchFriendData();
    } else if (data.command === 'scroll') {
      currentScrollY = Math.max(0, Math.min(maxScrollY, currentScrollY + (data.deltaY || 0)));
      render();
    }
  });
}
