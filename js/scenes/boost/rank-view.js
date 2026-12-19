/**
 * Boost 微信好友排行榜与云同步视图 (Friend Rank & Cloud Sync View)
 * 职责：
 * 1. 微信云存储分数上报 (syncCloudScore)
 * 2. 选关界面与首页「🏆 好友排行」胶囊入口 (drawRankButton, drawHomeRankButton)
 * 3. 纯 Canvas 矢量黄金奖杯图标 (drawTrophyIcon)
 * 4. 微信好友排行榜弹窗完整绘制 (drawRankModal, 包含 SharedCanvas 视口叠加与 3D 操作按钮)
 */

var theme = require('../../ui/theme.js');
var host = require('../../platform/host.js');
var fontSpec = theme.fontSpec;
var paintSoftGlow = theme.paintSoftGlow;

var core = require('./core.js');
var getTotalStars = core.getTotalStars;

var settlementView = require('./settlement-view.js');
var fillRoundRect = settlementView.fillRoundRect;

function roundRectPath(ctx, x, y, w, h, r) {
  var rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function getDeviceDpr() {
  var dpr = 2;
  try {
    if (typeof wx !== 'undefined') {
      if (typeof wx.getWindowInfo === 'function') {
        var wi = wx.getWindowInfo();
        if (wi && wi.pixelRatio) dpr = wi.pixelRatio;
      } else if (typeof wx.getSystemInfoSync === 'function') {
        var si = wx.getSystemInfoSync();
        if (si && si.pixelRatio) dpr = si.pixelRatio;
      }
    } else if (typeof window !== 'undefined' && window.devicePixelRatio) {
      dpr = window.devicePixelRatio;
    }
  } catch (e) {}
  return Math.min(3, Math.max(1, dpr || 2));
}

function formatDurationShort(ms) {
  var totalSec = Math.max(0, Math.floor((ms || 0) / 1000));
  var m = Math.floor(totalSec / 60);
  var s = totalSec % 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

/**
 * 微信云存储成绩上报 (Cloud Storage Sync)
 * 支持同时上报 stars / cleared / daily_best (今日首通用时) / daily_streak (连续天数)
 */
function syncCloudScore(arg1, arg2) {
  var totalStars = 0;
  var clearedCount = 0;
  var dailyDay = '';
  var dailyMs = 0;
  var dailyHints = 0;
  var dailyStreak = 0;
  var dailyRelay = false;

  if (arg1 && typeof arg1 === 'object' && (arg1.stars !== undefined || arg1.cleared !== undefined || arg1.dailyMs !== undefined || arg1.dailyStreak !== undefined)) {
    totalStars = typeof arg1.stars === 'number' ? arg1.stars : getTotalStars(arg1.stars);
    clearedCount = Number(arg1.cleared) || 0;
    if (arg1.dailyDay) dailyDay = String(arg1.dailyDay);
    if (arg1.dailyMs != null) dailyMs = Math.max(0, Math.floor(Number(arg1.dailyMs) || 0));
    if (arg1.dailyHints != null) dailyHints = Math.max(0, Math.floor(Number(arg1.dailyHints) || 0));
    if (arg1.dailyStreak != null) dailyStreak = Math.max(0, Math.floor(Number(arg1.dailyStreak) || 0));
    if (arg1.dailyRelay) dailyRelay = true;
  } else if (arg2 && typeof arg2 === 'object') {
    clearedCount = Number(arg1) || 0;
    totalStars = getTotalStars(arg2);
  } else {
    var v1 = Number(arg1) || 0;
    var v2 = Number(arg2) || 0;
    if (v1 >= v2) {
      totalStars = v1;
      clearedCount = v2;
    } else {
      totalStars = v2;
      clearedCount = v1;
    }
  }

  if (host.isYouTube() && totalStars > 0) {
    host.sendScore(totalStars);
  }
  if (typeof wx !== 'undefined' && typeof wx.setUserCloudStorage === 'function') {
    try {
      var kvList = [
        { key: 'cleared', value: String(clearedCount) },
        { key: 'stars', value: String(totalStars) }
      ];
      if (dailyStreak > 0) {
        kvList.push({ key: 'daily_streak', value: String(dailyStreak) });
      }
      if (dailyDay && dailyMs > 0) {
        kvList.push({
          key: 'daily_best',
          value: JSON.stringify({
            day: dailyDay,
            ms: dailyMs,
            hints: dailyHints,
            streak: dailyStreak,
            relay: dailyRelay ? 1 : 0
          })
        });
      }
      wx.setUserCloudStorage({
        KVDataList: kvList,
        success: function () {},
        fail: function (err) {
          console.warn('[CloudStorage] 上报成绩失败:', err);
        }
      });
    } catch (e) {}
  }
  return { cleared: clearedCount, stars: totalStars, dailyDay: dailyDay, dailyMs: dailyMs, dailyHints: dailyHints, dailyStreak: dailyStreak };
}

function drawRankButton(ctx, W, H, insets) {
  var topY = (insets && insets.top != null) ? insets.top : 24;
  var badgeW = 96;
  var badgeH = 30;
  var badgeX = 14;
  var badgeY = topY + 6;

  ctx.save();
  fillRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2, 'rgba(255, 255, 255, 0.92)', '#FFE0B2', 1);

  ctx.font = fontSpec(13, 'bold');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🏆', badgeX + 16, badgeY + badgeH / 2);

  ctx.font = fontSpec(11, 'bold');
  ctx.fillStyle = '#E65100';
  ctx.textAlign = 'left';
  ctx.fillText('好友排行', badgeX + 32, badgeY + badgeH / 2);

  ctx.restore();

  return {
    x: badgeX,
    y: badgeY,
    w: badgeW,
    h: badgeH
  };
}

function drawTrophyIcon(ctx, cx, cy, size) {
  var s = size || 20;
  var r = s / 2;
  ctx.save();
  ctx.translate(cx, cy);

  ctx.strokeStyle = '#FA8C16';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-r * 0.46, -r * 0.16, r * 0.36, Math.PI * 0.45, Math.PI * 1.65, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.46, -r * 0.16, r * 0.36, -Math.PI * 0.65, Math.PI * 0.55, false);
  ctx.stroke();

  ctx.fillStyle = '#D46B08';
  roundRectPath(ctx, -r * 0.68, r * 0.58, r * 1.36, r * 0.3, 1.5);
  ctx.fill();

  ctx.fillStyle = '#FA8C16';
  roundRectPath(ctx, -r * 0.46, r * 0.38, r * 0.92, r * 0.22, 1);
  ctx.fill();

  ctx.fillStyle = '#FFA940';
  ctx.fillRect(-r * 0.18, r * 0.14, r * 0.36, r * 0.26);

  var cupGrad = ctx.createLinearGradient(0, -r * 0.72, 0, r * 0.22);
  cupGrad.addColorStop(0, '#FFF3C4');
  cupGrad.addColorStop(0.3, '#FFD666');
  cupGrad.addColorStop(0.8, '#FFA940');
  cupGrad.addColorStop(1, '#FA8C16');

  ctx.fillStyle = cupGrad;
  ctx.beginPath();
  ctx.moveTo(-r * 0.58, -r * 0.66);
  ctx.lineTo(r * 0.58, -r * 0.66);
  if (ctx.bezierCurveTo) {
    ctx.bezierCurveTo(r * 0.58, -r * 0.08, r * 0.36, r * 0.22, 0, r * 0.22);
    ctx.bezierCurveTo(-r * 0.36, r * 0.22, -r * 0.58, -r * 0.08, -r * 0.58, -r * 0.66);
  } else {
    ctx.lineTo(r * 0.36, r * 0.22);
    ctx.lineTo(-r * 0.36, r * 0.22);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#D46B08';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.fillStyle = '#FFFBE6';
  ctx.beginPath();
  var ew = r * 0.58;
  var eh = r * 0.15;
  var ey = -r * 0.66;
  ctx.moveTo(-ew, ey);
  if (ctx.bezierCurveTo) {
    ctx.bezierCurveTo(-ew, ey - eh, ew, ey - eh, ew, ey);
    ctx.bezierCurveTo(ew, ey + eh, -ew, ey + eh, -ew, ey);
  } else {
    ctx.arc(0, ey, ew, 0, Math.PI * 2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FAAD14';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, -r * 0.2, r * 0.14, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-r * 0.24, -r * 0.2);
  ctx.lineTo(r * 0.24, -r * 0.2);
  ctx.moveTo(0, -r * 0.44);
  ctx.lineTo(0, 0.04);
  ctx.stroke();

  ctx.restore();
}

function withPressScale(ctx, rect, btnId, pressState, drawFn) {
  var sc = (pressState && pressState.id === btnId && pressState.scale && pressState.scale !== 1) ? pressState.scale : 1;
  if (sc !== 1 && rect) {
    var cx = rect.x + rect.w / 2;
    var cy = rect.y + rect.h / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sc, sc);
    ctx.translate(-cx, -cy);
    drawFn();
    ctx.restore();
  } else {
    drawFn();
  }
}

function drawHomeRankButton(ctx, W, H, corner, dailyOpt, pressState) {
  var pad = Math.max(20, W * 0.06);
  var contentW = Math.min(420, W - pad * 2);
  var cx = Math.round((W - contentW) / 2);
  var gap = 10;
  var badgeW = Math.floor((contentW - gap * 2) / 3);
  var badgeH = 32;
  var topY = (corner && corner.y != null) ? corner.y : 45;
  var iconSz = (corner && corner.size) ? corner.size : 46;
  var badgeX = cx;
  var badgeY = topY + iconSz + 12;

  var doneToday = !!(dailyOpt && dailyOpt.status === 'done' && dailyOpt.ms > 0);
  var labelText = doneToday ? ('速通 ' + formatDurationShort(dailyOpt.ms)) : '速通榜';
  var rect = { x: badgeX, y: badgeY, w: badgeW, h: badgeH };

  ctx.save();
  withPressScale(ctx, rect, 'rank_open', pressState, function () {
    fillRoundRect(ctx, badgeX, badgeY + 1.5, badgeW, badgeH, badgeH / 2, 'rgba(230, 126, 34, 0.12)', null, 0);
    fillRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeH / 2, 'rgba(255,253,249,0.95)', 'rgba(255, 156, 74, 0.55)', 1.4);

    ctx.font = fontSpec(12, '700');
    var tw = ctx.measureText ? ctx.measureText(labelText).width : 46;
    var iconS = 16;
    var iGap = 4;
    var startX = badgeX + (badgeW - (iconS + iGap + tw)) / 2;
    drawTrophyIcon(ctx, startX + iconS / 2, badgeY + badgeH / 2, iconS);

    ctx.fillStyle = '#C2571A';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, startX + iconS + iGap, badgeY + badgeH / 2 + 0.5);
  });
  ctx.restore();

  return rect;
}

