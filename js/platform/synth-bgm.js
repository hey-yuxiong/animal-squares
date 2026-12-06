/**
 * 治愈系纯代码合成 BGM 引擎（参考「一冻一跳」Web Audio 步进音序器架构，0 KB MP3 体积）
 * 专为《动物方格》调校：采用温暖低通滤波 + triangle/sine 奶油八音盒与木琴音色，
 * 避免刺耳方波，支持微信小游戏 wx.createWebAudioContext 与浏览器 AudioContext。
 */

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

var SYNTH_TRACKS = {
  // 1. 奶油晨露 · 草原八音盒（C 大调，104 BPM，轻快温暖）
  'synth:meadow': {
    bpm: 104,
    loops: 3,
    leadWave: 'triangle',
    arpWave: 'sine',
    cutoff: 2600,
    lead: [
      72, null, 76, null, 79, null, 76, 74,
      72, null, 74, 76, 74, null, null, null,
      77, null, 76, null, 74, null, 72, 74,
      76, null, 79, 81, 79, null, null, null,
      84, null, 81, null, 79, null, 76, 74,
      72, null, 76, 79, 74, null, null, null,
      77, null, 76, 74, 72, null, 74, null,
      72, null, null, null, null, null, null, null
    ],
    bass: [
      48, null, null, null, 55, null, null, null,
      45, null, null, null, 52, null, null, null,
      41, null, null, null, 48, null, null, null,
      43, null, null, null, 50, null, null, null,
      48, null, null, null, 55, null, null, null,
      45, null, null, null, 52, null, null, null,
      41, null, 43, null, 48, null, 55, null,
      48, null, null, null, null, null, null, null
    ],
    arp: [
      60, 64, 67, 64, 60, 64, 67, 64,
      57, 60, 64, 60, 57, 60, 64, 60,
      53, 57, 60, 57, 53, 57, 60, 57,
      55, 59, 62, 59, 55, 59, 62, 59,
      60, 64, 67, 72, 67, 64, 60, 64,
      57, 60, 64, 69, 64, 60, 57, 60,
      53, 57, 60, 59, 60, 64, 67, 64,
      60, 64, 67, 72, null, null, null, null
    ]
  },

  // 2. 饼干烘焙屋 · 暖阳华尔兹（G 大调，3/4 拍，108 BPM，悠闲惬意）
  'synth:bakery': {
    bpm: 108,
    loops: 4,
    leadWave: 'triangle',
    arpWave: 'sine',
    cutoff: 2400,
    lead: [
      79, null, 74, 76, 78, 79,
      81, null, 79, 76, null, null,
      78, null, 74, 76, 78, 81,
      79, null, 74, 71, null, null,
      83, null, 81, 79, 78, 76,
      79, null, 76, 74, null, null,
      76, null, 78, 79, 81, 78,
      79, null, null, null, null, null
    ],
    bass: [
      43, null, 50, null, 50, null,
      48, null, 55, null, 55, null,
      45, null, 52, null, 50, null,
      43, null, 50, null, 47, null,
      48, null, 55, null, 55, null,
      43, null, 50, null, 50, null,
      45, null, 52, null, 50, null,
      43, null, 50, null, 43, null
    ],
    arp: [
      null, 62, 67, 71, 67, 62,
      null, 64, 67, 72, 67, 64,
      null, 62, 66, 69, 66, 62,
      null, 62, 67, 71, 67, 62,
      null, 64, 67, 72, 67, 64,
      null, 62, 67, 71, 67, 62,
      null, 64, 69, 66, 69, 62,
      null, 62, 67, 71, null, null
    ]
  },

  // 3. 晚安萌宠 · 柔月摇篮曲（F 大调五声，94 BPM，空灵治愈）
  'synth:starlight': {
    bpm: 94,
    loops: 3,
    leadWave: 'sine',
    arpWave: 'triangle',
    cutoff: 2200,
    lead: [
      77, null, 81, null, 79, null, 77, 74,
      72, null, 74, null, 77, null, null, null,
      81, null, 84, null, 81, null, 79, 77,
      74, null, 72, null, 74, null, null, null,
      77, null, 79, 81, 84, null, 81, null,
      79, null, 77, 74, 72, null, null, null,
      74, null, 77, null, 79, null, 74, null,
      77, null, null, null, null, null, null, null
    ],
    bass: [
      41, null, null, null, 48, null, null, null,
      46, null, null, null, 53, null, null, null,
      41, null, null, null, 48, null, null, null,
      48, null, null, null, 55, null, null, null,
      46, null, null, null, 53, null, null, null,
      41, null, null, null, 48, null, null, null,
      46, null, 48, null, 48, null, 55, null,
      41, null, null, null, null, null, null, null
    ],
    arp: [
      65, 69, 72, 69, 65, 69, 72, 69,
      62, 65, 70, 65, 62, 65, 70, 65,
      65, 69, 72, 77, 72, 69, 65, 69,
      60, 64, 67, 72, 67, 64, 60, 64,
      62, 65, 70, 74, 70, 65, 62, 65,
      65, 69, 72, 69, 65, 69, 72, 69,
      62, 65, 67, 70, 60, 64, 67, 72,
      65, 69, 72, 77, null, null, null, null
    ]
  }
};

