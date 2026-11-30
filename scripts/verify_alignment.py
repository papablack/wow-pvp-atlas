"""Verify that each zone's tileBounds tiles exist in the extracted textures.

For every zone file, parse tileBounds + continent, then report how many of the
tiles under the zone exist in /textures/{kalimdor|azeroth}/mapXX_YY.png.
"""
import re
import os

TEXTURES = {}
for folder in ['kalimdor', 'azeroth']:
    s = set()
    for f in os.listdir('src/textures/' + folder):
        m = re.match(r'^map(\d+)_(\d+)\.png$', f)
        if m:
            s.add((int(m.group(1)), int(m.group(2))))
    TEXTURES[folder] = s

zone_dir = 'src/app/data/zones'
bad = 0
total = 0
for sub in ['kalimdor', 'eastern-kingdoms']:
    folder_key = 'kalimdor' if sub == 'kalimdor' else 'azeroth'
    d = os.path.join(zone_dir, sub)
    for fn in sorted(os.listdir(d)):
        src = open(os.path.join(d, fn), encoding='utf-8').read()
        continent = re.search(r"continent: '([^']+)'", src).group(1)
        tb = re.search(
            r"tileBounds: \{ topLeft: \{ x: (\d+), y: (\d+) \},"
            r" bottomRight: \{ x: (\d+), y: (\d+) \} \}", src)
        if not tb:
            print(f'{fn}: NO tileBounds!')
            bad += 1
            continue
        x1, y1, x2, y2 = map(int, tb.groups())
        tiles = [(x, y) for x in range(x1, x2 + 1) for y in range(y1, y2 + 1)]
        present = [t for t in tiles if t in TEXTURES[folder_key]]
        ratio = len(present) / len(tiles)
        total += 1
        status = 'OK ' if ratio >= 0.5 else ('LOW' if ratio > 0 else 'MISSING')
        if ratio < 0.5:
            bad += 1
        print(f'{status} {fn:28s} {continent:17s} tiles=({x1},{y1})-({x2},{y2}) '
              f'present={len(present)}/{len(tiles)} ({ratio:.0%})')

print(f'\n{total} zones checked, {bad} with <50% texture coverage')