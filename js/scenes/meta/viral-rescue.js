/**
 * 好友求助与解谜协同裂变模块 (Viral Rescue & Friend Help)
 */

var boost = require('../boost.js');
var theme = require('../../ui/theme.js');
var fontSpec = theme.fontSpec || function (size, weight) { return (weight || 'normal') + ' ' + size + 'px sans-serif'; };
var rescueCard = require('./rescue-card.js');

// 内部统一手绘风格紫色胶囊消息提示 (优先使用引擎内部游戏级手绘紫色胶囊)
function showGameToast(G, title, duration) {
  if (!title) return;
  var d = Math.max(5000, duration || 5000);
  var r = (G && G.renderer) || (G && G.render);
  if (r && typeof r.showToast === 'function') {
    try { r.showToast(title, true, d); return; } catch (e) {}
  }
  if (G && typeof G.showToast === 'function') {
    try { G.showToast(title, true, d); return; } catch (e) {}
  }
}
function playSparkleSound() {
  try {
    var audio = require('../../platform/audio.js');
    if (audio && typeof audio.playSparkleSound === 'function') audio.playSparkleSound();
  } catch (e) {}
}

// 健壮提取当前纯数字关卡索引 (0-based)，彻底杜绝 explicitLvl 或 state.level 为对象时的 [object Object]
function extractLevelIndex(G, explicitLvl) {
  if (typeof explicitLvl === 'number' && !isNaN(explicitLvl)) return Math.max(0, Math.floor(explicitLvl));
  if (typeof explicitLvl === 'string' && /^\d+$/.test(explicitLvl.trim())) return Math.max(0, parseInt(explicitLvl.trim(), 10));

  if (explicitLvl && typeof explicitLvl === 'object') {
    if (typeof explicitLvl.puzzleIndex === 'number' && !isNaN(explicitLvl.puzzleIndex)) return Math.max(0, Math.floor(explicitLvl.puzzleIndex));
    if (typeof explicitLvl.index === 'number' && !isNaN(explicitLvl.index)) return Math.max(0, Math.floor(explicitLvl.index));
    if (typeof explicitLvl.id === 'number' && !isNaN(explicitLvl.id)) return Math.max(0, Math.floor(explicitLvl.id));
    if (typeof explicitLvl.id === 'string') {
      var matchLvl = explicitLvl.id.match(/\d+/);
      if (matchLvl) return Math.max(0, parseInt(matchLvl[0], 10));
    }
    if (typeof explicitLvl.lvl === 'number' && !isNaN(explicitLvl.lvl)) return Math.max(0, Math.floor(explicitLvl.lvl));
  }

  var state = G && G.state;
  if (!state) return 0;
  if (typeof state.puzzleIndex === 'number' && !isNaN(state.puzzleIndex)) return Math.max(0, Math.floor(state.puzzleIndex));
  if (typeof state.levelIndex === 'number' && !isNaN(state.levelIndex)) return Math.max(0, Math.floor(state.levelIndex));
  if (typeof state.rescueTargetLevel === 'number' && !isNaN(state.rescueTargetLevel)) return Math.max(0, Math.floor(state.rescueTargetLevel));
  if (typeof state.level === 'number' && !isNaN(state.level)) return Math.max(0, Math.floor(state.level));
  if (state.level && typeof state.level === 'object') {
    if (typeof state.level.index === 'number' && !isNaN(state.level.index)) return Math.max(0, Math.floor(state.level.index));
    if (typeof state.level.id === 'number' && !isNaN(state.level.id)) return Math.max(0, Math.floor(state.level.id));
    if (typeof state.level.id === 'string') {
      var match = state.level.id.match(/\d+/);
      if (match) return Math.max(0, parseInt(match[0], 10));
    }
  }

  var wallet = G.wallet || state.wallet;
  if (wallet && typeof wallet.cleared === 'number' && !isNaN(wallet.cleared)) return Math.max(0, Math.floor(wallet.cleared));
  return 0;
}

