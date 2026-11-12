/**
 * 统一日志开关。发布默认 DEBUG = false：log / warn 全部静默；
 * error 只用于 wx.onError / 主循环异常的精简记录（始终输出，便于线上排查）。
 */
var DEBUG = false;

function _out(level, args) {
  try {
    if (typeof console === 'undefined' || !console[level]) return;
    console[level].apply(console, args);
  } catch (e) {}
}

function log() { if (DEBUG) _out('log', [].slice.call(arguments)); }
function warn() { if (DEBUG) _out('warn', [].slice.call(arguments)); }
function error() { _out('error', [].slice.call(arguments)); }

module.exports = { DEBUG: DEBUG, log: log, warn: warn, error: error };
