/**
 * 留存增长 UI 扩展：七日签到弹窗 + 首页居中「🎁 签到」胶囊 + 第 3 关「添加到我的小程序」轻引导
 * 遵循微信广告合规规范：双倍签到按钮明确标注「📺 看视频双倍领取」
 */

var checkin = require('../../core/checkin.js');
var theme = require('../../ui/theme.js');
var boost = require('../boost.js');
var host = require('../../platform/host.js');
var ads = require('../../platform/ads.js');
var analytics = require('../../platform/analytics.js');
var safeShowRewarded = require('./handlers/hint-handler.js').safeShowRewarded;
var toastHelper = require('./toast-helper.js');

var COLORS = theme.COLORS;
var fontSpec = theme.fontSpec;
var hexRgba = theme.hexRgba;

var _favActive = false;
var _favBornAt = 0;

function fillRound(ctx, x, y, w, h, r, fill, stroke, lw) {
  ctx.save();
  ctx.beginPath();
  var rad = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
  ctx.restore();
}

/** 首页第二排正中央绘制「🎁 签到」胶囊（与左「🏆 速通」、右「🐾 游戏圈」严格等宽等高三等分） */
function drawHomeCheckinButton(renderer) {
  if (!renderer || !renderer.ctx) return;
  var ctx = renderer.ctx;
  var W = renderer.W;
  var iconPos = renderer.cornerIconPos();
  var btnSize = iconPos.size || 46;
  var pad = Math.max(20, W * 0.06);
  var contentW = Math.min(420, W - pad * 2);
  var cx = Math.round((W - contentW) / 2);
  var gap = 10;
  var pillW = Math.floor((contentW - gap * 2) / 3);
  var pillH = 32;
  var px = cx + pillW + gap;
  var py = iconPos.y + btnSize + 12;
  var canClaim = checkin.canClaimToday();

  ctx.save();
  fillRound(ctx, px, py + 1.5, pillW, pillH, pillH / 2, 'rgba(230, 126, 34, 0.12)');
  fillRound(ctx, px, py, pillW, pillH, pillH / 2,
    canClaim ? '#FFF6E5' : 'rgba(255,253,249,0.95)',
    canClaim ? '#F59E0B' : 'rgba(255, 156, 74, 0.55)',
    1.4);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec(12, '700');
  ctx.fillStyle = '#C2571A';
  ctx.fillText('🎁 签到', px + pillW / 2, py + pillH / 2 + 0.5);

  if (canClaim) {
    ctx.fillStyle = COLORS.danger || '#EF4444';
    ctx.beginPath();
    ctx.arc(px + pillW - 6, py + 6, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();

  if (typeof renderer.addHit === 'function') {
    renderer.addHit('welcome_checkin', px, py, pillW, pillH);
  }
}

/** 绘制七日签到弹窗 (state.modal === 'checkin') */
function drawCheckinModal(renderer) {
  if (!renderer || !renderer.ctx) return;
  var ctx = renderer.ctx;
  var W = renderer.W;
  var H = renderer.H;
  var st = checkin.getStatus();

  if (typeof renderer.addHit === 'function') {
    renderer.addHit('checkin_scrim_block', 0, 0, W, H);
  }
  if (typeof renderer.drawScrim === 'function') renderer.drawScrim(1);

  var hasRewarded = !!(ads && typeof ads.rewardedConfigured === 'function' && ads.rewardedConfigured());
  var cw = Math.min(340, W - 32);
  var ch = st.canClaim ? (hasRewarded ? 430 : 396) : 388;
  var cx = Math.round((W - cw) / 2);
  var cy = Math.round((H - ch) / 2);

  if (typeof renderer.drawPopupCard === 'function') {
    renderer.drawPopupCard(cx, cy, cw, ch, 24, COLORS.sunny);
  } else {
    fillRound(ctx, cx, cy, cw, ch, 24, '#FFFDF9', COLORS.sunny, 2);
  }

  ctx.save();
  // 右上角关闭按钮
  var closeR = 14;
  var closeX = cx + cw - 24;
  var closeY = cy + 24;
  fillRound(ctx, closeX - closeR, closeY - closeR, closeR * 2, closeR * 2, closeR, 'rgba(0,0,0,0.06)');
  ctx.strokeStyle = '#8C6244';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(closeX - 5, closeY - 5); ctx.lineTo(closeX + 5, closeY + 5);
  ctx.moveTo(closeX + 5, closeY - 5); ctx.lineTo(closeX - 5, closeY + 5);
  ctx.stroke();
  if (typeof renderer.addHit === 'function') {
    renderer.addHit('checkin_close', closeX - closeR - 6, closeY - closeR - 6, closeR * 2 + 12, closeR * 2 + 12);
  }

  // 标题与副标题
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec(21, '700');
  theme.fillStickerText(ctx, '🎁 七日签到豪礼', W / 2, cy + 32, { gap: 1, strokeWidth: 5, fill: COLORS.orangeDeep });

  ctx.font = fontSpec(12, '600');
  ctx.fillStyle = COLORS.inkMuted || '#8C705B';
  var sub = st.canClaim
    ? ('今日可领第 ' + st.todayDay + ' 天奖励 · 明日登录更丰厚！')
    : ('今日已签到！明天回来领第 ' + Math.min(7, st.todayDay + 1) + ' 天奖励');
  ctx.fillText(sub, W / 2, cy + 60);

  // 前 6 天：3 列 × 2 行
  var padX = 16;
  var gap = 8;
  var gridW = cw - padX * 2;
  var colW = (gridW - gap * 2) / 3;
  var cardH = 74;
  var startY = cy + 80;

  for (var i = 0; i < 6; i++) {
    var r = checkin.REWARDS[i];
    var col = i % 3;
    var row = Math.floor(i / 3);
    var x = cx + padX + col * (colW + gap);
    var y = startY + row * (cardH + gap);
    var isClaimed = i < st.claimedDays;
    var isToday = st.canClaim && (r.day === st.todayDay);

    var bg = isToday ? '#FFF3D6' : (isClaimed ? '#F3F7F4' : '#FFFBF5');
    var bd = isToday ? '#F59E0B' : (isClaimed ? '#86EFAC' : 'rgba(240,160,90,0.28)');
    fillRound(ctx, x, y, colW, cardH, 12, bg, bd, isToday ? 2 : 1.2);

    ctx.textAlign = 'center';
    ctx.font = fontSpec(11, '700');
    ctx.fillStyle = isToday ? '#D97706' : (isClaimed ? '#16A34A' : '#8C6244');
    ctx.fillText(isClaimed ? (r.title + ' ✓') : r.title, x + colW / 2, y + 18);

    ctx.font = fontSpec(11.5, '700');
    ctx.fillStyle = isClaimed ? '#6B7280' : '#5B3419';
    ctx.fillText(r.shortLabel, x + colW / 2, y + 43);

    if (r.tag && !isClaimed) {
      ctx.font = fontSpec(9.5, '700');
      var tagW = Math.min(colW - 8, Math.max(52, Math.ceil(ctx.measureText(r.tag).width) + 14));
      fillRound(ctx, x + colW / 2 - tagW / 2, y + cardH - 18, tagW, 15, 7.5, '#F97316');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(r.tag, x + colW / 2, y + cardH - 10.5);
    } else if (isToday) {
      ctx.font = fontSpec(10, '700');
      ctx.fillStyle = '#EA580C';
      ctx.fillText('今日可领', x + colW / 2, y + cardH - 11);
    }
  }

  // 第 7 天终极大奖横条卡
  var r7 = checkin.REWARDS[6];
  var y7 = startY + 2 * (cardH + gap);
  var h7 = 56;
  var is7Claimed = st.claimedDays >= 7;
  var is7Today = st.canClaim && st.todayDay === 7;
  fillRound(ctx, cx + padX, y7, gridW, h7, 14,
    is7Today ? '#FEF3C7' : (is7Claimed ? '#F3F7F4' : '#FFF7EB'),
    is7Today ? '#F59E0B' : (is7Claimed ? '#86EFAC' : '#FBBF24'),
    is7Today ? 2.2 : 1.5);
  ctx.textAlign = 'left';
  ctx.font = fontSpec(13, '700');
  ctx.fillStyle = '#B45309';
  ctx.fillText(is7Claimed ? '👑 第 7 天终极大奖 ✓' : '👑 第 7 天终极大奖', cx + padX + 12, y7 + 20);
  ctx.font = fontSpec(12, '700');
  ctx.fillStyle = '#5B3419';
  ctx.fillText(r7.shortLabel, cx + padX + 12, y7 + 40);

  // 底部按钮区
  var btnY = y7 + h7 + 16;
  if (st.canClaim) {
    if (typeof renderer.drawButton === 'function') {
      if (hasRewarded) {
        renderer.drawButton(cx + 22, btnY, cw - 44, 46, '📺 看视频双倍领取', 'orange', 'checkin_claim_double', 15);
        renderer.drawButton(cx + 22, btnY + 54, cw - 44, 38, '直接领取今日奖励', 'secondary', 'checkin_claim_free', 13.5);
      } else {
        renderer.drawButton(cx + 22, btnY + 8, cw - 44, 46, '直接领取今日奖励', 'orange', 'checkin_claim_free', 15);
      }
    }
  } else {
    if (typeof renderer.drawButton === 'function') {
      renderer.drawButton(cx + 22, btnY + 8, cw - 44, 44, '知道了', 'orange', 'checkin_close', 15);
    }
  }
  ctx.restore();
}

/** 绘制第 3 关通关后的「⭐ 添加到我的小程序」顶部气泡（指向右上角微信 ••• 胶囊，仅展示一次） */
function drawFavoriteGuideBubble(renderer, state, wallet) {
  if (!host.capabilities.addToMiniProgram) return;
  if (!renderer || !state || state.modal || state.transition) return;
  if (state.screen !== 'play' && state.screen !== 'welcome') return;
  var cleared = (wallet && wallet.cleared) || 0;
  if (!_favActive) {
    if (!checkin.shouldShowFavGuide(cleared)) return;
    _favActive = true;
    _favBornAt = Date.now();
    checkin.markFavGuideShown();
    analytics.trackRetentionAction('favorite_guide_show', cleared);
  }
  var age = Date.now() - _favBornAt;
  if (age > 12000) { _favActive = false; return; }

  var ctx = renderer.ctx;
  var W = renderer.W;
  var menu = renderer.insets && renderer.insets.menuButton;
  var arrowX = (menu && menu.left > 0) ? Math.min(W - 44, Math.round(menu.left + 22)) : (W - 64);
  var topY = (menu && menu.bottom > 0) ? (menu.bottom + 10) : 72;

  var bw = Math.min(262, W - 28);
  var bh = 54;
  var bx = Math.max(14, Math.min(W - bw - 14, arrowX - bw + 34));

  ctx.save();
  // 向上指着微信「•••」的三角尖角
  ctx.fillStyle = '#FFF8EB';
  ctx.beginPath();
  ctx.moveTo(arrowX, topY - 7);
  ctx.lineTo(arrowX - 7, topY + 1);
  ctx.lineTo(arrowX + 7, topY + 1);
  ctx.closePath();
  ctx.fill();

  fillRound(ctx, bx, topY, bw, bh, 14, '#FFF8EB', '#F59E0B', 1.6);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec(12, '700');
  ctx.fillStyle = '#B45309';
  ctx.fillText('⭐ 点右上角「•••」添加到我的小程序', bx + 12, topY + 19);
  ctx.font = fontSpec(11, '600');
  ctx.fillStyle = '#7C5332';
  ctx.fillText('下次从微信下拉秒开，进度不丢！', bx + 12, topY + 38);

  // 右侧「知道了」小按钮
  var okW = 46, okH = 22;
  var okX = bx + bw - okW - 8;
  var okY = topY + bh - okH - 6;
  fillRound(ctx, okX, okY, okW, okH, 11, '#F59E0B');
  ctx.textAlign = 'center';
  ctx.font = fontSpec(10.5, '700');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('知道了', okX + okW / 2, okY + okH / 2 + 0.5);
  ctx.restore();

  if (typeof renderer.addHit === 'function') {
    renderer.addHit('fav_guide_dismiss', bx, topY, bw, bh);
  }
}

function applyCheckinGrant(G, out) {
  if (!out || !out.ok) return;
  if (out.hints > 0) {
    boost.addHintsToWallet(out.hints, G, G.wallet);
  }
  if (out.affinity > 0) {
    boost.addBoostedBonus(out.affinity);
  }
  if (out.autoPlace) {
    try {
      var storeStorage = require('../../store/storage.js');
      storeStorage.storageSet('animal_squares_auto_place_v1', 1);
    } catch (e) {}
  }
  try {
    var audio = require('../../platform/audio.js');
    if (audio && audio.playSparkleSound) audio.playSparkleSound();
  } catch (e2) {}
}

/** 首页智能触发七日签到（仅微信小游戏端次日回访自动弹，YouTube / 海外 Web 保持首页干净由玩家点顶部胶囊自领） */
function maybeAutoOpenCheckin(G) {
  if (!host.isWeChat()) return;
  if (!G || !G.state || G.state.screen !== 'welcome' || G.state.modal || G.state.transition) return;
  if (G.state._checkinAutoShown) return;
  var st = checkin.getStatus();
  if (!st.canClaim) return;
  var cleared = (G.wallet && G.wallet.cleared) || 0;
  // 次日回访（已签过 ≥1 天）或首日已通关 ≥2 关回首页时自动弹出一次，首进冷启动不打扰玩家开局
  if (st.totalClaims >= 1 || cleared >= 2) {
    G.state._checkinAutoShown = true;
    if (typeof G.openModal === 'function') G.openModal('checkin');
    else G.state.modal = 'checkin';
  }
}

function registerHandlers(G) {
  if (!G || !G.hitHandlers) return;
  if (G.MODAL_PREFIX) {
    G.MODAL_PREFIX.checkin = 'checkin_';
  }
  var on = G.hitHandlers;

  function closeCheckin() {
    if (typeof G.closeModal === 'function') G.closeModal();
    else if (G.state) G.state.modal = null;
  }

  on.welcome_checkin = function () {
    if (G.state) G.state._checkinAutoShown = true;
    if (typeof G.openModal === 'function') G.openModal('checkin');
    else if (G.state) G.state.modal = 'checkin';
  };

  on.checkin_close = closeCheckin;
  on.checkin_scrim_block = function () {};

  on.checkin_claim_free = function () {
    var out = checkin.claimToday(1);
    if (!out.ok) { closeCheckin(); return; }
    applyCheckinGrant(G, out);
    analytics.trackRetentionAction('checkin_claim', out.day);
    closeCheckin();
    toastHelper.showGameToast(G, '🎁 第 ' + out.day + ' 天签到成功：' + out.reward.desc);
  };

  on.checkin_claim_double = function () {
    if (!checkin.canClaimToday()) { closeCheckin(); return; }
    safeShowRewarded('checkin_double', function () {
      var out = checkin.claimToday(2);
      if (!out.ok) { closeCheckin(); return; }
      applyCheckinGrant(G, out);
      analytics.trackRetentionAction('checkin_double', out.day);
      closeCheckin();
      toastHelper.showGameToast(G, '🎉 双倍签到成功！已领第 ' + out.day + ' 天双倍好礼');
    }, '视频未播放完毕，暂未双倍领取', G);
  };

  on.fav_guide_dismiss = function () {
    _favActive = false;
    analytics.trackRetentionAction('favorite_guide_ok', (G.wallet && G.wallet.cleared) || 0);
  };
}

module.exports = {
  drawHomeCheckinButton: drawHomeCheckinButton,
  drawCheckinModal: drawCheckinModal,
  drawFavoriteGuideBubble: drawFavoriteGuideBubble,
  maybeAutoOpenCheckin: maybeAutoOpenCheckin,
  registerHandlers: registerHandlers
};
