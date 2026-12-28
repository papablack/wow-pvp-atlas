import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
  viewChild
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HeaderComponent } from './components/header/header.component';
import { ToolbarComponent } from './components/toolbar/toolbar.component';
import { MapComponent } from './components/map/map.component';
import { InspectorComponent } from './components/inspector/inspector.component';
import { PvPEventsPanelComponent } from './components/pvp-events/pvp-events-panel.component';
import { DeathStatsDrawerComponent } from './components/death-stats-drawer/death-stats-drawer.component';
import { SettingsDrawerComponent } from './components/settings-drawer/settings-drawer.component';
import { ElectronService } from './services/electron.service';
import { PvPEventService } from './services/pvp-event.service';
import { LiveTrackingService } from './services/live-tracking.service';
import {
  AzerothZone,
  LevelBracket,
} from './models/zone.model';
import { INITIAL_ZONES } from './data/zones.data';
import { isZoneVisible } from './utils/zone.utils';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    FormsModule,
    HeaderComponent,
    ToolbarComponent,
    MapComponent,
    InspectorComponent,
    PvPEventsPanelComponent,
    DeathStatsDrawerComponent,
    SettingsDrawerComponent
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent implements OnInit {
  private readonly pvpEventService = inject(PvPEventService);
  private readonly liveTrackingService = inject(LiveTrackingService);
  private readonly electronService = inject(ElectronService);
  mapRef = viewChild.required<MapComponent>('mapRef');

  zones = signal<AzerothZone[]>(INITIAL_ZONES.map(z => ({ ...z })));
  selectedZoneId = signal<string>('stranglethorn');

  showAlliance = signal(true);
  showHorde = signal(true);
  showContested = signal(true);
  showHotspotsOnly = signal(false);
  showPvpEvents = this.pvpEventService.isPanelOpen;
  showDeathStats = signal(false);
  showSettings = signal(false);
  /** When true, settings drawer is forced open because WoW game directory is missing */
  settingsForced = signal(false);
  levelBracket = signal<LevelBracket>('all');
  searchQuery = signal('');

  /** Forced-mode directory input state (mirrors settings drawer state) */
  wowGameDirectoryForced = signal('');
  wowGameTypeForced = signal<'retail' | 'forever'>('retail');
  browseErrorForced = signal<string | null>(null);

  ngOnInit(): void {
    void this.initializeApp();
  }

  private async initializeApp(): Promise<void> {
    const settings = await this.liveTrackingService.getWowGameSettings();
    if (!settings.directory) {
      // Game directory not set: force settings drawer open and block interaction
      this.settingsForced.set(true);
      this.showSettings.set(true);
      this.wowGameDirectoryForced.set(settings.directory);
      this.wowGameTypeForced.set(settings.gameType);
      return;
    }
    void this.startPixelTrackingIfDetected();
  }

  private async startPixelTrackingIfDetected(): Promise<void> {
    try {
      await this.liveTrackingService.startWhenPixelDetected();
    } catch (error) {
      console.error('[Live Tracking] Automatic Pixel startup failed:', error);
    }
  }

  /** Called when the user sets a game directory in the forced settings overlay */
  onGameDirectorySet(): void {
    if (!this.wowGameDirectoryForced()) return;
    this.settingsForced.set(false);
    this.showSettings.set(false);
    void this.startPixelTrackingIfDetected();
  }

  /** Handle directory text input change in the forced overlay */
  onWowGameDirectoryChangeForced(path: string): void {
    this.wowGameDirectoryForced.set(path);
    this.liveTrackingService.updateConfig({ wowGameDirectory: path });
  }

  /** Handle game type change in the forced overlay */
  onWowGameTypeChangeForced(gameType: 'retail' | 'forever'): void {
    this.wowGameTypeForced.set(gameType);
    this.liveTrackingService.updateConfig({ wowGameType: gameType });
  }

  /** Open the native directory picker from the forced overlay */
  async browseWowDirectoryForced(): Promise<void> {
    this.browseErrorForced.set(null);
    if (!this.electronService.isElectron()) return;
    try {
      const directory = await this.electronService.selectWowDirectory();
      if (directory) {
        this.wowGameDirectoryForced.set(directory);
        this.liveTrackingService.updateConfig({ wowGameDirectory: directory });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.browseErrorForced.set(message);
      console.error('[Settings] Failed to open WoW directory picker:', error);
    }
  }

  electronIsElectron(): boolean {
    return this.electronService.isElectron();
  }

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

  /** Search dropdown pick: select + zoom the camera to the zone's tile area. */
  onZonePicked(zone: AzerothZone): void {
    this.selectedZoneId.set(zone.id);
    this.mapRef().focusZone(zone);
  }

  togglePvpEvents(): void {
    this.pvpEventService.togglePanel();
  }

  closePvpEvents(): void {
    this.pvpEventService.closePanel();
  }

  toggleDeathStats(): void {
    this.showDeathStats.update(v => !v);
  }

  onSearchChange(value: string): void {
    this.searchQuery.set(value);
  }

  resetAllTerritories(): void {
    this.zones.update(list =>
      list.map(z => ({ ...z, faction: z.defaultFaction }))
    );
  }
}
