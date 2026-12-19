/**
 * Win overlay + finale parade view (Render mixin).
 * (Split out of the former js/render.js; code unchanged.)
 */
var logic = require('../core/index.js');
var host = require('../platform/host.js');
var Render = require('../ui/renderer.js').Render;
var ANIMAL_NAMES = require('../ui/theme.js').ANIMAL_NAMES;
var CLASSIC_ANIMALS = require('../ui/theme.js').CLASSIC_ANIMALS;
var COLORS = require('../ui/theme.js').COLORS;
var fillStickerText = require('../ui/theme.js').fillStickerText;
var fontSpec = require('../ui/theme.js').fontSpec;
var TYPE = require('../ui/theme.js').TYPE;
var fitFont = require('../ui/theme.js').fitFont;
var hexRgba = require('../ui/theme.js').hexRgba;

Render.prototype.drawWinOverlay = function (winMeta, wallet) {
  var ctx = this.ctx, W = this.W, H = this.H;
  winMeta = winMeta || {};
  wallet = wallet || {};
  var slide = 0;
  var dim = 0.42;
  if (this.transition && this.transition.kind === 'sheet') {
    var p = this.transition.progress != null ? this.transition.progress : 1;
    slide = (1 - p) * 24;
    dim = 0.42 * p;
  }
  // Soft cream frosted wash — match shared scrim strength
  this.drawScrim(Math.min(1, dim / 0.42));

  var replay = !!winMeta.replay;
  var canDouble = !replay && !!winMeta.canDouble && !winMeta.doubleClaimed;
  var hasStars = winMeta.stars != null;
  var hasTask = hasStars && (winMeta.task === true || winMeta.task === false); // 点名任务 result line
  var starsH = hasStars ? 74 + (hasTask ? 30 : 0) : 0;
  var cw = this.popupWidth();
  var ch = (replay ? 244 : (canDouble ? 324 : 272)) + starsH;
  var cx = (W - cw) / 2;
  var cy = (H - ch) / 2 + slide;

  this.drawPopupCard(cx, cy, cw, ch, 26, COLORS.sunny);

  // 游戏圈高光打卡入口 (右上角精致胶囊贴纸，与原生 GameClubButton 叠层)
  if (!replay && host.capabilities.gameClub) {
    var clubW = 72, clubH = 28;
    var clubX = cx + cw - clubW - 14, clubY = cy + 16;
    this.fillRound(clubX, clubY, clubW, clubH, clubH / 2, COLORS.orangeSoft, hexRgba(COLORS.orange, 0.45), 1.5);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fontSpec(12, '700');
    ctx.fillStyle = COLORS.orangeDeep;
    ctx.fillText('🐾 圈子打卡', clubX + clubW / 2, clubY + clubH / 2 + 0.5);
    this.addHit('win_gameclub', clubX, clubY, clubW, clubH);
    this.winClubRect = { x: clubX, y: clubY, w: clubW, h: clubH };
  } else {
    this.winClubRect = null;
  }

  // sticker bubble title — warm orange, celebratory (avoid warning red/pink)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = fontSpec(40, '700');
  fillStickerText(ctx, '过关', W / 2, cy + 22, {
    gap: 4,
    strokeWidth: 9,
    fill: COLORS.orangeDeep
  });
  var y0 = cy + 22;
  if (hasStars) {
    this.drawStarRow(W / 2, cy + 98, winMeta.stars, 19, winMeta.at || 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = COLORS.inkMuted;
    fitFont(ctx, this.winStatsLine(winMeta), TYPE.caption, '700', cw - 40);
    ctx.fillText(this.winStatsLine(winMeta), W / 2, cy + 126);
    if (hasTask) this.drawWinTaskLine(winMeta.task, W / 2, cy + 158, cw - 40);
    y0 += starsH;
  }

  // sunny pill message
  var perfectLimit = !replay && winMeta.rule === 'limit' && (winMeta.mistakes | 0) === 0 && !winMeta.relaxed && !winMeta.hinted;
  var msg = replay
    ? (winMeta.improved ? '新纪录！星星更多啦' : ('最佳成绩 ' + (winMeta.best | 0) + ' 星'))
    : (perfectLimit ? '零失误精准通关，太强啦！' : '太棒了，动物们都安家啦！');
  ctx.fillStyle = COLORS.orangeDeep;
  ctx.font = fontSpec(16, '700');
  ctx.textBaseline = 'top';
  ctx.fillText(msg, W / 2, y0 + 56);

  if (replay) {
    var bw = (cw - 48 - 12) / 2;
    var byR = y0 + 96;
    this.drawButton(cx + 24, byR, bw, 48, '再玩一次', 'secondary', 'win_retry');
    this.drawButton(cx + 24 + bw + 12, byR, bw, 48, '返回选关', 'orange', 'win_levels');
    return;
  }

  // hint reward chip — only claim +1 every HINT_CLEAR_EVERY clears
  var rewardLabel;
  var every = logic.HINT_CLEAR_EVERY || 5;
  var cleared = wallet.cleared || 0;
  var clearMilestone = cleared > 0 && cleared % every === 0;
  if (winMeta.hintGained > 0) {
    rewardLabel = '提示 +' + winMeta.hintGained;
  } else if (winMeta.capped && clearMilestone) {
    rewardLabel = '提示已满 ' + logic.HINT_CAP;
  } else {
    var rem = every - (cleared % every);
    if (rem <= 0 || rem > every) rem = every;
    rewardLabel = '再过 ' + rem + ' 关 +' + logic.HINT_CLEAR_REWARD;
  }
  var chipW = Math.min(200, cw - 48);
  var chipX = (W - chipW) / 2;
  this.fillRound(chipX, y0 + 90, chipW, 40, 20, COLORS.sunnySoft, COLORS.sunny, 2);
  ctx.fillStyle = '#B07A10';
  ctx.font = fontSpec(18, '700');
  ctx.textBaseline = 'middle';
  ctx.fillText(rewardLabel, W / 2, y0 + 110);

  ctx.fillStyle = COLORS.tealDeep;
  ctx.font = fontSpec(TYPE.caption, '700');
  ctx.textBaseline = 'top';
  ctx.fillText('库存 ' + (winMeta.hintsNow != null ? winMeta.hintsNow : wallet.hints || 0) + ' / ' + logic.HINT_CAP, W / 2, y0 + 144);

  if (canDouble) {
    var byDouble = y0 + 170;
    var byNext = byDouble + 54;
    this.drawButton(cx + 24, byDouble, cw - 48, 46, '📺 看视频领 2 次提示', 'orange', 'win_double', 16);
    this.drawButton(cx + 24, byNext, cw - 48, 42, '继续下一关', 'orangeSoft', 'win_next', 16);
  } else {
    var by = y0 + 176;
    this.drawButton(cx + 24, by, cw - 48, 48, '下一关', 'orange', 'win_next');
  }
};

/** 点名任务 result: teal ✓「点名任务完成」or a soft ring「点名任务未完成 · 重玩可拿第 3 星」. */
Render.prototype.drawWinTaskLine = function (done, cx, cy, maxW) {
  var ctx = this.ctx;
  var txt = done ? '点名任务完成' : '点名任务未完成 · 重玩可拿第 3 星';
  var r = 8, gap = 6;
  var fs = fitFont(ctx, txt, TYPE.caption, '700', maxW - r * 2 - gap);
  var tw = ctx.measureText(txt).width;
  var x0 = cx - (r * 2 + gap + tw) / 2;
  if (done) this.drawCheckDisc(x0 + r, cy, r, COLORS.teal, '#FFFFFF');
  else {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x0 + r, cy, r - 1, 0, Math.PI * 2);
    ctx.lineWidth = 1.75;
    ctx.strokeStyle = hexRgba(COLORS.inkFaint, 0.6);
    ctx.stroke();
    ctx.restore();
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = done ? COLORS.tealDeep : COLORS.inkFaint;
  ctx.font = fontSpec(fs, '700');
  ctx.fillText(txt, x0 + r * 2 + gap, cy + 1);
  ctx.textAlign = 'center';
};

/** "失误 1 · 用时 1:02 · 连击 ×5" (combo only when it happened). */
Render.prototype.winStatsLine = function (m) {
  var parts = ['失误 ' + (m.mistakes | 0), '用时 ' + logic.formatDuration(m.ms || 0)];
  if ((m.maxCombo | 0) >= 2) parts.push('连击 ×' + (m.maxCombo | 0));
  if (m.hinted) parts.push('用了提示');
  else if (m.relaxed) parts.push('不限时');
  return parts.join(' · ');
};

Render.prototype.startParade = function (names, leader, shinyName) {
  var bodies = [];
  // Parade uses the animals the player has collected (8 spots, cycled if fewer).
  // The companion (leader) takes the front-centre spot, a bit larger, with a crown.
  var pool = (names && names.length) ? names.slice() : CLASSIC_ANIMALS.slice();
  var hasLeader = !!leader && ANIMAL_NAMES.indexOf(leader) >= 0;
  if (hasLeader) pool = pool.filter(function (n) { return n !== leader; });
  if (!pool.length) pool = hasLeader ? [leader] : CLASSIC_ANIMALS.slice();
  logic.shuffle(pool);
  var order = [];
  var PARADE_SPOTS = 8;
  if (hasLeader) order.push(leader);
  for (var oi = 0; order.length < PARADE_SPOTS; oi++) order.push(pool[oi % pool.length]);
  var anchors = hasLeader
    ? [[0.50, 0.60], [0.30, 0.54], [0.70, 0.54], [0.22, 0.42], [0.78, 0.66], [0.46, 0.38], [0.36, 0.70], [0.64, 0.42]]
    : [[0.42, 0.58], [0.58, 0.52], [0.30, 0.48], [0.68, 0.62], [0.48, 0.38], [0.36, 0.68], [0.62, 0.42], [0.50, 0.72]];
  for (var i = 0; i < order.length; i++) {
    var a = anchors[i % anchors.length];
    bodies.push({
      name: order[i],
      ax: a[0], ay: a[1],
      x: (Math.random() - 0.5) * 6,
      y: -(10 + (i % 4) * 5),
      vx: (Math.random() - 0.5) * 28,
      vy: -(220 + (i % 5) * 28),
      hopTimer: i * 0.12,
      hopPeriod: 0.58 + (i % 5) * 0.06 + Math.random() * 0.08,
      squash: 1, squashVel: 0,
      leashX: 10 + Math.random() * 8,
      scale: (hasLeader && i === 0) ? 1.22 : 0.92 + Math.random() * 0.18,
      lead: hasLeader && i === 0
    });
  }
  // 闪光版: one body of that animal sparkles (swap a non-leader spot in if it is missing)
  if (shinyName && ANIMAL_NAMES.indexOf(shinyName) >= 0 && bodies.length) {
    var sb = null;
    for (var si = 0; si < bodies.length; si++) if (bodies[si].name === shinyName) { sb = bodies[si]; break; }
    if (!sb) { sb = bodies[bodies.length > 1 ? 1 : 0]; if (!sb.lead) sb.name = shinyName; }
    if (sb.name === shinyName) sb.shiny = true;
  }
  this.paradeBodies = bodies;
  this.paradeRunning = true;
};

Render.prototype.stopParade = function () {
  this.paradeRunning = false;
  this.paradeBodies = [];
  this.confetti = [];
};

Render.prototype.updateParade = function (dt) {
  if (!this.paradeRunning) return;
  if (dt > 0.05) dt = 0.05;
  var g = 980, floor = 0, restitution = 0.42, airDrag = 0.995, groundFriction = 0.88;
  var steps = dt > 0.016 ? 2 : 1;
  var h = dt / steps;
  for (var s = 0; s < steps; s++) {
    for (var i = 0; i < this.paradeBodies.length; i++) {
      var b = this.paradeBodies[i];
      b.hopTimer -= h;
      if (b.hopTimer <= 0 && b.y >= floor - 0.5 && b.vy >= -12) {
        b.vy = -(260 + Math.random() * 80);
        b.vx += (Math.random() - 0.5) * 36;
        b.hopTimer = b.hopPeriod + (Math.random() - 0.5) * 0.07;
        b.squash = 1.06; b.squashVel = 0;
      }
      b.vy += g * h; b.vx *= airDrag; b.x += b.vx * h; b.y += b.vy * h;
      if (b.y >= floor) {
        b.y = floor;
        if (b.vy > 0) {
          var impact = b.vy;
          b.vy = -b.vy * restitution; b.vx *= groundFriction;
          b.squash = Math.max(0.90, 1 - impact / 1600); b.squashVel = 0;
          if (Math.abs(b.vy) < 28) b.vy = 0;
        }
      }
      var force = (1 - b.squash) * 28 - b.squashVel * 8.5;
      b.squashVel += force * h; b.squash += b.squashVel * h;
      if (b.squash < 0.88) b.squash = 0.88;
      if (b.squash > 1.08) b.squash = 1.08;
      b.vx -= b.x * 0.55 * h;
      if (Math.abs(b.x) > (b.leashX || 14)) b.vx -= Math.sign(b.x) * 55 * h;
    }
  }
};

Render.prototype.drawFinale = function (cleared, opts) {
  opts = opts || {};
  var ctx = this.ctx, W = this.W, H = this.H;
  this.clearHitZones();
  this.drawBg();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = fontSpec(34, '700');
  fillStickerText(ctx, '太棒了!', W / 2, H * 0.12, {
    gap: 2,
    strokeWidth: 8,
    fill: '#E84A6A'
  });
  ctx.fillStyle = COLORS.inkMuted;
  ctx.font = fontSpec(TYPE.body, '600');
  // Unlock cadence shares the 10-clear finale — tip that a new friend card follows.
  var sub = opts.newFriend
    ? ('已连过 ' + cleared + ' 关 · 继续玩收下新伙伴')
    : ('已连过 ' + cleared + ' 关 · 小动物们来庆祝啦');
  ctx.fillText(sub, W / 2, H * 0.12 + 44);
  if (opts.stars != null) this.drawStarRow(W / 2, H * 0.12 + 92, opts.stars, 17, opts.starsAt || 0);
  if (opts.stars != null && (opts.task === true || opts.task === false)) this.drawWinTaskLine(opts.task, W / 2, H * 0.12 + 122, W - 48);

  var sizeBase = Math.min(68, W * 0.14);
  // leader (companion) is drawn last so it stays in front
  var drawList = this.paradeBodies.filter(function (pb) { return !pb.lead; }).concat(this.paradeBodies.filter(function (pb) { return pb.lead; }));
  for (var i = 0; i < drawList.length; i++) {
    var b = drawList[i];
    var size = sizeBase * b.scale;
    var px = b.ax * W + b.x;
    var py = b.ay * H + b.y;
    var sy = b.squash, sx = 1 + (1 - sy) * 0.55;
    var img = this.animalImgs[b.name];
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(sx, sy);
    if (img && img.width) {
      this._drawAnimalSticker(b.name, -size / 2, -size / 2, size, !!b.shiny);
    } else {
      ctx.font = size * 0.7 + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🐾', 0, 0);
    }
    ctx.restore();
    if (b.lead) this._drawCrown(px, py - size * 0.62 * sy, Math.max(16, size * 0.3));
  }
  this.drawConfetti();
  this.drawButton(W * 0.15, H * 0.82, W * 0.7, 52, '继续玩', 'primary', 'finale_continue');
};

