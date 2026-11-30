import { ApplicationConfig } from '@angular/core';
import { provideAnimations } from '@angular/platform-browser/animations';

/**
 * Tiling debug: draw tile-grid borders + tile coordinates over the minimap
 * textures (red = Kalimdor, blue = Eastern Kingdoms).
 */
export const tilingDebug = false;

export const tileSizePx = 205;

export const appConfig: ApplicationConfig = {
  providers: [provideAnimations()]
};
