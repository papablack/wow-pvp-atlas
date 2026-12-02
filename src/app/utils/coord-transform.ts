import L, { LatLng as LeafletLatLng, LatLngBounds } from 'leaflet';
import type { AzerothZone } from '../models/zone.model';
import type { TileCoord, LatLng } from '../../types/coord.types';
import { CONTINENT_TILE_RANGES, worldFromAdtTile, type LocalContinentKey } from '../../types/coord.types';
import { ZONE_OUTLINES, type ZoneOutline } from '../data/zone-outlines';

/**
 * Coordinate transformations for the unified world map.
 *
 * Zone polygons, centroids (cx/cy) and tileBounds in the zone data are REAL ADT
 * tile coordinates in the continent's local 64x64 grid - extracted 1:1 from the
 * game files, matching the /textures/{kalimdor,azeroth}/mapXX_YY.png textures.
 *
 * Leaflet CRS.Simple convention used everywhere:
 *   world tile (tx, ty) spans lng [tx, tx+1] and lat [-(ty+1), -ty]
 * Eastern Kingdoms tiles are shifted +64 in X (see CONTINENT_WORLD_OFFSETS).
 */

/**
 * Map a zone's display continent ('Kalimdor' | 'Eastern Kingdoms')
 * to its texture-folder key ('kalimdor' | 'azeroth').
 */
export function zoneContinentKey(zone: AzerothZone): LocalContinentKey {
  return zone.continent === 'Kalimdor' ? 'kalimdor' : 'azeroth';
}

/** Convert world ADT tile coordinates to Leaflet LatLng (lat = -ty, lng = tx). */
export function tileToLatLng(tileX: number, tileY: number): LeafletLatLng {
  return L.latLng(-tileY, tileX);
}

/** Convert normalized continent coordinates to Leaflet coordinates on the unified map. */
export function continentPositionToLatLng(
  continent: LocalContinentKey,
  x: number,
  y: number
): LeafletLatLng | null {
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) return null;

  const range = CONTINENT_TILE_RANGES[continent];
  const tileX = range.minX + x * (range.maxX - range.minX + 1);
  const tileY = range.minY + y * (range.maxY - range.minY + 1);
  const world = worldFromAdtTile(continent, tileX, tileY);
  return L.latLng(-world.y, world.x);
}

/** Convert zone-relative normalized coordinates, when only legacy event data exists. */
export function zonePositionToLatLng(zone: AzerothZone, x: number, y: number): LeafletLatLng | null {
  if (!zone.tileBounds || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) {
    return null;
  }

  const { topLeft, bottomRight } = zone.tileBounds;
  const world = worldFromAdtTile(
    zoneContinentKey(zone),
    topLeft.x + x * (bottomRight.x - topLeft.x + 1),
    topLeft.y + y * (bottomRight.y - topLeft.y + 1)
  );
  return L.latLng(-world.y, world.x);
}

/** Convert Leaflet LatLng back to world ADT tile coordinates. */
export function latLngToTile(latLng: LatLng): TileCoord {
  return { x: Math.round(latLng.lng), y: Math.round(-latLng.lat) };
}

/** Center of a world ADT tile as LatLng. */
export function tileCenterToLatLng(tileX: number, tileY: number): LatLng {
  return { lat: -(tileY + 0.5), lng: tileX + 0.5 };
}

/**
 * Convert a zone polygon ("x,y x,y ..." in the continent's LOCAL ADT grid)
 * to Leaflet LatLng[], placed at the continent's position in the world grid.
 */
export function zonePolygonToLatLngs(polygonStr: string, continent: LocalContinentKey): LeafletLatLng[] {
  return polygonStr.trim().split(/\s+/).map(point => {
    const [x, y] = point.split(',').map(Number);
    const world = worldFromAdtTile(continent, x, y);
    return L.latLng(-world.y, world.x);
  });
}

/**
 * Zone centroid in UNIFIED WORLD tile coordinates.
 * Prefers the authoritative tileBounds center; falls back to cx/cy.
 */
export function getZoneTileCentroid(zone: AzerothZone): TileCoord {
  const key = zoneContinentKey(zone);
  if (zone.tileBounds) {
    const { topLeft, bottomRight } = zone.tileBounds;
    return worldFromAdtTile(
      key,
      (topLeft.x + bottomRight.x + 1) / 2,
      (topLeft.y + bottomRight.y + 1) / 2
    );
  }
  return worldFromAdtTile(key, zone.cx, zone.cy);
}

