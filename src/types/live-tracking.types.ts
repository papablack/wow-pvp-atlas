/**
 * Live Tracking configuration types
 * Configuration for Pixel Bridge and Chat Log Bridge
 */

import type { FactionType, ContinentType } from './zone.types';

export type LiveTrackingMethod = 'pixel' | 'chatlog' | 'none';
export type WowGameType = 'retail' | 'forever';

export interface PixelBridgeConfig {
  captureRegion: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  pixelLayout: {
    count: 6;
    encoding: 'rgb_protocol_v1';
  };
  captureIntervalMs: number;
  colorTolerance: number;
  confidenceThreshold: number;
}

export interface ChatLogBridgeConfig {
  logPath: string;
  logPrefix: string;
  parseRegex: string;
  pollIntervalMs: number;
  maxLinesPerPoll: number;
  encoding: string; // BufferEncoding type (e.g., 'utf8', 'utf16le', 'ascii', etc.)
}

export interface LiveTrackingConfig {
  enabled: boolean;
  preferredMethod: 'pixel' | 'chatlog' | 'auto';
  fallbackToChatLog: boolean;
  pixelBridge: PixelBridgeConfig;
  chatLogBridge: ChatLogBridgeConfig;
  updateIntervalMs: number;
  maxPositionAgeMs: number;
  windowDetection: {
    titlePatterns: string[];
    processPatterns: string[];
    classPatterns: string[];
  };
  /** Base WoW directory containing the selected game type's installation folder */
  wowGameDirectory: string;
  wowGameType: WowGameType;
}

export interface LivePosition {
  mapId: number;
  x: number;
  y: number;
  rawX: number;
  rawY: number;
  zone: string;
  subZone: string;
  playerName: string;
  realm: string;
  faction: FactionType;
  level: number;
  class: string;
  timestamp: number;
  source: 'pixel' | 'chatlog' | 'none';
  confidence: number;
  pixelKillCount?: number;
  pixelDeathCount?: number;
  isDead?: boolean;
  continentKey?: 'kalimdor' | 'azeroth';
  continentX?: number;
  continentY?: number;
}

export interface LiveTrackingStatus {
  isActive: boolean;
  currentMethod: 'pixel' | 'chatlog' | 'none';
  pixelBridgeConnected: boolean;
  chatLogConnected: boolean;
  lastUpdate: number;
  lastPosition: LivePosition | null;
  error: string | null;
}