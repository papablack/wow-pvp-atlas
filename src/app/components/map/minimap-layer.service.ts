import { Injectable } from '@angular/core';
import L, { GridLayer, LatLngBounds, Coords, DoneCallback } from 'leaflet';
import type { ContinentKey } from '../../../types/map.types';
import { 
  tileExists, 
  CONTINENT_TILE_RANGES, 
  getContinentBounds,
  type MinimapLayerOptions 
} from '../../../types/coord.types';

// Texture-to-Polygon alignment offsets
// The zone polygons (from zones.data.ts) use SVG coordinates that map to a different
// tile coordinate space than the actual ADT texture tiles.
// These offsets shift texture coordinates to align with polygons.
const TEXTURE_OFFSETS: Record<ContinentKey, { x: number; y: number }> = {
  'kalimdor': { x: 26, y: 31 },  // Calibrated: polygons at ~(10,9) align with textures at ~(36,40)
  'azeroth':  { x: 0, y: 0 },
};

@Injectable({ providedIn: 'root' })
export class MinimapLayerService {
  private imageCache = new Map<string, Promise<HTMLImageElement | null>>();
  private proceduralCache = new Map<string, HTMLCanvasElement>();

  createLayer(options: MinimapLayerOptions): L.GridLayer {
    const { continent, opacity = 0.9, tileSize = 256, minZoom = 0, maxZoom = 6 } = options;
    const bounds = getContinentBounds(continent);
    const range = CONTINENT_TILE_RANGES[continent];
    const service = this;

    console.error(`🗺️ [MinimapLayer] >>> CREATING LAYER for ${continent} <<<`);
    console.error(`🗺️ [MinimapLayer] Bounds: ${bounds.toBBoxString()}, Range:`, range, `tileSize: ${tileSize}, minZoom: ${minZoom}, maxZoom: ${maxZoom}`);

    const LayerClass = L.GridLayer.extend({
      options: { tileSize, opacity, minZoom, maxZoom, keepBuffer: 2, noWrap: true, bounds },
      createTile(coords: Coords, done: DoneCallback): HTMLElement {
        const size = this.getTileSize();
        const canvas = document.createElement('canvas');
        canvas.width = size.x; canvas.height = size.y;
        const ctx = canvas.getContext('2d');
        if (!ctx) { setTimeout(() => done(undefined, canvas), 0); return canvas; }

        const adtScale = Math.pow(2, 6 - coords.z);
        const startTx = coords.x * adtScale;
        const endTx = (coords.x + 1) * adtScale;
        const startTy = coords.y * adtScale;
        const endTy = (coords.y + 1) * adtScale;

        const minTx = Math.max(range.minX, Math.floor(startTx));
        const maxTx = Math.min(range.maxX, Math.ceil(endTx) - 1);
        const minTy = Math.max(range.minY, Math.floor(startTy));
        const maxTy = Math.min(range.maxY, Math.ceil(endTy) - 1);

        if (minTx > maxTx || minTy > maxTy) { 
          console.log(`[MinimapLayer] No ADT tiles in range for tile ${coords.x},${coords.y}@z${coords.z}:`, {
            continent, adtScale, minTx, maxTx, minTy, maxTy
          });
          setTimeout(() => done(undefined, canvas), 0); return canvas; 
        }

        console.log(`[MinimapLayer] Tile request:`, { continent, zoom: coords.z, leafletTile: { x: coords.x, y: coords.y, z: coords.z }, adtScale, adtTiles: { minTx, maxTx, minTy, maxTy }, count: (maxTx - minTx + 1) * (maxTy - minTy + 1) });

        const spanTx = endTx - startTx;
        const spanTy = endTy - startTy;
        const loadPromises: Promise<void>[] = [];

        for (let ty = minTy; ty <= maxTy; ty++) {
          for (let tx = minTx; tx <= maxTx; tx++) {
            // Apply texture offset to align with zone polygons
            const offset = TEXTURE_OFFSETS[continent] || { x: 0, y: 0 };
            const textureTx = tx + offset.x;
            const textureTy = ty + offset.y;
            
            const px = ((tx - startTx) / (endTx - startTx)) * size.x;
            const py = ((ty - startTy) / (endTy - startTy)) * size.y;
            const pw = size.x / (endTx - startTx);
            const ph = size.y / (endTy - startTy);
            if (px + pw <= 0 || px >= size.x || py + ph <= 0 || py >= size.y) continue;

            if (coords.z <= 3) { const tileUrl = `/textures/${continent}/map${String(textureTx).padStart(2, '0')}_${String(textureTy).padStart(2, '0')}.png`; console.log(`[MinimapLayer] Requesting ADT tile:`, { continent, adtTile: { x: tx, y: ty }, textureTile: { x: textureTx, y: textureTy }, url: tileUrl, canvasPos: { px: Math.round(px), py: Math.round(py), pw: Math.round(pw), ph: Math.round(ph) } }); }

            loadPromises.push(service.loadTileImage(continent, textureTx, textureTy).then(img => { 
              if (img) {
                ctx.drawImage(img, px, py, pw, ph);
              } else {
                // Draw procedural fallback for missing tiles
                service.drawProceduralTile(ctx, continent, textureTx, textureTy, px, py, pw, ph);
              }
            }));
          }
        }

        if (loadPromises.length === 0) setTimeout(() => done(undefined, canvas), 0);
        else Promise.all(loadPromises).then(() => done(undefined, canvas));
        return canvas;
      },
    });

    return new (LayerClass as unknown as new (opts?: L.GridLayerOptions) => L.GridLayer)({ tileSize, opacity, minZoom, maxZoom, keepBuffer: 2, noWrap: true, bounds });
  }

