/**
 * Zone-related type definitions
 * Core domain types for zones, factions, and territory management
 */

export type FactionType = 'alliance' | 'horde' | 'contested';
export type ContinentType = 'Kalimdor' | 'Eastern Kingdoms';
export type ViewType = 'all' | 'kalimdor' | 'ek';
export type DangerLevel = 'High' | 'Extreme' | 'Legendary';
export type LevelBracket = 'all' | '1-20' | '20-35' | '35-50' | '50-60';

export interface PvPHotspot {
  name: string;
  description: string;
  dangerLevel: DangerLevel;
}

/**
 * ADT Tile Bounds - Real WoW minimap tile coordinates (0-63, 0-63)
 * Each tile corresponds to a mapXX_YY.png texture file
 * tileX increases eastward, tileY increases southward
 */
export interface TileBounds {
  topLeft: { x: number; y: number };      // Min tileX, Min tileY (NW corner)
  bottomRight: { x: number; y: number };  // Max tileX, Max tileY (SE corner)
}

/**
 * WoW World Coordinate Bounds
 * X: North (+) to South (-), centered at 0
 * Y: West (+) to East (-), centered at 0
 * Range: +/- 17066.67 yards (32 tiles * 533.33 yards)
 */
export interface WorldBounds {
  northWest: { x: number; y: number };   // Max X (north), Max Y (west)
  southEast: { x: number; y: number };   // Min X (south), Min Y (east)
  centerX: number;
  centerY: number;
}

export interface AzerothZone {
  id: string;
  name: string;
  continent: ContinentType;
  faction: FactionType;
  defaultFaction: FactionType;
  minLevel: number;
  maxLevel: number;
  cx: number;
  cy: number;
  radius: number;
  polygon: string;
  isCapital?: boolean;
  isHotspotZone?: boolean;
  allianceHubs: string[];
  hordeHubs: string[];
  neutralHubs: string[];
  hotspots: PvPHotspot[];
  tacticalSummary: string;
  /** Real ADT tile bounds (authoritative for map alignment) */
  tileBounds?: TileBounds;
  /** Real WoW world coordinate bounds (derived from tileBounds) */
  worldBounds?: WorldBounds;
}

export interface TerritoryStats {
  alliance: number;
  horde: number;
  contested: number;
}

export interface ZoneFilters {
  showAlliance: boolean;
  showHorde: boolean;
  showContested: boolean;
  showHotspotsOnly: boolean;
  levelBracket: LevelBracket;
  searchQuery: string;
}