/** Headless checks: BGM playlist, settings mute, SFX exports, soft-crossfade helpers. */
var assert = require('assert');
var path = require('path');
var fs = require('fs');
var root = path.join(__dirname, '..');

// Mock wx InnerAudio before requiring audio.js
var created = [];
function FakeAudio() {
  this.src = '';
  this.loop = false;
  this.volume = 1;
  this.obeyMuteSwitch = true;
  this._ended = null;
  this._error = null;
  this.playing = false;
  this.paused = false;
  created.push(this);
}
FakeAudio.prototype.play = function () { this.playing = true; this.paused = false; };
FakeAudio.prototype.pause = function () { this.paused = true; this.playing = false; };
FakeAudio.prototype.stop = function () { this.playing = false; this.paused = false; };
FakeAudio.prototype.onEnded = function (fn) { this._ended = fn; };
FakeAudio.prototype.onError = function (fn) { this._error = fn; };
FakeAudio.prototype.onCanplay = function () {};

global.wx = {
  createInnerAudioContext: function () { return new FakeAudio(); },
  getStorageSync: function () { return ''; },
  setStorageSync: function () {},
  onHide: function () {},
  onShow: function () {},
  onAudioInterruptionBegin: function () {},
  onAudioInterruptionEnd: function () {}
};

var audio = require(path.join(root, 'js/platform/audio.js'));
var n = 0;
function t(name, fn) { fn(); n++; console.log('  ✓ ' + name); }

console.log('音频');
t('six CC0 BGM files exist on disk', function () {
  assert.strictEqual(audio.BGM_TRACKS.length, 6);
  audio.BGM_TRACKS.forEach(function (p) {
    var full = path.join(root, p);
    assert.ok(fs.existsSync(full), p);
    assert.ok(fs.statSync(full).size > 100000, p + ' size');
  });
});
t('settings default on; mute pauses BGM; unmute starts again', function () {
  created.length = 0;
  // force fresh start path
  audio.stopBgm();
  audio.setSetting('bgm', true);
  audio.startBgm();
  assert.ok(created.length >= 1, 'InnerAudio created');
  assert.ok(created[0].playing || created[0].src, 'track assigned/playing');
  var src0 = created[0].src;
  assert.ok(audio.BGM_TRACKS.indexOf(src0) >= 0, 'src is a playlist track: ' + src0);
  audio.setSetting('bgm', false);
  assert.ok(created.every(function (a) { return !a.playing; }), 'muted → paused');
  audio.setSetting('bgm', true);
  assert.ok(created.some(function (a) { return a.playing; }), 'unmuted → playing');
});
t('onEnded rotates to a different track via soft crossfade (second slot)', function () {
  audio.setSetting('bgm', true);
  audio.startBgm();
  assert.ok(created.length >= 2, 'dual slots for crossfade, have ' + created.length);
  // find the currently playing/active slot (has src)
  var a = created.filter(function (x) { return x.src; })[0] || created[0];
  var first = a.src;
  assert.equal(typeof a._ended, 'function');
  a._ended();
  var other = created.filter(function (x) { return x !== a && x.src; })[0];
  assert.ok(other, 'crossfade target slot has src');
  assert.ok(other.src !== first, 'rotated to another track (' + first + ' → ' + other.src + ')');
  assert.ok(audio.BGM_TRACKS.indexOf(other.src) >= 0);
});
t('SFX entry points exported and safe when sfx muted / no WebAudio', function () {
  ['playWinSound','playErrorSound','playUnlockSound','playShinySound','playSparkleSound','playClickSound','playPlaceSound']
    .forEach(function (k) { assert.equal(typeof audio[k], 'function'); audio.setSetting('sfx', false); audio[k](); });
  audio.setSetting('sfx', true);
});
t('ad suspend pauses BGM; resumeAfterAd starts fade-in', function () {
  audio.setSetting('bgm', true);
  audio.startBgm();
  audio.suspendForAd();
  assert.ok(created.every(function (a) { return !a.playing; }));
  audio.resumeAfterAd();
  assert.ok(created.some(function (a) { return a.playing; }));
});
t('LICENSE documents all three tracks as CC0', function () {
  var lic = fs.readFileSync(path.join(root, 'audio/LICENSE.txt'), 'utf8');
  assert.ok(/Happy Vibes/.test(lic) && /Children'?s March/.test(lic) && /Happy Wireframes/.test(lic));
  assert.ok(/CC0/.test(lic));
});
console.log('\n' + n + ' tests passed');
