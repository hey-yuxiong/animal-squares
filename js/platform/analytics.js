/**
 * 微信 We分析 (WeData) 自定义事件埋点封装 (wx.reportEvent)
 * 职责：
 * 1. 统一上报关卡漏斗 (level_start / level_clear)、广告转化 (ad_event) 与留存引导 (retention_action)
 * 2. 非微信环境（H5 / Node 单测）静默空实现，绝不抛错
 * 注意：需在 wedata.weixin.qq.com -> 数据管理 -> 事件管理 中新建并发布同名事件后方可在看板统计
 */

function report(eventId, data) {
  if (!eventId) return false;
  try {
    if (typeof wx !== 'undefined' && typeof wx.reportEvent === 'function') {
      wx.reportEvent(String(eventId), data || {});
      return true;
    }
  } catch (e) {}
  return false;
}

function trackLevelStart(mode, levelId) {
  return report('level_start', {
    mode: String(mode || 'main'),
    level_id: Math.max(0, (levelId | 0))
  });
}

function trackLevelClear(mode, levelId, stars, durationMs, hintsUsed) {
  return report('level_clear', {
    mode: String(mode || 'main'),
    level_id: Math.max(0, (levelId | 0)),
    stars: Math.max(0, (stars | 0)),
    duration_sec: Math.max(0, Math.round((durationMs || 0) / 1000)),
    hints_used: Math.max(0, (hintsUsed | 0))
  });
}

function trackAdEvent(kind, scene, result) {
  return report('ad_event', {
    kind: String(kind || 'rewarded'),
    scene: String(scene || 'default'),
    result: String(result || 'click')
  });
}

function trackRetentionAction(action, day) {
  return report('retention_action', {
    action: String(action || ''),
    day: Math.max(0, (day | 0))
  });
}

module.exports = {
  report: report,
  trackLevelStart: trackLevelStart,
  trackLevelClear: trackLevelClear,
  trackAdEvent: trackAdEvent,
  trackRetentionAction: trackRetentionAction
};