// 编码当前已放置的领地矩形为紧凑短串 (保持 4 元组高压缩格式如 "0,0,2,2_2,0,2,1")
function encodeBoardPlaced(placed) {
  if (!placed || !placed.length) return '';
  var list = [];
  for (var i = 0; i < placed.length; i++) {
    var p = placed[i];
    if (p && p.r != null && p.c != null && p.w != null && p.h != null) {
      list.push([p.r, p.c, p.w, p.h].join(','));
    }
  }
  return list.join('_');
}

// 解码紧凑短字符串还原为矩形数组
function decodeBoardPlaced(str) {
  if (!str || typeof str !== 'string') return [];
  var items = str.split('_');
  var placed = [];
  for (var i = 0; i < items.length; i++) {
    var parts = items[i].split(',');
    if (parts.length >= 4) {
      var r = parseInt(parts[0], 10);
      var c = parseInt(parts[1], 10);
      var w = parseInt(parts[2], 10);
      var h = parseInt(parts[3], 10);
      if (!isNaN(r) && !isNaN(c) && !isNaN(w) && !isNaN(h)) {
        placed.push({ r: r, c: c, w: w, h: h });
      }
    }
  }
  return placed;
}

// 实时截取当前残局 (优先生成独立 5:4 黄金卡片)
function capturePuzzleSnapshot(G, lvlDisplay) {
  var offCard = rescueCard.renderRescueShareCard(G, lvlDisplay);
  if (offCard) return offCard;

  // 兜底方案：强制关闭任何弹窗并立即同步重绘，杜绝捕获弹窗
  try {
    if (G && G.state) {
      G.state.modal = null;
      G.state.transition = null;
    }
    if (G && typeof G.render === 'function') {
      try { G.render(); } catch (e) {}
    } else if (G && G.renderer && typeof G.renderer.drawPlay === 'function' && G.state) {
      try { G.renderer.drawPlay(G.state, G.wallet || {}); } catch (e) {}
    }

    var c = (G && (G.canvas || (G.renderer && G.renderer.canvas))) || (typeof canvas !== 'undefined' ? canvas : null);
    if (c && typeof c.toTempFilePathSync === 'function') {
      var layout = G && G.renderer && G.renderer.boardLayout;
      var clipX = 0;
      var clipY = 0;
      var clipW = c.width;
      var clipH = Math.round(c.width * 0.8);
      if (layout && layout.w > 0 && layout.h > 0) {
        var pad = 16;
        clipX = Math.max(0, Math.round(layout.x - pad));
        clipY = Math.max(0, Math.round(layout.y - pad));
        clipW = Math.min(c.width - clipX, Math.round(layout.w + pad * 2));
        clipH = Math.min(c.height - clipY, Math.round(layout.h + pad * 2));
      }
      return c.toTempFilePathSync({
        x: clipX,
        y: clipY,
        width: clipW,
        height: clipH,
        destWidth: Math.min(800, clipW),
        destHeight: Math.min(640, clipH),
        fileType: 'png'
      });
    }
  } catch (e) {}
  return 'images/share/share-default.jpg';
}

// 解析微信启动参数
function parseQuery(rawQuery) {
  if (!rawQuery) return {};
  if (typeof rawQuery === 'object') return rawQuery;
  if (typeof rawQuery !== 'string') return {};
  var query = {}, cleanStr = rawQuery.charAt(0) === '?' ? rawQuery.slice(1) : rawQuery;
  var pairs = cleanStr.split('&');
  for (var i = 0; i < pairs.length; i++) {
    var p = pairs[i];
    if (!p) continue;
    var eq = p.indexOf('='), k = eq < 0 ? p : p.slice(0, eq), v = eq < 0 ? '' : p.slice(eq + 1);
    try { k = decodeURIComponent(k); } catch (e) {}
    try { v = decodeURIComponent(v); } catch (e) {}
    if (k) query[k] = v;
  }
  return query;
}

