#!/usr/bin/env python3
"""Check that every character used in JS string literals (js/**/*.js, game.js) exists in
fonts/KNMaiyuan-UI.ttf. Emoji (e.g. 🐾) fall back to the system font on purpose and are
ignored. Exits 1 and lists the missing characters if any.  Usage: python3 scripts/check-font-glyphs.py"""
import glob, os, re, sys
from fontTools.ttLib import TTFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FONT = os.path.join(ROOT, 'fonts', 'KNMaiyuan-UI.ttf')

def strip_comments(src):
    out, i, n = [], 0, len(src)
    while i < n:
        c = src[i]
        if c in '"\'`':
            j = i + 1
            while j < n and src[j] != c:
                j += 2 if src[j] == '\\' else 1
            out.append(src[i:j + 1]); i = j + 1
        elif src.startswith('//', i):
            j = src.find('\n', i); i = n if j < 0 else j
        elif src.startswith('/*', i):
            j = src.find('*/', i + 2); i = n if j < 0 else j + 2
        else:
            out.append(c); i += 1
    return ''.join(out)

def literal_chars(src):
    chars = set()
    for m in re.finditer(r'"(?:\\.|[^"\\\n])*"|\'(?:\\.|[^\'\\\n])*\'|`(?:\\.|[^`\\])*`', strip_comments(src)):
        chars.update(m.group(0)[1:-1])
    return chars

def is_emoji(ch):
    cp = ord(ch)
    return cp >= 0x1F000 or 0x2600 <= cp <= 0x27BF or cp in (0xFE0F, 0x200D)

files = sorted(glob.glob(os.path.join(ROOT, 'js', '**', '*.js'), recursive=True)) + [os.path.join(ROOT, 'game.js')]
used = {}
for f in files:
    for ch in literal_chars(open(f, encoding='utf-8').read()):
        used.setdefault(ch, os.path.basename(f))
cmap = TTFont(FONT).getBestCmap()
missing = sorted(ch for ch in used if ord(ch) > 0x20 and ord(ch) not in cmap and not is_emoji(ch) and ch.isprintable())
need = [ch for ch in used if ord(ch) > 0x7F and not is_emoji(ch)]
print('font: %s (%d glyphs mapped)' % (os.path.relpath(FONT, ROOT), len(cmap)))
print('non-ASCII chars used in strings: %d' % len(need))
if missing:
    print('MISSING %d: %s' % (len(missing), ''.join(missing)))
    for ch in missing: print('  U+%04X %s  (%s)' % (ord(ch), ch, used[ch]))
    sys.exit(1)
print('OK: every used character is in the font (emoji fall back to system font)')
