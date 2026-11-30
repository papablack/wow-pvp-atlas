import re, os

sets = {}
for folder in ['kalimdor', 'azeroth']:
    s = set()
    for f in os.listdir('src/textures/' + folder):
        m = re.match(r'^map(\d+)_(\d+)\.png$', f)
        if m:
            s.add((int(m.group(1)), int(m.group(2))))
    sets[folder] = s

overlap = sets['kalimdor'] & sets['azeroth']
print('kalimdor tiles:', len(sets['kalimdor']))
print('azeroth tiles:', len(sets['azeroth']))
print('overlap count:', len(overlap))
print('overlap sample:', sorted(overlap)[:20])

# Kalimdor X range per Y (to see the shape)
kx = [t[0] for t in sets['kalimdor']]
ky = [t[1] for t in sets['kalimdor']]
print('kalimdor X:', min(kx), max(kx), 'Y:', min(ky), max(ky))
ax = [t[0] for t in sets['azeroth']]
ay = [t[1] for t in sets['azeroth']]
print('azeroth  X:', min(ax), max(ax), 'Y:', min(ay), max(ay))