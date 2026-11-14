/**
 * 动物伙伴生态特质纯界面点击直达面板 (In-Game Trait Test Modal & Floating Button)
 * 作用：无需在控制台输入任何代码指令，在游戏画面上直接点击按钮，一键切换伙伴特质并跳关验证
 * 约束：严格 <= 500 行，零原生 Toast，标准 Canvas 手绘卡片
 */

var theme = require('../../ui/theme.js');

// 特质测试功能总开关：生产/默认状态下关闭，界面零视觉残留、零点击区域占用、不包装 Render 原型方法
var ENABLE_TRAIT_TEST = false;

function setTraitTestEnabled(val) {
  ENABLE_TRAIT_TEST = !!val;
}

function isTraitTestEnabled() {
  return ENABLE_TRAIT_TEST;
}

function getTraitsMod() {
  return require('./companion-traits.js');
}

function safeAddHit(addHit, id, x, y, w, h) {
  if (typeof addHit !== 'function') return;
  try {
    addHit(id, x, y, w, h);
  } catch (_) {}
}

function roundRectPath(ctx, x, y, w, h, r) {
  var rad = Math.min(r || 8, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

/** 绘制浮动入口按钮 [🐾 特质测试] */
function drawDevTraitButton(ctx, W, H, state, addHit) {
  if (!ENABLE_TRAIT_TEST || !ctx || !W || !H) return;
  // 放在屏幕左上角偏下安全区域 (不遮挡微信胶囊也不遮挡返回箭头)
  var btnW = 86;
  var btnH = 26;
  var btnX = 14;
  var btnY = (state && state.screen === 'play') ? 52 : 78;

  ctx.save();
  ctx.shadowColor = 'rgba(109, 40, 217, 0.22)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;

  // 渐变柔和紫金底色
  roundRectPath(ctx, btnX, btnY, btnW, btnH, 13);
  var grad = ctx.createLinearGradient(btnX, btnY, btnX + btnW, btnY + btnH);
  grad.addColorStop(0, '#8B5CF6');
  grad.addColorStop(1, '#6D28D9');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.font = 'bold 11px -apple-system, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🐾 特质测试', btnX + btnW / 2, btnY + btnH / 2);
  ctx.restore();

  safeAddHit(addHit, 'dev_traits_toggle', btnX - 4, btnY - 4, btnW + 8, btnH + 8);
}

/** 绘制特质选择弹窗 */
function drawDevTraitModal(ctx, W, H, state, addHit) {
  if (!ENABLE_TRAIT_TEST || !state || state.modal !== 'dev_traits' || !ctx || !W || !H) return;

  // 1. 半透明遮罩
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
  ctx.fillRect(0, 0, W, H);
  safeAddHit(addHit, 'dev_scrim_block', 0, 0, W, H);

  // 2. 居中弹窗卡片
  var cardW = Math.min(320, W - 36);
  var cardH = 390;
  var cardX = (W - cardW) / 2;
  var cardY = (H - cardH) / 2;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;

  roundRectPath(ctx, cardX, cardY, cardW, cardH, 20);
  ctx.fillStyle = '#FFFDF9';
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#EAD9C3';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // 标题与副标题
  ctx.font = 'bold 16px -apple-system, sans-serif';
  ctx.fillStyle = '#4E342E';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('🐾 伙伴萌趣特质实机直达', cardX + cardW / 2, cardY + 18);

  ctx.font = '11px -apple-system, sans-serif';
  ctx.fillStyle = '#8D6E63';
  ctx.fillText('点击即可秒换出战动物并进入对应关卡', cardX + cardW / 2, cardY + 42);

  // 5 个功能选项按钮
  var options = [
    { id: 'dev_pick_fox', icon: '🦊', title: '小狐狸 · 第 1 关', subtitle: '开局边框独占数字金橙微光', bg: '#FFF7ED', border: '#FDBA74', color: '#C2410C' },
    { id: 'dev_pick_turtle', icon: '🐢', title: '小海龟 · 第 24 关', subtitle: '限时挑战关自动常驻延长 +10s', bg: '#F0FDF4', border: '#86EFAC', color: '#15803D' },
    { id: 'dev_pick_penguin', icon: '🐧', title: '小企鹅 · 第 44 关', subtitle: '冰霜障碍关开局轻啄碎 1 块冰', bg: '#F0F9FF', border: '#7DD3FC', color: '#0369A1' },
    { id: 'dev_pick_owl', icon: '🦉', title: '猫头鹰 · 第 1 关', subtitle: '随手划错方块松手亮淡紫光框', bg: '#FAF5FF', border: '#D8B4FE', color: '#7E22CE' },
    { id: 'dev_pick_unlock', icon: '🔓', title: '一键全解锁 (50关+全图鉴)', subtitle: '解锁全部主线关卡与全量伙伴', bg: '#FEFCE8', border: '#FDE047', color: '#A16207' }
  ];

  var optStartY = cardY + 68;
  var optH = 46;
  var optSpacing = 10;
  var optW = cardW - 32;
  var optX = cardX + 16;

  for (var i = 0; i < options.length; i++) {
    var opt = options[i];
    var curY = optStartY + i * (optH + optSpacing);

    roundRectPath(ctx, optX, curY, optW, optH, 12);
    ctx.fillStyle = opt.bg;
    ctx.fill();
    ctx.strokeStyle = opt.border;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 绘制图标与主副文案
    ctx.font = '20px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opt.icon, optX + 24, curY + optH / 2);

    ctx.font = 'bold 13px -apple-system, sans-serif';
    ctx.fillStyle = opt.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(opt.title, optX + 46, curY + 8);

    ctx.font = '10px -apple-system, sans-serif';
    ctx.fillStyle = '#6B7280';
    ctx.fillText(opt.subtitle, optX + 46, curY + 26);

    safeAddHit(addHit, opt.id, optX, curY, optW, optH);
  }

  // 关闭按钮
  var closeH = 30;
  var closeW = cardW - 60;
  var closeX = cardX + 30;
  var closeY = cardY + cardH - closeH - 12;

  roundRectPath(ctx, closeX, closeY, closeW, closeH, 15);
  ctx.fillStyle = '#F3F4F6';
  ctx.fill();
  ctx.strokeStyle = '#D1D5DB';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = 'bold 12px -apple-system, sans-serif';
  ctx.fillStyle = '#4B5563';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✕ 关闭窗口', closeX + closeW / 2, closeY + closeH / 2);

  safeAddHit(addHit, 'dev_close', closeX, closeY, closeW, closeH);

  ctx.restore();
}

var _activeG = null;

/** 注册点击事件分发处理器 */
function registerDevTraitHitHandlers(G) {
  if (!ENABLE_TRAIT_TEST || !G) return;
  _activeG = G;
  if (!G.hitHandlers) G.hitHandlers = {};

  // 必须向输入路由器声明弹窗命中前缀，否则 input.js 会在 modal 非空时屏蔽未匹配前缀的所有点击
  if (!G.MODAL_PREFIX) G.MODAL_PREFIX = {};
  G.MODAL_PREFIX['dev_traits'] = 'dev_';

  G.hitHandlers.dev_traits_toggle = function () {
    var curState = G.state || (G.renderer && G.renderer.state);
    if (!curState) return;
    curState.modal = (curState.modal === 'dev_traits') ? null : 'dev_traits';
    if (typeof G.render === 'function') G.render();
  };

  function closeModal() {
    var curState = G.state || (G.renderer && G.renderer.state);
    if (curState) curState.modal = null;
    if (typeof G.render === 'function') G.render();
  }

  G.hitHandlers.dev_close = closeModal;
  G.hitHandlers.close_dev_traits = closeModal;
  G.hitHandlers.dev_scrim_block = closeModal; // 点击半透明遮罩直接关闭弹窗

  function applyScenario(animalKey) {
    var curG = G || _activeG || (typeof GameGlobal !== 'undefined' ? GameGlobal.__activeG : null);
    var curState = (curG && curG.state) || (curG && curG.renderer && curG.renderer.state);
    if (curState) curState.modal = null;
    var ct = getTraitsMod();
    if (ct && typeof ct.testCompanionScenario === 'function') {
      if (curG && typeof ct.setActiveG === 'function') ct.setActiveG(curG);
      ct.testCompanionScenario(animalKey);
    }
  }

  G.hitHandlers.dev_pick_fox = function () { applyScenario('fox'); };
  G.hitHandlers.dev_pick_turtle = function () { applyScenario('turtle'); };
  G.hitHandlers.dev_pick_penguin = function () { applyScenario('penguin'); };
  G.hitHandlers.dev_pick_owl = function () { applyScenario('owl'); };

  G.hitHandlers.dev_pick_unlock = function () {
    var curG = G || _activeG || (typeof GameGlobal !== 'undefined' ? GameGlobal.__activeG : null);
    var curState = (curG && curG.state) || (curG && curG.renderer && curG.renderer.state);
    if (curState) curState.modal = null;
    var ct = getTraitsMod();
    if (ct && typeof ct.unlockAll === 'function') {
      if (curG && typeof ct.setActiveG === 'function') ct.setActiveG(curG);
      ct.unlockAll();
    }
  };
}

/** 挂接渲染管线 */
function installDevTraitUI(Render, G) {
  if (!ENABLE_TRAIT_TEST) return;
  if (G) _activeG = G;

  if (Render && Render.prototype && !Render.prototype._devTraitUIWrapped) {
    var origDrawWelcome = Render.prototype.drawWelcome;
    if (typeof origDrawWelcome === 'function') {
      Render.prototype.drawWelcome = function () {
        origDrawWelcome.apply(this, arguments);
        var curG = this.G || (this.state && this.state.G) || G || _activeG;
        var curState = this.state || (curG && curG.state);
        var hitFn = this.addHit ? this.addHit.bind(this) : null;
        drawDevTraitButton(this.ctx, this.W, this.H, curState, hitFn);
        drawDevTraitModal(this.ctx, this.W, this.H, curState, hitFn);
      };
    }

    var origDrawPlay = Render.prototype.drawPlay;
    if (typeof origDrawPlay === 'function') {
      Render.prototype.drawPlay = function (state, wallet) {
        origDrawPlay.apply(this, arguments);
        var curG = this.G || (state && state.G) || (this.state && this.state.G) || G || _activeG;
        var curState = state || this.state || (curG && curG.state);
        var hitFn = this.addHit ? this.addHit.bind(this) : null;
        drawDevTraitButton(this.ctx, this.W, this.H, curState, hitFn);
        drawDevTraitModal(this.ctx, this.W, this.H, curState, hitFn);
      };
    }

    Render.prototype._devTraitUIWrapped = true;
  }

  if (G) {
    registerDevTraitHitHandlers(G);
  }
}

module.exports = {
  ENABLE_TRAIT_TEST: ENABLE_TRAIT_TEST,
  setTraitTestEnabled: setTraitTestEnabled,
  isTraitTestEnabled: isTraitTestEnabled,
  drawDevTraitButton: drawDevTraitButton,
  drawDevTraitModal: drawDevTraitModal,
  registerDevTraitHitHandlers: registerDevTraitHitHandlers,
  installDevTraitUI: installDevTraitUI
};
