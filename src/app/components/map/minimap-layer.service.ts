import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import L, { GridLayer, Coords, DoneCallback } from 'leaflet';
import {
  CONTINENT_TILE_RANGES,
  adtFromWorldTile,
  formatTileCoord,
  getContinentBounds,
  type MinimapLayerOptions
} from '../../../types/coord.types';
import { TILE_MANIFEST } from '../../data/tile-manifest';
import { tileSizePx } from '../../config/app.config';

/**
 * Unified world minimap layer.
 *
 * Draws every extracted game minimap texture (mapXX_YY.png) 1:1 onto a single
 * Leaflet CRS.Simple map. Each continent is an independent 64x64 ADT grid;
 * they are laid out side by side in the unified world grid:
 *   Kalimdor         -> world tiles X 0..63   (/textures/kalimdor/)
 *   Eastern Kingdoms -> world tiles X 64..127 (/textures/azeroth/, local + 64)
 *
 * World tile (tx, ty) occupies lng [tx, tx+1] and lat [-(ty+1), -ty].
 * Tiles not present in TILE_MANIFEST (open ocean) stay fully transparent -
 * the map shows exactly the textures extracted from the game files.
 */
@Injectable({ providedIn: 'root' })
export class MinimapLayerService {
  private imageCache = new Map<string, Promise<HTMLImageElement | null>>();
  
  /** Emits when a tile starts loading */
  readonly tileLoadStart = new Subject<string>();
  /** Emits when a tile finishes loading (success or error) */
  readonly tileLoadEnd = new Subject<string>();
  /** Emits the current loading progress (0-100) */
  readonly loadingProgress = new Subject<number>();
  
  private loadingTiles = new Set<string>();
  private totalTilesInView = 0;
  private loadedTilesInView = 0;

  createLayer(options: MinimapLayerOptions): L.GridLayer {
    const { opacity = 0.9, tileSize = tileSizePx, minZoom = 0, maxZoom = 9 } = options;
    const bounds = getContinentBounds('world');
    const range = CONTINENT_TILE_RANGES['world'];
    const service = this;

    const LayerClass = L.GridLayer.extend({
      options: { tileSize, opacity, minZoom, maxZoom, keepBuffer: 2, noWrap: true, bounds },
      createTile(coords: Coords, done: DoneCallback): HTMLElement {
        const size = this.getTileSize();
        const canvas = document.createElement('canvas');
        canvas.width = size.x; canvas.height = size.y;
        const ctx = canvas.getContext('2d');
        if (!ctx) { setTimeout(() => done(undefined, canvas), 0); return canvas; }

        // L.CRS.Simple: scale(zoom) = 2^zoom px per map unit (verified in leaflet
        // source). With tileSizePx T, one Leaflet tile covers T / 2^zoom world
        // units (tileSizePx comes from app.config; textures are 512x512).
        const unitsPerTile = size.x / Math.pow(2, coords.z);
        const startTx = coords.x * unitsPerTile;
        const endTx = (coords.x + 1) * unitsPerTile;
        const startTy = coords.y * unitsPerTile;
        const endTy = (coords.y + 1) * unitsPerTile;

        const minTx = Math.max(range.minX, Math.floor(startTx));
        const maxTx = Math.min(range.maxX, Math.ceil(endTx) - 1);
        const minTy = Math.max(range.minY, Math.floor(startTy));
        const maxTy = Math.min(range.maxY, Math.ceil(endTy) - 1);

        if (minTx > maxTx || minTy > maxTy) {
          setTimeout(() => done(undefined, canvas), 0);
          return canvas;
        }

        const pw = size.x / (endTx - startTx);
        const ph = size.y / (endTy - startTy);
        const loads: Promise<void>[] = [];

        for (let ty = minTy; ty <= maxTy; ty++) {
          for (let tx = minTx; tx <= maxTx; tx++) {
            const local = adtFromWorldTile(tx, ty);
            if (!local) continue;
            if (!TILE_MANIFEST.has(`${local.continent}:${local.x}_${local.y}`)) continue;

            const px = (tx - startTx) * pw;
            const py = (ty - startTy) * ph;
            loads.push(
              service.loadTileImage(local.continent, local.x, local.y).then(img => {
                if (img) ctx.drawImage(img, px, py, pw, ph);
              })
            );
          }
        }

        if (loads.length === 0) setTimeout(() => done(undefined, canvas), 0);
        else Promise.all(loads).then(() => done(undefined, canvas));
        return canvas;
      }
    });

    return new (LayerClass as unknown as new (opts?: L.GridLayerOptions) => L.GridLayer)({
      tileSize, opacity, minZoom, maxZoom, keepBuffer: 2, noWrap: true, bounds
    });
  }

  /**
   * Load a minimap texture by LOCAL ADT coordinates:
   *   kalimdor (tx,ty) -> /textures/kalimdor/mapXX_YY.png
   *   azeroth  (tx,ty) -> /textures/azeroth/mapXX_YY.png
   */
  loadTileImage(continent: 'kalimdor' | 'azeroth', tx: number, ty: number): Promise<HTMLImageElement | null> {
    const key = `${continent}:${tx}_${ty}`;
    const cached = this.imageCache.get(key);
    if (cached) return cached;

    const promise = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.tileLoadEnd.next(key);
        this.updateProgress();
        resolve(img);
      };
      img.onerror = () => {
        this.tileLoadEnd.next(key);
        this.updateProgress();
        resolve(null); // missing tile -> stays transparent
      };
      this.tileLoadStart.next(key);
      this.loadingTiles.add(key);
      this.updateProgress();
      img.src = `/textures/${continent}/map${formatTileCoord(tx)}_${formatTileCoord(ty)}.png`;
    });
    this.imageCache.set(key, promise);
    return promise;
  }

  /** Call when a new map view is rendered to set the expected tile count */
  setViewTileCount(count: number): void {
    this.totalTilesInView = count;
    this.loadedTilesInView = 0;
    this.updateProgress();
  }

  private updateProgress(): void {
    if (this.totalTilesInView > 0) {
      this.loadedTilesInView = Math.min(this.totalTilesInView, this.totalTilesInView - this.loadingTiles.size);
      const progress = Math.round((this.loadedTilesInView / this.totalTilesInView) * 100);
      this.loadingProgress.next(progress);
    } else if (this.loadingTiles.size === 0) {
      this.loadingProgress.next(100);
    }
  }

  clearCache(): void { this.imageCache.clear(); }
  getCacheSize(): number { return this.imageCache.size; }
}