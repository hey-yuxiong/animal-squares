/**
 * Settings-aware audio: BGM playlist (InnerAudio / HTML5 Audio, soft crossfade), SFX (Web Audio), vibrate.
 * BGM: 6 CC0 loops in shuffled rotation; respects mute / ad pause / lifecycle.
 * WeChat & Web / TapTap H5 dual-target compatible.
 */

var dbg = require('./debug.js');
var SETTINGS_KEY = 'animal_squares_settings_v1';

var settings = {
  bgm: true,
  sfx: true,
  vibrate: true
};

var audioCtx = null;
var BGM_VOLUME = 0.42;
var BGM_FADE_MS = 750;
var BGM_FADE_STEPS = 15;

/** Six warm playful CC0 loops — see audio/LICENSE.txt. */
var BGM_TRACKS = [
  'audio/bgm.mp3',
  'audio/bgm-march.mp3',
  'audio/bgm-wireframes.mp3',
  'audio/bgm-shop.mp3',
  'audio/bgm-forest.mp3',
  'audio/bgm-socks.mp3'
];

var adPaused = false;
var fadeTimer = null;

/** Dual audio slots for soft crossfade between tracks. */
var slots = [null, null];
var activeSlot = 0;
var playlist = [];
var playlistPos = 0;
var bgmStarted = false;

function storageGet(key) {
  try {
    if (typeof wx !== 'undefined' && wx.getStorageSync) {
      var v = wx.getStorageSync(key);
      if (v === '' || v == null) return null;
      if (typeof v === 'string') {
        try { return JSON.parse(v); } catch (e) { return v; }
      }
      return v;
    }
    if (typeof localStorage !== 'undefined' && localStorage.getItem) {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    }
  } catch (e) {}
  return null;
}

