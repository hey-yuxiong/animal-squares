/**
 * 统一自绘软气泡 Toast 助手 (Game Soft Toast Helper)
 * 铁律规范：严禁使用微信原生 wx.showToast 黑色大方块弹窗！
 * 所有轻提示必须使用游戏自绘 Canvas 软气泡（默认紫色药丸胶囊 soft=true）。
 */

function showGameToast(G, title, isSoft, duration) {
  if (!title) return false;
  var soft = (isSoft !== false); // 默认均为软气泡风格
  var d = Math.max(5000, duration || 5000);

  var r = null;
  if (G && G.render && typeof G.render.showToast === 'function') {
    r = G.render;
  } else if (G && G.renderer && typeof G.renderer.showToast === 'function') {
    r = G.renderer;
  }

  if (r && typeof r.showToast === 'function') {
    try {
      r.showToast(title, soft, d);
      if (typeof G.render === 'function') {
        try { G.render(); } catch (e) {}
      }
      return true;
    } catch (e) {}
  }

  if (G && typeof G.showToast === 'function') {
    try {
      G.showToast(title, soft, d);
      if (typeof G.render === 'function') {
        try { G.render(); } catch (e) {}
      }
      return true;
    } catch (e) {}
  }

  // 严禁调用原生 wx.showToast
  return false;
}

module.exports = {
  showGameToast: showGameToast
};
