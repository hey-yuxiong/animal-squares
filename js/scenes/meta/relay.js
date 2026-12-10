/**
 * 全模式零后端「双人接力拼图」社交裂变模块 (Co-op Relay Puzzle)
 *
 * 闭环流程：
 * 1. 玩家 A 在每日挑战或主线关卡中圈好部分领地后，点击「🤝 接力」将棋盘 ID + A 已圈矩形（36进制压缩）发给好友 B
 * 2. 好友 B 点开微信卡片还原同盘与 A 的领地（带「XX 圈的」软锁定角标）；B 补完空地，若遇死局允许拆改 A 的块（触发「帮 XX 修正了一块」提示）
 * 3. B 补完通关后获得 +1 提示（每日限 2 次）并生成「A & B 联手完成纪念卡」发回微信聊天
 * 4. A 点开 B 发回的纪念卡弹出「🎉 B 已与你联手通关！」，直接帮 A 标记该关通过（每日挑战算打卡但不计入单人速通榜）
 */

var logic = require('../../core/index.js');
var levels = require('../../core/levels.js');
var store = require('../../store/index.js');
var storageGet = require('../../store/storage.js').storageGet;
var storageSet = require('../../store/storage.js').storageSet;
var storageRemove = require('../../store/storage.js').storageRemove;
var DAILY_KEY = require('../../store/keys.js').DAILY_KEY;
var DAILY_BOARD_KEY = require('../../store/keys.js').DAILY_BOARD_KEY;
var BOARD_KEY = require('../../store/keys.js').BOARD_KEY;
var boost = require('../boost.js');
var theme = require('../../ui/theme.js');
var fontSpec = theme.fontSpec || function (s, w) { return (w || 'normal') + ' ' + s + 'px sans-serif'; };
var rescueCard = require('./rescue-card.js');
var toastHelper = require('./toast-helper.js');

var RELAY_REWARD_KEY = 'animal_squares_relay_reward_v1';
var RELAY_UID_KEY = 'animal_squares_relay_uid_v1';
var RELAY_STATE_KEY = 'animal_squares_relay_state_v1';
var RELAY_CLAIMED_KEY = 'animal_squares_relay_claimed_v1';
var RELAY_TIP_SEEN_KEY = 'animal_squares_relay_tip_v1';
var RELAY_STATE_CAP = 20;
var RELAY_DAILY_REWARD_CAP = 2;
var DEFAULT_SHARE_IMG = 'images/share/share-default.jpg';

/** 按 Unicode 码点安全截断，防止切碎 Emoji 代理对导致 encodeURIComponent 抛 URIError */
function sliceChars(str, max) {
  var s = str != null ? String(str) : '';
  if (!s || max <= 0) return '';
  var chars = Array.from ? Array.from(s) : s.split('');
  if (chars.length <= max) return s;
  return chars.slice(0, max).join('');
}

function charLen(str) {
  var s = str != null ? String(str) : '';
  return Array.from ? Array.from(s).length : s.length;
}

function safeEncode(v) {
  var s = v != null ? String(v) : '';
  try {
    return encodeURIComponent(s);
  } catch (e) {
    return encodeURIComponent(s.replace(/[\uD800-\uDFFF]/g, ''));
  }
}

function isRelayClaimed(claimKey) {
  if (!claimKey) return false;
  var map = storageGet(RELAY_CLAIMED_KEY);
  return !!(map && typeof map === 'object' && map[claimKey]);
}

function markRelayClaimed(claimKey) {
  if (!claimKey) return;
  try {
    var map = storageGet(RELAY_CLAIMED_KEY);
    if (!map || typeof map !== 'object') map = {};
    map[claimKey] = Date.now();
    var keys = Object.keys(map);
    if (keys.length > 40) {
      keys.sort(function (a, b) { return (map[a] || 0) - (map[b] || 0); });
      for (var i = 0; i < keys.length - 40; i++) delete map[keys[i]];
    }
    storageSet(RELAY_CLAIMED_KEY, map);
  } catch (e) {}
}

function makeRelayKey(mode, id, senderId, encoded) {
  return String(mode || 'main') + ':' + String(id || '') + ':' + String(senderId || '') + ':' + String(encoded || '');
}

function loadRelayStateStore() {
  var raw = storageGet(RELAY_STATE_KEY);
  if (raw && typeof raw === 'object' && raw.map && Array.isArray(raw.order)) return raw;
  return { map: {}, order: [] };
}

function getRelaySavedState(key) {
  if (!key) return null;
  var db = loadRelayStateStore();
  return db.map[key] || null;
}

function setRelaySavedState(key, entry) {
  if (!key || !entry) return;
  try {
    var db = loadRelayStateStore();
    db.map[key] = entry;
    var idx = db.order.indexOf(key);
    if (idx >= 0) db.order.splice(idx, 1);
    db.order.push(key);
    while (db.order.length > RELAY_STATE_CAP) {
      var oldest = db.order.shift();
      if (oldest) delete db.map[oldest];
    }
    storageSet(RELAY_STATE_KEY, db);
  } catch (e) {}
}

function cloneRelayPlaced(list, isPoly) {
  if (!list || !list.length) return [];
  var out = [];
  for (var i = 0; i < list.length; i++) {
    var p = list[i];
    if (!p) continue;
    if (isPoly) {
      out.push({
        uid: p.uid, shape: p.shape, rot: p.rot || 0, r: p.r, c: p.c,
        colorIndex: p.colorIndex || 0, animalIndex: p.animalIndex,
        id: p.id, relayOwner: p.relayOwner || null
      });
    } else {
      out.push({
        r: p.r, c: p.c, w: p.w, h: p.h,
        colorIndex: p.colorIndex || 0, animalIndex: p.animalIndex,
        id: p.id, relayOwner: p.relayOwner || null
      });
    }
  }
  return out;
}

function saveRelayProgress(G) {
  if (!G || !G.state || !G.state.isRelayMode || !G.state.relayInfo) return;
  var state = G.state;
  var info = state.relayInfo;
  if (!info.relayKey || state.solved) return;
  var isPoly = info.mode === 'poly';
  var elapsed = (info.baseMs || 0) + (info.startedAt ? Math.max(0, Date.now() - info.startedAt) : 0);
  var entry = {
    status: 'progress',
    mode: info.mode,
    id: info.id,
    fromName: info.fromName || '好友',
    placed: cloneRelayPlaced(state.placed, isPoly),
    fixedCount: info.fixedCount || 0,
    elapsedMs: Math.round(elapsed),
    updatedAt: Date.now()
  };
  if (isPoly && state.polyTray) {
    entry.polyTray = state.polyTray.map(function (t) {
      return { uid: t.uid, shape: t.shape, rot: t.rot || 0, colorIndex: t.colorIndex || 0 };
    });
  }
  setRelaySavedState(info.relayKey, entry);
}

function getLocalSenderId() {
  var uid = storageGet(RELAY_UID_KEY);
  if (uid && typeof uid === 'string' && uid.length >= 4) return uid;
  uid = (Date.now().toString(36).slice(-4) + Math.floor(Math.random() * 1296).toString(36)).slice(0, 8);
  storageSet(RELAY_UID_KEY, uid);
  return uid;
}

