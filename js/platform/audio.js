/**
 * Settings-aware audio: BGM playlist (InnerAudio, soft crossfade), SFX (Web Audio), vibrate.
 * BGM: 3 CC0 tracks in shuffled rotation; respects mute / ad pause / lifecycle.
 */

var dbg = require('./debug.js');
var host = require('./host.js');
var synthBgm = require('./synth-bgm.js');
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

/** 4 warm CC0 MP3 loops + 3 cozy zero-byte Web Audio synth loops. */
var BGM_TRACKS = [
  'audio/bgm.mp3',
  'audio/bgm-march.mp3',
  'audio/bgm-shop.mp3',
  'audio/bgm-socks.mp3',
  'synth:meadow',
  'synth:bakery',
  'synth:starlight'
];

var adPaused = false;
var hostPaused = false;
var hostMuted = !host.isAudioEnabled();
var fadeTimer = null;

function isSuppressed() {
  return !!(adPaused || hostMuted || hostPaused);
}

function isAudioMutedByHost() {
  return !!hostMuted;
}

function setHostMuted(muted) {
  hostMuted = !!muted;
  if (hostMuted) {
    pauseBgm();
    try { if (audioCtx && audioCtx.suspend && audioCtx.state === 'running') audioCtx.suspend(); } catch (e) {}
  } else if (!adPaused && !hostPaused) {
    try { if (audioCtx && audioCtx.resume && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
    if (settings.bgm) startBgm();
  }
}

function suspendForHost() {
  hostPaused = true;
  clearFade();
  pauseBgm();
  try { if (audioCtx && audioCtx.suspend && audioCtx.state === 'running') audioCtx.suspend(); } catch (e) {}
}

function resumeAfterHost() {
  hostPaused = false;
  if (adPaused || hostMuted) return;
  try { if (audioCtx && audioCtx.resume && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
  if (settings.bgm) startBgm();
}

/** Dual InnerAudio slots for soft crossfade between tracks. */
var slots = [null, null];
var activeSlot = 0;
var playlist = [];
var playlistPos = 0;
var bgmStarted = false;

var storeStorage = require('../store/storage.js');

function storageGet(key) {
  return storeStorage.storageGet(key);
}

function storageSet(key, value) {
  storeStorage.storageSet(key, value);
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

function getSettings() {
  return settings;
}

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
      if (!isSuppressed() && audioCtx.state === 'suspended' && audioCtx.resume) audioCtx.resume();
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
    if (!isSuppressed() && audioCtx && audioCtx.state === 'suspended' && audioCtx.resume) audioCtx.resume();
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
  // reshuffle when a full cycle ends so the same order does not repeat forever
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
  if (typeof wx === 'undefined' || !wx.createInnerAudioContext) return null;
  try {
    var a = wx.createInnerAudioContext();
    a.loop = false; // rotate on end → soft crossfade to next
    a.volume = BGM_VOLUME;
    a.obeyMuteSwitch = true;
    a.onError(function (err) {
      dbg.warn('[Animal Squares] BGM error', err && err.errMsg);
    });
    a.onEnded(function () {
      if (index !== activeSlot) return;
      if (!settings.bgm || isSuppressed()) return;
      softCrossfadeTo(nextTrackSrc());
    });
    return a;
  } catch (e) {
    return null;
  }
}

function ensureSlots() {
  if (typeof wx === 'undefined' || !wx.createInnerAudioContext) return false;
  if (!slots[0]) slots[0] = makeSlot(0);
  if (!slots[1]) slots[1] = makeSlot(1);
  return !!(slots[0] && slots[1]);
}

function activeBgm() {
  return slots[activeSlot];
}

function playSynthTrack(src) {
  clearFade();
  for (var i = 0; i < slots.length; i++) {
    if (!slots[i]) continue;
    try { slots[i].pause(); } catch (e) {}
  }
  var ctx = ensureAudio();
  if (!ctx) return false;
  bgmStarted = true;
  return synthBgm.start(ctx, src, BGM_VOLUME, function () {
    if (!settings.bgm || isSuppressed()) return;
    softCrossfadeTo(nextTrackSrc());
  });
}

function softCrossfadeTo(src) {
  if (!src) return;
  if (synthBgm.isSynthTrack(src)) {
    playSynthTrack(src);
    return;
  }
  synthBgm.stop(0.25);
  if (!ensureSlots()) {
    // 非微信 H5 降级到纯合成曲目
    playSynthTrack(synthBgm.TRACK_KEYS[Math.floor(Math.random() * synthBgm.TRACK_KEYS.length)]);
    return;
  }
  clearFade();
  var from = slots[activeSlot];
  var toIdx = 1 - activeSlot;
  var to = slots[toIdx];
  if (!from || !to) return;
  try {
    to.stop();
  } catch (e0) {}
  try {
    to.src = src;
    to.volume = 0;
    to.play();
  } catch (e1) {
    // fallback: hard-switch on the active slot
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
  if (!settings.bgm || isSuppressed()) return;
  ensurePlaylist();
  var curSrc = currentTrackSrc();
  if (synthBgm.isSynthTrack(curSrc)) {
    if (!synthBgm.isPlaying()) playSynthTrack(curSrc);
    return;
  }
  if (!ensureSlots()) {
    if (!synthBgm.isPlaying()) playSynthTrack(synthBgm.TRACK_KEYS[0]);
    return;
  }
  synthBgm.stop(0.15);
  var a = activeBgm();
  if (!a) return;
  try {
    if (!bgmStarted || !a.src) {
      a.src = curSrc;
      a.volume = BGM_VOLUME;
      bgmStarted = true;
    }
    a.play();
  } catch (e) {}
}

function pauseBgm() {
  clearFade();
  synthBgm.stop(0.12);
  for (var i = 0; i < slots.length; i++) {
    if (!slots[i]) continue;
    try { slots[i].pause(); } catch (e) {}
  }
}

function resumeBgmIfEnabled() {
  if (settings.bgm && !isSuppressed()) startBgm();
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
  if (hostMuted || hostPaused) return;
  try { if (audioCtx && audioCtx.resume && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
  if (!settings.bgm) return;
  ensurePlaylist();
  var curSrc = currentTrackSrc();
  if (synthBgm.isSynthTrack(curSrc) || !ensureSlots()) {
    playSynthTrack(synthBgm.isSynthTrack(curSrc) ? curSrc : synthBgm.TRACK_KEYS[0]);
    return;
  }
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
  synthBgm.stop(0.08);
  for (var i = 0; i < slots.length; i++) {
    if (!slots[i]) continue;
    try { slots[i].stop(); } catch (e) {}
  }
  bgmStarted = false;
}

/* ---------------- SFX (Web Audio, soft & short) ---------------- */

function playPlaceSound() {
  if (!settings.sfx || isSuppressed()) return;
  try {
    var ctx = ensureAudio(); if (!ctx) return;
    var t = ctx.currentTime;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(620, t);
    o.frequency.exponentialRampToValueAtTime(880, t + 0.07);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.14);
  } catch (e) {}
}

/** Clear / win: soft major triad arpeggio. */
function playWinSound() {
  if (!settings.sfx || isSuppressed()) return;
  try {
    var ctx = ensureAudio(); if (!ctx) return;
    var t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach(function (freq, i) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t);
      var start = t + i * 0.065;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(i === 3 ? 0.1 : 0.13, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);
      o.connect(g); g.connect(ctx.destination); o.start(start); o.stop(start + 0.38);
    });
  } catch (e) {}
}

/** Soft descending “oops” — wrong placement. */
function playErrorSound() {
  if (!settings.sfx || isSuppressed()) return;
  try {
    var ctx = ensureAudio(); if (!ctx) return;
    var t = ctx.currentTime;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(320, t);
    o.frequency.exponentialRampToValueAtTime(180, t + 0.16);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.22);
  } catch (e) {}
}

/** New animal unlock: warm rising chime (distinct from shiny / win). */
function playUnlockSound() {
  if (!settings.sfx || isSuppressed()) return;
  try {
    var ctx = ensureAudio(); if (!ctx) return;
    var t = ctx.currentTime;
    [392, 523.25, 659.25, 784].forEach(function (freq, i) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = 'sine';
      var start = t + i * 0.08;
      o.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.11, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
      o.connect(g); g.connect(ctx.destination); o.start(start); o.stop(start + 0.34);
    });
  } catch (e) {}
}

/** First shiny discovery: quick high twinkles. */
function playShinySound() {
  if (!settings.sfx || isSuppressed()) return;
  try {
    var ctx = ensureAudio(); if (!ctx) return;
    var t = ctx.currentTime;
    [1174.7, 1480, 1760, 2349, 2794].forEach(function (freq, i) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = 'sine';
      var start = t + i * 0.038;
      o.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.065, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
      o.connect(g); g.connect(ctx.destination); o.start(start); o.stop(start + 0.2);
    });
  } catch (e) {}
}

/** Legacy sparkle (companion pick / parade) — mid twinkle, kept soft. */
function playSparkleSound() {
  if (!settings.sfx || isSuppressed()) return;
  try {
    var ctx = ensureAudio(); if (!ctx) return;
    var t = ctx.currentTime;
    [1046.5, 1318.5, 1568, 2093].forEach(function (freq, i) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = 'sine';
      var start = t + i * 0.045;
      o.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.07, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      o.connect(g); g.connect(ctx.destination); o.start(start); o.stop(start + 0.24);
    });
  } catch (e) {}
}

