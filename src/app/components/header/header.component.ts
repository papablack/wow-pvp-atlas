import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TerritoryStats } from '../../models/zone.model';

@Component({
  selector: 'app-header',
  standalone: true,
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HeaderComponent {
  stats = input.required<TerritoryStats>();
  hasChanges = input.required<boolean>();
  reset = output<void>();
}
