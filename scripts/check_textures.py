import re, os

for folder in ['kalimdor', 'azeroth']:
    xs, ys = [], []
    for f in os.listdir('src/textures/' + folder):
        m = re.match(r'^map(\d+)_(\d+)\.png$', f)
        if m:
            xs.append(int(m.group(1)))
            ys.append(int(m.group(2)))
    print(folder, 'count:', len(xs), 'X:', min(xs), '-', max(xs), 'Y:', min(ys), '-', max(ys))