// 发起微信好友求助（玩家 A 卡关时调用，直接发起纯净关卡挑战）
function shareLevelRescue(G, level) {
  var state = G && G.state;
  var rawLvl = extractLevelIndex(G, level);
  var lvl = (typeof rawLvl === 'number' && !isNaN(rawLvl)) ? Math.max(0, Math.floor(rawLvl)) : 0;
  var lvlDisplay = lvl + 1;
  var title = '🐾 第 ' + lvlDisplay + ' 关小动物领地怎么分？快来帮帮我！';
  var query = 'from=rescue&lvl=' + lvl;

  // 1. 彻底关闭提示弹窗，重置过渡动画，露出纯净棋盘画面
  if (state) {
    state.modal = null;
    state.transition = null;
  }
  if (G && typeof G.closeModal === 'function') {
    try { G.closeModal(); } catch (e) {}
  }
  if (G && typeof G.render === 'function') {
    try { G.render(); } catch (e) {}
  }

  // 2. 生成纯净 5:4 黄金比例的关卡分享卡片
  var snapshotImg = capturePuzzleSnapshot(G, lvlDisplay);
  if (typeof wx !== 'undefined' && typeof wx.shareAppMessage === 'function') {
    try {
      wx.shareAppMessage({ title: title, query: query, imageUrl: snapshotImg });
      showGameToast(G, '已唤起好友求助～');
    } catch (e) {}
  } else {
    showGameToast(G, '模拟唤起：向好友求助第 ' + lvlDisplay + ' 关');
  }
}

// 协助通关后告知好友（二次回流分享）
function shareRescueSuccess(G) {
  var state = G && G.state;
  var rawLvl = extractLevelIndex(G, state && state.rescueTargetLevel);
  var lvl = (typeof rawLvl === 'number' && !isNaN(rawLvl)) ? Math.max(0, Math.floor(rawLvl)) : 0;
  var lvlDisplay = lvl + 1;
  var title = '🎉 我已经帮你解开第 ' + lvlDisplay + ' 关啦，快来看看！';
  var query = 'from=rescue_done&lvl=' + lvl;
  var snapshotImg = capturePuzzleSnapshot(G, lvlDisplay);

  if (typeof wx !== 'undefined' && typeof wx.shareAppMessage === 'function') {
    try {
      wx.shareAppMessage({ title: title, query: query, imageUrl: snapshotImg });
      showGameToast(G, '已通知好友查看解法～');
    } catch (e) {}
  } else {
    showGameToast(G, '模拟通知好友第 ' + lvlDisplay + ' 关已解开');
  }
}

// 处理 URL Query 调度：进入救援模式或接收通关回流
function handleRescueLaunch(G, rawQuery) {
  if (!G) return false;
  var query = parseQuery(rawQuery);
  if (!query || !query.from) return false;

  var state = G.state || {};
  G.state = state;

  if (query.from === 'rescue' && query.lvl != null) {
    var targetLvl = parseInt(query.lvl, 10);
    if (isNaN(targetLvl) || targetLvl < 0) return false;

    if (!state.isRescueMode) G._mainlineLevel = extractLevelIndex(G);

    // 1. 同步完整关卡谜题对象，确保棋盘能被即刻渲染出来
    var logic = require('../../core/levels.js');
    var puzzle = (logic.makeLevelForIndex && logic.makeLevelForIndex(targetLvl)) ||
                 (logic.makePuzzleForIndex && logic.makePuzzleForIndex(targetLvl)) ||
                 { id: 'lvl_' + targetLvl, rows: 4, cols: 4, clues: [] };

    state.level = puzzle;
    state.puzzleIndex = targetLvl;
    state.screen = 'play';
    state.playReturn = 'welcome';
    state.replay = false;
    state.isRescueMode = true;
    state.rescueTargetLevel = targetLvl;
    state.modal = null;
    state.drag = null;
    state.history = [];

    // 引擎级 loadReplay 兼容调用（不走带有耗时过渡的 startReplay）
    if (typeof G.loadReplay === 'function') {
      try { G.loadReplay(targetLvl); } catch (e) {}
      state.level = puzzle;
      state.puzzleIndex = targetLvl;
      state.screen = 'play';
      state.playReturn = 'welcome';
      state.replay = false;
      state.isRescueMode = true;
      state.rescueTargetLevel = targetLvl;
    }

    // 2. 协助模式从关卡纯净初始状态开局，不再回填残局
    state.placed = [];

    // 3. 弹出长效手绘紫色胶囊提示（持续 4500ms，保证用户看清）
    var toastTip = '🐾 正在协助好友解谜第 ' + (targetLvl + 1) + ' 关';
    G._rescuePendingToast = toastTip;
    showGameToast(G, toastTip, 4500);

    if (typeof G.render === 'function') {
      try { G.render(); } catch (e) {}
    }
    return true;
  }

  if (query.from === 'rescue_done' && query.lvl != null) {
    var doneLvl = parseInt(query.lvl, 10);
    if (!isNaN(doneLvl)) {
      showGameToast(G, '🎉 好友已帮你解开第 ' + (doneLvl + 1) + ' 关！', 3800);
    }
    return true;
  }

  return false;
}

