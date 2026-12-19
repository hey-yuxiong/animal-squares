/**
 * Collection (动物图鉴) scene view, animal sheet and unlock card (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var meta = require('../core/meta.js');
var host = require('../platform/host.js');
var Render = require('../ui/renderer.js').Render;
var COLORS = require('../ui/theme.js').COLORS;
var fillStickerText = require('../ui/theme.js').fillStickerText;
var fontSpec = require('../ui/theme.js').fontSpec;
var TYPE = require('../ui/theme.js').TYPE;
var fitFont = require('../ui/theme.js').fitFont;
var hexRgba = require('../ui/theme.js').hexRgba;

/**
 * 图鉴页 (secondary screen). data = { order, unlocked, cleared, total }
 * Back = ‹ chevron sticker in the same corner slot as the play screen.
 */
Render.prototype.drawCollection = function (data) {
  var ctx = this.ctx, W = this.W, H = this.H;
  this.clearHitZones();
  this.theme = null;
  this.drawBg();
  var insets = this.insets;
  var iconPos = this.cornerIconPos();
  var btn = iconPos.size || 46;
  var rightLimit = iconPos.rightLimit != null ? iconPos.rightLimit : (W - iconPos.x);
  this.drawNavButton(iconPos.x, iconPos.y, btn, 'coll_home', 'collection'); // see scenes/nav.js
  // Title sits in the header row, left-aligned after the home button so it never runs under the capsule
  var titleX = iconPos.x + btn + 12;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = fontSpec(iconPos.alignedWithCapsule ? 21 : 24, '700');
  fillStickerText(ctx, '动物图鉴', titleX, iconPos.y + btn / 2, { gap: 1.5, strokeWidth: 6, fill: COLORS.orangeDeep, align: 'left' });
  this.drawCornerHintsChip(data.wallet, 'hints_chip');

  // 游戏圈图鉴攻略专属入口 (与原生 GameClubButton openlink 叠层，自动避开微信胶囊)
  var clubW = iconPos.alignedWithCapsule ? 68 : 78, clubH = 30;
  var clubX = rightLimit - btn - clubW - 8;
  var clubY = iconPos.y + (btn - clubH) / 2;
  if (host.capabilities.gameClub && clubX >= titleX + 86) {
    this.fillRound(clubX, clubY, clubW, clubH, clubH / 2, COLORS.orangeSoft, hexRgba(COLORS.orange, 0.45), 1.5);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fontSpec(11.5, '700');
    ctx.fillStyle = COLORS.orangeDeep;
    ctx.fillText(iconPos.alignedWithCapsule ? '🐾 攻略' : '🐾 图鉴攻略', clubX + clubW / 2, clubY + clubH / 2 + 0.5);
    this.addHit('collection_gameclub', clubX, clubY, clubW, clubH);
    this.collClubRect = { x: clubX, y: clubY, w: clubW, h: clubH };
  } else {
    this.collClubRect = null;
  }

  var total = data.total, n = data.unlocked;
  var pad = Math.max(20, W * 0.06);
  var y = iconPos.y + btn + 20;
  // progress row
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.orangeDeep;
  ctx.font = fontSpec(15, '700');
  var prog = '已收集 ' + n + ' / ' + total;
  ctx.fillText(prog, pad, y + 10);
  var pw = ctx.measureText(prog).width;
  // 「闪光 n/16」 on the right of the bar (dropped on very narrow screens)
  var shinyTxt = '闪光 ' + (data.shinyCount | 0) + '/' + total;
  ctx.font = fontSpec(TYPE.caption, '700');
  var stw = ctx.measureText(shinyTxt).width + 18;
  if (W - pad * 2 - pw - 12 - stw - 10 < 60) stw = 0;
  ctx.font = fontSpec(15, '700');
  var barX = pad + pw + 12, barW = W - pad - barX - (stw ? stw + 10 : 0), barH = 10;
  if (stw) {
    var sxr = W - pad;
    ctx.textAlign = 'right';
    ctx.fillStyle = (data.shinyCount | 0) > 0 ? '#D98A14' : COLORS.inkMuted;
    ctx.font = fontSpec(TYPE.caption, '700');
    ctx.fillText(shinyTxt, sxr, y + 10);
    this._drawSparkle(sxr - stw + 7, y + 10, 7, 1, (data.shinyCount | 0) > 0 ? '#FFC23A' : '#E8D6C2');
    ctx.textAlign = 'left';
    ctx.font = fontSpec(15, '700');
  }
  this.fillRound(barX, y + 5, barW, barH, barH / 2, COLORS.orangeSoft, hexRgba(COLORS.orange, 0.25), 1);
  if (n > 0) {
    var gb = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    gb.addColorStop(0, COLORS.sunny);
    gb.addColorStop(1, COLORS.orange);
    this.fillRound(barX, y + 5, Math.max(barH, barW * n / total), barH, barH / 2, gb);
  }
  y += 34;

  // footer note
  var footerH = 34 + (insets.safeBottom || 0);
  var noteY = H - footerH;
  var nextTxt;
  if (n >= total) nextTxt = '全部集齐啦！小伙伴们都在陪你闯关';
  else {
    var need = meta.unlockAtClears(n) - (data.cleared | 0);
    nextTxt = '再通关 ' + Math.max(1, need) + ' 关，解锁下一位伙伴';
  }

  // grid: 2 columns, fixed comfortable card height; scrolls vertically when it
  // does not fit (16 animals). The list is clipped between the progress row and
  // the footer note; the home button / title stay fixed above it.
  var cols = 2, rows = Math.ceil(total / cols);
  var gap = 12;
  var gridW = W - pad * 2;
  var cellW = (gridW - gap * (cols - 1)) / cols;
  var viewTop = y - 4;
  var viewBot = noteY - 10;
  var viewH = Math.max(80, viewBot - viewTop);
  var cellH = Math.max(72, Math.min(96, cellW * 0.62));
  var gridH = rows * cellH + gap * (rows - 1);
  var inner = 6; // breathing room so card borders / shadows are never clipped at rest
  var contentH = gridH + inner * 2;
  var maxScroll = Math.max(0, contentH - viewH);
  var scroll = data.scroll || 0; // may overshoot slightly (rubber band) while dragging
  var gy = maxScroll > 0 ? viewTop + inner - scroll : viewTop + Math.max(inner, (viewH - gridH) * 0.3);
  this.collectionView = {
    x: 0, y: viewTop, w: W, h: viewH, maxScroll: maxScroll,
    rowStride: cellH + gap, cellH: cellH, inner: inner
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, viewTop, W, viewH);
  ctx.clip();
  for (var k = 0; k < total; k++) {
    var name = data.order[k];
    var on = k < n;
    var c = k % cols, r = Math.floor(k / cols);
    var x0 = pad + c * (cellW + gap);
    var y0 = gy + r * (cellH + gap);
    if (y0 > viewBot || y0 + cellH < viewTop) continue; // off-screen
    // tap target = visible part of the card only (main.js decides tap vs scroll)
    var hy0 = Math.max(viewTop, y0), hy1 = Math.min(viewBot, y0 + cellH);
    if (hy1 - hy0 > 6) this.addHit('collcard_' + k, x0, hy0, cellW, hy1 - hy0, { index: k, name: name, unlocked: on });
    var isComp = on && data.companion === name;
    this.fillRound(x0, y0, cellW, cellH, 18, on ? '#FFFFFF' : 'rgba(255,255,255,0.55)',
      hexRgba(on ? COLORS.orange : '#D9C2AE', isComp ? 0.85 : (on ? 0.4 : 0.35)), isComp ? 2.5 : (on ? 2 : 1.5));
    var art = Math.min(cellH - 18, cellW * 0.42);
    var ax = x0 + 12 + art / 2;
    var ay = y0 + cellH / 2;
    if (on) {
      ctx.fillStyle = hexRgba(COLORS.sunny, 0.22);
      ctx.beginPath(); ctx.arc(ax, ay, art * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    var hasShiny = on && data.shiny && data.shiny.indexOf(name) >= 0;
    this._drawCollectionAnimal(name, ax, ay, art, on);
    if (hasShiny) {
      // small sparkle badge on the art's top-left (crown keeps the top-right)
      var bsx = ax - art * 0.38, bsy = ay - art * 0.36, br = Math.max(9, art * 0.17);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.arc(bsx, bsy, br * 0.95, 0, Math.PI * 2); ctx.fill();
      this._drawSparkle(bsx, bsy, br * 0.82, 1, '#FFC23A');
    }
    if (isComp) {
      // 伙伴 crown on the art's top-right (soft white halo so it reads on any animal)
      var cs = Math.max(14, art * 0.3), ccx = ax + art * 0.36, ccy = ay - art * 0.38;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.arc(ccx, ccy, cs * 0.66, 0, Math.PI * 2); ctx.fill();
      this._drawCrown(ccx, ccy + 0.5, cs * 0.82);
    }
    var tx = ax + art / 2 + 10;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = on ? COLORS.orangeDeep : '#B9A291';
    var cn = on ? (meta.ANIMAL_CN[name] || name) : '？？？';
    var fs = cellH < 76 ? 15 : 17;
    var room = x0 + cellW - 8 - tx;
    ctx.font = fontSpec(fs, '700');
    while (fs > 12 && ctx.measureText(cn).width > room) { fs--; ctx.font = fontSpec(fs, '700'); }
    ctx.fillText(cn, tx, ay - 10);
    ctx.fillStyle = on ? COLORS.inkMuted : '#C4AE9D';
    var at = meta.unlockAtClears(k);
    var sub = at === 0 ? '初始伙伴' : (on ? ('第 ' + at + ' 关结识') : ('通关 ' + at + ' 关解锁'));
    var sfs = TYPE.micro;
    ctx.font = fontSpec(sfs, '600');
    if (ctx.measureText(sub).width > room) sub = sub.replace(/ /g, ''); // narrow phones: drop the spaces first
    while (sfs > 10 && ctx.measureText(sub).width > room) { sfs--; ctx.font = fontSpec(sfs, '600'); }
    ctx.fillText(sub, tx, ay + 12);
  }
  ctx.restore();
  if (maxScroll > 0) {
    // soft edge fades hint that there is more, plus a slim rounded scroll thumb
    var bgc = COLORS.bg || '#FFF6E6';
    var fadeH = 14;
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
    var trackX = W - Math.max(6, pad * 0.35) - 2;
    var trackH = viewH - 16;
    var thumbH = Math.max(28, trackH * viewH / contentH);
    var sp = Math.max(0, Math.min(1, scroll / maxScroll));
    this.fillRound(trackX, viewTop + 8 + (trackH - thumbH) * sp, 4, thumbH, 2, hexRgba(COLORS.orange, 0.32));
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.inkMuted;
  fitFont(ctx, nextTxt, TYPE.caption, '600', W - 32);
  ctx.fillText(nextTxt, W / 2, noteY + 6);
  this.drawToast();
};

/** Soft "小档案" fact box. Returns its height. */
Render.prototype._drawFactBox = function (x, y, w, fact, fontPx) {
  var ctx = this.ctx;
  var fs = fontPx || TYPE.body;
  ctx.font = fontSpec(fs, '600');
  var innerW = w - 28;
  var lines = this._wrapLines(fact, innerW, 2);
  while (fs > 11 && lines.some(function (l) { return ctx.measureText(l).width > innerW; })) {
    fs--; ctx.font = fontSpec(fs, '600'); lines = this._wrapLines(fact, innerW, 2);
  }
  var lh = Math.round(fs * 1.45);
  var h = 30 + lines.length * lh + 8;
  this.fillRound(x, y, w, h, 14, hexRgba(COLORS.sunny, 0.16), hexRgba(COLORS.orange, 0.22), 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.orange;
  ctx.font = fontSpec(TYPE.caption, '700');
  ctx.fillText('动物小档案', x + 14, y + 15);
  ctx.fillStyle = COLORS.inkBody;
  ctx.font = fontSpec(fs, '600');
  ctx.textAlign = 'center';
  for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], x + w / 2, y + 30 + lh * (i + 0.5));
  return h;
};

/**
 * 图鉴 detail sheet for an unlocked animal. info = { name, index, metAt, isCompanion }.
 * Hits: animal_backdrop (scrim → close), animal_close (×), animal_set (设为伙伴).
 * Already the companion → disabled 「当前伙伴」 (id contains _disabled → not a button).
 */
Render.prototype.drawAnimalSheet = function (info) {
  var ctx = this.ctx, W = this.W, H = this.H;
  var p = 1;
  if (this.transition && this.transition.kind === 'sheet') p = this.transition.progress != null ? this.transition.progress : 1;
  this.drawScrim(p);
  this.addHit('animal_backdrop', 0, 0, W, H);
  var name = info.name;
  var cw = this.popupWidth();
  var ins = this.insets || {};
  var top = (ins.safeTop || 20) + 8, bottom = H - (ins.safeBottom || 0) - 8;
  // measure the fact box first so the card hugs its content
  ctx.font = fontSpec(TYPE.body, '600');
  var factLines = this._wrapLines(meta.ANIMAL_FACT[name] || '', cw - 40 - 28, 2).length;
  var factH = 30 + factLines * Math.round(TYPE.body * 1.45) + 8;
  var art = H < 620 ? 88 : 100;
  // 伙伴足迹 (1–2 small lines under the fact) + 闪光 chip when collected
  var fpParts = info.footprint || [];
  var fpLines = [];
  if (fpParts.length) {
    var fpMax = cw - 48, fpFs = TYPE.caption;
    ctx.font = fontSpec(fpFs, '600');
    var one = fpParts.join(' · ');
    while (fpFs > 11 && ctx.measureText(one).width > fpMax) { fpFs--; ctx.font = fontSpec(fpFs, '600'); }
    if (ctx.measureText(one).width <= fpMax) fpLines = [one];
    else { fpFs = TYPE.caption; fpLines = [fpParts[0], fpParts.slice(1).join(' · ')].filter(Boolean); }
  }
  var fpH = fpLines.length ? 8 + fpLines.length * 18 : 0;
  var chipH = info.shiny ? 40 : 0;
  var ch = 22 + art + 14 + 30 + 22 + 14 + factH + fpH + chipH + 18 + 46 + 22;
  var cx = (W - cw) / 2;
  var cy = Math.max(top, Math.min(bottom - ch, (H - ch) / 2)) + (1 - p) * 28;
  this.drawPopupCard(cx, cy, cw, ch, 26, COLORS.sunny);
  this.addHit('animal_card_disabled', cx, cy, cw, ch); // taps on the card itself do nothing
  // close ×
  var xs = 32, xx = cx + cw - xs - 12, xy = cy + 12;
  this.drawIconButton(xx, xy, xs, COLORS.orange, 'animal_close', function (gx, gy, gs) {
    var c2 = this.ctx, r = gs * 0.22;
    c2.save();
    c2.strokeStyle = COLORS.orangeDeep;
    c2.lineWidth = 2.4;
    c2.lineCap = 'round';
    c2.beginPath();
    c2.moveTo(gx - r, gy - r); c2.lineTo(gx + r, gy + r);
    c2.moveTo(gx + r, gy - r); c2.lineTo(gx - r, gy + r);
    c2.stroke();
    c2.restore();
  });
  var ay = cy + 22 + art / 2;
  ctx.fillStyle = hexRgba(COLORS.sunny, 0.3);
  ctx.beginPath(); ctx.arc(W / 2, ay, art * 0.56, 0, Math.PI * 2); ctx.fill();
  this._drawCollectionAnimal(name, W / 2, ay, art, true, info.shiny && info.shinyView);
  if (info.isCompanion) this._drawCrown(W / 2 + art * 0.36, ay - art * 0.42, 22);
  var ny = cy + 22 + art + 14;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = fontSpec(24, '700');
  fillStickerText(ctx, meta.ANIMAL_CN[name] || name, W / 2, ny, { gap: 2, strokeWidth: 6, fill: COLORS.orangeDeep });
  ctx.fillStyle = COLORS.inkMuted;
  ctx.font = fontSpec(TYPE.caption, '600');
  ctx.textBaseline = 'middle';
  var met = info.metAt > 0 ? ('第 ' + info.metAt + ' 关结识') : '初始伙伴';
  ctx.fillText(met + (info.isCompanion ? ' · 你的伙伴' : ''), W / 2, ny + 30 + 11);
  var fy = ny + 30 + 22 + 14;
  var fh = this._drawFactBox(cx + 20, fy, cw - 40, meta.ANIMAL_FACT[name] || '', TYPE.body);
  var by = fy + fh + 18;
  if (fpLines.length) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.inkMuted;
    ctx.font = fontSpec(fpFs, '600');
    for (var fi = 0; fi < fpLines.length; fi++) ctx.fillText(fpLines[fi], W / 2, fy + fh + 8 + 9 + fi * 18);
    by += fpH;
  }
  if (info.shiny) {
    // 闪光已收集 chip — tap to preview the shiny look (toggles the art)
    var chipTxt = '闪光已收集 · ' + (info.shinyView ? '看原色' : '看闪光');
    ctx.font = fontSpec(TYPE.caption, '700');
    var chw = ctx.measureText(chipTxt).width + 44, chx = W / 2 - chw / 2, chy = by - 6;
    this.fillRound(chx, chy, chw, 32, 16, info.shinyView ? 'rgba(255,214,90,0.32)' : 'rgba(255,214,90,0.18)', 'rgba(232,150,42,0.45)', 1.2);
    this._drawSparkle(chx + 17, chy + 16, 8, 1, '#FFC23A');
    ctx.fillStyle = '#C77A10';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(chipTxt, chx + 30, chy + 16.5);
    this.addHit('animal_shiny', chx, chy - 4, chw, 40);
    by += chipH;
  }
  if (info.isCompanion) this.drawButton(cx + 24, by, cw - 48, 46, '当前伙伴', 'disabled', 'animal_set_disabled');
  else this.drawButton(cx + 24, by, cw - 48, 46, '设为伙伴', 'orange', 'animal_set');
  this.animalSheetRect = { x: cx, y: cy, w: cw, h: ch };
};

/** Gentle unlock card after the milestone flow. Buttons: unlock_ok / unlock_view. */
Render.prototype.drawUnlockSheet = function (name, countNow, total) {
  var ctx = this.ctx, W = this.W, H = this.H;
  var p = 1;
  if (this.transition && this.transition.kind === 'sheet') {
    p = this.transition.progress != null ? this.transition.progress : 1;
  }
  this.drawScrim(p);
  // Own hit layer: ignore the play/win controls underneath (only unlock_* buttons count)
  this.clearHitZones();
  this.addHit('unlock_backdrop_disabled', 0, 0, W, H);
  var cw = this.popupWidth();
  var fact = meta.ANIMAL_FACT[name] || '';
  ctx.font = fontSpec(TYPE.caption, '600');
  var factH = fact ? 30 + this._wrapLines(fact, cw - 48 - 28, 2).length * Math.round(TYPE.caption * 1.45) + 8 : 0;
  var ch = 338 + (fact ? factH + 12 : 0);
  var cx = (W - cw) / 2;
  var ins = this.insets || {};
  var cy = Math.max((ins.safeTop || 20) + 8, (H - ch) / 2) + (1 - p) * 28;
  this.drawPopupCard(cx, cy, cw, ch, 26, COLORS.sunny);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = fontSpec(26, '700');
  fillStickerText(ctx, '新伙伴加入', W / 2, cy + 24, { gap: 2, strokeWidth: 7, fill: COLORS.orangeDeep });
  var art = 104;
  var ay = cy + 70 + art / 2;
  ctx.fillStyle = hexRgba(COLORS.sunny, 0.3);
  ctx.beginPath(); ctx.arc(W / 2, ay, art * 0.56, 0, Math.PI * 2); ctx.fill();
  this._drawCollectionAnimal(name, W / 2, ay, art, true);
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLORS.orangeDeep;
  ctx.font = fontSpec(18, '700');
  ctx.fillText((meta.ANIMAL_CN[name] || name) + ' 来陪你闯关啦', W / 2, cy + 186);
  ctx.fillStyle = COLORS.inkMuted;
  ctx.font = fontSpec(TYPE.caption, '600');
  ctx.fillText('图鉴 ' + countNow + ' / ' + total + (countNow < total ? ' · 每 10 关结识一位' : ' · 全部集齐'), W / 2, cy + 214);
  var by = cy + 244;
  if (fact) by += this._drawFactBox(cx + 24, cy + 240, cw - 48, fact, TYPE.caption) + 12;
  var bw = (cw - 48 - 12) / 2;
  this.drawButton(cx + 24, by, bw, 46, '看图鉴', 'orangeSoft', 'unlock_view');
  this.drawButton(cx + 24 + bw + 12, by, bw, 46, '收下啦', 'orange', 'unlock_ok');
};

