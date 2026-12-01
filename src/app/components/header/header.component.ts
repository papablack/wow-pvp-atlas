import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TerritoryStats } from '../../models/zone.model';
import { LiveTrackingService } from '../../services/live-tracking.service';

@Component({
  selector: 'app-header',
  standalone: true,
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HeaderComponent {
  private readonly liveTracking = inject(LiveTrackingService);

  stats = input.required<TerritoryStats>();
  hasChanges = input.required<boolean>();
  reset = output<void>();
  openSettings = output<void>();
  readonly isPixelTracking = computed(() => {
    const status = this.liveTracking.statusSignal();
    return status.isActive && status.currentMethod === 'pixel' && status.pixelBridgeConnected;
  });
}
