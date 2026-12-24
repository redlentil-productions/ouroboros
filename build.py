#!/usr/bin/env python3
"""Builds the site into dist/ from src/.

src/index.html holds the whole game. For the site it is split up: the styles go to
style.css and the block between /*worlds*/ and /*end*/ goes to worlds.js.

  python3 build.py             build dist/
  python3 build.py --single    also build single/index.html, one file with solo play only
"""
import hashlib, pathlib, re, shutil, sys

root = pathlib.Path(__file__).parent
src, dist = root / 'src', root / 'dist'
tag = lambda text: hashlib.sha256(text.encode()).hexdigest()[:8]    # changes the URL when a file changes

page = (src / 'index.html').read_text()
rooms = (src / 'rooms.js').read_text()

css = '\n'.join(m.strip() for m in re.findall(r'<style>(.*?)</style>', page, re.S)) + '\n'
html = re.sub(r'<style>.*?</style>\n', '', page, flags=re.S)
html = html.replace('</head>', f'<link rel="stylesheet" href="style.css?v={tag(css)}">\n</head>')

start, end = html.index('/*worlds*/') + len('/*worlds*/'), html.index('/*end*/')
worlds = ('/* Spacecraft built from simple shapes, and a colour for every direction (x, y, z) on each world. */\n'
          'window.Worlds = (() => {\nconst {sin, cos, abs, floor, PI} = Math;'
          + html[start:end] + 'return {bumps, PAINT, CRAFT};\n})();\n')
html = html[:start] + '\nconst {bumps,PAINT,CRAFT}=window.Worlds;\n' + html[end:]
html = html.replace('<script src="rooms.js"></script>',
                    f'<script src="rooms.js?v={tag(rooms)}"></script>\n<script src="worlds.js?v={tag(worlds)}"></script>')
html = re.sub(r'<!--/?meta-->\n', '', html)
html = re.sub(r'^\s*//[^\n]*\n', '', html, flags=re.M)              # drop comment-only lines
html = re.sub(r'^ {2,}', ' ', html, flags=re.M)                     # and deep indentation

version = tag(html + css + worlds + rooms + (src / 'api.php').read_text())      # the page and the server compare this, so old tabs reload
html = html.replace('__BUILD__', version)

dist.mkdir(exist_ok=True)
for name, text in {'index.html': html, 'style.css': css, 'worlds.js': worlds, 'rooms.js': rooms, 'version.txt': version}.items():
    (dist / name).write_text(text)
for name in ('api.php', 'app.json'):
    shutil.copy(src / name, dist / name)

if '--single' in sys.argv:
    one = page.replace('<script src="rooms.js"></script>', '<script>\n' + rooms + '</script>')
    one = re.sub(r'<script data-goatcounter.*?</script>\n', '', one, flags=re.S)
    (root / 'single').mkdir(exist_ok=True)
    (root / 'single' / 'index.html').write_text(one)