/** Zone centroid as Leaflet LatLng in the unified world grid. */
export function getZoneLatLng(zone: AzerothZone): LeafletLatLng {
  const tile = getZoneTileCentroid(zone);
  return L.latLng(-tile.y, tile.x);
}

/**
 * Zone polygon as Leaflet LatLng[] in the unified world grid.
 * Uses the REAL ADT texture tile coordinates: when tileBounds are present the
 * polygon is the exact tile-grid rectangle (topLeft .. bottomRight + 1),
 * sitting 1:1 on the mapXX_YY.png textures; otherwise falls back to the
 * polygon string (also local ADT coords).
 */
export function getZonePolygonLatLngs(zone: AzerothZone): LeafletLatLng[] {
  const key = zoneContinentKey(zone);
  if (zone.tileBounds) {
    const { topLeft, bottomRight } = zone.tileBounds;
    const corners: Array<[number, number]> = [
      [topLeft.x, topLeft.y],
      [bottomRight.x + 1, topLeft.y],
      [bottomRight.x + 1, bottomRight.y + 1],
      [topLeft.x, bottomRight.y + 1]
    ];
    return corners.map(([x, y]) => {
      const w = worldFromAdtTile(key, x, y);
      return L.latLng(-w.y, w.x);
    });
  }
  return zonePolygonToLatLngs(zone.polygon, key);
}

/** Zone polygon bounds in the unified world grid (for camera fit-to-zone). */
export function getZoneWorldBounds(zone: AzerothZone): L.LatLngBounds {
  return L.latLngBounds(getZonePolygonLatLngs(zone));
}

/** CHUNKS_PER_TILE constant matches the generated outlines. */
export const CHUNKS_PER_TILE = 16;

/** Convert local chunk coordinates (per continent) to world tile coordinates. */
export function chunkToWorldTile(key: LocalContinentKey, cx: number, cy: number): TileCoord {
  // Chunks are 1/16 tile; integer division is floor for positive coords
  return worldFromAdtTile(key, Math.floor(cx / CHUNKS_PER_TILE), Math.floor(cy / CHUNKS_PER_TILE));
}

/** Convert local chunk coordinate to world tile coordinate (continuous, for polygon vertices). */
export function chunkCoordToWorld(key: LocalContinentKey, cx: number, cy: number): TileCoord {
  // Divide by 16 to get tile units (fractional OK for polygon vertices)
  return worldFromAdtTile(key, cx / CHUNKS_PER_TILE, cy / CHUNKS_PER_TILE);
}

/** Get detailed zone outline as Leaflet LatLng[][] (rings with holes) in world grid. */
export function getZoneOutlineLatLngs(zone: AzerothZone): LeafletLatLng[][] {
  const key = zoneContinentKey(zone);
  const outline = ZONE_OUTLINES[zone.id];
  if (!outline) return [];

  return outline.rings.map(flatRing => {
    const pts: LeafletLatLng[] = [];
    for (let i = 0; i < flatRing.length; i += 2) {
      const cx = flatRing[i];
      const cy = flatRing[i + 1];
      const w = chunkCoordToWorld(key, cx, cy);
      pts.push(L.latLng(-w.y, w.x));
    }
    // Close ring if not closed
    if (pts.length >= 3 && (pts[0].lat !== pts[pts.length - 1].lat || pts[0].lng !== pts[pts.length - 1].lng)) {
      pts.push(pts[0]);
    }
    return pts;
  });
}

/** Get zone outline bounds in world grid (for camera fit). */
export function getZoneOutlineBounds(zone: AzerothZone): LatLngBounds {
  const rings = getZoneOutlineLatLngs(zone);
  if (rings.length === 0) return getZoneWorldBounds(zone);
  const all: LeafletLatLng[] = [];
  for (const r of rings) all.push(...r);
  return L.latLngBounds(all);
}

/** Get zone outline center as Leaflet LatLng (from precomputed center). */
export function getZoneOutlineCenter(zone: AzerothZone): LeafletLatLng {
  const key = zoneContinentKey(zone);
  const outline = ZONE_OUTLINES[zone.id];
  if (!outline) return getZoneLatLng(zone);
  const [cx, cy] = outline.center;
  const w = chunkCoordToWorld(key, cx, cy);
  return L.latLng(-w.y, w.x);
}

/** 
 * Get the best polygon for a zone: detailed outline if available, 
 * otherwise fallback to tileBounds rectangle, then polygon string.
 */
export function getBestZonePolygon(zone: AzerothZone): LeafletLatLng[][] {
  const rings = getZoneOutlineLatLngs(zone);
  if (rings.length > 0) return rings;
  // fallback: single ring from tileBounds / polygon
  return [getZonePolygonLatLngs(zone)];
}