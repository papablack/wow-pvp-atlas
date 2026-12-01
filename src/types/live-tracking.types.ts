/**
 * Live Tracking configuration types
 * Configuration for Pixel Bridge and Chat Log Bridge
 */

import type { FactionType, ContinentType } from './zone.types';

export type LiveTrackingMethod = 'pixel' | 'chatlog' | 'none';

export interface PixelBridgeConfig {
  captureRegion: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  pixelLayout: {
    count: 4;
    encoding: 'uint16_rgb' | 'uint16_red_only';
    mapIdPixels: [0, 1];
    hashPixels: [2, 3];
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
  /** Custom WoW installation directory (overrides auto-detection) */
  wowGameDirectory: string;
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