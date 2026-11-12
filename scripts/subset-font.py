#!/usr/bin/env python3
"""Rebuild fonts/KNMaiyuan-UI.ttf from the full KNMaiyuan-Regular.ttf: every char in JS string
literals (js/*.js, game.js; emoji excluded) + printable ASCII.  Usage:
  python3 scripts/subset-font.py [/path/to/KNMaiyuan-Regular.ttf]"""
import glob, os, subprocess, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/fontdl/maiyuan_src/KNMaiyuan-main/fonts/TTF/KNMaiyuan-Regular.ttf'
src = open(os.path.join(ROOT, 'scripts', 'check-font-glyphs.py'), encoding='utf-8').read()
ns = {'__file__': os.path.join(ROOT, 'scripts', 'check-font-glyphs.py')}
exec(src.split("files = sorted")[0], ns)  # reuse strip_comments / literal_chars / is_emoji
chars = set(chr(c) for c in range(0x20, 0x7F))
for f in sorted(glob.glob(os.path.join(ROOT, 'js', '**', '*.js'), recursive=True)) + [os.path.join(ROOT, 'game.js')]:
    chars |= ns['literal_chars'](open(f, encoding='utf-8').read())
chars = sorted(c for c in chars if not ns['is_emoji'](c) and ord(c) >= 0x20)
uni = ','.join('U+%04X' % ord(c) for c in chars)
subprocess.check_call(['pyftsubset', SRC, '--unicodes=' + uni, '--glyph-names', '--symbol-cmap', '--legacy-cmap',
    '--notdef-glyph', '--notdef-outline', '--recommended-glyphs', '--name-IDs=*', '--name-legacy',
    '--name-languages=*', '--output-file=' + os.path.join(ROOT, 'fonts', 'KNMaiyuan-UI.ttf')])
print('subset chars:', len(chars))
