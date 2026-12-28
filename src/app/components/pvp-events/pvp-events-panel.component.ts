import {
  Component, input, output, signal, computed, inject, ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PvPEventService } from '../../services/pvp-event.service';
import { LiveTrackingService } from '../../services/live-tracking.service';
import { PvPEvent, PlayerClass, PvPEventFilters, PvPEventType, FactionType } from '../../models/pvp-event.model';

@Component({
  selector: 'app-pvp-events-panel',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './pvp-events-panel.component.html',
  styleUrls: ['./pvp-events-panel.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PvPEventsPanelComponent {
  private readonly pvpService: PvPEventService = inject(PvPEventService);
  private readonly liveTrackingService = inject(LiveTrackingService);

  // Public accessor for template
  protected pvpEventService = this.pvpService;
  protected liveTracking = this.liveTrackingService;

  // Inputs
  zones = input.required<any[]>();
  
  // Outputs
  closePanel = output<void>();

  // Live tracking settings state
  readonly showLiveTrackingSettings = signal(false);
  readonly testingConnection = signal(false);
  readonly testResult = signal<{ pixel: boolean; chatlog: boolean; combatlog: boolean } | null>(null);
  
  // Service signals
  readonly events = computed(() => this.pvpService.filteredEvents());
  readonly stats = computed(() => this.pvpService.stats());
  readonly filters = computed(() => this.pvpService.getFilters());
  readonly isPanelOpen = this.pvpService.isPanelOpen;
  readonly selectedEvent = this.pvpService.selectedEvent;
  readonly selectedEventId = this.pvpService.selectedEventIdSignal;
  readonly sortField = this.pvpService.sortField;
  readonly sortDirection = this.pvpService.sortDirection;
  
  // Local filter state
  readonly searchQuery = signal('');
  readonly selectedZone = signal<string>('');
  readonly selectedClasses = signal<PlayerClass[]>([]);
  readonly selectedFactions = signal<FactionType[]>([]);
  readonly selectedEventTypes = signal<PvPEventType[]>(['kill','death']);
  readonly levelMin = signal(1);
  readonly levelMax = signal(60);
  readonly showGroupEvents = signal(true);
  readonly showHonorableOnly = signal(false);

  // Computed filter options
  readonly availableZones = computed(() => 
    this.zones().map(z => ({ id: z.id, name: z.name, continent: z.continent }))
  );
  
  readonly availableClasses = computed(() => this.pvpService.getAllClasses());
  readonly availableFactions = computed(() => this.pvpService.getAllFactions());
  readonly availableEventTypes = computed(() => this.pvpService.getAllEventTypes());

  ngOnInit(): void {
    this.syncFilters();
  }

  syncFilters(): void {
    const f = this.pvpService.getFilters();
    this.searchQuery.set(f.searchQuery);
    this.selectedZone.set(f.zoneIds[0] || '');
    this.selectedClasses.set(f.classes);
    this.selectedFactions.set(f.factions);
    this.selectedEventTypes.set(f.eventTypes);
    this.levelMin.set(f.levelRange.min);
    this.levelMax.set(f.levelRange.max);
    this.showGroupEvents.set(f.showGroupEvents);
    this.showHonorableOnly.set(f.showHonorableOnly);
  }

  applyFilters(): void {
    this.pvpService.updateFilters({
      searchQuery: this.searchQuery(),
      zoneIds: this.selectedZone() ? [this.selectedZone()] : [],
      classes: this.selectedClasses(),
      factions: this.selectedFactions(),
      eventTypes: this.selectedEventTypes(),
      levelRange: { min: this.levelMin(), max: this.levelMax() },
      showGroupEvents: this.showGroupEvents(),
      showHonorableOnly: this.showHonorableOnly()
    });
  }

  resetFilters(): void {
    this.pvpService.resetFilters();
    this.syncFilters();
  }

  toggleClass(className: PlayerClass): void {
    this.selectedClasses.update(classes => 
      classes.includes(className) 
        ? classes.filter(c => c !== className)
        : [...classes, className]
    );
    this.applyFilters();
  }

  toggleFaction(faction: FactionType): void {
    this.selectedFactions.update(factions => 
      factions.includes(faction) 
        ? factions.filter(f => f !== faction)
        : [...factions, faction]
    );
    this.applyFilters();
  }

  toggleEventType(type: PvPEventType): void {
    this.selectedEventTypes.update(types => 
      types.includes(type) 
        ? types.filter(t => t !== type)
        : [...types, type]
    );
    this.applyFilters();
  }

  onSort(field: string): void {
    this.pvpService.setSort(field as any);
  }

  selectEvent(event: any): void {
    this.pvpService.selectEvent(event.id);
  }

  close(): void {
    this.closePanel.emit();
  }

  formatTime(timestamp: number): string {
    const date = new Date(timestamp);
    return date.toLocaleString();
  }

  formatDate(timestamp: number): string {
    const date = new Date(timestamp);
    return date.toLocaleDateString();
  }

  getClassColor(className: string): string {
    return this.pvpService.getClassColor(className);
  }

  getEventTypeClass(type: PvPEventType): string {
    return type === 'kill' ? 'event-kill' : 'event-death';
  }

  getEventTypeIcon(type: PvPEventType): string {
    return type === 'kill' ? '⚔' : '💀';
  }

  getClassIcon(className: PlayerClass): string {
    const iconMap: Record<PlayerClass, string> = {
      'Warrior': 'icons/classes/warrior.png',
      'Paladin': 'icons/classes/paladin.png',
      'Hunter': 'icons/classes/hunter.png',
      'Rogue': 'icons/classes/rogue.png',
      'Priest': 'icons/classes/priest.png',
      'Shaman': 'icons/classes/shaman.png',
      'Mage': 'icons/classes/mage.png',
      'Warlock': 'icons/classes/warlock.png',
      'Druid': 'icons/classes/druid.png',
      'Death Knight': 'icons/classes/deathknight.png',
      'Monk': 'icons/classes/monk.png',
      'Demon Hunter': 'icons/classes/demonhunter.png',
      'Unknown': ''
    };
    return iconMap[className] || '';
  }

  async clearAll(): Promise<void> {
    if (confirm('Clear all PvP events? This cannot be undone.')) {
      try {
        await this.pvpService.clearEvents();
      } catch (error) {
        console.error('[PvP Events] Failed to clear events:', error);
      }
    }
  }

  simulateEvents(): void {
    this.pvpService.simulateEvents(this.zones(), 50);
  }

  // Import/Export state
  readonly isExporting = signal(false);
  readonly isImporting = signal(false);
  readonly importJson = signal('');
  readonly importResult = signal<{success: boolean, count: number, message: string} | null>(null);

  // Open import/export panel from header button
  openImportPanel(): void {
    this.importResult.set(null);
    this.importJson.set('');
    this.isImporting.set(true);
  }

  // Async export with better handling
  async exportData(): Promise<void> {
    this.isExporting.set(true);
    try {
      const data = await this.pvpService.exportEvents();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pvp-events-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Export failed:', e);
    } finally {
      this.isExporting.set(false);
    }
  }

  // Import from file
  async importData(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.isImporting.set(true);
      this.importResult.set(null);
      try {
        const reader = new FileReader();
        reader.onload = async (e) => {
          const json = e.target?.result as string;
          const count = await this.pvpService.importEvents(json);
          this.importResult.set({ success: true, count, message: `Successfully imported ${count} events` });
        };
        reader.readAsText(input.files[0]);
        input.value = '';
      } catch (err) {
        this.importResult.set({ success: false, count: 0, message: 'Import failed: ' + (err as Error).message });
      } finally {
        this.isImporting.set(false);
      }
    }
  }

  // Paste JSON import
  async pasteImport(): Promise<void> {
    if (!this.importJson().trim()) return;
    this.isImporting.set(true);
    this.importResult.set(null);
    try {
      const count = await this.pvpService.importEvents(this.importJson());
      this.importResult.set({ success: true, count, message: `Successfully imported ${count} events` });
      this.importJson.set('');
    } catch (err) {
      this.importResult.set({ success: false, count: 0, message: 'Import failed: ' + (err as Error).message });
    } finally {
      this.isImporting.set(false);
    }
  }

  // Make Math and Date available in template
  protected readonly Math = Math;
  protected readonly Date = Date;

  // Live Tracking Settings
  toggleLiveTrackingSettings(): void {
    this.showLiveTrackingSettings.update(v => !v);
  }

  async testLiveTrackingConnection(): Promise<void> {
    this.testingConnection.set(true);
    this.testResult.set(null);
    try {
      const result = await this.liveTrackingService.testConnection();
      this.testResult.set(result);
    } catch (e) {
      console.error('Connection test failed:', e);
    } finally {
      this.testingConnection.set(false);
    }
  }

  async startLiveTracking(): Promise<void> {
    this.testingConnection.set(true);
    this.testResult.set(null);
    try {
      const result = await this.liveTrackingService.testConnection();
      this.testResult.set(result);
      await this.liveTrackingService.start(result);
    } catch (e) {
      console.error('Failed to start live tracking:', e);
    } finally {
      this.testingConnection.set(false);
    }
  }

  async stopLiveTracking(): Promise<void> {
    await this.liveTrackingService.stop();
  }

}
