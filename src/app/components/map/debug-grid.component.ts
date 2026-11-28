import { Component, input, effect, ElementRef, viewChild, AfterViewInit } from '@angular/core';
import L, { Map as LeafletMap, LatLngBounds } from 'leaflet';
import { CONTINENT_TILE_RANGES, formatTileCoord } from '../../../types/coord.types';

export type ContinentKey = 'azeroth' | 'kalimdor';

@Component({
  selector: 'app-debug-grid',
  standalone: true,
  template: '<svg #svgRef class="debug-grid-overlay"></svg>',
  styles: ['svg { width: 100%; height: 100%; }']
})
export class DebugGridComponent implements AfterViewInit {
  map = input.required<LeafletMap>();
  continent = input.required<ContinentKey>();
  enabled = input(false);
  
  private svgRef = viewChild.required<ElementRef<SVGSVGElement>>('svgRef');

  constructor() {
    effect(() => {
      if (this.enabled() && this.map()) {
        this.drawGrid();
      } else {
        this.clearGrid();
      }
    });

    effect(() => {
      if (this.enabled() && this.map()) {
        this.map()!.on('moveend zoomend', this.onMapMove, this);
      } else if (this.map()) {
        this.map()!.off('moveend zoomend', this.onMapMove, this);
      }
    });
  }

  ngAfterViewInit(): void {
    const svg = this.svgRef().nativeElement;
    const map = this.map();
    if (map && map.getContainer()) {
      map.getContainer().appendChild(svg);
    }
  }

  private onMapMove = (): void => {
    this.drawGrid();
  };

  private drawGrid(): void {
    const map = this.map();
    const svg = this.svgRef().nativeElement;
    if (!map || !svg) return;

    svg.innerHTML = '';
    const bounds = map.getBounds();
    const size = map.getSize();
    const continent = this.continent();
    const cBounds = CONTINENT_TILE_RANGES[continent];

    // Draw vertical grid lines (tile X boundaries)
    for (let x = cBounds.minX; x <= cBounds.maxX + 1; x++) {
      const point1 = map.latLngToLayerPoint(L.latLng(-cBounds.maxY - 1, x));
      const point2 = map.latLngToLayerPoint(L.latLng(-cBounds.minY, x));
      if (point1.x >= 0 && point1.x <= size.x) {
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', point1.x.toString());
        line.setAttribute('y1', point1.y.toString());
        line.setAttribute('x2', point2.x.toString());
        line.setAttribute('y2', point2.y.toString());
        line.setAttribute('class', 'debug-grid-line');
        svg.appendChild(line);

        // Label at top
        if (x <= cBounds.maxX) {
          const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          label.setAttribute('x', point1.x.toString());
          label.setAttribute('y', (point1.y - 2).toString());
          label.setAttribute('class', 'debug-grid-label');
          label.setAttribute('text-anchor', 'middle');
          label.textContent = formatTileCoord(x);
          svg.appendChild(label);
        }
      }
    }

    // Draw horizontal grid lines (tile Y boundaries)
    for (let y = cBounds.minY; y <= cBounds.maxY + 1; y++) {
      const point1 = map.latLngToLayerPoint(L.latLng(-y, cBounds.minX));
      const point2 = map.latLngToLayerPoint(L.latLng(-y, cBounds.maxX + 1));
      if (point1.y >= 0 && point1.y <= size.y) {
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', point1.x.toString());
        line.setAttribute('y1', point1.y.toString());
        line.setAttribute('x2', point2.x.toString());
        line.setAttribute('y2', point2.y.toString());
        line.setAttribute('class', 'debug-grid-line');
        svg.appendChild(line);

        // Label at left
        if (y <= cBounds.maxY) {
          const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          label.setAttribute('x', (point1.x - 4).toString());
          label.setAttribute('y', (point1.y + 10).toString());
          label.setAttribute('class', 'debug-grid-label');
          label.setAttribute('text-anchor', 'end');
          label.textContent = formatTileCoord(y);
          svg.appendChild(label);
        }
      }
    }
  }

  private clearGrid(): void {
    const svg = this.svgRef()?.nativeElement;
    if (svg) svg.innerHTML = '';
  }
}