var TRACK_KEYS = Object.keys(SYNTH_TRACKS);

function isSynthTrack(src) {
  return typeof src === 'string' && src.indexOf('synth:') === 0 && !!SYNTH_TRACKS[src];
}

var _timer = null;
var _master = null;
var _filter = null;
var _ctx = null;
var _playing = false;
var _currentKey = null;
var _step = 0;
var _loopsDone = 0;
var _nextTime = 0;
var _onEnded = null;

function playNote(ctx, dest, freq, startTime, dur, wave, vol) {
  try {
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = wave || 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(vol, startTime + 0.014);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * 0.55), startTime + dur * 0.62);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  } catch (e) {}
}

function scheduleStep(ctx, dest, track, step, time, stepDur) {
  var lead = track.lead[step];
  if (lead != null) {
    playNote(ctx, dest, midiToFreq(lead), time, stepDur * 0.88, track.leadWave || 'triangle', 0.42);
  }
  var bass = track.bass ? track.bass[step] : null;
  if (bass != null) {
    playNote(ctx, dest, midiToFreq(bass), time, stepDur * 1.4, 'sine', 0.36);
  }
  var arp = track.arp ? track.arp[step] : null;
  if (arp != null) {
    playNote(ctx, dest, midiToFreq(arp), time, stepDur * 0.62, track.arpWave || 'sine', 0.14);
  }
}

function stop(fadeSec) {
  if (_timer) {
    try { clearInterval(_timer); } catch (e) {}
    _timer = null;
  }
  _playing = false;
  var master = _master;
  var filter = _filter;
  var ctx = _ctx;
  _master = null;
  _filter = null;
  if (master && ctx) {
    try {
      var now = ctx.currentTime;
      var fade = Math.max(0.02, fadeSec != null ? fadeSec : 0.12);
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value || 0.0001), now);
      master.gain.linearRampToValueAtTime(0.0001, now + fade);
      setTimeout(function () {
        try {
          master.disconnect();
          if (filter) filter.disconnect();
        } catch (e2) {}
      }, Math.round(fade * 1000) + 50);
    } catch (e3) {}
  }
}

function start(ctx, trackKey, volume, onEnded) {
  var track = SYNTH_TRACKS[trackKey];
  if (!ctx || !track) return false;
  stop(0.06);

  _ctx = ctx;
  _currentKey = trackKey;
  _onEnded = typeof onEnded === 'function' ? onEnded : null;

  try {
    if (ctx.state && ctx.state !== 'running' && typeof ctx.resume === 'function') {
      ctx.resume();
    }
    var now = ctx.currentTime;
    var master = ctx.createGain();
    var targetVol = Math.max(0.01, Math.min(0.25, (volume != null ? volume : 0.42) * 0.28));
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(targetVol, now + 0.35);

    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(track.cutoff || 2500, now);

    filter.connect(master);
    master.connect(ctx.destination);

    _master = master;
    _filter = filter;
    _step = 0;
    _loopsDone = 0;
    _nextTime = now + 0.06;
    _playing = true;

    var stepDur = 60 / track.bpm / 2;
    var lookahead = 0.2;
    var maxLoops = track.loops || 3;

    var tick = function () {
      if (!_playing || !_ctx || !_filter) return;
      if (_ctx.state && _ctx.state !== 'running') {
        _nextTime = _ctx.currentTime + 0.06;
        return;
      }
      if (_nextTime < _ctx.currentTime - 0.3) {
        _nextTime = _ctx.currentTime + 0.05;
      }
      while (_nextTime < _ctx.currentTime + lookahead) {
        scheduleStep(_ctx, _filter, track, _step, _nextTime, stepDur);
        _nextTime += stepDur;
        _step += 1;
        if (_step >= track.lead.length) {
          _step = 0;
          _loopsDone += 1;
          if (_loopsDone >= maxLoops) {
            var cb = _onEnded;
            stop(0.45);
            if (cb) setTimeout(cb, 300);
            return;
          }
        }
      }
    };

    tick();
    _timer = setInterval(tick, 60);
    return true;
  } catch (e) {
    stop(0.02);
    return false;
  }
}

function isPlaying() {
  return _playing;
}

function currentTrack() {
  return _currentKey;
}

module.exports = {
  TRACK_KEYS: TRACK_KEYS,
  SYNTH_TRACKS: SYNTH_TRACKS,
  isSynthTrack: isSynthTrack,
  start: start,
  stop: stop,
  isPlaying: isPlaying,
  currentTrack: currentTrack
};
