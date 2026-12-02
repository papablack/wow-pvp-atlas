/**
 * PvP Event type definitions
 * Types for kill/death tracking, participants, and statistics
 */

import type { FactionType, ContinentType } from './zone.types';
import type { LocalContinentKey } from './coord.types';

export type { FactionType, ContinentType } from './zone.types';

export type PvPEventType = 'kill' | 'death';

export type PlayerClass =
  | 'Warrior' | 'Paladin' | 'Hunter' | 'Rogue'
  | 'Priest' | 'Shaman' | 'Mage' | 'Warlock'
  | 'Druid' | 'Death Knight' | 'Monk' | 'Demon Hunter'
  | 'Unknown';

export interface PvPParticipant {
  name: string;
  class: PlayerClass;
  level: number;
  faction: FactionType;
  realm?: string;
  guild?: string;
}

export interface PvPEvent {
  id: string;
  type: PvPEventType;
  timestamp: number;
  zoneId: string;
  zoneName: string;
  continent: ContinentType | 'Unknown';
  subZone?: string;
  
  // Victim (always the tracked player for deaths, target for kills)
  victim: PvPParticipant;
  
  // Killer (for deaths) or Victim (for kills) - the other party
  opponent: PvPParticipant;
  
  // Additional context
  isGroupKill?: boolean;           // Multiple participants
  groupMembers?: PvPParticipant[]; // For group kills/deaths
  honorGained?: number;            // If applicable
  isHonorableKill?: boolean;
  isDishonorableKill?: boolean;
  deathCoordX?: number;
  deathCoordY?: number;
  deathRawX?: number;
  deathRawY?: number;
  positionMapId?: number;
  positionRawX?: number;
  positionRawY?: number;
  positionContinentKey?: LocalContinentKey;
  positionContinentX?: number;
  positionContinentY?: number;
  confidence?: number;
  
  // Source of the event
  source: 'pixel' | 'chatlog' | 'manual' | 'simulation';
}

export interface PvPEventFilters {
  eventTypes: PvPEventType[];      // ['kill', 'death'] or subset
  zoneIds: string[];               // Empty = all zones
  classes: PlayerClass[];          // Empty = all classes
  factions: FactionType[];         // Empty = all factions
  levelRange: { min: number; max: number };
  dateRange: { start: number; end: number };
  searchQuery: string;             // Player name, guild, etc.
  showGroupEvents: boolean;
  showHonorableOnly: boolean;
}

export interface PvPStats {
  totalKills: number;
  totalDeaths: number;
  kdRatio: number;
  honorableKills: number;
  dishonorableKills: number;
  totalHonorGained: number;
  favoriteZone: { zoneId: string; count: number } | null;
  favoriteTargetClass: { class: PlayerClass; count: number } | null;
  mostActiveLevel: number | null;
  killsByZone: Record<string, number>;
  deathsByZone: Record<string, number>;
  killsByClass: Record<PlayerClass, number>;
  deathsByClass: Record<PlayerClass, number>;
  killsByLevel: Record<number, number>;
  deathsByLevel: Record<number, number>;
  timeline: Array<{ date: string; kills: number; deaths: number }>;
}