// 退出救援模式，直接纯净跳转回首页，弹出统一紫色提示
function exitRescueMode(G) {
  if (!G || !G.state) return;
  var state = G.state;
  var restoreLevel = (G._mainlineLevel != null) ? G._mainlineLevel : 0;

  state.isRescueMode = false;
  state.rescueTargetLevel = null;
  state.replay = false;
  state.playReturn = 'welcome';
  state.modal = null;
  state.transition = null;
  state.screen = 'welcome';
  state.placed = [];

  if (typeof G.showWelcome === 'function') {
    try { G.showWelcome(); } catch (e) {}
  } else if (typeof G.leavePlay === 'function') {
    try { G.leavePlay('welcome'); } catch (e) {}
  } else if (typeof G.loadReplay === 'function') {
    try { G.loadReplay(restoreLevel); } catch (e) {}
  }

  state.screen = 'welcome';
  state.playReturn = 'welcome';

  G._rescuePendingToast = '🐾 已返回你的主线进度';
  showGameToast(G, '🐾 已返回你的主线进度', 3200);

  if (typeof G.render === 'function') {
    try { G.render(); } catch (e) {}
  }
}

// 协助通关胜利处理：发放助人奖励并拦截主线关卡越级
function completeRescueLevel(G) {
  if (!G || !G.state || !G.state.isRescueMode) return;
  var state = G.state;
  var wallet = G.wallet || (state && state.wallet);

  boost.addHintsToWallet(2, G, wallet);
  playSparkleSound();
  state.modal = 'rescue_win';

  if (typeof G.render === 'function') {
    try { G.render(); } catch (e) {}
  }
}

// 绘制救援模式顶部悬浮药丸横幅 (与微信三点胶囊严格水平对齐)
function drawRescueBanner(ctx, W, H, targetLvl, insets, addHit) {
  if (!ctx) return;
  var lvlDisplay = (targetLvl != null) ? (targetLvl + 1) : 1;

  var menu = null;
  if (typeof wx !== 'undefined' && typeof wx.getMenuButtonBoundingClientRect === 'function') {
    try {
      var rect = wx.getMenuButtonBoundingClientRect();
      if (rect && rect.top > 0 && rect.height > 0) menu = rect;
    } catch (e) {}
  }

  var bannerH = (menu && menu.height) ? menu.height : 32;
  var bannerY = (menu && menu.top > 0) ? menu.top : ((insets && insets.top > 0) ? insets.top + 6 : 48);

  var rightMargin = menu ? (W - menu.left + 10) : 85;
  var maxSafeW = W - rightMargin * 2;
  var bannerW = Math.max(160, Math.min(maxSafeW, 210));
  var bannerX = (W - bannerW) / 2;
  var r = bannerH / 2;

  ctx.save();
  if (ctx.shadowColor) {
    ctx.shadowColor = 'rgba(109, 40, 217, 0.28)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
  }
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(bannerX, bannerY, bannerW, bannerH, r);
  } else {
    ctx.arc(bannerX + bannerW - r, bannerY + r, r, -Math.PI / 2, Math.PI / 2);
    ctx.arc(bannerX + r, bannerY + bannerH - r, r, Math.PI / 2, -Math.PI / 2);
    ctx.closePath();
  }
  ctx.fillStyle = 'rgba(139, 92, 246, 0.94)';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = fontSpec(11, 'bold');
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🐾 正在协助好友第 ' + lvlDisplay + ' 关', bannerX + bannerW / 2 - 16, bannerY + bannerH / 2);

  var exitBtnW = 38;
  var exitBtnH = Math.min(22, bannerH - 8);
  var exitBtnX = bannerX + bannerW - exitBtnW - 5;
  var exitBtnY = bannerY + (bannerH - exitBtnH) / 2;
  var exitR = exitBtnH / 2;

  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(exitBtnX, exitBtnY, exitBtnW, exitBtnH, exitR);
  } else {
    ctx.arc(exitBtnX + exitBtnW - exitR, exitBtnY + exitR, exitR, -Math.PI / 2, Math.PI / 2);
    ctx.arc(exitBtnX + exitR, exitBtnY + exitBtnH - exitR, exitR, Math.PI / 2, -Math.PI / 2);
    ctx.closePath();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fill();

  ctx.font = fontSpec(10, 'normal');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('退出', exitBtnX + exitBtnW / 2, exitBtnY + exitBtnH / 2);
  ctx.restore();

  if (typeof addHit === 'function') {
    addHit('rescue_return_main', exitBtnX - 4, exitBtnY - 4, exitBtnW + 8, exitBtnH + 8);
  }
}

