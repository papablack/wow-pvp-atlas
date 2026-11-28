import { ChangeDetectionStrategy, Component, input, output, computed } from '@angular/core';
import { FactionType, LevelBracket, ViewType } from '../../models/zone.model';

@Component({
  selector: 'app-toolbar',
  standalone: true,
  templateUrl: './toolbar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ToolbarComponent {
  activeView = input.required<ViewType>();
  searchQuery = input.required<string>();
  showAlliance = input.required<boolean>();
  showHorde = input.required<boolean>();
  showContested = input.required<boolean>();
  showHotspotsOnly = input.required<boolean>();
  levelBracket = input.required<LevelBracket>();
  terrainOpacity = input.required<number>();
  showPvpEvents = input.required<boolean>();

  viewChange = output<ViewType>();
  searchChange = output<string>();
  factionToggle = output<FactionType>();
  hotspotsToggle = output<void>();
  levelBracketChange = output<LevelBracket>();
  terrainOpacityChange = output<number>();
  pvpEventsToggle = output<void>();

  readonly pvpEventsButtonClass = computed(() => 
    this.showPvpEvents() 
      ? 'bg-gradient-to-r from-[#7f1d1d] to-[#9a3412] border-[#f97316] text-white shadow-[0_0_12px_rgba(249,115,22,0.45)]' 
      : 'bg-[#141923] border-[#3d311d] text-[#d6c7ad] hover:border-[#c89b3c]'
  );
  
  readonly hotspotsButtonClass = computed(() => 
    this.showHotspotsOnly() 
      ? 'bg-gradient-to-r from-[#7f1d1d] to-[#9a3412] border-[#f97316] text-white shadow-[0_0_12px_rgba(249,115,22,0.45)]' 
      : 'bg-[#141923] border-[#3d311d] text-[#d6c7ad] hover:border-[#c89b3c]'
  );

  readonly allianceButtonClass = computed(() => 
    this.showAlliance() 
      ? 'bg-[#172554] border-[#3b82f6] text-[#93c5fd]' 
      : 'bg-[#12151e] border-[#262b38] text-[#64748b] opacity-60'
  );
  
  readonly hordeButtonClass = computed(() => 
    this.showHorde() 
      ? 'bg-[#450a0a] border-[#ef4444] text-[#fca5a5]' 
      : 'bg-[#12151e] border-[#262b38] text-[#64748b] opacity-60'
  );
  
  readonly contestedButtonClass = computed(() => 
    this.showContested() 
      ? 'bg-[#451a03] border-[#f59e0b] text-[#fcd34d]' 
      : 'bg-[#12151e] border-[#262b38] text-[#64748b] opacity-60'
  );
  
  readonly viewAllClass = computed(() => 
    this.activeView() === 'all' 
      ? 'bg-[#c89b3c] text-[#0c0e14] font-bold shadow' 
      : 'text-[#cbd5e1] hover:text-white'
  );
  
  readonly viewKalimdorClass = computed(() => 
    this.activeView() === 'kalimdor' 
      ? 'bg-[#c89b3c] text-[#0c0e14] font-bold shadow' 
      : 'text-[#cbd5e1] hover:text-white'
  );
  
  readonly viewEkClass = computed(() => 
    this.activeView() === 'ek' 
      ? 'bg-[#c89b3c] text-[#0c0e14] font-bold shadow' 
      : 'text-[#cbd5e1] hover:text-white'
  );

  onSearchInput(event: Event): void {
    this.searchChange.emit((event.target as HTMLInputElement).value);
  }

  onLevelBracketChange(event: Event): void {
    this.levelBracketChange.emit((event.target as HTMLSelectElement).value as LevelBracket);
  }

  onTerrainOpacityInput(event: Event): void {
    this.terrainOpacityChange.emit(Number((event.target as HTMLInputElement).value));
  }
}