function playClickSound() {
  if (!settings.sfx || isSuppressed()) return;
  try {
    var ctx = ensureAudio(); if (!ctx) return;
    var t = ctx.currentTime;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.06);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.08, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.1);
  } catch (e) {}
}

/** Crisp two-layer ice shatter: brief high-passed crack burst + crystalline sparkle chime. */
function playIceBreakSound() {
  if (!settings.sfx || isSuppressed()) return;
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

/** Light / custom haptic pulse for drag start or snap. */
function vibrateShort(type) {
  if (!settings.vibrate || adPaused || hostPaused) return;
  try {
    if (typeof wx !== 'undefined' && wx.vibrateShort) {
      wx.vibrateShort({ type: type || 'light' });
    }
  } catch (e) {}
}

/** One step stronger than light: medium → heavy → short vibrateLong fallback. */
function vibrateMedium() {
  if (!settings.vibrate || adPaused || hostPaused) return;
  try {
    if (typeof wx !== 'undefined' && wx.vibrateShort) {
      try {
        wx.vibrateShort({ type: 'medium' });
        return;
      } catch (e0) {}
      try {
        wx.vibrateShort({ type: 'heavy' });
        return;
      } catch (e1) {}
      try {
        wx.vibrateShort({ type: 'light' });
        return;
      } catch (e2) {}
    }
    if (typeof wx !== 'undefined' && wx.vibrateLong) {
      wx.vibrateLong();
    }
  } catch (e) {}
}

function feedbackDragGrow() {
  vibrateMedium();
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
  if (!settings.sfx || isSuppressed()) return;
  try {
    var ctx = ensureAudio(); if (!ctx) return;
    var t = ctx.currentTime;
    var f = comboFreq(n);
    var notes = [f, f * 1.5];
    for (var i = 0; i < notes.length; i++) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      var st = t + i * 0.06;
      o.type = i ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(notes[i], st);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(i ? 0.07 : 0.1, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.18);
      o.connect(g); g.connect(ctx.destination); o.start(st); o.stop(st + 0.2);
    }
  } catch (e) {}
}

