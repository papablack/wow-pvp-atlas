import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
  OnDestroy,
  ElementRef,
  effect
} from '@angular/core';
import * as L from 'leaflet';
import { Subscription } from 'rxjs';
import { MinimapLayerService } from './minimap-layer.service';
import { DebugGridComponent } from './debug-grid.component';
import { AppLoaderComponent } from '../app-loader/app-loader.component';
import { PlayerPositionMarkerComponent } from './player-position-marker.component';
import { LiveTrackingService } from '../../services/live-tracking.service';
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
import { getContinentBounds, getContinentWorldBounds } from '../../../types/coord.types';
import { tilingDebug } from '../../config/app.config';
import type { ContinentKey } from '../../../types/map.types';

@Component({
  selector: 'app-map',
  standalone: true,
  imports: [DebugGridComponent, AppLoaderComponent, PlayerPositionMarkerComponent],
  templateUrl: './map.component.html',
  styleUrls: ['./map.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MapComponent implements AfterViewInit, OnDestroy {
  private readonly liveTracking = inject(LiveTrackingService);
  zones = input.required<AzerothZone[]>();
  selectedZoneId = input.required<string>();
  visibleZoneIds = input.required<Set<string>>();
  debugMode = input(false);
  /** Toggle to show/hide zone overlays (polygons, hotspots, capitals) */
  showZoneOverlays = signal(true);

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
  /** Whether initial load is complete */
  initialLoadComplete = signal(false);
  /** Percentage of initial map textures loaded and drawn */
  loadingProgress = signal(0);
  private loaderFadeTimeout: ReturnType<typeof setTimeout> | null = null;
  private loadingProgressSubscription: Subscription | null = null;
  
  private tileLayer: L.GridLayer | null = null;
  private zoneLayers: Map<string, L.Polygon> = new Map();
  private hotspotMarkers: Map<string, L.CircleMarker> = new Map();
  private capitalMarkers: Map<string, L.Marker> = new Map();
  private mapContainer = viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');

  /** Always 'world' - the unified map shows both continents, no layer switching. */
  currentContinent = signal<ContinentKey>('world');
  readonly trackedPosition = this.liveTracking.lastPosition;
  readonly pixelTrackingConnected = computed(() => {
    const status = this.liveTracking.statusSignal();
    return status.pixelBridgeConnected && status.currentMethod === 'pixel';
  });

  constructor(private minimapLayerService: MinimapLayerService) {
    // Re-create zone layers when showZoneOverlays changes
    effect(() => {
      if (this.mapInitialized()) {
        this.createZoneLayers();
      }
    });
  }

  ngAfterViewInit(): void {
    this.loadingProgressSubscription = this.minimapLayerService.loadingProgress.subscribe(progress => {
      this.loadingProgress.set(progress);
    });
    this.initMap();
  }

  ngOnDestroy(): void {
    this.loadingProgressSubscription?.unsubscribe();
    this.loadingProgressSubscription = null;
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
    
    // Create layer but DON'T add to map yet - wait for fitAll to set correct view
    this.tileLayer = this.minimapLayerService.createLayer({
      continent: 'world', opacity: 0.9,
      minZoom: 0, maxZoom: 9
    });
    
    this.createZoneLayers();

    // Fit the whole unified world (both continents) on startup FIRST - NO ANIMATION
    this.fitAll(false);
    
    // Wait for moveend to ensure viewport is settled, then start initial load mode
    this.map.once('moveend', () => {
      // Reset the service's tile progress tracking for the initial view.
      this.minimapLayerService.setViewTileCount(0);
      
      // Leaflet emits "load" after every tile's canvas has finished drawing.
      const map = this.map!;
      this.tileLayer!.once('load', () => {
        // Let the completed canvases reach the screen before fading the loader.
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (this.map !== map || this.initialLoadComplete()) return;

            this.loadingProgress.set(100);
            this.initialLoadComplete.set(true);
            this.loaderFadeTimeout = setTimeout(() => {
              if (this.map === map) {
                this.isLoadingTiles.set(false);
              }
              this.loaderFadeTimeout = null;
            }, 500);
          });
        });
      });
      this.tileLayer!.addTo(this.map!);
    });

    this.mapInitialized.set(true);

    this.mapReady.emit();
  }

  private destroyMap(): void {
    this.mapInitialized.set(false);
    this.isLoadingTiles.set(true);
    this.initialLoadComplete.set(false);
    if (this.loaderFadeTimeout !== null) {
      clearTimeout(this.loaderFadeTimeout);
      this.loaderFadeTimeout = null;
    }
    if (this.map) { this.map.remove(); this.map = null; }
    this.zoneLayers.clear();
    this.hotspotMarkers.clear();
    this.capitalMarkers.clear();
  }

  

  

  private createZoneLayers(): void {
    if (!this.map) return;
    
    // Clear existing layers
    this.zoneLayers.forEach(l => this.map!.removeLayer(l));
    this.zoneLayers.clear();
    this.hotspotMarkers.forEach(m => this.map!.removeLayer(m));
    this.hotspotMarkers.clear();
    this.capitalMarkers.forEach(m => this.map!.removeLayer(m));
    this.capitalMarkers.clear();

    const visibleIds = this.visibleZoneIds();
    const selectedId = this.selectedZoneId();
    const overlaysEnabled = this.showZoneOverlays();

    this.zones().forEach(zone => {
      if (!visibleIds.has(zone.id)) return;
      const rings = getBestZonePolygon(zone);
      if (rings.length === 0 || rings[0].length < 3) return;

      const fillColor = getZoneFillColor(zone.faction);
      const strokeColor = getZoneStrokeColor(zone.faction);
      // When overlays disabled: no fill, just border
      const fillOpacity = overlaysEnabled ? 0.28 : 0;
      const weight = overlaysEnabled ? 1.5 : 1.5;

      const polygon = L.polygon(rings, {
        fillColor,
        color: strokeColor,
        fillOpacity,
        weight,
        className: 'zone-polygon',
        interactive: true // Always clickable even when fill is disabled
      });

      polygon.bindTooltip(`${zone.name} (${zone.minLevel}-${zone.maxLevel})`, {
        direction: 'top', offset: L.point(0, -10), className: 'zone-tooltip'
      });

      polygon.on('click', () => this.selectZone(zone));
      polygon.on('mouseover', () => this.setHover(zone));
      polygon.on('mouseout', () => this.setHover(null));

      if (zone.id === selectedId) {
        const selectedFillOpacity = overlaysEnabled ? 0.55 : 0;
        polygon.setStyle({ fillOpacity: selectedFillOpacity, weight: 2.5, className: 'zone-polygon selected' });
      }

      polygon.addTo(this.map!);
      this.zoneLayers.set(zone.id, polygon);

      // Hotspot markers and capital markers only when overlays enabled
      if (overlaysEnabled) {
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
  private fitAll(animate = true): void {
    if (!this.map) return;
    this.map.fitBounds(getContinentBounds('world'), { padding: [20, 20], maxZoom: 3, animate });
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

  /** Toggle zone overlays (polygons, hotspots, capitals) */
  toggleZoneOverlays(): void {
    this.showZoneOverlays.update(v => !v);
  }

  /** Handle zoom slider input change. */
  onZoomSliderChange(event: Event): void {
    const zoom = Number((event.target as HTMLInputElement).value);
    this.currentZoom.set(zoom);
    this.map?.setZoom(zoom);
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
