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
  /** Limits concurrent texture image loads to avoid flooding the file system / Electron */
  private loadQueue: Array<() => void> = [];
  private activeLoads = 0;
  private readonly MAX_CONCURRENT_LOADS = 6;

  /** Emits when a tile starts loading */
  readonly tileLoadStart = new Subject<string>();
  /** Emits when a tile finishes loading (success or error) */
  readonly tileLoadEnd = new Subject<string>();
  /** Emits the current loading progress (0-100) */
  readonly loadingProgress = new Subject<number>();
  /** Emits when ALL tiles for the current view have been drawn on canvas */
  readonly allTilesRendered = new Subject<void>();
  
  private loadingTiles = new Set<string>();
  private totalTilesInView = 0;
  private loadedTilesInView = 0;
  private renderedTilesInView = 0;
  private pendingTileDraws = 0;
  
  /** Track if we're in an initial load phase (no pre-calculated count) */
  private initialLoadMode = false;
  /** Count of tiles that have started drawing in initial load mode */
  private initialTilesStarted = 0;

  createLayer(options: MinimapLayerOptions): L.GridLayer {
    const { opacity = 0.9, tileSize = tileSizePx, minZoom = 0, maxZoom = 9 } = options;
    const bounds = getContinentBounds('world');
    const range = CONTINENT_TILE_RANGES['world'];
    const service = this;

    const LayerClass = L.GridLayer.extend({
      options: { tileSize, opacity, minZoom, maxZoom, keepBuffer: 1, noWrap: true, bounds },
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
        let textureTileCount = 0;

        for (let ty = minTy; ty <= maxTy; ty++) {
          for (let tx = minTx; tx <= maxTx; tx++) {
            const local = adtFromWorldTile(tx, ty);
            if (!local) continue;
            if (!TILE_MANIFEST.has(`${local.continent}:${local.x}_${local.y}`)) continue;

            textureTileCount++;
            const px = (tx - startTx) * pw;
            const py = (ty - startTy) * ph;
            loads.push(
              service.loadTileImage(local.continent, local.x, local.y).then(img => {
                if (img) {
                  ctx.drawImage(img, px, py, pw, ph);
                }
                // Notify completion AFTER each drawImage() executes
                service.notifyTileDrawComplete();
              })
            );
          }
        }

        // Notify service that this tile canvas is starting to draw
        if (textureTileCount > 0) {
          service.notifyTileDrawStart(textureTileCount);
        }

        if (loads.length === 0) {
          setTimeout(() => done(undefined, canvas), 0);
          // No loads but counted tiles - should not happen since we filtered by manifest
          // but notify completion to balance the start call
          for (let i = 0; i < textureTileCount; i++) {
            service.notifyTileDrawComplete();
          }
        } else {
          Promise.all(loads).then(() => {
            done(undefined, canvas);
            // DO NOT call notifyTileDrawComplete() here - already called per-image above
          });
        }
        return canvas;
      }
    });

    return new (LayerClass as unknown as new (opts?: L.GridLayerOptions) => L.GridLayer)({
      tileSize, opacity, minZoom, maxZoom, keepBuffer: 1, noWrap: true, bounds
    });
  }

  /**
   * Load a minimap texture by LOCAL ADT coordinates:
   *   kalimdor (tx,ty) -> textures/kalimdor/mapXX_YY.png
   *   azeroth  (tx,ty) -> textures/azeroth/mapXX_YY.png
   */
  loadTileImage(continent: 'kalimdor' | 'azeroth', tx: number, ty: number): Promise<HTMLImageElement | null> {
    const key = `${continent}:${tx}_${ty}`;
    const cached = this.imageCache.get(key);
    if (cached) return cached;

    const promise = new Promise<HTMLImageElement | null>((resolve) => {
      const startLoad = () => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          // onload already fires when the image is decoded enough to drawImage.
          // Do NOT await img.decode() here - it forces a full decode of every PNG
          // and is the primary cause of slow texture loading on Electron.
          this.tileLoadEnd.next(key);
          this.loadingTiles.delete(key);
          this.activeLoads--;
          this.updateProgress();
          this.processQueue();
          resolve(img);
        };
        img.onerror = () => {
          this.tileLoadEnd.next(key);
          this.loadingTiles.delete(key);
          this.activeLoads--;
          this.updateProgress();
          this.processQueue();
          resolve(null); // missing tile -> stays transparent
        };
        this.tileLoadStart.next(key);
        this.loadingTiles.add(key);
        this.updateProgress();
        img.src = `textures/${continent}/map${formatTileCoord(tx)}_${formatTileCoord(ty)}.png`;
      };

      // Concurrency limiting: queue the load and start it when a slot opens
      this.loadQueue.push(startLoad);
      this.processQueue();
    });
    this.imageCache.set(key, promise);
    return promise;
  }

  /** Process the queued image loads, respecting MAX_CONCURRENT_LOADS */
  private processQueue(): void {
    while (this.activeLoads < this.MAX_CONCURRENT_LOADS && this.loadQueue.length > 0) {
      const next = this.loadQueue.shift()!;
      this.activeLoads++;
      next();
    }
  }

  /** Call when a new map view is rendered to set the expected tile count */
  setViewTileCount(count: number): void {
    this.totalTilesInView = count;
    this.loadedTilesInView = 0;
    this.renderedTilesInView = 0;
    this.pendingTileDraws = 0;
    this.initialLoadMode = count === 0; // If count is 0, switch to initial load mode
    this.initialTilesStarted = 0;

    // Clear the image cache on initial load so textures are re-fetched and
    // notifyTileDrawStart fires for each one. Without this, on Electron reload
    // cached promises return early without calling notifyTileDrawStart, leaving
    // initialTilesStarted at 0 and the loader stuck at 0%.
    if (count === 0) {
      this.clearCache();
      this.loadingTiles.clear();
    }

    this.updateProgress();
  }

  /** Called by GridLayer when a tile canvas starts being drawn */
  notifyTileDrawStart(tileCount: number): void {
    this.pendingTileDraws += tileCount;
    if (this.initialLoadMode) {
      this.initialTilesStarted += tileCount;
    }
  }

  /** Called by GridLayer when a tile canvas finishes drawing */
  notifyTileDrawComplete(): void {
    this.pendingTileDraws = Math.max(0, this.pendingTileDraws - 1);
    this.renderedTilesInView++;
    this.updateProgress();
    
    // Check if all tiles are fully rendered
    if (this.initialLoadMode) {
      // In initial load mode: fire when all started tiles have completed
      if (this.initialTilesStarted > 0 && this.renderedTilesInView >= this.initialTilesStarted && this.pendingTileDraws === 0) {
        this.initialLoadMode = false;
        this.allTilesRendered.next();
      }
    } else if (this.totalTilesInView > 0) {
      // Normal mode: fire when all expected tiles have completed
      if (this.renderedTilesInView >= this.totalTilesInView && this.pendingTileDraws === 0) {
        this.allTilesRendered.next();
      }
    }
  }

  private updateProgress(): void {
    if (this.initialLoadMode) {
      // Initial load mode: progress based on tiles started vs completed
      if (this.initialTilesStarted > 0) {
        const loadProgress = this.loadingTiles.size > 0 ? 
          Math.round(((this.initialTilesStarted - this.loadingTiles.size) / this.initialTilesStarted) * 100) : 100;
        const renderProgress = Math.round((this.renderedTilesInView / this.initialTilesStarted) * 100);
        const progress = Math.round(Math.min(loadProgress, renderProgress));
        this.loadingProgress.next(Math.max(0, Math.min(100, progress)));
      } else {
        // No tiles started yet, but loading has begun
        if (this.loadingTiles.size > 0) {
          this.loadingProgress.next(0);
        }
      }
    } else if (this.totalTilesInView > 0) {
      // Normal mode: progress based on expected tile count
      this.loadedTilesInView = Math.min(this.totalTilesInView, this.totalTilesInView - this.loadingTiles.size);
      const loadProgress = (this.loadedTilesInView / this.totalTilesInView) * 100;
      
      // Also factor in rendering progress
      const renderProgress = (this.renderedTilesInView / this.totalTilesInView) * 100;
      
      // Use the minimum of load and render progress (can't render before loaded)
      const progress = Math.round(Math.min(loadProgress, renderProgress));
      this.loadingProgress.next(Math.max(0, Math.min(100, progress)));
    } else if (this.loadingTiles.size === 0 && this.pendingTileDraws === 0) {
      this.loadingProgress.next(100);
    }
  }

  clearCache(): void { this.imageCache.clear(); }
  getCacheSize(): number { return this.imageCache.size; }
}