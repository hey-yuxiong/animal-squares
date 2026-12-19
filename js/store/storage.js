/**
 * Lenient storage helpers used by the game (host cloud storage / wx storage / localStorage fallback).
 * A stored string that is not JSON is returned as-is.
 */
var host = require('../platform/host.js');

function storageGet(key) {
  try {
    if (host.usesCloudStorage()) {
      return host.cloudGet(key);
    }
  } catch (eCloud) {}
  try {
    if (typeof wx !== 'undefined' && wx.getStorageSync) {
      var v = wx.getStorageSync(key);
      if (v === '' || v == null) return null;
      if (typeof v === 'string') {
        try { return JSON.parse(v); } catch (e) { return v; }
      }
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

function storageSet(key, value) {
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

function storageRemove(key) {
  try {
    if (host.usesCloudStorage()) {
      host.cloudRemove(key);
      return;
    }
  } catch (eCloud) {}
  try {
    if (typeof wx !== 'undefined' && wx.removeStorageSync) {
      wx.removeStorageSync(key);
      return;
    }
  } catch (e) {}
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  } catch (e2) {}
}

module.exports = {
  storageGet: storageGet,
  storageSet: storageSet,
  storageRemove: storageRemove
};