/** combo ≥ 2 swaps the plain pop for the rising combo chime. */
function feedbackPlaceSuccess(combo) {
  if ((combo | 0) >= 2) playComboSound(combo);
  else playPlaceSound();
  vibrateMedium();
}

function bindLifecycle() {
  if (typeof wx === 'undefined') return;
  if (wx.onHide) {
    wx.onHide(function () { pauseBgm(); });
  }
  if (wx.onShow) {
    wx.onShow(function () { resumeBgmIfEnabled(); });
  }
  if (wx.onAudioInterruptionBegin) {
    wx.onAudioInterruptionBegin(function () { pauseBgm(); });
  }
  if (wx.onAudioInterruptionEnd) {
    wx.onAudioInterruptionEnd(function () { resumeBgmIfEnabled(); });
  }
}

loadSettings();
bindLifecycle();

module.exports = {
  ensureAudio: ensureAudio,
  loadSettings: loadSettings,
  getSettings: getSettings,
  setSetting: setSetting,
  setHostMuted: setHostMuted,
  isAudioMutedByHost: isAudioMutedByHost,
  startBgm: startBgm,
  pauseBgm: pauseBgm,
  resumeBgmIfEnabled: resumeBgmIfEnabled,
  stopBgm: stopBgm,
  suspendForAd: suspendForAd,
  resumeAfterAd: resumeAfterAd,
  suspendForHost: suspendForHost,
  resumeAfterHost: resumeAfterHost,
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
