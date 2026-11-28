/**
 * Coordinate transformation types
 * Types for mapping between WoW ADT tile coordinates, Leaflet CRS.Simple, and legacy SVG
 */

import * as L from 'leaflet';

export interface TileCoord {
  x: number;
  y: number;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface SvgPoint {
  x: number;
  y: number;
}

// WoW continent tile ranges (inclusive min/max) in ADT coordinates (0-63)
// Based on actual extracted minimap textures in src/textures/
// Kalimdor: tiles span X 0-56, Y 0-55+ (map00_00.png through map56_33.png and map37_55.png)
// Azeroth: tiles span X 17-58, Y 37-61
export const CONTINENT_TILE_RANGES = {
  'kalimdor': { minX: 0, maxX: 56, minY: 0, maxY: 63 },  // Full Y range to cover all texture files (up to map37_55.png+)
  'azeroth':  { minX: 17, maxX: 58, minY: 37, maxY: 61 },
} as const;

export type ContinentKey = keyof typeof CONTINENT_TILE_RANGES;

/**
 * WoW ADT Tile Constants
 * Each ADT tile is 533.33333 yards wide
 * 32 tiles per side from center, spanning +17066.67 to -17066.67 yards
 */
export const ADT_TILE_SIZE = 533.33333;
export const ADT_HALF_EXTENT = 32 * ADT_TILE_SIZE; // 17066.66656 yards

export interface WorldBounds {
  minX: number; // southernmost WoW X
  maxX: number; // northernmost WoW X
  minY: number; // easternmost WoW Y
  maxY: number; // westernmost WoW Y
  centerX: number;
  centerY: number;
}

/**
 * Convert ADT tile coordinates to WoW world coordinate bounds
 * 
 * WoW coordinate system:
 * - X axis: North (+) to South (-), centered at 0
 * - Y axis: West (+) to East (-), centered at 0
 * - tileY = 0 starts at far North (+17066.67), increases southward
 * - tileX = 0 starts at far West (+17066.67), increases eastward
 */
export function tileToWorldBounds(tileX: number, tileY: number): WorldBounds {
  const maxX = ADT_HALF_EXTENT - tileY * ADT_TILE_SIZE;
  const minX = ADT_HALF_EXTENT - (tileY + 1) * ADT_TILE_SIZE;
  const maxY = ADT_HALF_EXTENT - tileX * ADT_TILE_SIZE;
  const minY = ADT_HALF_EXTENT - (tileX + 1) * ADT_TILE_SIZE;
  return { minX, maxX, minY, maxY, centerX: (minX + maxX) / 2, centerY: (minY + maxY) / 2 };
}

/**
 * Convert ADT tile coordinates to WoW world center point
 */
export function tileToWorldCenter(tileX: number, tileY: number): { x: number; y: number } {
  const bounds = tileToWorldBounds(tileX, tileY);
  return { x: bounds.centerX, y: bounds.centerY };
}

/**
 * Convert WoW world coordinates to ADT tile coordinates
 */
export function worldToTile(worldX: number, worldY: number): TileCoord {
  const tileY = Math.floor((ADT_HALF_EXTENT - worldX) / ADT_TILE_SIZE);
  const tileX = Math.floor((ADT_HALF_EXTENT - worldY) / ADT_TILE_SIZE);
  return { x: Math.max(0, Math.min(63, tileX)), y: Math.max(0, Math.min(63, tileY)) };
}

/**
 * Check if two world bounds overlap
 */
export function boundsOverlap(a: WorldBounds, b: WorldBounds): boolean {
  return !(a.maxX < b.minX || a.minX > b.maxX || a.maxY < b.minY || a.minY > b.maxY);
}

/**
 * Calculate overlap area ratio (0-1)
 */
export function boundsOverlapRatio(a: WorldBounds, b: WorldBounds): number {
  const overlapX = Math.max(0, Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX));
  const overlapY = Math.max(0, Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY));
  const overlapArea = overlapX * overlapY;
  const aArea = (a.maxX - a.minX) * (a.maxY - a.minY);
  return aArea > 0 ? overlapArea / aArea : 0;
}

/**
 * Transparent 1x1 GIF data URI for missing tiles (smaller than PNG)
 */
export const TRANSPARENT_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/**
 * Check if a tile exists for a continent (within known texture ranges)
 */
export function tileExists(continent: ContinentKey, tileX: number, tileY: number): boolean {
  const range = CONTINENT_TILE_RANGES[continent];
  return tileX >= range.minX && tileX <= range.maxX && tileY >= range.minY && tileY <= range.maxY;
}

/**
 * Format tile coordinates for tile URL (zero-padded to 2 digits)
 */
export function formatTileCoord(coord: number): string {
  return coord.toString().padStart(2, '0');
}

/**
 * Generate tile URL for a continent
 */
export function getTileUrl(continent: ContinentKey, tileX: number, tileY: number): string {
  return `/textures/${continent}/map${formatTileCoord(tileX)}_${formatTileCoord(tileY)}.png`;
}

/**
 * Convert ADT tile coordinates to Leaflet LatLngBounds for L.CRS.Simple
 * In CRS.Simple: lat increases upward (+Y), lng increases rightward (+X)
 * Tile (tileX, tileY) spans lng: [tileX, tileX+1], lat: [-(tileY+1), -tileY]
 */
export function adtTileToLatLngBounds(tileX: number, tileY: number): [[number, number], [number, number]] {
  return [ [-(tileY + 1), tileX], [-tileY, tileX + 1] ];
}

/**
 * Convert ADT tile coordinates to center LatLng point
 */
export function adtTileToLatLng(tileX: number, tileY: number): L.LatLngExpression {
  return [-tileY - 0.5, tileX + 0.5];
}

/**
 * Get Leaflet LatLngBounds for a full continent
 * Bounds include the full extent of the last tile (maxX+1, maxY+1)
 */
export function getContinentBounds(continent: ContinentKey): L.LatLngBounds {
  const range = CONTINENT_TILE_RANGES[continent];
  return L.latLngBounds( [-(range.maxY + 1), range.minX], [-range.minY, range.maxX + 1] );
}

/**
 * Convert ADT tile coordinates to map coordinate string (for debugging)
 */
export function formatTileCoordPair(tileX: number, tileY: number): string {
  return `${formatTileCoord(tileX)}_${formatTileCoord(tileY)}`;
}

/**
 * Type for minimap layer options
 */
export interface MinimapLayerOptions {
  continent: ContinentKey;
  opacity?: number;
  tileSize?: number;
  minZoom?: number;
  maxZoom?: number;
  nativeZoom?: number;
}

/**
 * Tile-Zone binding interface for precomputed lookup
 */
export interface TileZoneBinding {
  file: string;
  tileX: number;
  tileY: number;
  primaryZoneId: string | null;
  overlappingZoneIds: string[];
  worldBounds: WorldBounds;
}