import { Component, input, output, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PvPEventService } from '../../services/pvp-event.service';
import { AzerothZone } from '../../models/zone.model';

@Component({
  selector: 'app-death-stats-drawer',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './death-stats-drawer.component.html',
  styleUrls: ['./death-stats-drawer.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DeathStatsDrawerComponent {
  private readonly pvpService = inject(PvPEventService);
  zones = input.required<AzerothZone[]>();
  selectedZoneId = input<string>('');
  closeDrawer = output<void>();
  activeTab = signal<'overview' | 'zones'>('overview');
  readonly events = computed(() => this.pvpService.filteredEvents());
  readonly globalStats = computed(() => this.pvpService.stats());

  readonly zoneStats = computed(() => this.computeZoneStats());

  private computeZoneStats() {
    const events = this.events();
    const zoneMap = new Map<string, any>();

    this.zones().forEach(zone => {
      zoneMap.set(zone.id, {
        zoneId: zone.id, zoneName: zone.name, continent: zone.continent,
        kills: 0, deaths: 0, kdRatio: 0, honorGained: 0,
        uniqueVictims: new Set(), uniqueOpponents: new Set(),
        topClasses: new Map(), topOpponents: new Map()
      });
    });

    events.forEach(event => {
      const stats = zoneMap.get(event.zoneId);
      if (!stats) return;

      if (event.type === 'kill') {
        stats.kills++;
        stats.honorGained += event.honorGained || 0;
        stats.uniqueVictims.add(`${event.victim.name}-${event.victim.realm || ''}`);
        stats.uniqueOpponents.add(`${event.opponent.name}-${event.opponent.realm || ''}`);
        stats.topClasses.set(event.victim.class, (stats.topClasses.get(event.victim.class) || 0) + 1);
        stats.topOpponents.set(event.opponent.name, (stats.topOpponents.get(event.opponent.name) || 0) + 1);
      } else {
        stats.deaths++;
        stats.uniqueVictims.add(`${event.victim.name}-${event.victim.realm || ''}`);
        stats.uniqueOpponents.add(`${event.opponent.name}-${event.opponent.realm || ''}`);
        stats.topClasses.set(event.opponent.class, (stats.topClasses.get(event.opponent.class) || 0) + 1);
        stats.topOpponents.set(event.opponent.name, (stats.topOpponents.get(event.opponent.name) || 0) + 1);
      }
    });

    return Array.from(zoneMap.values())
      .map(z => ({
        ...z,
        kdRatio: z.deaths > 0 ? z.kills / z.deaths : z.kills,
        uniqueVictims: z.uniqueVictims.size, uniqueOpponents: z.uniqueOpponents.size,
        topClasses: Array.from(z.topClasses.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([className, count]) => ({ className, count })),
        topOpponents: Array.from(z.topOpponents.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => ({ name, count }))
      }))
      .sort((a, b) => (b.kills + b.deaths) - (a.kills + a.deaths));
  }

  readonly topZones = computed(() => this.zoneStats().slice(0, 10));

  readonly activeZones = computed(() => this.zoneStats().filter(z => z.kills > 0 || z.deaths > 0));

  onClose(): void { this.closeDrawer.emit(); }
  setTab(tab: 'overview' | 'zones'): void { this.activeTab.set(tab); }

  formatNumber(num: number): string {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  }
  formatKD(ratio: number): string { return ratio === Infinity || isNaN(ratio) ? '∞' : ratio.toFixed(2); }
  getClassColor(className: string): string { return this.pvpService.getClassColor(className); }
  getClassIcon(className: string): string { return this.pvpService.getClassIcon(className); }
  getContinentColor(continent: string): string { return continent.toLowerCase() === 'kalimdor' ? '#4ade80' : '#f97316'; }
  getContinentIcon(continent: string): string { return continent.toLowerCase() === 'kalimdor' ? '🌴' : '🏰'; }

  getTopKillClasses() {
    const classMap = new Map<string, number>();
    this.events().filter(e => e.type === 'kill').forEach(e => {
      classMap.set(e.victim.class, (classMap.get(e.victim.class) || 0) + 1);
    });
    return Array.from(classMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([className, count]) => ({ className, count }));
  }

  getSelectedZoneName(): string {
    return this.zones().find(z => z.id === this.selectedZoneId())?.name || 'Unknown';
  }
}
