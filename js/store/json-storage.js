/**
 * Strict JSON storage used by the hint wallet + stars (verbatim from the former js/logic.js:
 * an unparsable string reads as null). host cloud storage / wx storage / localStorage fallback.
 */
var host = require('../platform/host.js');

function storageGetStrict(key) {
  try {
    if (host.usesCloudStorage()) {
      var cv = host.cloudGet(key);
      if (cv === '' || cv == null) return null;
      if (typeof cv === 'string') return JSON.parse(cv);
      return cv;
    }
  } catch (eCloud) {}
  try {
    if (typeof wx !== 'undefined' && wx.getStorageSync) {
      var v = wx.getStorageSync(key);
      if (v === '' || v == null) return null;
      if (typeof v === 'string') return JSON.parse(v);
      return v;
    }
  } catch (e) {}
  try {
    if (typeof localStorage !== 'undefined') {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    }
  } catch (e2) {}
  return null;
}

function storageSetJSON(key, value) {
  try {
    if (host.usesCloudStorage()) {
      host.cloudSet(key, value);
      return;
    }
  } catch (eCloud) {}
  try {
    if (typeof wx !== 'undefined' && wx.setStorageSync) {
      wx.setStorageSync(key, value);
      return;
    }
  } catch (e) {}
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch (e2) {}
}

module.exports = {
  storageGetStrict: storageGetStrict,
  storageSetJSON: storageSetJSON
};
