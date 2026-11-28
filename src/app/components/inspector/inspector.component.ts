import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AzerothZone, FactionType } from '../../models/zone.model';
import {
  getFactionBadgeClass,
  getZoneBannerStyle,
  getPvPRuleDescription
} from '../../utils/zone.utils';

@Component({
  selector: 'app-inspector',
  standalone: true,
  templateUrl: './inspector.component.html',
  styleUrls: ['./inspector.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InspectorComponent {
  zone = input.required<AzerothZone>();

  factionChange = output<{ zoneId: string; faction: FactionType }>();
  resetZone = output<string>();

  setFaction(faction: FactionType): void {
    this.factionChange.emit({ zoneId: this.zone().id, faction });
  }

  restoreDefault(): void {
    this.resetZone.emit(this.zone().id);
  }

  protected readonly getFactionBadgeClass = getFactionBadgeClass;
  protected readonly getZoneBannerStyle = getZoneBannerStyle;
  protected readonly getPvPRuleDescription = getPvPRuleDescription;
}