function formatRelayName(rawName, maxChars) {
  var s = rawName != null ? String(rawName).trim() : '';
  if (!s) return '好友';
  var cap = maxChars || 5;
  return charLen(s) > cap ? (sliceChars(s, cap) + '…') : s;
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function showToast(G, msg, dur) {
  toastHelper.showGameToast(G, msg, true, dur || 3200);
}

function playWinChime() {
  try {
    var audio = require('../../platform/audio.js');
    if (audio && typeof audio.playSparkleSound === 'function') audio.playSparkleSound();
  } catch (e) {}
}

/** 将已放置矩形编码为紧凑 36 进制字符串（v2：每块 6 字符 r,c,w,h,animalIndex,colorIndex，过滤系统锁定种子块） */
function encodeRelayPlaced(placed) {
  if (!placed || !placed.length) return '';
  var out = '';
  for (var i = 0; i < placed.length; i++) {
    var p = placed[i];
    if (!p || p.locked || p.r == null || p.c == null || p.w == null || p.h == null) continue;
    if (p.r < 0 || p.c < 0 || p.w <= 0 || p.h <= 0 || p.r > 35 || p.c > 35 || p.w > 35 || p.h > 35) continue;
    var aIdx = (p.animalIndex != null && p.animalIndex >= 0) ? (p.animalIndex % 36) : 35;
    var cIdx = (p.colorIndex != null && p.colorIndex >= 0) ? (p.colorIndex % 36) : (i % 36);
    out += p.r.toString(36) + p.c.toString(36) + p.w.toString(36) + p.h.toString(36) + aIdx.toString(36) + cIdx.toString(36);
  }
  return out;
}

/** 解码 36 进制字符串为矩形列表（兼容 v2 6字符与旧版 v1 4字符），并做越界与重叠校验 */
function decodeRelayPlaced(str, level, ver, existingPlaced) {
  if (!str || typeof str !== 'string') return [];
  var rows = (level && level.rows) || 36;
  var cols = (level && level.cols) || 36;
  var isV2 = (parseInt(ver, 10) >= 2) || (str.length >= 6 && str.length % 6 === 0 && str.length % 4 !== 0);
  var stride = isV2 ? 6 : 4;
  var list = [];
  var occupied = existingPlaced ? existingPlaced.slice() : [];
  for (var i = 0; i + stride - 1 < str.length; i += stride) {
    var r = parseInt(str.charAt(i), 36);
    var c = parseInt(str.charAt(i + 1), 36);
    var w = parseInt(str.charAt(i + 2), 36);
    var h = parseInt(str.charAt(i + 3), 36);
    if (isNaN(r) || isNaN(c) || isNaN(w) || isNaN(h)) continue;
    if (r < 0 || c < 0 || w <= 0 || h <= 0) continue;
    if (r + h > rows || c + w > cols) continue;
    // 校验不与已有块或系统种子块重叠
    var overlap = false;
    for (var oi = 0; oi < occupied.length; oi++) {
      var o = occupied[oi];
      if (!o) continue;
      if (c < o.c + o.w && c + w > o.c && r < o.r + o.h && r + h > o.r) {
        overlap = true;
        break;
      }
    }
    if (overlap) continue;
    var item = { r: r, c: c, w: w, h: h };
    if (isV2) {
      var aIdx = parseInt(str.charAt(i + 4), 36);
      var cIdx = parseInt(str.charAt(i + 5), 36);
      if (!isNaN(aIdx) && aIdx >= 0 && aIdx < 35) item.animalIndex = aIdx;
      if (!isNaN(cIdx) && cIdx >= 0) item.colorIndex = cIdx;
    }
    list.push(item);
    occupied.push(item);
  }
  return list;
}

function safeDecode(v) {
  if (v == null) return '';
  var s = String(v);
  for (var pass = 0; pass < 2; pass++) {
    if (s.indexOf('%') < 0) break;
    try {
      var dec = decodeURIComponent(s);
      if (dec === s) break;
      s = dec;
    } catch (e) {
      break;
    }
  }
  return s;
}

function parseQuery(rawQuery) {
  if (!rawQuery) return {};
  var out = {};
  if (typeof rawQuery === 'object') {
    for (var key in rawQuery) {
      if (Object.prototype.hasOwnProperty.call(rawQuery, key)) {
        var dk = safeDecode(key);
        var dv = rawQuery[key];
        out[dk] = (typeof dv === 'string') ? safeDecode(dv) : dv;
      }
    }
    return out;
  }
  if (typeof rawQuery !== 'string') return {};
  var s = rawQuery.charAt(0) === '?' ? rawQuery.slice(1) : rawQuery;
  var parts = s.split('&');
  for (var i = 0; i < parts.length; i++) {
    var pair = parts[i];
    if (!pair) continue;
    var eq = pair.indexOf('=');
    var k = eq < 0 ? pair : pair.slice(0, eq);
    var v = eq < 0 ? '' : pair.slice(eq + 1);
    k = safeDecode(k);
    v = safeDecode(v);
    if (k) out[k] = v;
  }
  return out;
}

function getMyNickName(G) {
  var name = (G && G.mascot && G.mascot.nickName) || '';
  name = String(name).trim();
  if (!name) return '好友';
  return sliceChars(name, 6);
}

function isValidDailyKey(d) {
  if (!d || !/^\d{8}$/.test(String(d))) return false;
  var p = logic.dailyKeyParts(String(d));
  if (!p || p.m < 1 || p.m > 12 || p.d < 1 || p.d > 31) return false;
  var t = new Date(p.day * 86400000);
  return t.getUTCFullYear() === p.y && (t.getUTCMonth() + 1) === p.m && t.getUTCDate() === p.d;
}

/** 助人奖励：B 补完接力获得 +1 提示（每日上限 2 次） */
function grantRelayHelperReward(G) {
  var today = logic.dailyKey();
  var rec = storageGet(RELAY_REWARD_KEY);
  if (!rec || rec.day !== today) {
    rec = { day: today, count: 0 };
  }
  if (rec.count >= RELAY_DAILY_REWARD_CAP) {
    return { granted: 0, remaining: 0 };
  }
  rec.count += 1;
  storageSet(RELAY_REWARD_KEY, rec);
  var wallet = G && (G.wallet || (G.state && G.state.wallet));
  if (wallet) {
    boost.addHintsToWallet(1, G, wallet);
  }
  return { granted: 1, remaining: Math.max(0, RELAY_DAILY_REWARD_CAP - rec.count) };
}

/** 异形模式已放置拼块编码（v2 每块 6 字符：trayIndex,r,c,rot,animalIndex,colorIndex） */
function encodePolyPlaced(placed, fullTray) {
  if (!placed || !placed.length) return '';
  var uidToIdx = {};
  if (fullTray && fullTray.length) {
    for (var ti = 0; ti < fullTray.length; ti++) {
      if (fullTray[ti] && fullTray[ti].uid != null) uidToIdx[String(fullTray[ti].uid)] = ti;
    }
  }
  var out = '';
  for (var i = 0; i < placed.length; i++) {
    var p = placed[i];
    if (!p || p.r == null || p.c == null) continue;
    var idx = uidToIdx[String(p.uid)];
    if (idx == null || idx < 0 || idx > 35) continue;
    var rot = ((p.rot | 0) % 4 + 4) % 4;
    if (p.r < 0 || p.c < 0 || p.r > 35 || p.c > 35) continue;
    var aIdx = (p.animalIndex != null && p.animalIndex >= 0) ? (p.animalIndex % 36) : 35;
    var cIdx = (p.colorIndex != null && p.colorIndex >= 0) ? (p.colorIndex % 36) : (idx % 36);
    out += idx.toString(36) + p.r.toString(36) + p.c.toString(36) + rot.toString(36) + aIdx.toString(36) + cIdx.toString(36);
  }
  return out;
}

/** 玩家 A 发起接力分享（支持每日挑战、主线闯关与异形拼块全模式） */
function shareRelay(G) {
  if (!G || !G.state) return;
  var state = G.state;
  if (!state.level || state.solved) return;
  var userPlacedCount = 0;
  var allPlaced = state.placed || [];
  for (var ui = 0; ui < allPlaced.length; ui++) {
    if (allPlaced[ui] && !allPlaced[ui].locked) userPlacedCount++;
  }
  if (userPlacedCount < 1) {
    showToast(G, '先放好至少 1 块领地再传给好友接力吧～');
    return;
  }

  var isPoly = !!(state.mode === 'poly' || (state.level && state.level.rule === 'poly'));
  var isDaily = !isPoly && state.mode === 'daily';
  var mode = isPoly ? 'poly' : (isDaily ? 'daily' : 'main');
  var id = isPoly ? String(state.polyIndex || 0) : (isDaily ? (state.dailyKey || logic.dailyKey()) : String(state.puzzleIndex || 0));
  var nameA = getMyNickName(G);
  var encoded = isPoly ? encodePolyPlaced(state.placed, logic.polyMakeTray(state.level)) : encodeRelayPlaced(state.placed);
  var countA = userPlacedCount;

  var stageText = isPoly
    ? ('异形拼块第 ' + ((state.polyIndex || 0) + 1) + ' 关')
    : (isDaily ? ('今日每日挑战 (' + logic.dailyLabel(id) + ')') : ('第 ' + ((state.puzzleIndex || 0) + 1) + ' 关'));

  // 随机网感文案池
  var startPool = [
    '救命！我圈了 ' + countA + ' 块脑子已冒烟，剩下交给你救场🆘',
    '脑细胞阵亡前圈了 ' + countA + ' 块，大佬快接棒带我飞🙏',
    '摸鱼圈了 ' + countA + ' 块老板来了，剩下半盘火速交棒！',
    '小动物吵着要分房，我分了 ' + countA + ' 间搞不定了快来救火🐾',
    '刚帮小动物圈完 ' + countA + ' 块地皮，剩下交给大老板你了！'
  ];
  var title = pickRandom(startPool);
  var sid = getLocalSenderId();
  var elapsedA = isDaily
    ? Math.max(0, Math.round((typeof G.dailyElapsed === 'function') ? G.dailyElapsed() : (state.dailyAccMs || 0)))
    : Math.max(0, Math.round((state.stats && state.stats.activeMs) ? state.stats.activeMs : (state.levelStartedAt ? Math.min(3600000, Date.now() - state.levelStartedAt) : 0)));
  var query = 'from=relay&v=2&m=' + mode + '&id=' + safeEncode(id) +
    '&a=' + safeEncode(nameA) + '&s=' + safeEncode(sid) +
    '&t=' + elapsedA + '&p=' + encoded;

  // 分享截图前确保无弹窗遮挡
  if (state.modal) state.modal = null;

  var img = rescueCard.renderRelayShareCard(G, {
    title: '🤝 ' + formatRelayName(nameA, 5) + ' 邀你接力拼图',
    subtitle: stageText + ' · 已完成 ' + countA + ' 块，等你补完另一半',
    isDone: false
  }) || DEFAULT_SHARE_IMG;

  if (typeof wx !== 'undefined' && typeof wx.shareAppMessage === 'function') {
    try {
      wx.shareAppMessage({ title: title, query: query, imageUrl: img });
      showToast(G, '已发出接力邀请，等好友补完另一半吧～');
    } catch (e) {}
  } else {
    showToast(G, '请在微信小游戏中分享给好友接力～');
  }
}

/** 好友 B 完成接力后发回「双人署名纪念卡」 */
function shareRelayDone(G) {
  if (!G || !G.state || !G.state.relayWinResult) return;
  var res = G.state.relayWinResult;
  var stageText = res.mode === 'poly'
    ? ('异形拼块第 ' + (parseInt(res.id, 10) + 1) + ' 关')
    : (res.mode === 'daily'
      ? ('每日挑战 ' + logic.dailyLabel(res.id))
      : ('第 ' + (parseInt(res.id, 10) + 1) + ' 关'));
  var donePool = res.fix > 0
    ? [
      '已光速收尾！顺手帮你改了 ' + res.fix + ' 块错题，不用谢😎',
      '轻松拿下！顺便帮你救回 ' + res.fix + ' 块翻车领地，快验收🎉'
    ]
    : [
      '这波纯属带飞！咱俩的合体领地请查收🏆',
      '摸鱼搭子合体成功！这盘森林领地咱俩拿下了🎉',
      '小动物全住进新家啦！咱俩这波合体基建满分🏡'
    ];
  var title = pickRandom(donePool);
  var bsid = getLocalSenderId();
  var asid = res.senderId || (G.state.relayInfo && G.state.relayInfo.senderId) || '';
  var query = 'from=relay_done&m=' + safeEncode(res.mode) +
    '&id=' + safeEncode(res.id) +
    '&a=' + safeEncode(res.fromName) +
    '&b=' + safeEncode(res.helperName) +
    '&as=' + safeEncode(asid) +
    '&bs=' + safeEncode(bsid) +
    '&ms=' + Math.max(0, Math.round(res.totalMs || 0)) +
    '&ac=' + res.ac + '&bc=' + res.bc + '&fix=' + res.fix;

  var sub = formatRelayName(res.fromName, 5) + ' ' + res.ac + '块 · ' + formatRelayName(res.helperName, 5) + ' ' + res.bc + '块' +
    (res.fix > 0 ? (' · 纠错' + res.fix + '块') : ' · 完美合体');

  var savedModal = G.state.modal;
  G.state.modal = null;

  var img = rescueCard.renderRelayShareCard(G, {
    title: '🎉 ' + formatRelayName(res.fromName, 5) + ' & ' + formatRelayName(res.helperName, 5) + ' 联手通关！',
    subtitle: stageText + ' · ' + sub,
    isDone: true
  }) || DEFAULT_SHARE_IMG;

  G.state.modal = savedModal;

  if (typeof wx !== 'undefined' && typeof wx.shareAppMessage === 'function') {
    try {
      wx.shareAppMessage({ title: title, query: query, imageUrl: img });
      showToast(G, '已发回合体纪念卡给 ' + formatRelayName(res.fromName, 5) + '！');
    } catch (e) {}
  } else {
    showToast(G, '请在微信小游戏中发回合体纪念卡～');
  }
}

/** 后台切出时暂停接力计时，切回时恢复，防止息屏/后台时长污染联手用时 */
function pauseRelayClock(G) {
  if (!G || !G.state || !G.state.isRelayMode || !G.state.relayInfo || G.state.solved) return;
  var info = G.state.relayInfo;
  if (info.startedAt) {
    info.baseMs = (info.baseMs || 0) + Math.max(0, Date.now() - info.startedAt);
    info.startedAt = 0;
    saveRelayProgress(G);
  }
}

function resumeRelayClock(G) {
  if (!G || !G.state || !G.state.isRelayMode || !G.state.relayInfo || G.state.solved || G.state.modal) return;
  var info = G.state.relayInfo;
  if (!info.startedAt) {
    info.startedAt = Date.now();
  }
}

/** 接力模式下点「重置」：恢复到好友 A 交棒时的初始残局，而不是清空全盘 */
function resetRelayToInitial(G) {
  if (!G || !G.state || !G.state.isRelayMode || !G.state.relayInfo || G.state.solved) return false;
  var state = G.state;
  var info = state.relayInfo;
  var isPoly = info.mode === 'poly';
  if (!Array.isArray(info.initialPlaced)) return false;
  state.placed = cloneRelayPlaced(info.initialPlaced, isPoly);
  if (isPoly && Array.isArray(info.initialTray)) {
    state.polyTray = info.initialTray.map(function (t) {
      return { uid: t.uid, shape: t.shape, rot: t.rot || 0, colorIndex: t.colorIndex || 0 };
    });
    state.polySelected = null;
    state.polyTap = null;
    state.polyHint = null;
  } else {
    state.melted = {};
    syncIceMeltsForPlaced(state.level, state.placed, state.melted);
  }
  state.history = [];
  info.fixedCount = 0;
  saveRelayProgress(G);
  showToast(G, '已恢复到 ' + formatRelayName(info.fromName, 5) + ' 交棒时的残局', 2400);
  return true;
}

/** 把 A 领地所覆盖的冰格标记为已融化 */
function syncIceMeltsForPlaced(level, placed, melted) {
  if (!level || !placed || !melted || typeof logic.isIceCell !== 'function') return;
  for (var i = 0; i < placed.length; i++) {
    var p = placed[i];
    if (!p || p.r == null || p.c == null || p.w == null || p.h == null) continue;
    for (var rr = p.r; rr < p.r + p.h; rr++) {
      for (var cc = p.c; cc < p.c + p.w; cc++) {
        if (logic.isIceCell(level, rr, cc)) {
          melted[rr + ',' + cc] = 1;
        }
      }
    }
  }
}

/** 切入接力或验收贺卡前，先自动保存玩家当前正在玩的正常残局 */
function saveCurrentBoardBeforeSwitch(G) {
  if (!G || !G.state) return;
  var state = G.state;
  if (state.screen !== 'play' || state.solved) return;
  try {
    if (state.isRelayMode) {
      saveRelayProgress(G);
    } else if (state.mode === 'daily') {
      if (typeof G.pauseDailyClock === 'function') G.pauseDailyClock();
      if (typeof G.saveDailyProgress === 'function') G.saveDailyProgress();
    } else if (state.mode === 'main') {
      if (typeof G.saveBoardProgress === 'function') G.saveBoardProgress();
    }
  } catch (e) {}
}

var relayWinModalTimer = null;

function clearRelayWinTimer() {
  if (relayWinModalTimer) {
    clearTimeout(relayWinModalTimer);
    relayWinModalTimer = null;
  }
}

/** 退出接力模式返回首页 */
function exitRelayMode(G) {
  if (!G || !G.state) return;
  clearRelayWinTimer();
  var state = G.state;
  if (state.isRelayMode && !state.solved) {
    saveRelayProgress(G);
  }
  resetRelayDedupe();
  state.isRelayMode = false;
  state.isRelaySpectator = false;
  state.relayInfo = null;
  state.relayWinResult = null;
  state.modal = null;
  state.transition = null;
  state.placed = [];
  state.mode = 'main';
  if (typeof G.showWelcome === 'function') {
    try { G.showWelcome(); } catch (e) {}
  } else {
    state.screen = 'welcome';
  }
  if (typeof G.render === 'function') {
    try { G.render(); } catch (e) {}
  }
}

/** B 在接力模式中补完最后一块时的结算处理 */
function completeRelayLevel(G) {
  if (!G || !G.state || !G.state.isRelayMode || !G.state.relayInfo) return false;
  var state = G.state;
  var info = state.relayInfo;
  var ac = 0, bc = 0;
  var placed = state.placed || [];
  for (var i = 0; i < placed.length; i++) {
    if (placed[i] && placed[i].relayOwner === 'A') ac++;
    else bc++;
  }
  // 动态比对 A 交棒初始块数与最终存活块数，计算真实纠错数，消除「拆块->撤销->再拆」导致的虚高
  var origACount = 0;
  if (Array.isArray(info.initialPlaced)) {
    for (var oi = 0; oi < info.initialPlaced.length; oi++) {
      if (info.initialPlaced[oi] && info.initialPlaced[oi].relayOwner === 'A') origACount++;
    }
  } else {
    origACount = info.origCount || 0;
  }
  var actualFix = Math.max(0, origACount - ac);
  info.fixedCount = actualFix;

  var reward = grantRelayHelperReward(G);
  var helperName = getMyNickName(G);
  if (info.mode === 'daily' && typeof G.pauseDailyClock === 'function') {
    try { G.pauseDailyClock(); } catch (eP) {}
  }
  var partB = info.startedAt ? Math.max(1000, Date.now() - info.startedAt) : 0;
  var totalMs = Math.max(1000, (info.baseMs || 0) + partB);
  // 统一单计时器收口：保证顶部展示用时与发回贺卡的 totalMs 完全一致
  if (info.mode === 'daily') {
    state.dailyAccMs = totalMs;
    state.dailyResumeAt = 0;
  }
  info.baseMs = totalMs;
  info.startedAt = 0;

  state.solved = true;
  state.relayWinResult = {
    mode: info.mode,
    id: info.id,
    senderId: info.senderId || '',
    fromName: info.fromName || '好友',
    helperName: helperName,
    ac: ac,
    bc: bc,
    fix: actualFix,
    totalMs: totalMs,
    rewardGranted: reward.granted,
    rewardRemaining: reward.remaining,
    alreadyDone: false
  };
  if (info.relayKey) {
    setRelaySavedState(info.relayKey, {
      status: 'done',
      mode: info.mode,
      id: info.id,
      fromName: info.fromName || '好友',
      placed: cloneRelayPlaced(state.placed, info.mode === 'poly'),
      winResult: {
        mode: info.mode,
        id: info.id,
        senderId: info.senderId || '',
        fromName: info.fromName || '好友',
        helperName: helperName,
        ac: ac,
        bc: bc,
        fix: actualFix,
        totalMs: totalMs
      },
      updatedAt: Date.now()
    });
  }
  playWinChime();
  // 留出 900ms 完整棋盘凝视与动物欢呼动画，再弹出「双人联手通关」结算卡
  var isPolyMode = info.mode === 'poly';
  if (isPolyMode) state.polyWaveStart = Date.now();
  else state.classicWaveStart = Date.now();
  if (G.render && typeof G.render.spawnConfetti === 'function') {
    try { G.render.spawnConfetti(32, true); } catch (e) {}
  }
  clearRelayWinTimer();
  var winKey = info.relayKey;
  relayWinModalTimer = setTimeout(function () {
    relayWinModalTimer = null;
    if (!G || !G.state || !G.state.isRelayMode || !G.state.solved) return;
    if (G.state.relayInfo && G.state.relayInfo.relayKey !== winKey) return;
    G.state.classicWaveStart = 0;
    G.state.polyWaveStart = 0;
    G.state.modal = 'relay_win';
  }, 900);
  return true;
}

/** A 拆改/B 拆改 A 的领地时调用，返回是否触发了“帮 XX 修正了一块” */
function onRemovePlacedInRelay(G, removedRect) {
  if (!G || !G.state || !G.state.isRelayMode || !G.state.relayInfo) return false;
  if (removedRect && removedRect.relayOwner === 'A') {
    G.state.relayInfo.fixedCount = (G.state.relayInfo.fixedCount || 0) + 1;
    saveRelayProgress(G);
    showToast(G, '🔧 帮 ' + (G.state.relayInfo.fromName || '好友') + ' 修正了一块！', 2400);
    return true;
  }
  return false;
}

var lastRelayFp = null;
var lastRelayAt = 0;

function resetRelayDedupe() {
  lastRelayFp = null;
  lastRelayAt = 0;
}

/** 公共异形残局解码器（严格使用 polyValidate(level, piece, placed) 校验，兼容 v2/v1） */
function decodePolyRelayBoard(level, rawP, ver, ownerTag) {
  var fullTray = (level && typeof logic.polyMakeTray === 'function') ? (logic.polyMakeTray(level) || []) : [];
  var placed = [];
  var remTray = [];
  var usedIdx = {};
  var pStr = rawP || '';
  var pIsV2 = (parseInt(ver, 10) >= 2) || (pStr.length >= 6 && pStr.length % 6 === 0 && pStr.length % 4 !== 0);
  var pStride = pIsV2 ? 6 : 4;
  var idSeq = 1;
  for (var pi = 0; pi + pStride - 1 < pStr.length; pi += pStride) {
    var tIdx = parseInt(pStr.charAt(pi), 36);
    var pr = parseInt(pStr.charAt(pi + 1), 36);
    var pc = parseInt(pStr.charAt(pi + 2), 36);
    var prot = parseInt(pStr.charAt(pi + 3), 36);
    if (isNaN(tIdx) || isNaN(pr) || isNaN(pc) || isNaN(prot)) continue;
    var item = fullTray[tIdx];
    if (!item || usedIdx[tIdx]) continue;
    var paIdx = pIsV2 ? parseInt(pStr.charAt(pi + 4), 36) : NaN;
    var pcIdx = pIsV2 ? parseInt(pStr.charAt(pi + 5), 36) : NaN;
    var cand = {
      uid: item.uid, shape: item.shape, rot: ((prot % 4) + 4) % 4, r: pr, c: pc,
      colorIndex: (!isNaN(pcIdx) && pcIdx >= 0) ? (pcIdx % logic.PASTELS.length) : (item.colorIndex || (tIdx % logic.PASTELS.length)),
      animalIndex: (!isNaN(paIdx) && paIdx >= 0 && paIdx < 35) ? paIdx : (tIdx % 8),
      id: idSeq++, bornAt: 0, relayOwner: ownerTag || null
    };
    if (typeof logic.polyValidate === 'function') {
      var pv = logic.polyValidate(level, cand, placed);
      if (!pv || !pv.ok) continue;
    }
    usedIdx[tIdx] = true;
    placed.push(cand);
  }
  for (var ri = 0; ri < fullTray.length; ri++) {
    if (!usedIdx[ri]) remTray.push(fullTray[ri]);
  }
  return { placed: placed, tray: remTray, nextId: idSeq };
}

/** 用正解完整铺满异形 3D 通关棋盘（清空托盘并置 solved=true） */
function fillSolvedPolyBoard(G, pIdx) {
  var state = G.state;
  var polyLvl = logic.polySample(pIdx);
  if (!polyLvl || !polyLvl.solution || !polyLvl.solution.length) return false;
  var fullPolyTray = logic.polyMakeTray(polyLvl) || [];
  var usedTray = {};
  var polyFullPlaced = [];
  state.nextId = 1;
  for (var psi = 0; psi < polyLvl.solution.length; psi++) {
    var ps = polyLvl.solution[psi];
    var matchedTray = null;
    for (var pti = 0; pti < fullPolyTray.length; pti++) {
      if (!usedTray[pti] && fullPolyTray[pti] && fullPolyTray[pti].shape === ps.shape) {
        usedTray[pti] = true;
        matchedTray = fullPolyTray[pti];
        break;
      }
    }
    var pUid = matchedTray ? matchedTray.uid : ('p' + psi);
    var pColor = matchedTray && matchedTray.colorIndex != null ? matchedTray.colorIndex : (psi % logic.PASTELS.length);
    var pAnimal = (typeof G.pickAnimalIndexFor === 'function') ? G.pickAnimalIndexFor(ps) : (psi % 8);
    polyFullPlaced.push({
      uid: pUid, shape: ps.shape, rot: ps.rot || 0, r: ps.r, c: ps.c,
      colorIndex: pColor, animalIndex: pAnimal, id: state.nextId++, fresh: false, bornAt: 0
    });
  }
  state.mode = 'poly';
  state.polyIndex = pIdx;
  state.level = polyLvl;
  state.polyTray = [];
  state.polySelected = null;
  state.polyTap = null;
  state.polyHint = null;
  state.polyGuide = null;
  state.placed = polyFullPlaced;
  state.history = [];
  state.solved = true;
  state.screen = 'play';
  state.playReturn = 'welcome';
  return true;
}

/** 用唯一解完整铺满经典/每日 3D 通关棋盘 */
function fillSolvedClassicBoard(G, level, mode, id) {
  if (!level || !level.solution || !level.solution.length) return false;
  var state = G.state;
  state.mode = mode;
  state.level = level;
  state.melted = {};
  state.nextId = 1;
  if (mode === 'daily') {
    state.dailyKey = id;
    state.dailyResumeAt = 0;
  } else {
    state.puzzleIndex = parseInt(id, 10) || 0;
    state.replay = false;
  }
  var fullPlaced = [];
  for (var si = 0; si < level.solution.length; si++) {
    var sr = level.solution[si];
    var aIdx = (typeof G.pickAnimalIndexFor === 'function') ? G.pickAnimalIndexFor(sr) : (si % 8);
    fullPlaced.push({
      r: sr.r, c: sr.c, w: sr.w, h: sr.h,
      colorIndex: si % logic.PASTELS.length,
      animalIndex: aIdx,
      id: state.nextId++,
      fresh: false,
      bornAt: 0
    });
  }
  syncIceMeltsForPlaced(level, fullPlaced, state.melted);
  state.placed = fullPlaced;
  state.history = [];
  state.solved = true;
  state.screen = 'play';
  state.playReturn = 'welcome';
  return true;
}

/** 玩家 A 点开自己发出的残局卡：若该题已完成闭环则直接展示完成后的完整棋盘，否则切回该残局继续玩 */
function openOwnRelayCard(G, q) {
  var state = G.state;
  var mode = q.m === 'poly' ? 'poly' : (q.m === 'daily' ? 'daily' : 'main');
  var id = String(q.id || '');
  saveCurrentBoardBeforeSwitch(G);
  state.isRelayMode = false;
  state.isRelaySpectator = false;
  state.relayInfo = null;
  state.relayWinResult = null;
  state.relayGuideRect = null;
  state.modal = null;
  state.drag = null;

  if (mode === 'poly') {
    var pIdx = parseInt(id, 10);
    if (isNaN(pIdx) || pIdx < 0) pIdx = 0;
    var curPolyTotal = (typeof G.getPolyClearedCount === 'function')
      ? G.getPolyClearedCount()
      : ((typeof G.getPolyProgress === 'function') ? G.getPolyProgress() : 0);
    if (curPolyTotal > pIdx) {
      if (typeof G.resetBoardState === 'function') { try { G.resetBoardState(); } catch (e0) {} }
      fillSolvedPolyBoard(G, pIdx);
      showToast(G, '🎉 这一关已完成通关啦，可欣赏完整棋盘或直接点「下一关」～', 3200);
      return true;
    }
    var pLvl = logic.polySample(pIdx);
    if (pLvl) {
      if (typeof G.resetBoardState === 'function') { try { G.resetBoardState(); } catch (e) {} }
      var decPoly = decodePolyRelayBoard(pLvl, q.p || '', q.v, null);
      state.mode = 'poly';
      state.polyIndex = pIdx;
      state.level = pLvl;
      state.placed = decPoly.placed;
      state.polyTray = decPoly.tray;
      state.nextId = decPoly.nextId;
      state.polySelected = null;
      state.polyTap = null;
      state.polyHint = null;
      state.polyGuide = null;
      state.history = [];
      state.solved = false;
      state.polyLevelStartedAt = Date.now();
      state.levelStartedAt = Date.now();
      if (typeof G.resetPlayStats === 'function') G.resetPlayStats();
      state.screen = 'play';
      state.playReturn = 'welcome';
    }
  } else if (mode === 'daily') {
    var dKey = isValidDailyKey(id) ? id : logic.dailyKey();
    var doneDailyEntry = G.dailyRec ? logic.dailyHistoryEntry(G.dailyRec, dKey) : null;
    if (doneDailyEntry) {
      if (typeof G.resetBoardState === 'function') { try { G.resetBoardState(); } catch (e1) {} }
      var dLvl = logic.generateDaily(dKey);
      fillSolvedClassicBoard(G, dLvl, 'daily', dKey);
      state.dailyAccMs = doneDailyEntry.ms || 0;
      if (typeof G.dailyResultFor === 'function') {
        state.dailyResult = G.dailyResultFor(dKey);
      }
      showToast(G, '🎉 该日挑战已完成通关啦，可欣赏完整棋盘或点「战绩」查看～', 3200);
      return true;
    }
    var alreadyInDaily = (state.screen === 'play' && state.mode === 'daily' && !state.isRelayMode && !state.solved);
    if (!alreadyInDaily && typeof G.startDaily === 'function') {
      G.startDaily();
    }
  } else {
    var mIdx = parseInt(id, 10);
    if (isNaN(mIdx) || mIdx < 0) mIdx = 0;
    var walletCleared = (G.wallet && G.wallet.cleared) || 0;
    if (walletCleared > mIdx) {
      if (typeof G.resetBoardState === 'function') { try { G.resetBoardState(); } catch (e2) {} }
      var mLvl = (levels.makeLevelForIndex && levels.makeLevelForIndex(mIdx)) || null;
      if (mLvl && !logic.isSolved(mLvl, mLvl.solution)) mLvl = logic.generateLevel(mIdx);
      if (mLvl && typeof G.resolveRollcall === 'function') { try { G.resolveRollcall(mLvl, mIdx); } catch (eRcM) {} }
      fillSolvedClassicBoard(G, mLvl, 'main', mIdx);
      showToast(G, '🎉 第 ' + (mIdx + 1) + ' 关已完成通关啦，可欣赏完整棋盘或点「下一关」～', 3200);
      return true;
    }
    var alreadyHere = (state.screen === 'play' && state.mode === 'main' && !state.isRelayMode && state.puzzleIndex === mIdx);
    if (!alreadyHere) {
      var restoredOwn = false;
      if (mIdx === walletCleared && typeof G.tryRestoreBoard === 'function') {
        restoredOwn = !!G.tryRestoreBoard();
      }
      if (!restoredOwn) {
        if (typeof G.loadPuzzle === 'function') {
          G.loadPuzzle(mIdx, { replay: false });
        }
        // 若目标关尚未放置用户块且卡片带有 q.p，则贴心还原 A 发出时的残局块
        var hasUserBlock = false;
        for (var bi = 0; bi < (state.placed || []).length; bi++) {
          if (state.placed[bi] && !state.placed[bi].locked) { hasUserBlock = true; break; }
        }
        if (!hasUserBlock && state.level && q.p) {
          var decMain = decodeRelayPlaced(q.p || '', state.level, q.v, state.placed || []);
          for (var mi = 0; mi < decMain.length; mi++) {
            var mr = decMain[mi];
            state.placed.push({
              r: mr.r, c: mr.c, w: mr.w, h: mr.h,
              colorIndex: mr.colorIndex != null ? (mr.colorIndex % logic.PASTELS.length) : (mi % logic.PASTELS.length),
              animalIndex: mr.animalIndex != null ? mr.animalIndex : ((typeof G.pickAnimalIndexFor === 'function') ? G.pickAnimalIndexFor(mr) : (mi % 8)),
              id: state.nextId++,
              fresh: false,
              bornAt: 0,
              locked: false
            });
          }
          syncIceMeltsForPlaced(state.level, state.placed, state.melted);
        }
      }
      state.screen = 'play';
    }
  }
  showToast(G, '😄 这是你发出的接力卡，已为你切回该棋盘，可继续自己解或等好友接棒~', 3200);
  return true;
}

/** 处理冷启动 / onShow 的接力卡片 query */
function handleRelayLaunch(G, rawQuery) {
  if (!G || !G.state) return false;
  var q = parseQuery(rawQuery);
  if (!q || (q.from !== 'relay' && q.from !== 'relay_done')) return false;

  var nowTs = Date.now();
  var fp = q.from + ':' + (q.m || '') + ':' + (q.id || '') + ':' + (q.s || q.bs || '') + ':' + (q.p || '') + ':' + (q.ac || '') + ':' + (q.bc || '');
  // 仅对 2 秒内重复触发的相同 query 去重（兼容冷启动 getLaunchOptionsSync + onShow 双触发），
  // 退出棋盘后再点卡片可随时重新进入。
  if (fp === lastRelayFp && (nowTs - lastRelayAt) < 2000) return true;
  lastRelayFp = fp;
  lastRelayAt = nowTs;

  var state = G.state;

  // 第一程：好友 B 点开 A 发来的半成品棋盘
  if (q.from === 'relay') {
    // 本人点开自己发出去的接力卡：拦截防自刷，同时按卡片精准切回对应模式与残局棋盘
    if (q.s && String(q.s) === getLocalSenderId()) {
      return openOwnRelayCard(G, q);
    }

    var mode = q.m === 'poly' ? 'poly' : (q.m === 'daily' ? 'daily' : 'main');
    var id = String(q.id || '');
    var fromName = (q.a && String(q.a).trim()) || '好友';
    var relayKey = makeRelayKey(mode, id, q.s || '', q.p || '');
    // 若当前已在同一张未完成的接力卡中，切回前台时不重置 B 的操作进度
    if (state.isRelayMode && state.relayInfo && state.relayInfo.relayKey === relayKey && state.screen === 'play') {
      return true;
    }
    var saved = getRelaySavedState(relayKey);
    var level = null;
    var puzzleIndex = 0;

    if (mode === 'poly') {
      var pIdx = parseInt(id, 10);
      if (isNaN(pIdx) || pIdx < 0) pIdx = 0;
      level = logic.polySample(pIdx);
      if (!level) return false;
      saveCurrentBoardBeforeSwitch(G);
      if (typeof G.resetBoardState === 'function') { try { G.resetBoardState(); } catch (e) {} }
      var pPlaced = [];
      var remTray = [];
      var polyNextId = 1;
      var restoredDone = !!(saved && saved.status === 'done' && saved.winResult);
      var restoredProgress = !!(saved && saved.status === 'progress' && Array.isArray(saved.placed));

      // 解码出 A 的原始残局作为重置基线（使用修正后的 polyValidate(level, cand, placed)）
      var initDecoded = decodePolyRelayBoard(level, q.p || '', q.v, 'A');
      var initPolyPlaced = initDecoded.placed;
      var initPolyTray = initDecoded.tray;

      if (restoredDone || restoredProgress) {
        for (var sp = 0; sp < saved.placed.length; sp++) {
          var itemP = saved.placed[sp];
          pPlaced.push({
            uid: itemP.uid, shape: itemP.shape, rot: itemP.rot || 0, r: itemP.r, c: itemP.c,
            colorIndex: itemP.colorIndex || 0, animalIndex: itemP.animalIndex,
            id: polyNextId++, bornAt: 0, relayOwner: itemP.relayOwner || null
          });
        }
        if (restoredProgress && Array.isArray(saved.polyTray)) {
          remTray = saved.polyTray.map(function (t) {
            return { uid: t.uid, shape: t.shape, rot: t.rot || 0, colorIndex: t.colorIndex || 0 };
          });
        } else {
          remTray = [];
        }
      } else {
        pPlaced = cloneRelayPlaced(initPolyPlaced, true);
        polyNextId = pPlaced.length + 1;
        remTray = initPolyTray.slice();
      }

      state.nextId = polyNextId;
      state.mode = 'poly';
      state.polyIndex = pIdx;
      state.level = level;
      state.polyTray = remTray;
      state.placed = pPlaced;
      state.polySelected = null;
      state.polyTap = null;
      state.polyHint = null;
      state.polyGuide = null;
      state.screen = 'play';
      state.playReturn = 'welcome';
      state.solved = restoredDone;
      state.modal = null;
      state.drag = null;
      state.history = [];
      state.isRelayMode = true;
      state.relayGuideRect = null;
      state.relayInfo = {
        relayKey: relayKey,
        senderId: q.s ? String(q.s) : '',
        mode: 'poly', id: String(pIdx), fromName: fromName,
        origCount: initPolyPlaced.length,
        initialPlaced: cloneRelayPlaced(initPolyPlaced, true),
        initialTray: initPolyTray.map(function (t) {
          return { uid: t.uid, shape: t.shape, rot: t.rot || 0, colorIndex: t.colorIndex || 0 };
        }),
        fixedCount: (saved && saved.fixedCount) || 0,
        baseMs: restoredProgress ? (saved.elapsedMs || 0) : (parseInt(q.t, 10) || 0),
        startedAt: Date.now()
      };
      if (restoredDone) {
        var sw = saved.winResult;
        state.relayWinResult = {
          mode: sw.mode, id: sw.id, senderId: sw.senderId || (q.s ? String(q.s) : ''),
          fromName: sw.fromName || fromName,
          helperName: sw.helperName || getMyNickName(G),
          ac: sw.ac || 0, bc: sw.bc || 0, fix: sw.fix || 0,
          totalMs: sw.totalMs || 0,
          rewardGranted: 0, rewardRemaining: 0, alreadyDone: true
        };
        state.modal = 'relay_win';
      } else {
        var clearedPoly = (G.wallet && G.wallet.cleared) || (state.wallet && state.wallet.cleared) || 0;
        if (clearedPoly === 0 && !restoredProgress) {
          state.modal = 'relay_onboard';
        } else if (restoredProgress) {
          showToast(G, '🤝 继续接力 ' + formatRelayName(fromName, 5) + ' 的异形拼块，接着补完吧！', 3400);
        } else {
          showToast(G, '🤝 正在接力 ' + formatRelayName(fromName, 5) + ' 的异形拼块（已放 ' + pPlaced.length + ' 块），补完剩下空地吧！', 4000);
        }
      }
      return true;
    }

    if (mode === 'daily') {
      if (!isValidDailyKey(id)) id = logic.dailyKey();
      level = logic.generateDaily(id);
    } else {
      puzzleIndex = parseInt(id, 10);
      if (isNaN(puzzleIndex) || puzzleIndex < 0) puzzleIndex = 0;
      level = (levels.makeLevelForIndex && levels.makeLevelForIndex(puzzleIndex)) || null;
      if (level && !logic.isSolved(level, level.solution)) {
        level = logic.generateLevel(puzzleIndex);
      }
      // 必须解析点名任务动物，避免 tokenInRect 命中但 token.name 为空导致画块无动物
      if (level && typeof G.resolveRollcall === 'function') {
        try { G.resolveRollcall(level, puzzleIndex); } catch (eRc) {}
      }
    }
    if (!level) return false;

    saveCurrentBoardBeforeSwitch(G);
    if (typeof G.resetBoardState === 'function') {
      try { G.resetBoardState(); } catch (e) {}
    }

    var isDoneSaved = !!(saved && saved.status === 'done' && saved.winResult);
    var isProgSaved = !!(saved && saved.status === 'progress' && Array.isArray(saved.placed));
    var baseMs = isProgSaved ? (saved.elapsedMs || 0) : (parseInt(q.t, 10) || 0);
    state.mode = mode;
    state.dailyKey = mode === 'daily' ? id : null;
    state.dailyAccMs = mode === 'daily' ? (isDoneSaved ? (saved.winResult.totalMs || baseMs) : baseMs) : 0;
    state.dailyResumeAt = (mode === 'daily' && !isDoneSaved) ? Date.now() : 0;
    state.level = level;
    state.puzzleIndex = puzzleIndex;
    state.screen = 'play';
    state.playReturn = 'welcome';
    state.replay = false;
    state.solved = isDoneSaved;
    state.modal = null;
    state.drag = null;
    state.history = [];
    state.nextId = 1;
    state.melted = {};

    // 构建 A 交棒的初始残局（包含系统锁定的种子块 + A 的领地），供首次进入及重置恢复使用
    var initClassicPlaced = [];
    var seeds = (typeof logic.initialSeedPlaced === 'function') ? logic.initialSeedPlaced(level, 1) : [];
    for (var sdi = 0; sdi < seeds.length; sdi++) {
      var sd = seeds[sdi];
      if (sd.animalIndex == null && typeof G.pickAnimalIndexFor === 'function') sd.animalIndex = G.pickAnimalIndexFor(sd);
      initClassicPlaced.push({
        r: sd.r, c: sd.c, w: sd.w, h: sd.h,
        colorIndex: sd.colorIndex != null ? sd.colorIndex : (sdi % logic.PASTELS.length),
        animalIndex: sd.animalIndex != null ? sd.animalIndex : (sdi % 8),
        id: state.nextId++,
        fresh: false,
        bornAt: 0,
        locked: true,
        relayOwner: null
      });
    }
    var decoded = decodeRelayPlaced(q.p || '', level, q.v, initClassicPlaced);
    for (var i = 0; i < decoded.length; i++) {
      var r = decoded[i];
      var animalIdx = (r.animalIndex != null) ? r.animalIndex : ((typeof G.pickAnimalIndexFor === 'function') ? G.pickAnimalIndexFor(r) : (i % 8));
      var colorIdx = (r.colorIndex != null) ? (r.colorIndex % logic.PASTELS.length) : (i % logic.PASTELS.length);
      initClassicPlaced.push({
        r: r.r, c: r.c, w: r.w, h: r.h,
        colorIndex: colorIdx,
        animalIndex: animalIdx,
        id: state.nextId++,
        fresh: false,
        bornAt: 0,
        locked: false,
        relayOwner: 'A'
      });
    }

    var placed = [];
    if (isDoneSaved || isProgSaved) {
      state.nextId = 1;
      var srcList = (isDoneSaved && (!saved.placed || !saved.placed.length)) ? (level.solution || []) : saved.placed;
      for (var si0 = 0; si0 < srcList.length; si0++) {
        var sp0 = srcList[si0];
        var aIdx0 = (sp0.animalIndex != null) ? sp0.animalIndex : ((typeof G.pickAnimalIndexFor === 'function') ? G.pickAnimalIndexFor(sp0) : (si0 % 8));
        placed.push({
          r: sp0.r, c: sp0.c, w: sp0.w, h: sp0.h,
          colorIndex: sp0.colorIndex != null ? sp0.colorIndex : (si0 % logic.PASTELS.length),
          animalIndex: aIdx0,
          id: state.nextId++,
          fresh: false,
          bornAt: 0,
          locked: !!sp0.locked,
          relayOwner: sp0.relayOwner || null
        });
      }
    } else {
      placed = cloneRelayPlaced(initClassicPlaced, false);
      state.nextId = placed.length + 1;
    }
    // 同步冰格融化状态：已覆盖的冰格自动融化
    syncIceMeltsForPlaced(level, placed, state.melted);

    state.placed = placed;
    state.isRelayMode = true;
    state.relayGuideRect = null;
    state.relayInfo = {
      relayKey: relayKey,
      senderId: q.s ? String(q.s) : '',
      mode: mode,
      id: id,
      fromName: fromName,
      origCount: decoded.length,
      initialPlaced: cloneRelayPlaced(initClassicPlaced, false),
      fixedCount: (saved && saved.fixedCount) || 0,
      baseMs: baseMs,
      startedAt: Date.now()
    };

    if (isDoneSaved) {
      var doneW = saved.winResult;
      state.relayWinResult = {
        mode: doneW.mode,
        id: doneW.id,
        senderId: doneW.senderId || (q.s ? String(q.s) : ''),
        fromName: doneW.fromName || fromName,
        helperName: doneW.helperName || getMyNickName(G),
        ac: doneW.ac || 0,
        bc: doneW.bc || 0,
        fix: doneW.fix || 0,
        totalMs: doneW.totalMs || 0,
        rewardGranted: 0,
        rewardRemaining: 0,
        alreadyDone: true
      };
      state.modal = 'relay_win';
    } else {
      var clearedNow = (G.wallet && G.wallet.cleared) || (state.wallet && state.wallet.cleared) || 0;
      if (clearedNow === 0 && !isProgSaved) {
        // 零基础新用户首次收到接力棋盘：弹出 3 句极简说明卡 + 高亮空地中最小一块正解虚线引导
        // 说明卡展示期间暂停双计时器，点「我懂了，开始接力！」后再同步启动
        state.relayInfo.startedAt = 0;
        state.dailyResumeAt = 0;
        state.relayGuideRect = pickRelayGuideRect(level, placed);
        state.relayGuideBaseCount = placed.length;
        state.modal = 'relay_onboard';
      } else if (isProgSaved) {
        showToast(G, '🤝 继续接力 ' + formatRelayName(fromName, 5) + ' 的棋盘，接着补完吧！', 3400);
      } else {
        showToast(G, '🤝 正在接力 ' + formatRelayName(fromName, 5) + ' 的领地（已圈 ' + decoded.length + ' 块），补完剩下空地吧！', 4000);
      }
    }
    return true;
  }

  // 第二程：玩家 A（或群聊第三方 C）点开好友 B 发回的「合体纪念卡」
  if (q.from === 'relay_done') {
    if (q.bs && String(q.bs) === getLocalSenderId()) {
      showToast(G, '😄 这是你刚发给好友的合体纪念卡哦～', 2800);
      return true;
    }
    var dMode = q.m === 'poly' ? 'poly' : (q.m === 'daily' ? 'daily' : 'main');
    var dId = String(q.id || '');
    var helperName = safeDecode((q.b && String(q.b).trim()) || '好友') || '好友';
    var fromA = safeDecode((q.a && String(q.a).trim()) || '好友') || '好友';
    var ac = parseInt(q.ac, 10) || 0;
    var bc = parseInt(q.bc, 10) || 0;
    var fix = parseInt(q.fix, 10) || 0;
    var totalMs = Math.max(0, parseInt(q.ms, 10) || 0);
    var unlockedNext = false;
    var alreadySoloCleared = false;
    var alreadyClaimed = false;
    var streakRewardText = null;
    var soloMs = 0;

    // 身份校验：若贺卡携带发起人编号 as 且与本机编号不一致，则进入群聊「只读围观 + 拉新」模式，绝不修改围观者进度
    var isSpectator = !!(q.as && String(q.as) !== getLocalSenderId());
    var claimKey = dMode + ':' + dId + ':' + String(q.bs || '');
    if (!isSpectator) {
      alreadyClaimed = isRelayClaimed(claimKey);
    }

    // 切盘前先保存当前正在玩的残局（避免覆盖未落盘的另一模式进度）
    saveCurrentBoardBeforeSwitch(G);
    if (typeof G.pauseDailyClock === 'function') { try { G.pauseDailyClock(); } catch (eP2) {} }
    state.isRelayMode = false;
    state.isRelaySpectator = !!isSpectator;
    state.relayInfo = null;
    state.drag = null;

    var solvedLevel = null;
    var doneIdx = parseInt(dId, 10);
    var isTodayDaily = (dMode === 'daily' && dId === logic.dailyKey());

    if (dMode === 'main' && !isNaN(doneIdx) && doneIdx >= 0) {
      var wallet = G.wallet || (state && state.wallet);
      if (!isSpectator && wallet) {
        var curCleared = wallet.cleared || 0;
        if (alreadyClaimed) {
          // A 二次重看已验收过的主线贺卡，不误报单人首通也不重复修改
        } else if (curCleared > doneIdx) {
          // A 之前已自己单人通关：保留原进度
          alreadySoloCleared = true;
        } else if (curCleared === doneIdx) {
          // 仅允许推进当前所在关（杜绝跨级跳关），并按产品约定记 2 星 + 同步云端
          wallet.cleared = doneIdx + 1;
          store.saveWallet(wallet);
          if (G.starsRec) {
            if (!G.starsRec.s) G.starsRec.s = {};
            logic.recordStars(G.starsRec, doneIdx, 2);
            store.saveStars(G.starsRec);
          }
          try { storageRemove(BOARD_KEY); } catch (eRm1) {}
          try {
            boost.syncCloudScore({
              stars: G.starsRec || G.stars,
              cleared: wallet.cleared
            });
          } catch (eSyncM) {}
          markRelayClaimed(claimKey);
          unlockedNext = true;
        }
      }
      solvedLevel = (levels.makeLevelForIndex && levels.makeLevelForIndex(doneIdx)) || null;
      if (solvedLevel && !logic.isSolved(solvedLevel, solvedLevel.solution)) {
        solvedLevel = logic.generateLevel(doneIdx);
      }
      if (solvedLevel && typeof G.resolveRollcall === 'function') {
        try { G.resolveRollcall(solvedLevel, doneIdx); } catch (eRc2) {}
      }
      state.mode = 'main';
      state.puzzleIndex = doneIdx;
    } else if (dMode === 'daily' && isValidDailyKey(dId)) {
      var today = logic.dailyKey();
      var shouldSyncCloud = false;
      if (!isSpectator) {
        var existingDaily = G.dailyRec ? logic.dailyHistoryEntry(G.dailyRec, dId) : null;
        if (existingDaily && !existingDaily.relay) {
          // A 在收到贺卡前已自己单人完成今日挑战：绝对保留 A 的单人用时与单人速通榜成绩
          alreadySoloCleared = true;
          soloMs = existingDaily.ms || 0;
        } else if (existingDaily && existingDaily.relay) {
          // 已是接力完成：仅当历史记录中 ms 为 0（旧版 bug 遗留）时用真实 totalMs 修正，否则锁定首通成绩
          if ((!existingDaily.ms || existingDaily.ms <= 0) && totalMs > 0) {
            existingDaily.ms = totalMs;
            existingDaily.helper = helperName;
            storageSet(DAILY_KEY, G.dailyRec);
            shouldSyncCloud = true;
          }
          alreadyClaimed = true;
        } else if (dId === today && G.dailyRec) {
          // A 尚未完成今日挑战（含 A 仍在解残局的过程）：采用双人合体成果结算
          try { storageRemove(DAILY_BOARD_KEY); } catch (eRm2) {}
          if (G.dailyCache) G.dailyCache.key = null;
          var applied = logic.applyDailyCompletion(G.dailyRec, today, totalMs, 0);
          G.dailyRec = applied.rec;
          var newEntry = logic.dailyHistoryEntry(G.dailyRec, today);
          if (newEntry) {
            newEntry.relay = true;
            newEntry.helper = helperName;
          }
          storageSet(DAILY_KEY, G.dailyRec);
          // 补齐 3 天 / 7 天连胜提示奖励发放，避免被吞掉
          if (applied.rewards && applied.rewards.length) {
            var dWallet = G.wallet || (state && state.wallet);
            if (dWallet) {
              var gained = 0, banked = 0;
              for (var rwi = 0; rwi < applied.rewards.length; rwi++) {
                var gr = logic.grantBankedHints(dWallet, logic.STREAK_REWARD_HINTS);
                gained += gr.gained; banked += gr.banked;
              }
              store.saveWallet(dWallet);
              var days = applied.rewards[applied.rewards.length - 1];
              streakRewardText = '🎁 连续 ' + days + ' 天打卡 · 提示 +' + (gained + banked);
            }
          }
          markRelayClaimed(claimKey);
          unlockedNext = true;
          shouldSyncCloud = true;
        }
        // 单一真相源：仅在首次完成或修复 0ms 时同步云端，且严格使用落盘的 finalEntry.ms，防止本地与速通榜不一致
        var finalEntry = G.dailyRec ? logic.dailyHistoryEntry(G.dailyRec, dId) : null;
        if (dId === today && shouldSyncCloud && finalEntry && finalEntry.ms > 0) {
          try {
            boost.syncCloudScore({
              stars: G.starsRec || G.stars,
              cleared: (G.wallet && G.wallet.cleared) || 0,
              dailyDay: today,
              dailyMs: finalEntry.ms,
              dailyHints: finalEntry.h || 0,
              dailyStreak: (G.dailyRec && logic.dailyStreakFor(G.dailyRec, today)) || 1,
              dailyRelay: !!finalEntry.relay
            });
          } catch (eSyncR) {}
        }
        // 统一收口展示用时，避免二次收到不同好友贺卡时弹窗用时与本地/云端首通用时不一致
        if (finalEntry && finalEntry.ms > 0 && !alreadySoloCleared) {
          totalMs = finalEntry.ms;
        }
      }
      solvedLevel = logic.generateDaily(dId);
      state.mode = 'daily';
      state.dailyKey = dId;
      state.dailyAccMs = alreadySoloCleared ? soloMs : totalMs;
      state.dailyResumeAt = 0;
      // 同步填充 state.dailyResult，保证点「欣赏棋盘」后再点右下角「战绩」展示真实用时（不再出现 0:00）
      if (!isSpectator && typeof G.dailyResultFor === 'function') {
        state.dailyResult = G.dailyResultFor(dId);
      }
      if (!state.dailyResult) {
        var dCfg = logic.dailyConfig(dId);
        state.dailyResult = {
          key: dId,
          ms: alreadySoloCleared ? soloMs : totalMs,
          hints: 0,
          relay: !alreadySoloCleared,
          helper: alreadySoloCleared ? '' : helperName,
          streak: (G.dailyRec && logic.dailyStreakFor(G.dailyRec, today)) || 1,
          best: (G.dailyRec && G.dailyRec.best) || 1,
          label: logic.dailyLabel(dId),
          size: dCfg.cols + '×' + dCfg.rows,
          diff: dCfg.diff
        };
      }
    } else if (dMode === 'poly' && !isNaN(doneIdx) && doneIdx >= 0) {
      // 异形模式：还原对应题目的完整 3D 多联骨牌通关棋盘（清空托盘并铺满正解拼块）
      var polyLvl = logic.polySample(doneIdx);
      if (polyLvl && polyLvl.solution && polyLvl.solution.length) {
        var fullPolyTray = logic.polyMakeTray(polyLvl) || [];
        var usedTray = {};
        var polyFullPlaced = [];
        state.nextId = 1;
        for (var psi = 0; psi < polyLvl.solution.length; psi++) {
          var ps = polyLvl.solution[psi];
          var matchedTray = null;
          for (var pti = 0; pti < fullPolyTray.length; pti++) {
            if (!usedTray[pti] && fullPolyTray[pti] && fullPolyTray[pti].shape === ps.shape) {
              usedTray[pti] = true;
              matchedTray = fullPolyTray[pti];
              break;
            }
          }
          var pUid = matchedTray ? matchedTray.uid : ('p' + psi);
          var pColor = matchedTray && matchedTray.colorIndex != null ? matchedTray.colorIndex : (psi % logic.PASTELS.length);
          var pAnimal = (typeof G.pickAnimalIndexFor === 'function') ? G.pickAnimalIndexFor(ps) : (psi % 8);
          polyFullPlaced.push({
            uid: pUid,
            shape: ps.shape,
            rot: ps.rot || 0,
            r: ps.r,
            c: ps.c,
            colorIndex: pColor,
            animalIndex: pAnimal,
            id: state.nextId++,
            fresh: false,
            bornAt: 0
          });
        }
        state.mode = 'poly';
        state.polyIndex = doneIdx;
        state.level = polyLvl;
        state.polyTray = [];
        state.polySelected = null;
        state.polyTap = null;
        state.polyHint = null;
        state.polyGuide = null;
        state.placed = polyFullPlaced;
        state.solved = true;
        state.screen = 'play';
        state.playReturn = 'welcome';
        // 同步推进异形本地进度（使用真实累计通关数，避免 50 题全通二周目误报解锁）
        if (!isSpectator && typeof G.advancePolyProgress === 'function') {
          var curPolyTotal = (typeof G.getPolyClearedCount === 'function')
            ? G.getPolyClearedCount()
            : ((typeof G.getPolyProgress === 'function') ? G.getPolyProgress() : 0);
          var polyCap = (typeof logic.polySampleCount === 'function') ? logic.polySampleCount() : 50;
          if (!alreadyClaimed && curPolyTotal < polyCap && doneIdx === curPolyTotal) {
            G.advancePolyProgress(doneIdx);
            markRelayClaimed(claimKey);
            unlockedNext = true;
          } else if (!alreadyClaimed && curPolyTotal > doneIdx) {
            alreadySoloCleared = true;
          }
        }
      }
    }

    // 用唯一解把底层棋盘完整铺满，让玩家直观看到双人合体成果（不再留着残局）
    if (solvedLevel && solvedLevel.solution && solvedLevel.solution.length) {
      state.level = solvedLevel;
      state.melted = {};
      state.nextId = 1;
      var fullPlaced = [];
      for (var si = 0; si < solvedLevel.solution.length; si++) {
        var sr = solvedLevel.solution[si];
        var aIdx = (typeof G.pickAnimalIndexFor === 'function') ? G.pickAnimalIndexFor(sr) : (si % 8);
        fullPlaced.push({
          r: sr.r, c: sr.c, w: sr.w, h: sr.h,
          colorIndex: si % logic.PASTELS.length,
          animalIndex: aIdx,
          id: state.nextId++,
          fresh: false,
          bornAt: 0
        });
      }
      syncIceMeltsForPlaced(solvedLevel, fullPlaced, state.melted);
      state.placed = fullPlaced;
      state.solved = true;
      state.screen = 'play';
      state.playReturn = 'welcome';
    }

    // 二次兜底：若观看者本机进度尚未到达该关且本次未解锁下一关，强制锁定只读观摩态，绝不允许从「欣赏棋盘」越级跳关
    if (!state.isRelaySpectator && !unlockedNext) {
      if (dMode === 'main' && !isNaN(doneIdx)) {
        var curW = G.wallet || (state && state.wallet);
        if (curW && (curW.cleared || 0) <= doneIdx) state.isRelaySpectator = true;
      } else if (dMode === 'poly' && !isNaN(doneIdx)) {
        var curP = (typeof G.getPolyClearedCount === 'function') ? G.getPolyClearedCount() : 0;
        if (curP <= doneIdx) state.isRelaySpectator = true;
      }
    }

    state.relayDoneNotice = {
      mode: dMode,
      id: dId,
      isToday: isTodayDaily,
      isSpectator: isSpectator,
      alreadyClaimed: alreadyClaimed,
      streakRewardText: streakRewardText,
      fromName: fromA,
      helperName: helperName,
      ac: ac,
      bc: bc,
      fix: fix,
      totalMs: totalMs,
      unlockedNext: unlockedNext,
      alreadySoloCleared: alreadySoloCleared,
      soloMs: soloMs
    };
    state.modal = 'relay_done_notice';
    playWinChime();
    if (G.render && typeof G.render.spawnConfetti === 'function') {
      try { G.render.spawnConfetti(32, true); } catch (eCf) {}
    }
    return true;
  }

  return false;
}

/* ==================== UI 绘制辅助 ==================== */

function fillPill(ctx, x, y, w, h, fill, stroke, lw) {
  var r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.2; ctx.stroke(); }
}

