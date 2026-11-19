/**
 * Level-select views: chapter map + per-chapter level grid (Render mixins).
 */
var Render = require('../ui/renderer.js').Render;
var COLORS = require('../ui/theme.js').COLORS;
var fillStickerText = require('../ui/theme.js').fillStickerText;
var fontSpec = require('../ui/theme.js').fontSpec;
var TYPE = require('../ui/theme.js').TYPE;
var fitFont = require('../ui/theme.js').fitFont;
var hexRgba = require('../ui/theme.js').hexRgba;
var ads = require('../platform/ads.js');
var ANIMAL_CN = null;
try { ANIMAL_CN = require('../core/meta.js').ANIMAL_CN; } catch (e) { ANIMAL_CN = {}; }

/**
 * Chapter map (depth 2, home icon).
 * data = { progress, totalStars, chapters: [...], scroll }
 */
Render.prototype.drawChapterMap = function (data) {
  var ctx = this.ctx, W = this.W, H = this.H;
  this.clearHitZones();
  this.theme = null;
  this.drawBg();
  var insets = this.insets;
  var iconPos = this.cornerIconPos();
  var btn = 46;
  this.drawNavButton(iconPos.x, iconPos.y, btn, 'chaphome', 'chapters');
  var titleX = iconPos.x + btn + 14;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec(24, '700');
  fillStickerText(ctx, '章节', titleX, iconPos.y + btn / 2, { gap: 1.5, strokeWidth: 6, fill: COLORS.orangeDeep, align: 'left' });
  this.drawCornerHintsChip(data.wallet, 'hints_chip');

  var pad = Math.max(20, W * 0.06);
  var y = iconPos.y + btn + 18;
  ctx.fillStyle = COLORS.orangeDeep;
  ctx.font = fontSpec(15, '700');
  ctx.fillText('已获得 ' + ((data.totalStars) | 0) + ' 星', pad, y + 10);
  y += 34;

  var bannerInset = (ads && ads.bannerBottomInset) ? ads.bannerBottomInset() : 0;
  var footerH = 34 + (insets.safeBottom || 0) + bannerInset;
  var noteY = H - footerH;
  var chapters = data.chapters || [];
  // Taller cards so animal chips sit on their own row below title/status (Android narrow).
  var cardH = Math.max(112, Math.min(132, Math.round(W * 0.32)));
  var gap = 12;
  var viewTop = y - 2, viewBot = noteY - 10;
  var viewH = Math.max(80, viewBot - viewTop);
  var gridH = chapters.length * cardH + gap * Math.max(0, chapters.length - 1);
  var inner = 4, contentH = gridH + inner * 2;
  var maxScroll = Math.max(0, contentH - viewH);
  var scroll = data.scroll || 0;
  var gy = maxScroll > 0 ? viewTop + inner - scroll : viewTop + inner;
  this.collectionView = { x: 0, y: viewTop, w: W, h: viewH, maxScroll: maxScroll, rowStride: cardH + gap, cellH: cardH, inner: inner, perRow: 1 };

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, viewTop, W, viewH);
  ctx.clip();
  for (var i = 0; i < chapters.length; i++) {
    var ch = chapters[i];
    var y0 = gy + i * (cardH + gap);
    if (y0 > viewBot || y0 + cardH < viewTop) continue;
    var hy0 = Math.max(viewTop, y0), hy1 = Math.min(viewBot, y0 + cardH);
    var vis = y0 < viewTop ? Math.max(0, (y0 + cardH - viewTop) / cardH) : 1;
    ctx.globalAlpha = vis * vis;
    if (hy1 - hy0 > 8) this.addHit('chap_' + ch.serial, pad, hy0, W - pad * 2, hy1 - hy0, { serial: ch.serial, unlocked: ch.unlocked });

    var locked = !ch.unlocked;
    var stroke = ch.current ? COLORS.orange : (ch.cleared ? COLORS.sunny : (locked ? COLORS.line : COLORS.orange));
    var fill = locked ? '#F7F0E8' : '#FFFFFF';
    this.fillRound(pad, y0, W - pad * 2, cardH, 18, fill, hexRgba(stroke, locked ? 0.35 : 0.7), ch.current ? 2.2 : 1.5);

    var leftX = pad + 18;
    var rightX = W - pad - 18;
    var titleY = y0 + 26;
    var midY = y0 + 50;
    var chipH = 22;
    var chipAy = y0 + cardH - 18 - chipH / 2;

    // Right-column labels first (measure reserved width so chips never collide).
    var starLabel = locked ? '未解锁' : (ch.stars + ' / ' + ch.maxStars);
    var statusLabel = '';
    var statusColor = COLORS.inkFaint;
    if (locked) {
      statusLabel = '通关上一章解锁';
      statusColor = COLORS.inkFaint;
    } else if (ch.current) {
      statusLabel = '进行中';
      statusColor = COLORS.orange;
    } else if (ch.cleared) {
      statusLabel = '已通关';
      statusColor = '#B07A10';
    }
    ctx.font = fontSpec(14, '700');
    var starW = ctx.measureText(starLabel).width;
    ctx.font = fontSpec(TYPE.caption, '700');
    var statusW = statusLabel ? ctx.measureText(statusLabel).width : 0;
    var rightColW = Math.max(starW, statusW);
    // Gap between chip row and the star/status column.
    var chipMaxRight = rightX - rightColW - 14;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = locked ? COLORS.inkFaint : COLORS.orangeDeep;
    ctx.font = fontSpec(20, '700');
    ctx.fillText(ch.name, leftX, titleY);
    ctx.fillStyle = locked ? COLORS.inkFaint : COLORS.inkMuted;
    ctx.font = fontSpec(TYPE.caption, '600');
    ctx.fillText('第 ' + ch.startLevel + '–' + ch.endLevel + ' 关', leftX, midY);

    ctx.textAlign = 'right';
    ctx.fillStyle = locked ? COLORS.inkFaint : COLORS.orangeDeep;
    ctx.font = fontSpec(14, '700');
    ctx.fillText(starLabel, rightX, titleY);
    if (statusLabel) {
      ctx.fillStyle = statusColor;
      ctx.font = fontSpec(TYPE.caption, '700');
      ctx.fillText(statusLabel, rightX, midY);
    }

    // Animal chips: bottom row, clipped before the reserved right column.
    var animals = ch.animals || [];
    var ax = leftX;
    for (var a = 0; a < animals.length; a++) {
      var an = animals[a];
      var label = (ANIMAL_CN && ANIMAL_CN[an.name]) ? ANIMAL_CN[an.name] : an.name;
      if (label && label.charAt(0) === '小') label = label.slice(1);
      var chip = an.unlocked ? label : '?';
      ctx.font = fontSpec(TYPE.micro, '700');
      var cw = Math.max(28, ctx.measureText(chip).width + 16);
      if (ax + cw > chipMaxRight) break;
      this.fillRound(ax, chipAy - chipH / 2, cw, chipH, 11,
        an.unlocked ? COLORS.sunnySoft : '#F0E6DC',
        an.unlocked ? hexRgba(COLORS.sunny, 0.7) : hexRgba(COLORS.lineStrong, 0.5), 1);
      ctx.textAlign = 'center';
      ctx.fillStyle = an.unlocked ? '#B07A10' : COLORS.inkFaint;
      ctx.fillText(chip, ax + cw / 2, chipAy);
      ax += cw + 8;
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (maxScroll > 0) {
    var bgc = COLORS.bg || '#FFF6E6';
    var fadeH = 22;
    if (scroll > 1) {
      var gt = ctx.createLinearGradient(0, viewTop, 0, viewTop + fadeH);
      gt.addColorStop(0, hexRgba(bgc, 0.95)); gt.addColorStop(1, hexRgba(bgc, 0));
      ctx.fillStyle = gt; ctx.fillRect(0, viewTop, W, fadeH);
    }
    if (scroll < maxScroll - 1) {
      var gbm = ctx.createLinearGradient(0, viewBot - fadeH, 0, viewBot);
      gbm.addColorStop(0, hexRgba(bgc, 0)); gbm.addColorStop(1, hexRgba(bgc, 0.95));
      ctx.fillStyle = gbm; ctx.fillRect(0, viewBot - fadeH, W, fadeH);
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.inkMuted;
  fitFont(ctx, '每章一种风景 · 结识章内小动物', TYPE.caption, '600', W - 32);
  ctx.fillText('每章一种风景 · 结识章内小动物', W / 2, noteY + 6);
  this.drawToast();
};

/**
 * Chapter level grid (depth 3, back icon).
 * data = { count, current, stars, total, variants, chapter, startIndex, endIndex, scroll }
 */
Render.prototype.drawLevelSelect = function (data) {
  var ctx = this.ctx, W = this.W, H = this.H;
  this.clearHitZones();
  this.theme = null;
  this.drawBg();
  var insets = this.insets;
  var iconPos = this.cornerIconPos();
  var btn = 46;
  this.drawNavButton(iconPos.x, iconPos.y, btn, 'lvlhome', 'levels');
  var titleX = iconPos.x + btn + 14;
  var chapterName = (data.chapter && data.chapter.name) ? data.chapter.name : '选关';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec(24, '700');
  fillStickerText(ctx, chapterName, titleX, iconPos.y + btn / 2, { gap: 1.5, strokeWidth: 6, fill: COLORS.orangeDeep, align: 'left' });
  // Tertiary page: same top-right 提示 as home (info sheet, not consume)
  this.drawCornerHintsChip(data.wallet, 'hints_chip');

  var pad = Math.max(20, W * 0.06);
  var y = iconPos.y + btn + 22;
  var count = data.count | 0;
  var startIndex = data.startIndex != null ? (data.startIndex | 0) : 0;
  var endIndex = data.endIndex != null ? (data.endIndex | 0) : (count + 1);
  if (endIndex <= startIndex) endIndex = count + 1;
  var chStars = 0, chMax = 0, ki;
  for (ki = startIndex; ki < endIndex; ki++) {
    chMax += 3;
    if (ki < count) chStars += (data.stars && data.stars[String(ki)]) | 0;
  }
  this.drawStar(pad + 10, y + 10, 11, true);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.orangeDeep;
  ctx.font = fontSpec(15, '700');
  ctx.fillText('本章 ' + chStars + ' / ' + chMax, pad + 28, y + 10);
  var gotW = ctx.measureText('本章 ' + chStars + ' / ' + chMax).width;
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.inkMuted;
  var tipRoom = W - pad - (pad + 28 + gotW + 16);
  fitFont(ctx, '重玩可以刷新星星', TYPE.caption, '700', tipRoom, TYPE.caption - 2);
  if (ctx.measureText('重玩可以刷新星星').width <= tipRoom) ctx.fillText('重玩可以刷新星星', W - pad, y + 10);
  y += 38;

  var bannerInset = (ads && ads.bannerBottomInset) ? ads.bannerBottomInset() : 0;
  var footerH = 34 + (insets.safeBottom || 0) + bannerInset;
  var noteY = H - footerH;
  var cols = W >= 400 ? 5 : 4, gap = 10;
  var gridW = W - pad * 2;
  var cellW = (gridW - gap * (cols - 1)) / cols;
  var cellH = Math.round(cellW * 0.98);

  // indices to show in this chapter
  var indices = [];
  for (ki = startIndex; ki < endIndex; ki++) {
    if (ki < count) indices.push({ index: ki, current: false });
    else if (ki === count) { indices.push({ index: ki, current: true }); break; }
    else break;
  }
  var tiles = indices.length;
  var rows = Math.ceil(Math.max(1, tiles) / cols);
  var viewTop = y - 4, viewBot = noteY - 10;
  var viewH = Math.max(80, viewBot - viewTop);
  var gridH = rows * cellH + gap * Math.max(0, rows - 1);
  var inner = 6, contentH = gridH + inner * 2;
  var maxScroll = Math.max(0, contentH - viewH);
  var scroll = data.scroll || 0;
  var gy = maxScroll > 0 ? viewTop + inner - scroll : viewTop + inner;
  this.collectionView = { x: 0, y: viewTop, w: W, h: viewH, maxScroll: maxScroll, rowStride: cellH + gap, cellH: cellH, inner: inner, perRow: cols };
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, viewTop, W, viewH);
  ctx.clip();
  for (var t = 0; t < tiles; t++) {
    var item = indices[t];
    var k = item.index;
    var c = t % cols, r = Math.floor(t / cols);
    var x0 = pad + c * (cellW + gap), y0 = gy + r * (cellH + gap);
    if (y0 > viewBot || y0 + cellH < viewTop) continue;
    var isCur = !!item.current;
    var hy0 = Math.max(viewTop, y0), hy1 = Math.min(viewBot, y0 + cellH);
    var vis = y0 < viewTop ? Math.max(0, (y0 + cellH - viewTop) / cellH) : 1;
    ctx.globalAlpha = vis * vis;
    if (hy1 - hy0 > 6) this.addHit('lvl_' + k, x0, hy0, cellW, hy1 - hy0, { index: k, current: isCur });
    var st = (data.stars && data.stars[String(k)]) | 0;
    var rule = data.variants ? data.variants(k) : null;
    if (isCur) {
      var gcur = ctx.createLinearGradient(0, y0, 0, y0 + cellH);
      gcur.addColorStop(0, COLORS.orangeBright); gcur.addColorStop(1, COLORS.orange);
      this.fillRound(x0, y0, cellW, cellH, 16, gcur, hexRgba(COLORS.orangeDeep, 0.5), 1.5);
    } else {
      this.fillRound(x0, y0, cellW, cellH, 16, '#FFFFFF', hexRgba(st === 3 ? COLORS.sunny : COLORS.orange, st === 3 ? 0.9 : 0.35), st === 3 ? 2 : 1.5);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isCur ? '#FFFFFF' : COLORS.orangeDeep;
    ctx.font = fontSpec(Math.round(cellW * 0.3), '700');
    ctx.fillText(String(k + 1), x0 + cellW / 2, y0 + cellH * 0.4);
    if (isCur) {
      ctx.font = fontSpec(Math.round(Math.max(TYPE.micro, cellW * 0.16)), '700');
      ctx.fillText('继续', x0 + cellW / 2, y0 + cellH * 0.76);
    } else {
      var sr = Math.max(5, cellW * 0.085);
      for (var si = 0; si < 3; si++) this.drawStar(x0 + cellW / 2 + (si - 1) * sr * 2.3, y0 + cellH * 0.76, sr, si < st);
    }
    if (rule) {
      var dr = Math.max(4, cellW * 0.07);
      var dotCol = isCur ? '#FFFFFF'
        : (rule === 'timed' || rule === 'limit' ? COLORS.danger
          : (rule === 'block' || rule === 'shape' ? '#B9A291'
            : (rule === 'ice' ? '#7EC8E8'
              : (rule === 'seed' || rule === 'mystery' ? COLORS.purple
                : (rule === 'lock' ? COLORS.sunny : COLORS.teal)))));
      ctx.fillStyle = dotCol;
      ctx.beginPath(); ctx.arc(x0 + cellW - dr - 6, y0 + dr + 6, dr, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (maxScroll > 0) {
    var bgc2 = COLORS.bg || '#FFF6E6';
    var fadeH2 = 22;
    if (scroll > 1) {
      var gt2 = ctx.createLinearGradient(0, viewTop, 0, viewTop + fadeH2);
      gt2.addColorStop(0, hexRgba(bgc2, 0.95)); gt2.addColorStop(1, hexRgba(bgc2, 0));
      ctx.fillStyle = gt2; ctx.fillRect(0, viewTop, W, fadeH2);
    }
    if (scroll < maxScroll - 1) {
      var gbm2 = ctx.createLinearGradient(0, viewBot - fadeH2, 0, viewBot);
      gbm2.addColorStop(0, hexRgba(bgc2, 0)); gbm2.addColorStop(1, hexRgba(bgc2, 0.95));
      ctx.fillStyle = gbm2; ctx.fillRect(0, viewBot - fadeH2, W, fadeH2);
    }
    var trackX = W - Math.max(6, pad * 0.35) - 2;
    var trackH = viewH - 16;
    var thumbH = Math.max(28, trackH * viewH / contentH);
    var spp = Math.max(0, Math.min(1, scroll / maxScroll));
    this.fillRound(trackX, viewTop + 8 + (trackH - thumbH) * spp, 4, thumbH, 2, hexRgba(COLORS.orange, 0.32));
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.inkMuted;
  fitFont(ctx, '彩点 = 特别关 · 重玩不影响闯关进度', TYPE.caption, '600', W - 32);
  ctx.fillText('彩点 = 特别关 · 重玩不影响闯关进度', W / 2, noteY + 6);
  this.drawToast();
};
