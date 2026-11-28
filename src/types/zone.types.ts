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