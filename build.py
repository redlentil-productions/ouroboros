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

# The VR test page, dist/vr/: the same game, solo, with src/vr.js added. The main page is not touched by it.
def swap(text, old, new):
    assert text.count(old) == 1, f'src/index.html has changed; the VR page can no longer find: {old}'
    return text.replace(old, new)

vr = re.sub(r'<script data-goatcounter.*?</script>\n', '', page, flags=re.S)
vr = re.sub(r'<!--meta-->.*?<!--/meta-->\n', '<meta name="robots" content="noindex">\n', vr, flags=re.S)
for old, new in [
    ('<title>Ouroboros</title>', '<title>Ouroboros in VR (test)</title>'),
    ('<script src="rooms.js"></script>\n', ''),
    ('<div id="menu">', (src / 'vr.html').read_text() + '<div id="menu">'),
    ('<button id="go" class="big">Start slithering</button>', '''<div id="vrpick" class="row"><button id="vrtable" class="big">Tabletop</button><button id="vrride" class="big">Behind the snake</button></div>
      <fieldset><legend>Start at</legend><label><input type="radio" name="from" value="0" checked>Earth</label><label><input type="radio" name="from" value="1">Orbit</label><label><input type="radio" name="from" value="2">Planets</label><label><input type="radio" name="from" value="3">Giants</label></fieldset>
      <p id="vrsay" class="small" role="status"></p><button id="go" class="plain">Play the normal way</button>'''),
    ("const ONLINE=/", "const ONLINE=false&&/"),
    ('RINGS=LOW?840:2000,RING_GAP=LOW?.7:.4,SIDES=LOW?8:14', 'RINGS=LOW?840:1100,RING_GAP=.6,SIDES=LOW?8:10'),   # a headset has less to draw with
    ('  ren.render(scene,cam);\n', '  if(VR.on)VR.render(dt);else ren.render(scene,cam);\n'),
    ("touch.clear();if(mode=='play'&&!NET)pause()});", "touch.clear();if(mode=='play'&&!NET&&!VR.on)pause()});"),
    ('let last=0;\nfunction frame(t){\n  requestAnimationFrame(frame);if(window.game.hold)return;\n  const dt=min(.1,(t-last)/1000||0);last=t;',
     (src / 'vr.js').read_text() + 'let last=0;\nfunction frame(t,xr){\n  if(window.game.hold)return;\n  const dt=clamp((t-last)/1000||0,0,.1);last=t;VR.input(dt,xr);'),
    ('else if(!stale)return;', 'else if(!stale&&!VR.on)return;'),
    ('window.game={', 'window.game={VR,'),
    ('requestAnimationFrame(frame);\n}', "if(LOW){const go=t=>{requestAnimationFrame(go);frame(t)};requestAnimationFrame(go)}else ren.setAnimationLoop(frame);\n}"),
]:
    vr = swap(vr, old, new)
vr = vr.replace('__BUILD__', version)
(dist / 'vr').mkdir(exist_ok=True)
(dist / 'vr' / 'index.html').write_text(vr)

if '--single' in sys.argv:
    one = page.replace('<script src="rooms.js"></script>', '<script>\n' + rooms + '</script>')
    one = re.sub(r'<script data-goatcounter.*?</script>\n', '', one, flags=re.S)
    (root / 'single').mkdir(exist_ok=True)
    (root / 'single' / 'index.html').write_text(one)
