"use strict";

const dns = require("dns");
if (typeof dns.setDefaultResultOrder === "function") {
  dns.setDefaultResultOrder("ipv4first");
}

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PROJECT_CFG_PATH = path.join(ROOT, "project.config.json");

function parseArg(name, fallback) {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

async function main() {
  const action = process.argv[2] || "upload"; // "preview" | "upload"
  if (!["preview", "upload"].includes(action)) {
    console.error("Usage: node scripts/wx-ci.js <preview|upload> [--ver=0.7.2] [--desc=...]");
    process.exit(1);
  }

  let ci;
  try {
    ci = require("miniprogram-ci");
  } catch (err) {
    console.error("未找到 miniprogram-ci，请先执行: npm install --save-dev miniprogram-ci");
    process.exit(1);
  }

  const projectCfg = JSON.parse(fs.readFileSync(PROJECT_CFG_PATH, "utf8"));
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const appid = process.env.WX_APPID || projectCfg.appid;
  const keyPath =
    process.env.WX_PRIVATE_KEY_PATH ||
    path.join(ROOT, `private.${appid}.key`);

  if (!fs.existsSync(keyPath)) {
    console.error(`\n[缺少微信代码上传密钥] 未找到文件: ${keyPath}`);
    console.error("请前往微信公众平台 (mp.weixin.qq.com) -> 开发管理 -> 开发设置 -> 小程序代码上传：");
    console.error(`  1. 生成并下载「小程序代码上传密钥」，保存为: ${keyPath}`);
    console.error("  2. 关闭「小程序代码上传 IP 白名单」（或添加当前 IPv4 地址）。\n");
    process.exit(2);
  }

  const ignores = [
    "node_modules/**/*",
    ".git/**/*",
    "promo/**/*",
    "web/**/*",
    "scripts/**/*",
    "dist/**/*",
    "artifacts/**/*",
    "scratch/**/*",
    "docs/**/*",
    "backups/**/*",
    ".backups/**/*",
    "private.*.key",
    "**/*.map",
    "**/*.bak*",
    "**/*.test.js",
    "js/scenes/meta/viral-rescue.js",
    "README.md",
    "AGENTS.md",
    "package.json",
    "package-lock.json",
    "code.fortify.config.json",
    "project.private.config.json",
    "preview-*.png",
    "font-compare.png",
    ".DS_Store"
  ];

  const project = new ci.Project({
    appid,
    type: "miniGame",
    projectPath: ROOT,
    privateKeyPath: keyPath,
    ignores
  });

  const setting = {
    es6: true,
    es7: true,
    enhance: true,
    minify: true,
    minifyJS: true,
    codeProtect: action === "upload",
    autoPrefixWXSS: false
  };

  // Pre-upload Open Data Context safety gate (zero require() allowed in open-data/index.js)
  if (typeof ci.getCompiledResult === "function") {
    console.log("[wx-ci] Verifying open-data/index.js compiled output (0 require check)...");
    const compiled = await ci.getCompiledResult({
      project,
      setting,
      version: parseArg("ver", pkg.version || "0.7.2"),
      desc: "pre-upload compile check"
    });
    const odOut = compiled && (compiled["open-data/index.js"] || compiled["/open-data/index.js"]);
    if (typeof odOut === "string") {
      const reqs = odOut.match(/require\([^)]+\)/g);
      if (reqs && reqs.length > 0) {
        console.error("[wx-ci] ABORT: open-data/index.js compiled with forbidden require():", reqs);
        process.exit(3);
      }
      console.log("[wx-ci] open-data/index.js verified: 0 require() calls.");
    }
  }

  const version = parseArg("ver", pkg.version || "0.7.2");
  const desc = parseArg("desc", `Animal Squares ${action} ${new Date().toISOString().slice(0, 16).replace("T", " ")}`);
  const robot = Number(parseArg("robot", "1")) || 1;

  if (action === "preview") {
    fs.mkdirSync(path.join(ROOT, "dist"), { recursive: true });
    const qrOut = path.join(ROOT, "dist", "wechat-preview-qr.jpg");
    console.log(`[wx-ci] Generating preview QR code for appid=${appid} ...`);
    const res = await ci.preview({
      project,
      desc,
      setting,
      qrcodeFormat: "image",
      qrcodeOutputDest: qrOut,
      robot,
      onProgressUpdate: (p) => {
        if (p && p.message) console.log(`  [${p.status || "info"}] ${p.message}`);
      }
    });
    console.log("\n[wx-ci] Preview QR generated:", qrOut);
    console.log("[wx-ci] Package info:", JSON.stringify(res && res.subPackageInfo ? res.subPackageInfo : res));
  } else {
    console.log(`[wx-ci] Uploading version=${version} (codeProtect=${setting.codeProtect}) for appid=${appid} ...`);
    const res = await ci.upload({
      project,
      version,
      desc,
      setting,
      robot,
      onProgressUpdate: (p) => {
        if (p && p.message) console.log(`  [${p.status || "info"}] ${p.message}`);
      }
    });
    console.log("\n[wx-ci] Upload succeeded! 前往微信公众平台「版本管理」即可将此开发版本设为体验版。");
    console.log("[wx-ci] Package info:", JSON.stringify(res && res.subPackageInfo ? res.subPackageInfo : res));
  }
}

main().catch((err) => {
  console.error("[wx-ci] Failed:", err && err.message ? err.message : err);
  process.exit(1);
});