/** 好友 B 接力模式状态条（精准居中于「动物方格」头像底边与「第 N 关 / 每日挑战」标签顶边之间） */
function drawRelayBanner(ctx, W, H, relayInfo, insets, addHit, boardLayout) {
  if (!ctx || !relayInfo) return;
  var bannerH = 26;
  var bannerW = Math.min(W - 36, 224);
  var bannerX = Math.round((W - bannerW) / 2);
  var bannerY;
  if (boardLayout && boardLayout.relayBannerY != null) {
    bannerY = Math.round(boardLayout.relayBannerY);
  } else if (boardLayout && boardLayout.headerTop != null) {
    var headerVisualBottom = boardLayout.headerTop + (boardLayout.headerH || 52);
    var levelTagTop = (boardLayout.levelTagY != null ? boardLayout.levelTagY : (boardLayout.y - 26)) - 17;
    if (levelTagTop - headerVisualBottom >= bannerH + 4) {
      bannerY = Math.round((headerVisualBottom + levelTagTop - bannerH) / 2);
    } else {
      bannerY = Math.round(headerVisualBottom + 2);
    }
  } else {
    bannerY = ((insets && insets.top > 0) ? insets.top : 44) + 56;
  }

  ctx.save();
  fillPill(ctx, bannerX, bannerY + 1.5, bannerW, bannerH, 'rgba(230, 81, 0, 0.16)', null, 0);
  fillPill(ctx, bannerX, bannerY, bannerW, bannerH, 'rgba(255, 138, 76, 0.96)', 'rgba(255, 255, 255, 0.65)', 1.2);
  ctx.font = fontSpec(11.5, 'bold');
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  var shortName = formatRelayName(relayInfo.fromName, 5);
  var titleTxt = '🤝 接力 ' + shortName + ' 的棋盘';
  ctx.fillText(titleTxt, bannerX + bannerW / 2 - 19, bannerY + bannerH / 2 + 0.5);

  var exitW = 38;
  var exitH = 19;
  var exitX = bannerX + bannerW - exitW - 4;
  var exitY = bannerY + (bannerH - exitH) / 2;
  fillPill(ctx, exitX, exitY, exitW, exitH, 'rgba(255, 255, 255, 0.28)', null, 0);
  ctx.font = fontSpec(10, 'bold');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('退出', exitX + exitW / 2, exitY + exitH / 2 + 0.5);
  ctx.restore();

  if (typeof addHit === 'function') {
    addHit('relay_exit', exitX - 4, exitY - 4, exitW + 8, exitH + 8);
  }
}