function storageSet(key, value) {
  try {
    if (typeof wx !== 'undefined' && wx.setStorageSync) {
      wx.setStorageSync(key, value);
      return;
    }
    if (typeof localStorage !== 'undefined' && localStorage.setItem) {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch (e) {}
}

function loadSettings() {
  var raw = storageGet(SETTINGS_KEY);
  if (raw && typeof raw === 'object') {
    settings.bgm = raw.bgm !== false;
    settings.sfx = raw.sfx !== false;
    settings.vibrate = raw.vibrate !== false;
  }
  return settings;
}

function saveSettings() {
  storageSet(SETTINGS_KEY, {
    bgm: !!settings.bgm,
    sfx: !!settings.sfx,
    vibrate: !!settings.vibrate
  });
}

function getSettings() { return settings; }

function setSetting(key, value) {
  if (key !== 'bgm' && key !== 'sfx' && key !== 'vibrate') return settings;
  settings[key] = !!value;
  saveSettings();
  if (key === 'bgm') {
    if (settings.bgm) startBgm();
    else pauseBgm();
  }
  return settings;
}

function ensureAudio() {
  try {
    if (audioCtx) {
      if (!adPaused && audioCtx.state === 'suspended' && audioCtx.resume) audioCtx.resume();
      return audioCtx;
    }
    if (typeof wx !== 'undefined' && wx.createWebAudioContext) {
      try { audioCtx = wx.createWebAudioContext(); } catch (e) {}
    }
    if (!audioCtx) {
      var g = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
      var AC = g && (g.AudioContext || g.webkitAudioContext);
      if (AC) audioCtx = new AC();
    }
    if (!adPaused && audioCtx && audioCtx.state === 'suspended' && audioCtx.resume) audioCtx.resume();
    return audioCtx;
  } catch (e) {
    return null;
  }
}

function shuffleCopy(arr) {
  var a = arr.slice();
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

function ensurePlaylist() {
  if (!playlist.length) {
    playlist = shuffleCopy(BGM_TRACKS);
    playlistPos = 0;
  }
}

function nextTrackSrc() {
  ensurePlaylist();
  playlistPos = (playlistPos + 1) % playlist.length;
  if (playlistPos === 0) playlist = shuffleCopy(BGM_TRACKS);
  return playlist[playlistPos];
}

function currentTrackSrc() {
  ensurePlaylist();
  return playlist[playlistPos];
}

function clearFade() {
  if (fadeTimer) { try { clearInterval(fadeTimer); } catch (e) {} fadeTimer = null; }
}

function makeSlot(index) {
  // WeChat native InnerAudioContext
  if (typeof wx !== 'undefined' && wx.createInnerAudioContext) {
    try {
      var a = wx.createInnerAudioContext();
      a.loop = false;
      a.volume = BGM_VOLUME;
      a.obeyMuteSwitch = true;
      a.onError(function (err) { dbg.warn('[Animal Squares] BGM error', err && err.errMsg); });
      a.onEnded(function () {
        if (index !== activeSlot || !settings.bgm || adPaused) return;
        softCrossfadeTo(nextTrackSrc());
      });
      return a;
    } catch (e) { return null; }
  }
  // Standard Web / TapTap H5 HTML5 Audio fallback
  if (typeof Audio !== 'undefined') {
    try {
      var el = new Audio();
      el.loop = false;
      el.volume = BGM_VOLUME;
      var wrapper = {
        _el: el,
        play: function () {
          var p = el.play();
          if (p && p.catch) p.catch(function () {});
        },
        pause: function () { try { el.pause(); } catch (e) {} },
        stop: function () { try { el.pause(); el.currentTime = 0; } catch (e) {} }
      };
      Object.defineProperty(wrapper, 'src', {
        get: function () { return el.src; },
        set: function (v) { el.src = v; }
      });
      Object.defineProperty(wrapper, 'volume', {
        get: function () { return el.volume; },
        set: function (v) { el.volume = Math.max(0, Math.min(1, v)); }
      });
      Object.defineProperty(wrapper, 'loop', {
        get: function () { return el.loop; },
        set: function (v) { el.loop = !!v; }
      });
      el.addEventListener('error', function (err) { dbg.warn('[Animal Squares] HTML5 Audio error', err); });
      el.addEventListener('ended', function () {
        if (index !== activeSlot || !settings.bgm || adPaused) return;
        softCrossfadeTo(nextTrackSrc());
      });
      return wrapper;
    } catch (e2) { return null; }
  }
  return null;
}

function ensureSlots() {
  if (!slots[0]) slots[0] = makeSlot(0);
  if (!slots[1]) slots[1] = makeSlot(1);
  return !!(slots[0] && slots[1]);
}

function activeBgm() { return slots[activeSlot]; }

function softCrossfadeTo(src) {
  if (!ensureSlots() || !src) return;
  clearFade();
  var from = slots[activeSlot];
  var toIdx = 1 - activeSlot;
  var to = slots[toIdx];
  if (!from || !to) return;
  try { to.stop(); } catch (e0) {}
  try {
    to.src = src;
    to.volume = 0;
    to.play();
  } catch (e1) {
    try { from.src = src; from.volume = BGM_VOLUME; from.play(); } catch (e2) {}
    return;
  }
  activeSlot = toIdx;
  var steps = BGM_FADE_STEPS, i = 0;
  fadeTimer = setInterval(function () {
    i += 1;
    var p = Math.min(1, i / steps);
    try { to.volume = BGM_VOLUME * p; } catch (e3) {}
    try { from.volume = BGM_VOLUME * (1 - p); } catch (e4) {}
    if (i >= steps) {
      clearFade();
      try { from.pause(); } catch (e5) {}
      try { from.volume = BGM_VOLUME; } catch (e6) {}
    }
  }, Math.max(30, Math.floor(BGM_FADE_MS / steps)));
}

function startBgm() {
  if (!settings.bgm || adPaused) return;
  if (!ensureSlots()) return;
  ensurePlaylist();
  var a = activeBgm();
  if (!a) return;
  try {
    if (!bgmStarted || !a.src) {
      a.src = currentTrackSrc();
      a.volume = BGM_VOLUME;
      bgmStarted = true;
    }
    a.play();
  } catch (e) {}
}

function pauseBgm() {
  clearFade();
  for (var i = 0; i < slots.length; i++) {
    if (!slots[i]) continue;
    try { slots[i].pause(); } catch (e) {}
  }
}

function resumeBgmIfEnabled() {
  if (settings.bgm && !adPaused) startBgm();
}

/** 广告开始：暂停 BGM、挂起音效。 */
function suspendForAd() {
  adPaused = true;
  clearFade();
  pauseBgm();
  try { if (audioCtx && audioCtx.suspend && audioCtx.state === 'running') audioCtx.suspend(); } catch (e) {}
}

/** 广告结束：恢复音效，BGM 从 0 渐入（约 0.8s），避免突兀。 */
function resumeAfterAd() {
  adPaused = false;
  try { if (audioCtx && audioCtx.resume && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
  if (!settings.bgm) return;
  if (!ensureSlots()) return;
  var a = activeBgm();
  if (!a) return;
  clearFade();
  try { a.volume = 0; } catch (e0) {}
  startBgm();
  var steps = 16, i = 0;
  fadeTimer = setInterval(function () {
    i += 1;
    try { a.volume = BGM_VOLUME * Math.min(1, i / steps); } catch (e1) {}
    if (i >= steps) clearFade();
  }, 50);
}

function stopBgm() {
  clearFade();
  for (var i = 0; i < slots.length; i++) {
    if (!slots[i]) continue;
    try { slots[i].stop(); } catch (e) {}
  }
  bgmStarted = false;
}

/* ---------------- SFX (Web Audio, soft & short) ---------------- */

function playTone(type, fStart, fEnd, rampMs, peakGain, dur) {
  if (!settings.sfx || adPaused) return;
  try {
    var ctx = ensureAudio(); if (!ctx) return;
    var t = ctx.currentTime;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(fStart, t);
    o.frequency.exponentialRampToValueAtTime(fEnd, t + rampMs);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peakGain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur - 0.01);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur);
  } catch (e) {}
}

function playNotes(type, freqs, stepInterval, noteDur, gainLevel) {
  if (!settings.sfx || adPaused) return;
  try {
    var ctx = ensureAudio(); if (!ctx) return;
    var t = ctx.currentTime;
    freqs.forEach(function (freq, i) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      var start = t + i * stepInterval;
      o.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(gainLevel || 0.1, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, start + noteDur - 0.02);
      o.connect(g); g.connect(ctx.destination);
      o.start(start); o.stop(start + noteDur);
    });
  } catch (e) {}
}

function playPlaceSound() { playTone('sine', 620, 880, 0.07, 0.11, 0.14); }
function playClickSound() { playTone('triangle', 880, 520, 0.06, 0.08, 0.10); }
function playErrorSound() { playTone('sine', 320, 180, 0.16, 0.09, 0.22); }
function playWinSound() { playNotes('triangle', [523.25, 659.25, 783.99, 1046.5], 0.065, 0.38, 0.12); }
function playUnlockSound() { playNotes('sine', [392, 523.25, 659.25, 784], 0.08, 0.34, 0.11); }
function playShinySound() { playNotes('sine', [1174.7, 1480, 1760, 2349, 2794], 0.038, 0.20, 0.065); }
function playSparkleSound() { playNotes('sine', [1046.5, 1318.5, 1568, 2093], 0.045, 0.24, 0.07); }

/** Crisp two-layer ice shatter: brief high-passed crack burst + crystalline sparkle chime. */
function playIceBreakSound() {
  if (!settings.sfx || adPaused) return;
  try {
    var ctx = ensureAudio(); if (!ctx) return;
    var t = ctx.currentTime;

    // 1. Short crisp "crack" noise burst (safely guarded if createBuffer is absent)
    if (ctx.createBuffer && ctx.createBufferSource && ctx.sampleRate) {
      var len = Math.max(128, Math.floor(ctx.sampleRate * 0.055));
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      }
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var ng = ctx.createGain();
      ng.gain.setValueAtTime(0.11, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      if (ctx.createBiquadFilter) {
        var hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(2400, t);
        src.connect(hp);
        hp.connect(ng);
      } else {
        src.connect(ng);
      }
      ng.connect(ctx.destination);
      src.start(t);
    }

    // 2. Two crystalline chime overtones (G6 → D7)
    var notes = [1567.98, 2349.32];
    for (var ni = 0; ni < notes.length; ni++) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      var st = t + ni * 0.026;
      o.type = 'sine';
      o.frequency.setValueAtTime(notes[ni], st);
      o.frequency.exponentialRampToValueAtTime(notes[ni] * 1.06, st + 0.08);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.075, st + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.15);
      o.connect(g); g.connect(ctx.destination); o.start(st); o.stop(st + 0.16);
    }
  } catch (e) {}
}

