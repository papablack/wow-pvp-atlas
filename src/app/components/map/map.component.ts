import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
  viewChild,
  OnDestroy,
  ElementRef,
  effect
} from '@angular/core';
import * as L from 'leaflet';
import { MinimapLayerService } from './minimap-layer.service';
import { DebugGridComponent } from './debug-grid.component';
import { AppLoaderComponent } from '../app-loader/app-loader.component';
import { AzerothZone, FactionType, ViewType } from '../../models/zone.model';
import {
  getShortZoneName,
  getStarPoints,
  getZoneFillColor,
  getZoneStrokeColor,
  getZoneLabelAccent,
  getFactionBadgeClass
} from '../../utils/zone.utils';
import { getZoneLatLng, getZonePolygonLatLngs, getZoneWorldBounds, getBestZonePolygon, getZoneOutlineBounds, getZoneOutlineCenter } from '../../utils/coord-transform';
import { getContinentBounds, getContinentWorldBounds, CONTINENT_TILE_RANGES, adtFromWorldTile } from '../../../types/coord.types';
import { tilingDebug } from '../../config/app.config';
import type { ContinentKey } from '../../../types/map.types';
import { TILE_MANIFEST } from '../../data/tile-manifest';

@Component({
  selector: 'app-map',
  standalone: true,
  imports: [DebugGridComponent, AppLoaderComponent],
  templateUrl: './map.component.html',
  styleUrls: ['./map.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MapComponent implements AfterViewInit, OnDestroy {
  zones = input.required<AzerothZone[]>();
  selectedZoneId = input.required<string>();
  visibleZoneIds = input.required<Set<string>>();
  terrainOpacity = input(0.9);
  debugMode = input(false);

  zoneSelected = output<AzerothZone>();
  zoneHovered = output<AzerothZone | null>();
  mapReady = output<void>();

  hoveredZone = signal<AzerothZone | null>(null);
  map: L.Map | null = null;
  /** Flipped once the Leaflet map exists - triggers template re-render (debug grid). */
  mapInitialized = signal(false);
  /** Current zoom level for the slider (reactive). */
  currentZoom = signal(3);
  /** Loading state for texture tiles */
  isLoadingTiles = signal(true);
  /** Loading progress percentage (0-100) */
  loadingProgress = signal(0);
  /** Whether initial load is complete */
  initialLoadComplete = signal(false);
  
  private tileLayer: L.GridLayer | null = null;
  private zoneLayers: Map<string, L.Polygon> = new Map();
  private hotspotMarkers: Map<string, L.CircleMarker> = new Map();
  private capitalMarkers: Map<string, L.Marker> = new Map();
  private mapContainer = viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');
  private loadingSub: any = null;

  /** Always 'world' - the unified map shows both continents, no layer switching. */
  currentContinent = signal<ContinentKey>('world');

  constructor(private minimapLayerService: MinimapLayerService) {
    // Track loading progress from the minimap layer service
    effect(() => {
      const progress = this.loadingProgress();
      if (progress >= 100 && !this.initialLoadComplete()) {
        this.initialLoadComplete.set(true);
        // Small delay to show 100% before fading out
        setTimeout(() => {
          this.isLoadingTiles.set(false);
        }, 500);
      }
    });
  }

  ngAfterViewInit(): void {
    this.initMap();
  }

  ngOnDestroy(): void {
    this.destroyMap();
  }

  private initMap(): void {
    const container = this.mapContainer().nativeElement;
    const worldBounds = getContinentBounds('world');

    this.map = L.map(container, {
      crs: L.CRS.Simple,
      minZoom: 0,
      // Native texture resolution: 512px tile / 2^9 = 1 unit per tile at z9
      maxZoom: 9,
      zoom: 3,
      center: worldBounds.getCenter(),
      zoomControl: false,
      attributionControl: false,
      fadeAnimation: true,
      markerZoomAnimation: true,
      preferCanvas: true
    });

    // Sync slider with map zoom changes (mouse wheel, fitBounds, etc.)
    this.map.on('zoomend', () => {
      this.currentZoom.set(this.map!.getZoom());
    });

    this.map.setMaxBounds(worldBounds.pad(0.05));
    this.updateTileLayer();
    this.createZoneLayers();

    // Subscribe to tile loading progress
    this.loadingSub = this.minimapLayerService.loadingProgress.subscribe(progress => {
      this.loadingProgress.set(progress);
    });

    // Fit the whole unified world (both continents) on startup
    this.fitAll();
    this.mapInitialized.set(true);

    this.mapReady.emit();
  }

  private destroyMap(): void {
    this.mapInitialized.set(false);
    this.isLoadingTiles.set(true);
    this.initialLoadComplete.set(false);
    this.loadingProgress.set(0);
    if (this.loadingSub) {
      this.loadingSub.unsubscribe();
      this.loadingSub = null;
    }
    if (this.map) { this.map.remove(); this.map = null; }
    this.zoneLayers.clear();
    this.hotspotMarkers.clear();
    this.capitalMarkers.clear();
  }

  /** Single unified world tile layer - created once, never switched. */
  private updateTileLayer(): void {
    if (!this.map) return;
    if (this.tileLayer) this.map.removeLayer(this.tileLayer);
    this.tileLayer = this.minimapLayerService.createLayer({
      continent: 'world', opacity: this.terrainOpacity(),
      minZoom: 0, maxZoom: 9
    });
    this.tileLayer.addTo(this.map);

    // Calculate initial tile count for the current view and start tracking
    this.calculateInitialTileCount();
  }

  /** Calculate the number of texture tiles in the current view for loading progress */
  private calculateInitialTileCount(): void {
    if (!this.map) return;
    
    const bounds = this.map.getBounds();
    const zoom = this.map.getZoom();
    const tileSize = 512; // tileSizePx from app.config
    const range = CONTINENT_TILE_RANGES['world'];
    
    // Convert lat/lng bounds to world tile coordinates
    const northWest = this.map.project(bounds.getNorthWest(), zoom);
    const southEast = this.map.project(bounds.getSouthEast(), zoom);
    
    const startTx = Math.floor(northWest.x / tileSize);
    const endTx = Math.floor(southEast.x / tileSize);
    const startTy = Math.floor(northWest.y / tileSize);
    const endTy = Math.floor(southEast.y / tileSize);
    
    const minTx = Math.max(range.minX, startTx);
    const maxTx = Math.min(range.maxX, endTx);
    const minTy = Math.max(range.minY, startTy);
    const maxTy = Math.min(range.maxY, endTy);
    
    let tileCount = 0;
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const local = adtFromWorldTile(tx, ty);
        if (!local) continue;
        if (TILE_MANIFEST.has(`${local.continent}:${local.x}_${local.y}`)) {
          tileCount++;
        }
      }
    }
    
    // Set the expected tile count for progress tracking
    this.minimapLayerService.setViewTileCount(tileCount);
    
    // If no tiles in view (e.g., ocean), mark as complete immediately
    if (tileCount === 0) {
      this.loadingProgress.set(100);
    }
  }

  private createZoneLayers(): void {
    if (!this.map) return;
    this.zoneLayers.forEach(l => this.map!.removeLayer(l));
    this.zoneLayers.clear();
    this.hotspotMarkers.forEach(m => this.map!.removeLayer(m));
    this.hotspotMarkers.clear();
    this.capitalMarkers.forEach(m => this.map!.removeLayer(m));
    this.capitalMarkers.clear();

    const visibleIds = this.visibleZoneIds();
    const selectedId = this.selectedZoneId();

    this.zones().forEach(zone => {
      if (!visibleIds.has(zone.id)) return;
      const rings = getBestZonePolygon(zone);
      if (rings.length === 0 || rings[0].length < 3) return;

      const polygon = L.polygon(rings, {
        fillColor: getZoneFillColor(zone.faction),
        color: getZoneStrokeColor(zone.faction),
        fillOpacity: 0.28,
        weight: 1.5,
        className: 'zone-polygon',
        interactive: true
      });

      polygon.bindTooltip(`${zone.name} (${zone.minLevel}-${zone.maxLevel})`, {
        direction: 'top', offset: L.point(0, -10), className: 'zone-tooltip'
      });

      polygon.on('click', () => this.selectZone(zone));
      polygon.on('mouseover', () => this.setHover(zone));
      polygon.on('mouseout', () => this.setHover(null));

      if (zone.id === selectedId) {
        polygon.setStyle({ fillOpacity: 0.55, weight: 2.5, className: 'zone-polygon selected' });
      }

      polygon.addTo(this.map!);
      this.zoneLayers.set(zone.id, polygon);

      if (zone.isHotspotZone) {
        const centroid = getZoneOutlineCenter(zone);
        const marker = L.circleMarker([centroid.lat, centroid.lng], {
          radius: 6, fillColor: '#fb923c', color: '#f97316',
          weight: 1.5, opacity: 1, fillOpacity: 0.9,
          className: 'hotspot-marker', interactive: false
        });
        marker.addTo(this.map!);
        this.hotspotMarkers.set(zone.id, marker);
      }

      if (zone.isCapital) {
        const centroid = getZoneOutlineCenter(zone);
        const starIcon = L.divIcon({
          className: 'capital-marker',
          html: '<svg width="16" height="16" viewBox="0 0 24 24" fill="#fde047"><polygon points="12,2 14.5,8.5 21,9 15.5,13.5 17,19.5 12,16.5 7,19.5 8.5,13.5 3,9 9.5,8.5" /></svg>',
          iconSize: [16, 16], iconAnchor: [8, 8]
        });
        const marker = L.marker([centroid.lat, centroid.lng], { icon: starIcon, interactive: false });
        marker.addTo(this.map!);
        this.capitalMarkers.set(zone.id, marker);
      }
    });
  }

  /** Fit camera to a continent's area in the unified world grid (camera only). */
  private fitContinent(continent: ContinentKey): void {
    if (!this.map) return;
    const bounds = getContinentWorldBounds(continent);
    this.map!.fitBounds(bounds.pad(0.05), { padding: [20, 20], maxZoom: 5 });
  }

  /** Fit camera to the whole unified world. */
  private fitAll(): void {
    if (!this.map) return;
    this.map.fitBounds(getContinentBounds('world'), { padding: [20, 20], maxZoom: 3 });
  }

  /** Camera-only view shortcuts - the world tile layer always shows everything. */
  focusView(view: ViewType): void {
    if (view === 'all') {
      this.fitAll();
    } else if (view === 'kalimdor') {
      this.fitContinent('kalimdor');
    } else if (view === 'ek') {
      this.fitContinent('azeroth');
    }
  }

  /** Select + zoom the camera to a zone's real tile area. */
  focusZone(zone: AzerothZone): void {
    if (!this.map) return;
    this.selectZone(zone);
    // Use much tighter padding (0.08 instead of 0.25) to zoom in 2-3x closer
    const bounds = getZoneOutlineBounds(zone).pad(0.08);
    this.map.fitBounds(bounds, { padding: [20, 20], maxZoom: 9 });
  }

  zoomIn(): void { this.map?.zoomIn(); }
  zoomOut(): void { this.map?.zoomOut(); }
  resetCamera(): void { this.focusView('all'); }

  /** Handle zoom slider input change. */
  onZoomSliderChange(event: Event): void {
    const zoom = Number((event.target as HTMLInputElement).value);
    this.currentZoom.set(zoom);
    this.map?.setZoom(zoom);
  }

  onTerrainOpacityChange(value: number): void {
    if (this.tileLayer) this.tileLayer.setOpacity(value);
  }

  selectZone(zone: AzerothZone): void {
    this.zoneSelected.emit(zone);
    this.zoneLayers.forEach((layer, id) => {
      if (id === zone.id) layer.setStyle({ fillOpacity: 0.55, weight: 2.5, className: 'zone-polygon selected' }).bringToFront();
      else layer.setStyle({ fillOpacity: 0.28, weight: 1.5, className: 'zone-polygon' });
    });
  }

  setHover(zone: AzerothZone | null): void {
    this.hoveredZone.set(zone);
    this.zoneHovered.emit(zone);
  }

  isVisible(zone: AzerothZone): boolean {
    return this.visibleZoneIds().has(zone.id);
  }

  protected readonly getZoneFillColor = getZoneFillColor;
  protected readonly getZoneStrokeColor = getZoneStrokeColor;
  protected readonly getZoneLabelAccent = getZoneLabelAccent;
  protected readonly getFactionBadgeClass = getFactionBadgeClass;
  protected readonly getShortZoneName = getShortZoneName;
  protected readonly getStarPoints = getStarPoints;
  protected readonly tilingDebug = tilingDebug;
}
