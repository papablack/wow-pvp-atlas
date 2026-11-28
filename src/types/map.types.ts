/**
 * Map-related type definitions
 * Types for minimap layer configuration and continent keys
 */

export type ContinentKey = 'azeroth' | 'kalimdor';

export interface MinimapLayerOptions {
  continent: ContinentKey;
  opacity?: number;
  tileSize?: number;
  minZoom?: number;
  maxZoom?: number;
  nativeZoom?: number;
}