/**
 * 玩法与商业化增强扩展 (Meta Extension) 统一代理入口
 * 拆分后各子模块位于 js/scenes/meta/ 目录，单文件行数均严格控制在 500 行以内
 */

var nativeShield = require('./meta/native-shield.js');
if (nativeShield && typeof nativeShield.patchNativeComponentSingleton === 'function') {
  nativeShield.patchNativeComponentSingleton();
}

module.exports = require('./meta/index.js');