// 监听微信原生启动和切前台事件
function initRescueLaunchListener(G) {
  if (typeof wx === 'undefined') return;

  try {
    if (typeof wx.getLaunchOptionsSync === 'function') {
      var launchOpts = wx.getLaunchOptionsSync() || {};
      if (launchOpts.query) {
        handleRescueLaunch(G, launchOpts.query);
      }
    }
  } catch (e) {}

  try {
    if (typeof wx.onShow === 'function') {
      wx.onShow(function (res) {
        if (res && res.query) {
          handleRescueLaunch(G, res.query);
        }
      });
    }
  } catch (e) {}
}

// 注册求助裂变相关的事件点击处理函数
function registerRescueEvents(G) {
  if (!G || !G.hitHandlers) return;

  G.hitHandlers.hint_ask_friend = function () {
    if (G.state) {
      G.state.modal = null;
      G.state.transition = null;
    }
    if (typeof G.closeModal === 'function') {
      try { G.closeModal(); } catch (e) {}
    }
    if (typeof G.render === 'function') {
      try { G.render(); } catch (e) {}
    } else if (G.renderer && typeof G.renderer.drawPlay === 'function' && G.state) {
      try { G.renderer.drawPlay(G.state, G.wallet || {}); } catch (e) {}
    }
    shareLevelRescue(G);
  };

  G.hitHandlers.rescue_tell_friend = function () {
    shareRescueSuccess(G);
  };

  G.hitHandlers.rescue_return_main = function () {
    exitRescueMode(G);
  };

  G.hitHandlers.rescue_disabled_btn = function () {
    showGameToast(G, '协助好友解谜中，快帮 TA 破局吧～');
  };

  G.hitHandlers.rescue_scrim_block = function () {
    // 阻止点击穿透
  };
}

module.exports = {
  parseQuery: parseQuery,
  encodeBoardPlaced: encodeBoardPlaced,
  decodeBoardPlaced: decodeBoardPlaced,
  extractLevelIndex: extractLevelIndex,
  capturePuzzleSnapshot: capturePuzzleSnapshot,
  renderRescueShareCard: rescueCard.renderRescueShareCard,
  shareLevelRescue: shareLevelRescue,
  shareRescueSuccess: shareRescueSuccess,
  handleRescueLaunch: handleRescueLaunch,
  exitRescueMode: exitRescueMode,
  completeRescueLevel: completeRescueLevel,
  drawRescueBanner: drawRescueBanner,
  initRescueLaunchListener: initRescueLaunchListener,
  registerRescueEvents: registerRescueEvents
};