/** 给好友 A 圈好的领地画右上角小归属角标（兼容经典矩形与异形多联骨牌） */
function drawRelayOwnerBadges(ctx, state, boardLayout) {
  if (!ctx || !state || !state.isRelayMode || !boardLayout || !state.placed) return;
  var cell = boardLayout.cell || 0;
  if (!cell) return;
  var fromName = (state.relayInfo && state.relayInfo.fromName) || '好友';
  var shortTag = sliceChars(fromName, 3);
  var isPoly = !!(state.mode === 'poly' || (state.level && state.level.rule === 'poly'));

  ctx.save();
  for (var i = 0; i < state.placed.length; i++) {
    var p = state.placed[i];
    if (!p || p.relayOwner !== 'A') continue;
    var rx, ry, rw, rh;
    if (isPoly && typeof logic.polyCells === 'function') {
      var cells = logic.polyCells(p);
      if (!cells || !cells.length) continue;
      // 选最靠上且最靠右的一格放角标（logic.polyCells 返回 { r, c } 对象数组）
      var bestC = cells[0];
      for (var ci = 1; ci < cells.length; ci++) {
        if (cells[ci].r < bestC.r || (cells[ci].r === bestC.r && cells[ci].c > bestC.c)) {
          bestC = cells[ci];
        }
      }
      rx = boardLayout.x + bestC.c * cell + 2;
      ry = boardLayout.y + bestC.r * cell + 2;
      rw = cell - 4;
      rh = cell - 4;
    } else {
      if (p.w == null || p.h == null) continue;
      rx = boardLayout.x + p.c * cell + 3;
      ry = boardLayout.y + p.r * cell + 3;
      rw = p.w * cell - 6;
      rh = p.h * cell - 6;
    }

    // 右上角极小归属胶囊
    var tw = Math.min(rw - 2, 34);
    var th = 14;
    if (tw >= 18 && rh >= 20) {
      fillPill(ctx, rx + rw - tw - 1, ry + 1, tw, th, 'rgba(255, 138, 76, 0.90)', null, 0);
      ctx.font = fontSpec(9, 'bold');
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(shortTag, rx + rw - tw / 2 - 1, ry + 1 + th / 2 + 0.5);
    }
  }
  ctx.restore();
}

