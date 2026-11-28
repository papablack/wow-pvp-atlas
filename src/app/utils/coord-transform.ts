import L, { LatLngBounds, LatLng as LeafletLatLng } from 'leaflet';
import type { AzerothZone } from '../models/zone.model';
import type { TileCoord, LatLng, SvgPoint } from '../../types/coord.types';
import { 
  CONTINENT_TILE_RANGES, 
  tileExists, 
  formatTileCoord, 
  getTileUrl, 
  TRANSPARENT_PIXEL,
  getContinentBounds,
  type ContinentKey 
} from '../../types/coord.types';

/**
 * Coordinate transformation utilities for mapping between:
 * 1. WoW ADT tile coordinates (0-63, 0-63) - tileX, tileY
 * 2. Leaflet CRS.Simple lat/lng (lat = -tileY, lng = tileX)
 * 3. Legacy SVG coordinate space (1000x780 viewBox)
 * 
 * Note: Core tile/coord functions are now in '../../types/coord.types'
 * This file keeps SVG-specific transformations and zone polygon utilities.
 */

// Types re-exported from '../../types/coord.types'
// export interface TileCoord { x: number; y: number; }
// export interface LatLng { lat: number; lng: number; }
// export interface SvgPoint { x: number; y: number; }
// export const CONTINENT_BOUNDS: Record<string, { minX: number; maxX: number; minY: number; maxY: number }> = { ... }

/**
 * Convert ADT tile coordinates to Leaflet LatLng (CRS.Simple)
 * In CRS.Simple: lat = -y, lng = x
 */
export function tileToLatLng(tileX: number, tileY: number): LeafletLatLng {
  return L.latLng(-tileY, tileX);
}

/**
 * Convert Leaflet LatLng to ADT tile coordinates
 */
export function latLngToTile(latLng: LatLng): TileCoord {
  return { x: Math.round(latLng.lng), y: Math.round(-latLng.lat) };
}

/**
 * Convert tile coordinate to tile center LatLng
 */
export function tileCenterToLatLng(tileX: number, tileY: number): LatLng {
  return { lat: -(tileY + 0.5), lng: tileX + 0.5 };
}

/**
 * Convert tile coordinate bounds to Leaflet LatLngBounds
 */
export function tileBoundsToLatLngBounds(minX: number, minY: number, maxX: number, maxY: number): LatLngBounds {
  // Leaflet bounds: [[southWest], [northEast]] = [[minLat, minLng], [maxLat, maxLng]]
  // lat = -y, so southWest has maxY (most negative lat), northEast has minY
  return L.latLngBounds(
    L.latLng(-maxY - 1, minX),    // southWest
    L.latLng(-minY, maxX + 1)     // northEast
  );
}

/**
 * Get continent bounds as Leaflet LatLngBounds
 */
export function getContinentLatLngBounds(continent: ContinentKey): LatLngBounds {
  const bounds = getContinentBounds(continent);
  return bounds;
}

/**
 * Convert legacy SVG coordinates (viewBox 0 0 1000 780) to ADT tile coordinates
 * The zone polygons in zones.data.ts use SVG coordinate space (0-500 x 0-500 roughly)
 * These map to the ADT tile grid (0-63, 0-63)
 */
export function svgToTileCoord(svgX: number, svgY: number): TileCoord {
  // Original SVG: Kalimdor roughly centered at (495, 345) in 1000x780
  // Eastern Kingdoms roughly centered at (745, 92) in 1000x780
  // These are very rough - manual calibration is needed
  
  // Kalimdor center in tile coords: approximately (28, 30) 
  // EK center in tile coords: approximately (37, 20)
  
  // We'll use a simple linear transform per continent
  // This should be calibrated using the debug grid
  return { x: Math.round(svgX / 1000 * 64), y: Math.round(svgY / 780 * 64) };
}

/**
 * Convert ADT tile coordinates to legacy SVG coordinates (for backward compat)
 */
export function tileCoordToSvg(tileX: number, tileY: number, continent: ContinentKey): SvgPoint {
  // Rough inverse of svgToTileCoord - needs calibration
  const range = CONTINENT_TILE_RANGES[continent];
  const centerX = (range.minX + range.maxX) / 2;
  const centerY = (range.minY + range.maxY) / 2;
  
  if (continent === 'kalimdor') {
    return { x: 495 + (tileX - centerX) * 8, y: 345 + (tileY - centerY) * 6 };
  } else {
    return { x: 745 + (tileX - centerX) * 8, y: 92 + (tileY - centerY) * 6 };
  }
}

/**
 * Convert zone polygon from SVG space to Leaflet LatLng[]
 */
export function zonePolygonToLatLngs(polygonStr: string, continent: ContinentKey): LeafletLatLng[] {
  const points = polygonStr.split(' ').map(p => {
    const [x, y] = p.split(',').map(Number);
    return svgToTileCoord(x, y);
  });
  
  return points.map(p => tileToLatLng(p.x, p.y));
}

/**
 * Get zone centroid in tile coordinates from SVG cx, cy
 */
export function getZoneTileCentroid(zone: AzerothZone): TileCoord {
  return svgToTileCoord(zone.cx, zone.cy);
}

/**
 * Get zone centroid in Leaflet LatLng
 */
export function getZoneLatLng(zone: AzerothZone): LeafletLatLng {
  const tile = getZoneTileCentroid(zone);
  return tileToLatLng(tile.x, tile.y);
}

/**
 * Get zone centroid in Leaflet LatLng with explicit continent
 * The polygons and cx/cy are in a shared 0..500 space that maps to 0..63 tiles
 * This is the same for both continents - the polygons already encode their position
 */
export function getZoneLatLngWithContinent(zone: AzerothZone, continent: ContinentKey): LeafletLatLng {
  // The polygons and cx/cy are in a shared 0..500 space that maps to 0..63 tiles
  // This is the same for both continents - the polygons already encode their position
  const tile = getZoneTileCentroid(zone);
  return tileToLatLng(tile.x, tile.y);
}

// Re-export core functions from coord.types for backward compatibility
export { tileExists, formatTileCoord, getTileUrl, TRANSPARENT_PIXEL };
