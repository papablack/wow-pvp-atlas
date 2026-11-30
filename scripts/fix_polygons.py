import os
import glob

# Fix all zone polygons to use tile corners instead of tile coordinates
# For tileBounds topLeft(x1,y1) bottomRight(x2,y2):
# polygon should be: x1,y1  x2+1,y1  x2+1,y2+1  x1,y2+1

zone_files = glob.glob('src/app/data/zones/kalimdor/*.ts') + glob.glob('src/app/data/zones/eastern-kingdoms/*.ts')

for f in zone_files:
    with open(f, 'r') as fp:
        content = fp.read()
    
    # Find tileBounds and polygon
    import re
    
    # Extract tileBounds
    bounds_match = re.search(r'tileBounds:\s*\{\s*topLeft:\s*\{\s*x:\s*(\d+),\s*y:\s*(\d+)\s*\}\s*,\s*bottomRight:\s*\{\s*x:\s*(\d+),\s*y:\s*(\d+)\s*\}\s*\}', content)
    if bounds_match:
        x1, y1, x2, y2 = map(int, bounds_match.groups())
        # Generate correct polygon from tile corners
        new_polygon = f'{x1},{y1} {x2+1},{y1} {x2+1},{y2+1} {x1},{y2+1}'
        
        # Replace polygon
        content = re.sub(r"polygon: '[^']*'", f"polygon: '{new_polygon}'", content)
        
        with open(f, 'w') as fp:
            fp.write(content)
        print(f'Fixed {f}: polygon = {new_polygon}')
    else:
        print(f'No tileBounds found in {f}')

print('Done fixing polygons')