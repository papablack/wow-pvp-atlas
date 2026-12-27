import { ApplicationConfig } from '@angular/core';
import { provideAnimations } from '@angular/platform-browser/animations';

/**
 * Tiling debug: draw tile-grid borders + tile coordinates over the minimap
 * textures (red = Kalimdor, blue = Eastern Kingdoms).
 */
export const tilingDebug = false;

export const tileSizePx = 256;

/**
 * WoW addon version that the app ships with. Must match the Version field in
 * lua/BlackWorldPvPAtlas/BlackWorldPvPAtlas.toc. Used to detect whether the
 * installed addon needs updating.
 */
export const addonVersion = '1.3.0';

export const addonName = 'BlackWorldPvPAtlas';

export const appConfig: ApplicationConfig = {
  providers: [provideAnimations()]
};