/** 从正解中挑一块与当前已放领地不重叠且面积最小的矩形，作为新用户接力第一笔虚线引导 */
function pickRelayGuideRect(level, placed) {
  if (!level || !level.solution || !level.solution.length) return null;
  var best = null;
  var bestArea = 9999;
  for (var i = 0; i < level.solution.length; i++) {
    var s = level.solution[i];
    var overlap = false;
    for (var j = 0; j < (placed || []).length; j++) {
      var p = placed[j];
      if (!p) continue;
      if (s.c < p.c + p.w && s.c + s.w > p.c && s.r < p.r + p.h && s.r + s.h > p.r) {
        overlap = true;
        break;
      }
    }
    if (!overlap) {
      var area = s.w * s.h;
      if (area < bestArea) {
        bestArea = area;
        best = { r: s.r, c: s.c, w: s.w, h: s.h };
      }
    }
  }
  return best;
}

/** 新用户接力棋盘：第一笔呼吸虚线引导框（画完任意新块后自动消失） */
function drawRelayGuide(ctx, state, boardLayout) {
  if (!ctx || !state || !state.isRelayMode || !state.relayGuideRect || state.solved || state.modal) return;
  if (!boardLayout || !boardLayout.cell) return;
  var g = state.relayGuideRect;
  // 检测玩家已画出新块或已覆盖引导区域则自动关闭引导
  var placed = state.placed || [];
  if (state.relayGuideBaseCount != null && placed.length > state.relayGuideBaseCount) {
    state.relayGuideRect = null;
    return;
  }
  for (var i = 0; i < placed.length; i++) {
    var p = placed[i];
    if (p && p.relayOwner !== 'A' && g.c < p.c + p.w && g.c + g.w > p.c && g.r < p.r + p.h && g.r + g.h > p.r) {
      state.relayGuideRect = null;
      return;
    }
  }
  var cell = boardLayout.cell;
  var rx = boardLayout.x + g.c * cell + 3;
  var ry = boardLayout.y + g.r * cell + 3;
  var rw = g.w * cell - 6;
  var rh = g.h * cell - 6;
  var pulse = 0.65 + 0.35 * Math.sin(Date.now() / 260);

  ctx.save();
  ctx.fillStyle = 'rgba(255, 138, 76, ' + (0.10 + 0.08 * pulse).toFixed(3) + ')';
  ctx.fillRect(rx, ry, rw, rh);
  if (ctx.setLineDash) ctx.setLineDash([6, 4]);
  ctx.strokeStyle = 'rgba(230, 81, 0, ' + (0.75 + 0.25 * pulse).toFixed(3) + ')';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(rx, ry, rw, rh);
  if (ctx.setLineDash) ctx.setLineDash([]);

  var tagText = '按住拖动圈出这块';
  var tagW = 112;
  var tagH = 22;
  var tagX = Math.max(boardLayout.x + 4, Math.min(boardLayout.x + boardLayout.w - tagW - 4, rx + rw / 2 - tagW / 2));
  var tagY = ry - tagH - 6;
  if (tagY < boardLayout.y + 2) tagY = ry + rh + 6;
  fillPill(ctx, tagX, tagY, tagW, tagH, 'rgba(230, 81, 0, 0.94)', '#FFFFFF', 1.2);
  ctx.font = fontSpec(10.5, 'bold');
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagText, tagX + tagW / 2, tagY + tagH / 2 + 0.5);
  ctx.restore();
}