/**
 * 连击: bright two-note chime that climbs a major scale with the combo count
 * (×2 starts at E5, capped after ~8 steps so it never gets shrill).
 */
var COMBO_STEPS = [0, 2, 4, 5, 7, 9, 11, 12, 14];
function comboFreq(n) {
  var step = COMBO_STEPS[Math.max(0, Math.min(COMBO_STEPS.length - 1, (n | 0) - 2))];
  return 659.25 * Math.pow(2, step / 12);
}

function playComboSound(n) {
  if (!settings.sfx || adPaused) return;
  try {
    var ctx = ensureAudio(); if (!ctx) return;
    var t = ctx.currentTime, f = comboFreq(n);
    var notes = [f, f * 1.5];
    for (var i = 0; i < notes.length; i++) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      var st = t + i * 0.06;
      o.type = i ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(notes[i], st);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(i ? 0.07 : 0.1, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.18);
      o.connect(g); g.connect(ctx.destination);
      o.start(st); o.stop(st + 0.2);
    }
  } catch (e) {}
}

function vibrateShort(type) {
  if (!settings.vibrate || adPaused) return;
  try {
    var hostWx = (typeof wx !== 'undefined' && wx) || (typeof window !== 'undefined' && window.__hostWx);
    if (hostWx && hostWx.vibrateShort) {
      hostWx.vibrateShort({ type: type || 'light' });
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(15);
    }
  } catch (e) {}
}

