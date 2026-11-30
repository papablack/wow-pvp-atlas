const fs = require('fs');

// Create TS file
const tsContent = `import {
  Component,
  input,
  output,
  computed,
  inject,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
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
  activeTab = signal<'overview' | 'zones' | 'timeline' | 'positions'>('overview');
  readonly events = computed(() => this.pvpService.filteredEvents());
  readonly globalStats = computed(() => this.pvpService.stats());
`;
fs.writeFileSync('f:/CODE/wowmap/src/app/components/death-stats-drawer/death-stats-drawer.component.ts', tsContent);
console.log('TS part 1 written');