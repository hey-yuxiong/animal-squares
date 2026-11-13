/**
 * TapTap 小游戏分发包构建归档工具
 * 将游戏前端静态产物、音频、字体、隐私政策整理为独立的自包含部署包
 */
var fs = require('fs');
var path = require('path');
var child_process = require('child_process');

var ROOT = path.resolve(__dirname, '..');
var DIST_DIR = path.join(ROOT, 'dist');
var STAGE_DIR = path.join(DIST_DIR, 'stage');
var PKG_DIR = path.join(STAGE_DIR, 'animal-squares');
var ZIP_NAME = 'animal-squares-taptap-v0.7.1.zip';
var ZIP_FILE = path.join(DIST_DIR, ZIP_NAME);

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
  var entries = fs.readdirSync(src, { withFileTypes: true });
  for (var i = 0; i < entries.length; i++) {
    var entry = entries[i];
    var srcPath = path.join(src, entry.name);
    var destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function main() {
  console.log('===> 1. 正在构建最新的 Web Bundle...');
  child_process.execSync('node ' + path.join(ROOT, 'scripts', 'bundle-web.js'), { stdio: 'inherit' });

  console.log('===> 2. 准备目录结构:', PKG_DIR);
  if (fs.existsSync(STAGE_DIR)) {
    fs.rmSync(STAGE_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(PKG_DIR, { recursive: true });

  console.log('===> 3. 复制核心前端文件...');
  fs.copyFileSync(path.join(ROOT, 'web', 'index.html'), path.join(PKG_DIR, 'index.html'));
  fs.copyFileSync(path.join(ROOT, 'web', 'bundle.js'), path.join(PKG_DIR, 'bundle.js'));
  fs.copyFileSync(path.join(ROOT, 'web', 'privacy.html'), path.join(PKG_DIR, 'privacy.html'));

  console.log('===> 4. 复制静态图集、音频与字体资源...');
  copyDirRecursive(path.join(ROOT, 'images'), path.join(PKG_DIR, 'images'));
  copyDirRecursive(path.join(ROOT, 'fonts'), path.join(PKG_DIR, 'fonts'));
  copyDirRecursive(path.join(ROOT, 'audio'), path.join(PKG_DIR, 'audio'));

  console.log('===> 5. 打包生成 ZIP 归档包 (内含唯一顶层目录 animal-squares)...');
  if (fs.existsSync(ZIP_FILE)) fs.unlinkSync(ZIP_FILE);

  try {
    child_process.execSync('cd "' + STAGE_DIR + '" && zip -r -q "' + ZIP_FILE + '" animal-squares', { stdio: 'inherit' });
    var stat = fs.statSync(ZIP_FILE);
    console.log('===> 构建完成！');
    console.log('     包体路径:', ZIP_FILE);
    console.log('     包体大小:', (stat.size / (1024 * 1024)).toFixed(2), 'MB');
  } catch (err) {
    console.error('ZIP 打包失败，请确保系统已安装 zip 工具:', err.message);
    process.exit(1);
  }
}

main();
