import { ChangeDetectionStrategy, Component, effect, input, OnDestroy } from '@angular/core';
import * as L from 'leaflet';
import type { LivePosition } from '../../../types/live-tracking.types';
import {
  CONTINENT_TILE_RANGES,
  worldFromAdtTile,
  type LocalContinentKey
} from '../../../types/coord.types';

@Component({
  selector: 'app-player-position-marker',
  standalone: true,
  template: '',
  host: { style: 'display: none' },
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlayerPositionMarkerComponent implements OnDestroy {
  map = input<L.Map | null>(null);
  position = input<LivePosition | null>(null);
  pixelConnected = input(false);

  private marker: L.CircleMarker | null = null;
  private markerMap: L.Map | null = null;

  constructor() {
    effect(() => {
      this.updateMarker(this.map(), this.position(), this.pixelConnected());
    });
  }

  ngOnDestroy(): void {
    this.marker?.remove();
    this.marker = null;
    this.markerMap = null;
  }

  private updateMarker(
    map: L.Map | null,
    position: LivePosition | null,
    pixelConnected: boolean
  ): void {
    const latLng = position && this.getLatLng(position);
    if (!map || !pixelConnected || !position || position.source !== 'pixel' || !latLng) {
      this.removeMarker();
      return;
    }

    if (this.markerMap !== map) this.removeMarker();
    if (this.marker) {
      this.marker.setLatLng(latLng);
      return;
    }

    this.markerMap = map;
    this.marker = L.circleMarker(latLng, {
      radius: 6,
      color: '#bfdbfe',
      weight: 2,
      fillColor: '#2563eb',
      fillOpacity: 1,
      interactive: false,
      className: 'player-position-dot'
    }).addTo(map);
  }

  private getLatLng(position: LivePosition): L.LatLngTuple | null {
    const continent = position.continentKey;
    const x = position.continentX;
    const y = position.continentY;
    if (!continent || x === undefined || y === undefined ||
        !Number.isFinite(x) || !Number.isFinite(y) ||
        x < 0 || x > 1 || y < 0 || y > 1) {
      return null;
    }

    const key: LocalContinentKey = continent;
    const range = CONTINENT_TILE_RANGES[key];
    const tileX = range.minX + x * (range.maxX - range.minX + 1);
    const tileY = range.minY + y * (range.maxY - range.minY + 1);
    const world = worldFromAdtTile(key, tileX, tileY);
    return [-world.y, world.x];
  }

  private removeMarker(): void {
    this.marker?.remove();
    this.marker = null;
    this.markerMap = null;
  }
}
