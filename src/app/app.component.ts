import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
  viewChild
} from '@angular/core';
import { HeaderComponent } from './components/header/header.component';
import { ToolbarComponent } from './components/toolbar/toolbar.component';
import { MapComponent } from './components/map/map.component';
import { InspectorComponent } from './components/inspector/inspector.component';
import { PvPEventsPanelComponent } from './components/pvp-events/pvp-events-panel.component';
import {
  AzerothZone,
  FactionType,
  LevelBracket,
  ViewType
} from './models/zone.model';
import { INITIAL_ZONES } from './data/zones.data';
import { isZoneVisible } from './utils/zone.utils';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    HeaderComponent,
    ToolbarComponent,
    MapComponent,
    InspectorComponent,
    PvPEventsPanelComponent
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent {
  mapRef = viewChild.required<MapComponent>('mapRef');

  zones = signal<AzerothZone[]>(INITIAL_ZONES.map(z => ({ ...z })));
  selectedZoneId = signal<string>('stranglethorn');

  showAlliance = signal(true);
  showHorde = signal(true);
  showContested = signal(true);
  showHotspotsOnly = signal(false);
  showPvpEvents = signal(false);
  levelBracket = signal<LevelBracket>('all');
  searchQuery = signal('');
  activeView = signal<ViewType>('all');
  terrainOpacity = signal(0.9);

  selectedZone = computed(() => {
    const id = this.selectedZoneId();
    return this.zones().find(z => z.id === id) ?? this.zones()[0];
  });

  stats = computed(() => {
    const all = this.zones();
    return {
      alliance: all.filter(z => z.faction === 'alliance').length,
      horde: all.filter(z => z.faction === 'horde').length,
      contested: all.filter(z => z.faction === 'contested').length
    };
  });

  hasSimulatedChanges = computed(() => {
    return this.zones().some(z => z.faction !== z.defaultFaction);
  });

  visibleZoneIds = computed(() => {
    const filters = {
      showAlliance: this.showAlliance(),
      showHorde: this.showHorde(),
      showContested: this.showContested(),
      showHotspotsOnly: this.showHotspotsOnly(),
      levelBracket: this.levelBracket(),
      searchQuery: this.searchQuery()
    };
    return new Set(this.zones().filter(z => isZoneVisible(z, filters)).map(z => z.id));
  });

  onZoneSelected(zone: AzerothZone): void {
    this.selectedZoneId.set(zone.id);
  }

  toggleFactionFilter(faction: FactionType): void {
    if (faction === 'alliance') this.showAlliance.update(v => !v);
    if (faction === 'horde') this.showHorde.update(v => !v);
    if (faction === 'contested') this.showContested.update(v => !v);
  }

  toggleHotspotsOnly(): void {
    this.showHotspotsOnly.update(v => !v);
  }

  togglePvpEvents(): void {
    this.showPvpEvents.update(v => !v);
  }

  onSearchChange(value: string): void {
    this.searchQuery.set(value);
  }

  onLevelBracketChange(value: LevelBracket): void {
    this.levelBracket.set(value);
  }

  onTerrainOpacityChange(value: number): void {
    this.terrainOpacity.set(value);
  }

  setFocusView(view: ViewType): void {
    this.activeView.set(view);
    this.mapRef().focusView(view);
  }

  setZoneFaction(zoneId: string, faction: FactionType): void {
    this.zones.update(list =>
      list.map(z => (z.id === zoneId ? { ...z, faction } : z))
    );
  }

  resetZoneFaction(zoneId: string): void {
    this.zones.update(list =>
      list.map(z => (z.id === zoneId ? { ...z, faction: z.defaultFaction } : z))
    );
  }

  resetAllTerritories(): void {
    this.zones.update(list =>
      list.map(z => ({ ...z, faction: z.defaultFaction }))
    );
  }
}
