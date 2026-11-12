const fs = require('fs');
const path = require('path');

function parseTTFCmap(ttfPath) {
  const buf = fs.readFileSync(ttfPath);
  const numTables = buf.readUInt16BE(4);
  let cmapOffset = 0;
  for (let i = 0; i < numTables; i++) {
    const tag = buf.toString('utf8', 12 + i * 16, 16 + i * 16);
    if (tag === 'cmap') {
      cmapOffset = buf.readUInt32BE(12 + i * 16 + 8);
      break;
    }
  }
  if (!cmapOffset) throw new Error('No cmap table found');

  const numSubtables = buf.readUInt16BE(cmapOffset + 2);
  const supportedCodePoints = new Set();

  for (let i = 0; i < numSubtables; i++) {
    const subtableOffset = cmapOffset + buf.readUInt32BE(cmapOffset + 4 + i * 8 + 4);
    const format = buf.readUInt16BE(subtableOffset);

    if (format === 4) {
      const segCountX2 = buf.readUInt16BE(subtableOffset + 6);
      const segCount = segCountX2 / 2;
      const endCodeOffset = subtableOffset + 14;
      const startCodeOffset = endCodeOffset + segCountX2 + 2;
      for (let s = 0; s < segCount; s++) {
        const start = buf.readUInt16BE(startCodeOffset + s * 2);
        const end = buf.readUInt16BE(endCodeOffset + s * 2);
        for (let cp = start; cp <= end; cp++) {
          if (cp < 0xFFFF) supportedCodePoints.add(cp);
        }
      }
    } else if (format === 12) {
      const numGroups = buf.readUInt32BE(subtableOffset + 12);
      for (let g = 0; g < numGroups; g++) {
        const start = buf.readUInt32BE(subtableOffset + 16 + g * 12);
        const end = buf.readUInt32BE(subtableOffset + 16 + g * 12 + 4);
        for (let cp = start; cp <= end; cp++) {
          supportedCodePoints.add(cp);
        }
      }
    }
  }
  return supportedCodePoints;
}

const ROOT = path.join(__dirname, '..');
const FONT = path.join(ROOT, 'fonts', 'KNMaiyuan-UI.ttf');
const cmap = parseTTFCmap(FONT);
console.log('Total unique glyph codepoints in font:', cmap.size);

const dir = path.join(ROOT, 'js');
function walk(d) {
  let res = [];
  for (const f of fs.readdirSync(d)) {
    const full = path.join(d, f);
    if (fs.statSync(full).isDirectory()) res.push(...walk(full));
    else if (f.endsWith('.js') && !f.endsWith('.map') && !f.endsWith('.test.js')) res.push(full);
  }
  return res;
}

const files = walk(dir);
const missing = new Map();

files.forEach(f => {
  const content = fs.readFileSync(f, 'utf8');
  // Strip comments
  const clean = content.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
  // Match string literals
  const matches = clean.match(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g) || [];
  for (const str of matches) {
    const val = str.slice(1, -1);
    for (const ch of Array.from(val)) {
      const code = ch.codePointAt(0);
      if (code <= 32 || (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122)) continue;
      if (!cmap.has(code)) {
        if (!missing.has(ch)) missing.set(ch, { char: ch, code: 'U+' + code.toString(16).toUpperCase(), files: new Set() });
        missing.get(ch).files.add(path.relative(dir, f));
      }
    }
  }
});

console.log('Characters in string literals NOT in KNMaiyuan-UI.ttf:', missing.size);
for (const [ch, info] of missing) {
  console.log(`  ${info.code} "${ch}": in [${Array.from(info.files).join(', ')}]`);
}