function drawRankModal(ctx, W, H, starsObj, cleared, rankOpts) {
  rankOpts = rankOpts || {};
  var activeTab = rankOpts.tab === 'history' ? 'history' : 'daily';
  var dailyInfo = rankOpts.dailyInfo || null;
  var pressState = rankOpts.press || null;
  var doneToday = !!(dailyInfo && dailyInfo.ms > 0);

  ctx.save();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillRect(0, 0, W, H);

  var cardW = Math.min(336, W * 0.90);
  var cardH = Math.min(510, H * 0.78);
  var cardX = (W - cardW) / 2;
  var cardY = (H - cardH) / 2;
  var cardR = 22;

  fillRoundRect(ctx, cardX, cardY + 6, cardW, cardH, cardR, 'rgba(0, 0, 0, 0.22)', null, 0);
  fillRoundRect(ctx, cardX, cardY, cardW, cardH, cardR, '#FFFFFF', '#FFE8D6', 2.5);

  var closeIconSize = 28;
  var closeIconX = cardX + cardW - closeIconSize - 12;
  var closeIconY = cardY + 12;
  var closeIconRect = { x: closeIconX, y: closeIconY, w: closeIconSize, h: closeIconSize };
  withPressScale(ctx, closeIconRect, 'rank_close', pressState, function () {
    fillRoundRect(ctx, closeIconX, closeIconY, closeIconSize, closeIconSize, closeIconSize / 2, 'rgba(0, 0, 0, 0.05)', null, 0);
    ctx.font = fontSpec(15, 'bold');
    ctx.fillStyle = '#8D99AE';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✕', closeIconX + closeIconSize / 2, closeIconY + closeIconSize / 2);
  });

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec(19, 'bold');
  ctx.fillStyle = '#264653';
  ctx.fillText('🏆 微信好友排行榜', cardX + cardW / 2, cardY + 30);

  // 双 Tab 分段切换条（默认：今日速通 | 连胜 & 星数）
  var tabBarX = cardX + 16;
  var tabBarY = cardY + 50;
  var tabBarW = cardW - 32;
  var tabBarH = 34;
  fillRoundRect(ctx, tabBarX, tabBarY, tabBarW, tabBarH, 17, '#FFF3E6', '#FFE0C2', 1);

  var tabPad = 3;
  var singleTabW = (tabBarW - tabPad * 2) / 2;
  var tabDailyRect = { x: tabBarX + tabPad, y: tabBarY + tabPad, w: singleTabW, h: tabBarH - tabPad * 2 };
  var tabHistoryRect = { x: tabBarX + tabPad + singleTabW, y: tabBarY + tabPad, w: singleTabW, h: tabBarH - tabPad * 2 };

  var selRect = activeTab === 'daily' ? tabDailyRect : tabHistoryRect;
  fillRoundRect(ctx, selRect.x, selRect.y, selRect.w, selRect.h, 14, '#FF8A4C', null, 0);

  ctx.font = fontSpec(13, 'bold');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = activeTab === 'daily' ? '#FFFFFF' : '#8D6E63';
  ctx.fillText('⚡ 今日速通榜', tabDailyRect.x + tabDailyRect.w / 2, tabDailyRect.y + tabDailyRect.h / 2 + 0.5);
  ctx.fillStyle = activeTab === 'history' ? '#FFFFFF' : '#8D6E63';
  ctx.fillText('🔥 连胜 & 星数', tabHistoryRect.x + tabHistoryRect.w / 2, tabHistoryRect.y + tabHistoryRect.h / 2 + 0.5);

  var listX = cardX + 16;
  var listY = tabBarY + tabBarH + 10;
  var listW = cardW - 32;
  var listH = cardH - (listY - cardY) - 68;
  var listR = 14;

  fillRoundRect(ctx, listX, listY, listW, listH, listR, '#FFFDF9', '#F3E5D8', 1.2);

  var totalStars = typeof starsObj === 'number' ? starsObj : getTotalStars(starsObj);
  var clearedNum = cleared || 0;
  var streakNum = (dailyInfo && dailyInfo.streak) || 0;

  // 我的战绩卡片（随 Tab 切换）
  var myCardW = listW - 16;
  var myCardH = 54;
  var myCardX = listX + 8;
  var myCardY = listY + 8;
  fillRoundRect(ctx, myCardX, myCardY + 2, myCardW, myCardH, 10, 'rgba(255, 122, 69, 0.08)', null, 0);
  fillRoundRect(ctx, myCardX, myCardY, myCardW, myCardH, 10, '#FFFFFF', '#FFE082', 1.2);

  var goDailyBtn = null;
  if (activeTab === 'daily') {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = fontSpec(13, 'bold');
    ctx.fillStyle = '#E65100';
    ctx.fillText('我的今日速通', myCardX + 12, myCardY + 18);

    ctx.font = fontSpec(11.5);
    if (doneToday) {
      var hintNum = dailyInfo.hints || 0;
      if (dailyInfo.relay) {
        ctx.fillStyle = '#E65100';
        ctx.fillText('🤝 双人接力通关', myCardX + 12, myCardY + 37);
      } else {
        ctx.fillStyle = hintNum === 0 ? '#00897B' : '#8D6E63';
        ctx.fillText(hintNum === 0 ? '💎 零提示纯净首通' : ('使用提示 ' + hintNum + ' 次 · 仅记首通'), myCardX + 12, myCardY + 37);
      }

      ctx.textAlign = 'right';
      ctx.font = fontSpec(20, '700');
      ctx.fillStyle = '#E65100';
      ctx.fillText(formatDurationShort(dailyInfo.ms), myCardX + myCardW - 14, myCardY + myCardH / 2);
    } else {
      ctx.fillStyle = '#8D6E63';
      ctx.fillText('完成今日每日挑战即可上榜', myCardX + 12, myCardY + 37);

      var gbW = 66, gbH = 28;
      var gbX = myCardX + myCardW - gbW - 10;
      var gbY = myCardY + (myCardH - gbH) / 2;
      fillRoundRect(ctx, gbX, gbY, gbW, gbH, 14, '#FF8A4C', null, 0);
      ctx.textAlign = 'center';
      ctx.font = fontSpec(12, 'bold');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('去挑战', gbX + gbW / 2, gbY + gbH / 2 + 0.5);
      goDailyBtn = { x: gbX, y: gbY, w: gbW, h: gbH };
    }
  } else {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = fontSpec(13, 'bold');
    ctx.fillStyle = '#E65100';
    ctx.fillText('我的历史战绩', myCardX + 12, myCardY + 18);

    ctx.font = fontSpec(12);
    ctx.fillStyle = '#8D6E63';
    ctx.fillText('已通关 ' + clearedNum + ' 关 · ⭐ ' + totalStars + ' 星', myCardX + 12, myCardY + 37);

    ctx.textAlign = 'right';
    ctx.font = fontSpec(16, 'bold');
    ctx.fillStyle = '#F57F17';
    ctx.fillText(streakNum > 0 ? ('🔥 ' + streakNum + ' 天') : ('⭐ ' + totalStars), myCardX + myCardW - 14, myCardY + myCardH / 2);
  }

  // 空状态提示（开放数据域有好友时会自动覆盖透明区域）
  var emptyCenterY = listY + myCardH + (listH - myCardH) / 2 + 4;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec(34);
  ctx.fillText(activeTab === 'daily' ? '⚡' : '🏆', listX + listW / 2, emptyCenterY - 28);

  ctx.font = fontSpec(14, 'bold');
  ctx.fillStyle = '#4E342E';
  ctx.fillText(activeTab === 'daily' ? '今日暂无好友上榜' : '暂无微信好友上榜', listX + listW / 2, emptyCenterY + 6);

  ctx.font = fontSpec(11.5);
  ctx.fillStyle = '#8D6E63';
  ctx.fillText(activeTab === 'daily' ? '用时越短排名越高，快邀好友一起速通！' : '邀请好友来挑战，比比谁连胜更久！', listX + listW / 2, emptyCenterY + 28);

  var scrollListY = listY + myCardH + 10;
  var scrollListH = Math.max(10, listH - myCardH - 12);
  var dpr = getDeviceDpr();
  var targetW = Math.round(listW * dpr);
  var targetH = Math.round(scrollListH * dpr);

  if (typeof wx !== 'undefined' && typeof wx.getOpenDataContext === 'function') {
    try {
      var openDataContext = wx.getOpenDataContext();
      if (openDataContext && openDataContext.canvas) {
        var sc = openDataContext.canvas;
        if (sc.width !== targetW || sc.height !== targetH) {
          sc.width = targetW;
          sc.height = targetH;
          if (typeof openDataContext.postMessage === 'function') {
            openDataContext.postMessage({ command: 'dpr', dpr: dpr });
          }
        }
        if (typeof ctx.drawImage === 'function') {
          ctx.drawImage(sc, listX, scrollListY, listW, scrollListH);
        }
      }
    } catch (e) {}
  }

  var btnH = 42;
  var btnY = cardY + cardH - btnH - 14;

  var closeBtnW = 86;
  var closeBtnX = cardX + 16;
  var closeBtnR = 21;
  var closeBtnRect = { x: closeBtnX, y: btnY, w: closeBtnW, h: btnH };
  withPressScale(ctx, closeBtnRect, 'rank_close', pressState, function () {
    fillRoundRect(ctx, closeBtnX, btnY + 3, closeBtnW, btnH, closeBtnR, '#D7CCC8', null, 0);
    fillRoundRect(ctx, closeBtnX, btnY, closeBtnW, btnH, closeBtnR, '#EFEBE9', '#D7CCC8', 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fontSpec(14, 'bold');
    ctx.fillStyle = '#5D4037';
    ctx.fillText('关 闭', closeBtnX + closeBtnW / 2, btnY + btnH / 2);
  });

  var inviteBtnW = cardW - closeBtnW - 44;
  var inviteBtnX = closeBtnX + closeBtnW + 12;
  var inviteBtnR = 21;
  var inviteBtnRect = { x: inviteBtnX, y: btnY, w: inviteBtnW, h: btnH };
  withPressScale(ctx, inviteBtnRect, 'rank_invite', pressState, function () {
    fillRoundRect(ctx, inviteBtnX, btnY + 3.5, inviteBtnW, btnH, inviteBtnR, '#D84315', null, 0);
    var grad = ctx.createLinearGradient(inviteBtnX, btnY, inviteBtnX, btnY + btnH);
    grad.addColorStop(0, '#FF8A65');
    grad.addColorStop(1, '#FF7A45');
    fillRoundRect(ctx, inviteBtnX, btnY, inviteBtnW, btnH, inviteBtnR, grad, null, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fontSpec(15, 'bold');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(activeTab === 'daily' ? '💌 邀请好友速通' : '💌 邀请好友比拼', inviteBtnX + inviteBtnW / 2, btnY + btnH / 2);
  });

  ctx.restore();

  return {
    mask: { x: 0, y: 0, w: W, h: H },
    card: { x: cardX, y: cardY, w: cardW, h: cardH },
    tabDaily: tabDailyRect,
    tabHistory: tabHistoryRect,
    goDailyBtn: goDailyBtn,
    closeBtn: { x: closeBtnX, y: btnY, w: closeBtnW, h: btnH },
    closeIcon: { x: closeIconX, y: closeIconY, w: closeIconSize, h: closeIconSize },
    inviteBtn: { x: inviteBtnX, y: btnY, w: inviteBtnW, h: btnH },
    list: { x: listX, y: listY, w: listW, h: listH }
  };
}

module.exports = {
  syncCloudScore: syncCloudScore,
  drawRankButton: drawRankButton,
  drawTrophyIcon: drawTrophyIcon,
  drawHomeRankButton: drawHomeRankButton,
  drawRankModal: drawRankModal
};
