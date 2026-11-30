"""Sync every zone's polygon string + centroid to its REAL tileBounds.

The polygon becomes the exact tile-grid rectangle
    topLeft .. (bottomRight + 1)
in the continent's local ADT grid, so polygons sit 1:1 on the
mapXX_YY.png textures. cx/cy are recentered on that rectangle.
"""
import os
import re

changed = []
ok = 0
for sub in ['kalimdor', 'eastern-kingdoms']:
    d = os.path.join('src/app/data/zones', sub)
    for fn in sorted(os.listdir(d)):
        p = os.path.join(d, fn)
        src = open(p, encoding='utf-8').read()
        m = re.search(
            r"tileBounds: \{ topLeft: \{ x: (\d+), y: (\d+) \},"
            r" bottomRight: \{ x: (\d+), y: (\d+) \} \}", src)
        if not m:
            changed.append(f'{fn}: NO tileBounds')
            continue
        x1, y1, x2, y2 = map(int, m.groups())
        poly = f'{x1},{y1} {x2 + 1},{y1} {x2 + 1},{y2 + 1} {x1},{y2 + 1}'
        old = re.search(r"  polygon: '([^']*)',", src).group(1)
        if old == poly:
            ok += 1
            continue
        src = re.sub(r"  polygon: '[^']*',", f"  polygon: '{poly}',", src)
        cx = round((x1 + x2 + 1) / 2)
        cy = round((y1 + y2 + 1) / 2)
        src = re.sub(r"  cx: \d+,", f'  cx: {cx},', src)
        src = re.sub(r"  cy: \d+,", f'  cy: {cy},', src)
        open(p, 'w', encoding='utf-8', newline='\n').write(src)
        changed.append(f'{fn}: {old} -> {poly}')

print(f'{ok} zones already in sync with tileBounds')
for c in changed:
    print('FIXED', c)