function vibrateMedium() {
  if (!settings.vibrate || adPaused) return;
  try {
    var hostWx = (typeof wx !== 'undefined' && wx) || (typeof window !== 'undefined' && window.__hostWx);
    if (hostWx && hostWx.vibrateShort) {
      try { hostWx.vibrateShort({ type: 'medium' }); return; } catch (e0) {}
      try { hostWx.vibrateShort({ type: 'heavy' }); return; } catch (e1) {}
      try { hostWx.vibrateShort({ type: 'light' }); return; } catch (e2) {}
    }
    if (hostWx && hostWx.vibrateLong) {
      hostWx.vibrateLong();
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(30);
    }
  } catch (e) {}
}

function feedbackDragGrow() { vibrateMedium(); }

function feedbackPlaceSuccess(combo) {
  if ((combo | 0) >= 2) playComboSound(combo);
  else playPlaceSound();
  vibrateMedium();
}

function bindLifecycle() {
  if (typeof wx !== 'undefined') {
    if (wx.onHide) wx.onHide(function () { pauseBgm(); });
    if (wx.onShow) wx.onShow(function () { resumeBgmIfEnabled(); });
    if (wx.onAudioInterruptionBegin) wx.onAudioInterruptionBegin(function () { pauseBgm(); });
    if (wx.onAudioInterruptionEnd) wx.onAudioInterruptionEnd(function () { resumeBgmIfEnabled(); });
    return;
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) pauseBgm();
      else resumeBgmIfEnabled();
    });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', function () { pauseBgm(); });
    var unlockAudio = function () {
      if (audioCtx && audioCtx.state === 'suspended' && audioCtx.resume) audioCtx.resume();
      if (settings.bgm && !adPaused) startBgm();
      window.removeEventListener('touchstart', unlockAudio, true);
      window.removeEventListener('pointerdown', unlockAudio, true);
      window.removeEventListener('click', unlockAudio, true);
    };
    window.addEventListener('touchstart', unlockAudio, true);
    window.addEventListener('pointerdown', unlockAudio, true);
    window.addEventListener('click', unlockAudio, true);
  }
}

loadSettings();
bindLifecycle();

module.exports = {
  ensureAudio: ensureAudio,
  loadSettings: loadSettings,
  getSettings: getSettings,
  setSetting: setSetting,
  startBgm: startBgm,
  pauseBgm: pauseBgm,
  resumeBgmIfEnabled: resumeBgmIfEnabled,
  stopBgm: stopBgm,
  suspendForAd: suspendForAd,
  resumeAfterAd: resumeAfterAd,
  playClickSound: playClickSound,
  playIceBreakSound: playIceBreakSound,
  playPlaceSound: playPlaceSound,
  playWinSound: playWinSound,
  playErrorSound: playErrorSound,
  playUnlockSound: playUnlockSound,
  playShinySound: playShinySound,
  playSparkleSound: playSparkleSound,
  feedbackPlaceSuccess: feedbackPlaceSuccess,
  playComboSound: playComboSound,
  comboFreq: comboFreq,
  feedbackDragGrow: feedbackDragGrow,
  vibrateShort: vibrateShort,
  vibrateMedium: vibrateMedium,
  BGM_TRACKS: BGM_TRACKS
};
