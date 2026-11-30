"""ASCII presence maps of extracted textures for recalibrating zone tileBounds."""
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


def show(folder, x1, x2, y1, y2, title):
    print(f'\n=== {title} ({folder} X{x1}-{x2}, Y{y1}-{y2}) ===')
    header = '     ' + ''.join(f'{x % 100:02d}' for x in range(x1, x2 + 1))
    print(header)
    for y in range(y1, y2 + 1):
        row = ''.join('XX' if (x, y) in TEXTURES[folder] else '..' for x in range(x1, x2 + 1))
        print(f'  y={y:02d} {row}')


# Dustwallow Marsh / Tanaris / Thousand Needles area (kalimdor south-center)
show('kalimdor', 40, 56, 36, 56, 'Kalimdor south (dustwallow/tanaris)')
# Blasted Lands / STV / Swamp of Sorrows area (azeroth south)
show('azeroth', 28, 48, 50, 61, 'Azeroth south (STV/swamp/blasted)')
show('azeroth', 30, 46, 44, 53, 'Azeroth middle (khaz modan/blasted)')
