"""Print exact present-tile coordinates for problem zone neighborhoods."""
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


def rows(folder, x1, x2, y1, y2, title):
    print(f'\n{title} ({folder}):')
    for y in range(y1, y2 + 1):
        present = [x for x in range(x1, x2 + 1) if (x, y) in TEXTURES[folder]]
        print(f'  y={y:02d}: {present}')


rows('kalimdor', 40, 50, 36, 46, 'Dustwallow neighborhood')
rows('kalimdor', 40, 50, 44, 56, 'Tanaris neighborhood')