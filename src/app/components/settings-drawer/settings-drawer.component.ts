import { ChangeDetectionStrategy, Component, inject, OnInit, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ElectronService } from '../../services/electron.service';
import { LiveTrackingService } from '../../services/live-tracking.service';
import { PvPEventService } from '../../services/pvp-event.service';
import type { WowGameType } from '../../../types/live-tracking.types';

@Component({
  selector: 'app-settings-drawer',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './settings-drawer.component.html',
  styleUrls: ['./settings-drawer.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SettingsDrawerComponent implements OnInit {
  private readonly liveTracking = inject(LiveTrackingService);
  private readonly pvpEvents = inject(PvPEventService);
  protected readonly electron = inject(ElectronService);

  readonly closeDrawer = output<void>();
  readonly wowGameDirectory = signal('');
  readonly wowGameType = signal<WowGameType>('retail');
  readonly browseError = signal<string | null>(null);
  readonly clearingEvents = signal(false);
  readonly clearEventsError = signal<string | null>(null);

  ngOnInit(): void {
    void this.liveTracking.getWowGameSettings().then(settings => {
      this.wowGameDirectory.set(settings.directory);
      this.wowGameType.set(settings.gameType);
    });
  }

  onWowGameDirectoryChange(path: string): void {
    this.wowGameDirectory.set(path);
    this.liveTracking.updateConfig({ wowGameDirectory: path });
  }

  onWowGameTypeChange(gameType: WowGameType): void {
    this.wowGameType.set(gameType);
    this.liveTracking.updateConfig({ wowGameType: gameType });
  }

  async browseWowDirectory(): Promise<void> {
    this.browseError.set(null);
    try {
      const directory = await this.electron.selectWowDirectory();
      if (directory) this.onWowGameDirectoryChange(directory);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.browseError.set(message);
      console.error('[Settings] Failed to open WoW directory picker:', error);
    }
  }

  openWowDirectory(): void {
    const path = this.wowGameDirectory();
    if (path) this.electron.showItemInFolder(path);
  }

  async clearTrackedEvents(): Promise<void> {
    if (!confirm('Permanently clear all tracked PvP events from this app?')) return;

    this.clearingEvents.set(true);
    this.clearEventsError.set(null);
    try {
      await this.pvpEvents.clearEvents();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.clearEventsError.set(message);
      console.error('[Settings] Failed to clear tracked PvP events:', error);
    } finally {
      this.clearingEvents.set(false);
    }
  }

  onClose(): void {
    this.closeDrawer.emit();
  }
}