/** 首次圈出第 1 块领地时，在底部「接力」按钮上方浮出 3.8 秒轻引导气泡（全生命周期仅 1 次） */
var relayTipStartAt = 0;
var relayTipDone = false;
function drawRelayTipBubble(ctx, W, H, state, boardLayout) {
  if (typeof wx === 'undefined' || typeof wx.shareAppMessage !== 'function') return;
  if (!ctx || !state || !boardLayout) return;
  if (state.isRelayMode || state.isRescueMode || state.solved || state.modal || state.replay) return;
  if (!state.placed || state.placed.length < 1) return;
  if (relayTipDone) return;
  if (!relayTipStartAt) {
    if (storageGet(RELAY_TIP_SEEN_KEY)) {
      relayTipDone = true;
      return;
    }
    relayTipStartAt = Date.now();
    storageSet(RELAY_TIP_SEEN_KEY, 1);
  }
  var elapsed = Date.now() - relayTipStartAt;
  if (elapsed > 3800) {
    relayTipDone = true;
    return;
  }
  var alpha = elapsed < 260 ? (elapsed / 260) : (elapsed > 3300 ? Math.max(0, (3800 - elapsed) / 500) : 1);
  var polyMode = !!(state.level && state.level.rule === 'poly');
  var n = polyMode ? 5 : 4;
  var gap = polyMode ? 6 : 10;
  var pad = 16;
  var bw = (W - pad * 2 - gap * (n - 1)) / n;
  var btnCenterX = pad + (n - 1) * (bw + gap) + bw / 2;
  var btnTopY = boardLayout.toolbarY + 12;

  var bubW = 198;
  var bubH = 30;
  var bubX = Math.min(W - bubW - 12, Math.max(12, btnCenterX - bubW + 26));
  var bubY = btnTopY - bubH - 10;

  ctx.save();
  ctx.globalAlpha = alpha;
  fillPill(ctx, bubX, bubY + 2, bubW, bubH, 'rgba(230, 81, 0, 0.22)', null, 0);
  fillPill(ctx, bubX, bubY, bubW, bubH, '#FF7A45', '#FFFFFF', 1.2);
  // 底部指向小三角
  var triX = Math.max(bubX + 16, Math.min(bubX + bubW - 16, btnCenterX));
  ctx.beginPath();
  ctx.moveTo(triX - 6, bubY + bubH - 1);
  ctx.lineTo(triX + 6, bubY + bubH - 1);
  ctx.lineTo(triX, bubY + bubH + 6);
  ctx.closePath();
  ctx.fillStyle = '#FF7A45';
  ctx.fill();

  ctx.font = fontSpec(11.5, 'bold');
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('卡壳了？点这里传给好友接力！', bubX + bubW / 2, bubY + bubH / 2 + 0.5);
  ctx.restore();
}