  loadTileImage(continent: ContinentKey, tx: number, ty: number): Promise<HTMLImageElement | null> {
    const range = CONTINENT_TILE_RANGES[continent];
    if (tx < range.minX || tx > range.maxX || ty < range.minY || ty > range.maxY) return Promise.resolve(null);
    const key = `${continent}:${tx}_${ty}`;
    const cached = this.imageCache.get(key);
    if (cached) return cached;

    const promise = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.decoding = 'async'; img.crossOrigin = 'anonymous';
      img.onload = () => { console.log(`[MinimapLayer] Tile loaded:`, { continent, tx, ty, width: img.width, height: img.height }); resolve(img); };
      img.onerror = () => { console.log(`[MinimapLayer] Tile failed (ocean/missing):`, { continent, tx, ty }); resolve(null); };
      const xx = String(tx).padStart(2, '0'), yy = String(ty).padStart(2, '0');
      img.src = `/textures/${continent}/map${xx}_${yy}.png`;
    });
    this.imageCache.set(key, promise);
    return promise;
  }

  async preloadTiles(continent: ContinentKey, centerX: number, centerY: number, radius = 3): Promise<void> {
    const offset = TEXTURE_OFFSETS[continent] || { x: 0, y: 0 };
    const promises: Promise<void>[] = [];
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        const x = centerX + dx + offset.x, y = centerY + dy + offset.y;
        if (tileExists(continent, x, y)) promises.push(this.loadTileImage(continent, x, y).then(() => {}));
      }
    }
    await Promise.allSettled(promises);
  }

  private drawProceduralTile(ctx: CanvasRenderingContext2D, continent: ContinentKey, tx: number, ty: number, px: number, py: number, pw: number, ph: number): void {
    // Generate a procedural texture based on tile coordinates
    // This creates a visible grid with zone-appropriate colors
    
    const range = CONTINENT_TILE_RANGES[continent];
    const progressX = (tx - range.minX) / (range.maxX - range.minX);
    const progressY = (ty - range.minY) / (range.maxY - range.minY);
    
    // Base terrain color by continent and position
    let baseColor: string;
    if (continent === 'kalimdor') {
      // Kalimdor: greens/browns for forests, tans for deserts
      if (tx < 20 && ty < 20) baseColor = '#2d5a27'; // NW - Teldrassil/Darkshore forest
      else if (tx > 40 && ty < 25) baseColor = '#8b7355'; // NE - Winterspring/Moonglade
      else if (tx > 35 && ty > 35) baseColor = '#c2b280'; // SE - Silithus/Un'Goro desert
      else if (tx < 25 && ty > 30) baseColor = '#3d5a3d'; // SW - Feralas/Felwood forest
      else baseColor = '#4a6a4a'; // Central - Barrens/grassland
    } else {
      // Azeroth (Eastern Kingdoms)
      if (ty < 45) baseColor = '#5a4a3a'; // North - Hillsbrad/Arathi
      else if (ty > 55) baseColor = '#8b4513'; // South - Stranglethorn/Badlands
      else baseColor = '#4a5a4a'; // Central - Elwynn/Redridge
    }

    // Fill base
    ctx.fillStyle = baseColor;
    ctx.fillRect(px, py, pw, ph);

    // Add subtle noise/texture
    const imageData = ctx.getImageData(px, py, pw, ph);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * 20;
      data[i] = Math.min(255, Math.max(0, data[i] + noise));
      data[i+1] = Math.min(255, Math.max(0, data[i+1] + noise));
      data[i+2] = Math.min(255, Math.max(0, data[i+2] + noise));
    }
    ctx.putImageData(imageData, px, py);

    // Draw tile coordinate label for debugging (only at lower zoom)
    if (pw >= 64) {
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 2;
      const label = `${tx},${ty}`;
      const x = px + 4;
      const y = py + 16;
      ctx.strokeText(label, x, y);
      ctx.fillText(label, x, y);
    }

    // Draw grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
  }

  clearCache(): void { 
    this.imageCache.clear(); 
    this.proceduralCache.clear();
  }
  getCacheSize(): number { return this.imageCache.size; }
}