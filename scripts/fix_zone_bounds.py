"""Recalibrate the 5 zones whose tileBounds sat off the extracted textures."""
import re

FIXES = {
    'src/app/data/zones/kalimdor/dustwallow.ts': dict(
        cx=45, cy=41, polygon='42,38 48,38 48,44 42,44',
        tl=(42, 38), br=(47, 43)),
    'src/app/data/zones/kalimdor/tanaris.ts': dict(
        cx=44, cy=49, polygon='42,46 47,46 47,52 42,52',
        tl=(42, 46), br=(46, 51)),
    'src/app/data/zones/eastern-kingdoms/stranglethorn.ts': dict(
        cx=32, cy=58, polygon='30,57 35,57 35,61 30,61',
        tl=(30, 57), br=(34, 60)),
    'src/app/data/zones/eastern-kingdoms/swampofsorrows.ts': dict(
        cx=38, cy=55, polygon='37,54 40,54 40,57 37,57',
        tl=(37, 54), br=(39, 56)),
    'src/app/data/zones/eastern-kingdoms/blastedlands.ts': dict(
        cx=39, cy=52, polygon='37,51 41,51 41,54 37,54',
        tl=(37, 51), br=(40, 53)),
}

for path, f in FIXES.items():
    src = open(path, encoding='utf-8').read()
    src = re.sub(r"  cx: \d+,", f"  cx: {f['cx']},", src)
    src = re.sub(r"  cy: \d+,", f"  cy: {f['cy']},", src)
    src = re.sub(
        r"  polygon: '[^']*',",
        f"  polygon: '{f['polygon']}',", src)
    src = re.sub(
        r"  tileBounds: \{ topLeft: \{ x: \d+, y: \d+ \},"
        r" bottomRight: \{ x: \d+, y: \d+ \} \},",
        "  tileBounds: { topLeft: { x: %d, y: %d },"
        " bottomRight: { x: %d, y: %d } }," % (f['tl'] + f['br']),
        src)
    open(path, 'w', encoding='utf-8', newline='\n').write(src)
    print('fixed', path)