/** 监听微信启动与切前台 query，并注册点击事件 */
function install(G) {
  if (!G) return;

  if (G.MODAL_PREFIX) {
    G.MODAL_PREFIX['relay_win'] = 'relay_';
    G.MODAL_PREFIX['relay_done_notice'] = 'relay_';
    G.MODAL_PREFIX['relay_onboard'] = 'relay_';
  }

  if (G.hitHandlers) {
    G.hitHandlers.relay_share = function () { shareRelay(G); };
    G.hitHandlers.hint_relay_share = function () {
      if (G.state) G.state.modal = null;
      shareRelay(G);
    };
    G.hitHandlers.relay_onboard_ok = function () {
      if (G.state) {
        G.state.modal = null;
        // 关闭新手说明卡后同步启动接力与每日双时钟，保证顶部显示时间与结算用时完全一致
        if (G.state.isRelayMode && G.state.relayInfo && !G.state.solved) {
          var now = Date.now();
          if (!G.state.relayInfo.startedAt) G.state.relayInfo.startedAt = now;
          if (G.state.mode === 'daily' && !G.state.dailyResumeAt) G.state.dailyResumeAt = now;
        }
      }
    };
    G.hitHandlers.relay_send_back = function () { shareRelayDone(G); };
    G.hitHandlers.relay_exit = function () { exitRelayMode(G); };
    G.hitHandlers.relay_done_next = function () {
      var notice = G.state && G.state.relayDoneNotice;
      if (G.state) {
        G.state.modal = null;
        G.state.relayDoneNotice = null;
        G.state.isRelaySpectator = false;
      }
      if (notice && notice.isSpectator) {
        // 群聊围观模式：「我也去挑战」直接引导进入主页或每日挑战
        if (notice.mode === 'daily' && notice.isToday && typeof G.startDaily === 'function') {
          G.startDaily();
        } else if (typeof G.showWelcome === 'function') {
          G.showWelcome();
        }
        return;
      }
      if (notice && notice.mode === 'main' && typeof G.loadPuzzle === 'function') {
        var nextIdx = (parseInt(notice.id, 10) || 0) + 1;
        G.loadPuzzle(nextIdx);
        G.state.screen = 'play';
      } else if (notice && notice.mode === 'poly' && typeof G.loadPoly === 'function') {
        var nextPolyIdx = (parseInt(notice.id, 10) || 0) + 1;
        G.loadPoly(nextPolyIdx);
        G.state.screen = 'play';
      } else if (typeof G.showWelcome === 'function') {
        G.showWelcome();
      }
    };
    G.hitHandlers.relay_done_ok = function () {
      if (G.state) {
        G.state.modal = null;
        G.state.relayDoneNotice = null;
      }
    };
    G.hitHandlers.relay_scrim_block = function () {};
  }

  function checkRelayLaunch() {
    if (typeof wx === 'undefined') return false;
    try {
      var q = null;
      if (typeof wx.getEnterOptionsSync === 'function') {
        var eo = wx.getEnterOptionsSync();
        if (eo && eo.query && (eo.query.from === 'relay' || eo.query.from === 'relay_done')) q = eo.query;
      }
      if (!q && typeof wx.getLaunchOptionsSync === 'function') {
        var lo = wx.getLaunchOptionsSync();
        if (lo && lo.query) q = lo.query;
      }
      if (q) return handleRelayLaunch(G, q);
    } catch (e1) {}
    return false;
  }

  if (typeof wx !== 'undefined') {
    try {
      if (typeof wx.onShow === 'function') {
        wx.onShow(function (res) {
          var q = (res && res.query) || null;
          if ((!q || !q.from) && typeof wx.getEnterOptionsSync === 'function') {
            try {
              var eo = wx.getEnterOptionsSync();
              if (eo && eo.query && eo.query.from) q = eo.query;
            } catch (eEo) {}
          }
          if (q) handleRelayLaunch(G, q);
        });
      }
    } catch (e2) {}
  }

  G.shareRelay = function () { shareRelay(G); };
  G.handleRelayLaunch = function (q) { return handleRelayLaunch(G, q); };
  G.checkRelayLaunch = checkRelayLaunch;
  G.completeRelayLevel = function () { return completeRelayLevel(G); };
  G.onRemovePlacedInRelay = function (r) { return onRemovePlacedInRelay(G, r); };
  G.saveRelayProgress = function () { saveRelayProgress(G); };
  G.resetRelayToInitial = function () { return resetRelayToInitial(G); };
  G.pauseRelayClock = function () { pauseRelayClock(G); };
  G.resumeRelayClock = function () { resumeRelayClock(G); };
  G.resetRelayDedupe = resetRelayDedupe;
}

module.exports = {
  install: install,
  sliceChars: sliceChars,
  encodeRelayPlaced: encodeRelayPlaced,
  decodeRelayPlaced: decodeRelayPlaced,
  shareRelay: shareRelay,
  shareRelayDone: shareRelayDone,
  exitRelayMode: exitRelayMode,
  completeRelayLevel: completeRelayLevel,
  onRemovePlacedInRelay: onRemovePlacedInRelay,
  resetRelayToInitial: resetRelayToInitial,
  pauseRelayClock: pauseRelayClock,
  resumeRelayClock: resumeRelayClock,
  handleRelayLaunch: handleRelayLaunch,
  drawRelayBanner: drawRelayBanner,
  drawRelayOwnerBadges: drawRelayOwnerBadges,
  drawRelayGuide: drawRelayGuide,
  drawRelayTipBubble: drawRelayTipBubble
};
