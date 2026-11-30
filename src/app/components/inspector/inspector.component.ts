import { ChangeDetectionStrategy, Component, input, computed, inject } from '@angular/core';
import { CommonModule, TitleCasePipe } from '@angular/common';
import { AzerothZone } from '../../models/zone.model';
import { PvPEventService } from '../../services/pvp-event.service';
import {
  getFactionBadgeClass,
  getZoneBannerStyle,
  getPvPRuleDescription
} from '../../utils/zone.utils';

@Component({
  selector: 'app-inspector',
  standalone: true,
  imports: [CommonModule, TitleCasePipe],
  templateUrl: './inspector.component.html',
  styleUrls: ['./inspector.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InspectorComponent {
  private readonly pvpService = inject(PvPEventService);
  zone = input.required<AzerothZone>();

  protected readonly getFactionBadgeClass = getFactionBadgeClass;
  protected readonly getZoneBannerStyle = getZoneBannerStyle;
  protected readonly getPvPRuleDescription = getPvPRuleDescription;

  /** Death statistics for the current zone */
  readonly zoneDeathStats = computed(() => {
    const events = this.pvpService.filteredEvents();
    const zoneId = this.zone().id;
    const zoneEvents = events.filter(e => e.zoneId === zoneId);
    const kills = zoneEvents.filter(e => e.type === 'kill');
    const deaths = zoneEvents.filter(e => e.type === 'death');
    return {
      kills: kills.length,
      deaths: deaths.length,
      kdRatio: deaths.length > 0 ? kills.length / deaths.length : kills.length,
      honorGained: kills.reduce((sum, k) => sum + (k.honorGained || 0), 0),
      uniqueVictims: new Set(kills.map(k => `${k.victim.name}-${k.victim.realm || ''}`)).size +
                     new Set(deaths.map(d => `${d.victim.name}-${d.victim.realm || ''}`)).size,
      topVictimClasses: this.getTopClasses(kills.map(k => k.victim.class)),
      topOpponentClasses: this.getTopClasses(deaths.map(d => d.opponent.class))
    };
  });

  private getTopClasses(classes: string[]): Array<{className: string, count: number}> {
    const map = new Map<string, number>();
    classes.forEach(c => map.set(c, (map.get(c) || 0) + 1));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([className, count]) => ({ className, count }));
  }

  formatNumber(num: number): string {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  }
  formatKD(ratio: number): string { return ratio === Infinity || isNaN(ratio) ? '∞' : ratio.toFixed(2); }
  getClassColor(className: string): string { return this.pvpService.getClassColor(className); }
  getClassIcon(className: string): string { return this.pvpService.getClassIcon(className); }
}
