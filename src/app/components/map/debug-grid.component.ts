import {
  Component, input, effect, ElementRef, viewChild, AfterViewInit, OnDestroy
} from '@angular/core';
import L, { Map as LeafletMap } from 'leaflet';
import {
  CONTINENT_TILE_RANGES,
  CONTINENT_WORLD_OFFSETS,
  type LocalContinentKey
} from '../../../types/coord.types';
import { TILE_MANIFEST } from '../../data/tile-manifest';

/**
 * Tiling debug overlay: draws the real ADT tile grid over the minimap
 * textures, 1:1 with the mapXX_YY.png files.
 *   Kalimdor         -> RED tile borders
 *   Eastern Kingdoms -> BLUE tile borders
 * White tile-coordinate labels appear once zoomed in far enough.
 * Only tiles that actually exist as extracted textures are outlined.
 *
 * The SVG sits directly in the map container, so all positions use
 * latLngToContainerPoint. While dragging, the whole SVG is translated
 * along with the map pane (cheap, no rebuild) and fully redrawn on
 * moveend / zoomend / resize.
 */
@Component({
  selector: 'app-debug-grid',
  standalone: true,
  template: '<svg #svgRef class="debug-grid-overlay"></svg>',
  styles: [`
    svg {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 1000;
    }
  `]
})
export class DebugGridComponent implements AfterViewInit, OnDestroy {
  map = input.required<LeafletMap>();
  enabled = input(false);

  private svgRef = viewChild.required<ElementRef<SVGSVGElement>>('svgRef');
  /** Map-pane offset at the time of the last full redraw (for drag glide). */
  private lastPanePos = L.point(0, 0);
  private ready = false;

  constructor() {
    effect(() => {
      if (this.ready && this.enabled() && this.map()) {
        this.drawGrid();
      } else {
        this.clearGrid();
      }
    });
  }

  ngAfterViewInit(): void {
    const svg = this.svgRef().nativeElement;
    const map = this.map();
    if (!svg || !map || !map.getContainer()) return;

    map.getContainer().appendChild(svg);
    map.on('move', this.onMapGlide, this);
    map.on('moveend zoomend resize', this.onMapRedraw, this);

    this.ready = true;
    if (this.enabled()) {
      this.drawGrid();
    }
  }

  ngOnDestroy(): void {
    const map = this.map();
    if (map) {
      map.off('move', this.onMapGlide, this);
      map.off('moveend zoomend resize', this.onMapRedraw, this);
    }
  }

  /** While panning, translate the overlay with the map pane - no rebuild. */
  private onMapGlide = (): void => {
    const map = this.map();
    const svg = this.ready ? this.svgRef().nativeElement : null;
    if (!map || !svg || !this.enabled()) return;
    const pos = L.DomUtil.getPosition(map.getPanes().mapPane);
    const delta = pos.subtract(this.lastPanePos);
    svg.style.transform =
      `translate3d(${Math.round(delta.x)}px, ${Math.round(delta.y)}px, 0)`;
  };

  /** Full redraw after pan / zoom / resize settles. */
  private onMapRedraw = (): void => {
    const svg = this.ready ? this.svgRef().nativeElement : null;
    if (svg) svg.style.transform = '';
    if (this.enabled()) this.drawGrid();
    else this.clearGrid();
  };

  private clearGrid(): void {
    if (!this.ready) return;
    const svg = this.svgRef().nativeElement;
    svg.innerHTML = '';
    svg.style.transform = '';
  }

  private drawGrid(): void {
    const map = this.map();
    if (!this.ready || !map) return;
    const svg = this.svgRef().nativeElement;
    svg.innerHTML = '';
    svg.style.transform = '';
    this.lastPanePos = L.DomUtil.getPosition(map.getPanes().mapPane).clone();

    const view = map.getBounds();
    const tilePx = Math.pow(2, map.getZoom()); // CRS.Simple: px per tile unit
    const showLabels = tilePx >= 16;
    const MAX_TILES = 4000; // perf cap: skip per-tile rects when zoomed far out

    // Visible world tile range (tile (tx,ty) spans lng [tx,tx+1], lat [-(ty+1),-ty])
    const visTx1 = Math.floor(view.getWest());
    const visTx2 = Math.ceil(view.getEast());
    const visTy1 = Math.floor(-view.getNorth());
    const visTy2 = Math.ceil(-view.getSouth());

    for (const continent of ['kalimdor', 'azeroth'] as LocalContinentKey[]) {
      const color = continent === 'kalimdor' ? '#ef4444' : '#3b82f6';
      const range = CONTINENT_TILE_RANGES[continent];
      const off = CONTINENT_WORLD_OFFSETS[continent];

      // Continent outline in world coords (always drawn)
      this.addRect(svg, map,
        range.minX + off.x, -(range.maxY + off.y + 1),
        range.maxX + off.x + 1, -(range.minY + off.y),
        color, 1.5);

      // Per-tile outlines for tiles that actually exist, within the viewport
      const tx1 = Math.max(range.minX + off.x, visTx1);
      const tx2 = Math.min(range.maxX + off.x, visTx2);
      const ty1 = Math.max(range.minY + off.y, visTy1);
      const ty2 = Math.min(range.maxY + off.y, visTy2);
      if (tx1 > tx2 || ty1 > ty2) continue;

      const tiles: Array<[number, number]> = [];
      for (let ty = ty1; ty <= ty2; ty++) {
        for (let tx = tx1; tx <= tx2; tx++) {
          if (TILE_MANIFEST.has(`${continent}:${tx - off.x}_${ty - off.y}`)) {
            tiles.push([tx, ty]);
          }
        }
      }
      if (tiles.length === 0 || tiles.length > MAX_TILES) continue;

      for (const [tx, ty] of tiles) {
        this.addRect(svg, map, tx, -(ty + 1), tx + 1, -ty, color, 1);
        if (showLabels) {
          this.addLabel(svg, map, tx + 0.5, -(ty + 0.5),
            `${tx - off.x},${ty - off.y}`);
        }
      }
    }
  }

  /** Rect from (lng1,lat1) to (lng2,lat2) in map units -> SVG rect (container px). */
  private addRect(
    svg: SVGSVGElement, map: LeafletMap,
    lng1: number, lat1: number, lng2: number, lat2: number,
    color: string, strokeWidth: number
  ): void {
    const p1 = map.latLngToContainerPoint(L.latLng(lat1, lng1));
    const p2 = map.latLngToContainerPoint(L.latLng(lat2, lng2));
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', Math.min(p1.x, p2.x).toString());
    rect.setAttribute('y', Math.min(p1.y, p2.y).toString());
    rect.setAttribute('width', Math.abs(p2.x - p1.x).toString());
    rect.setAttribute('height', Math.abs(p2.y - p1.y).toString());
    rect.setAttribute('fill', 'none');
    rect.setAttribute('stroke', color);
    rect.setAttribute('stroke-width', strokeWidth.toString());
    svg.appendChild(rect);
  }

  /** White tile-coordinate label centered at (lng,lat) in map units. */
  private addLabel(svg: SVGSVGElement, map: LeafletMap, lng: number, lat: number, text: string): void {
    const p = map.latLngToContainerPoint(L.latLng(lat, lng));
    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', p.x.toString());
    label.setAttribute('y', p.y.toString());
    label.setAttribute('fill', '#ffffff');
    label.setAttribute('font-size', '10');
    label.setAttribute('font-family', 'monospace');
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('dominant-baseline', 'middle');
    label.textContent = text;
    svg.appendChild(label);
  }
}