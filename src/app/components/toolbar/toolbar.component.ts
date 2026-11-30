import { ChangeDetectionStrategy, Component, input, output, computed, signal, effect, ElementRef, viewChild, HostListener } from '@angular/core';
import { AzerothZone } from '../../models/zone.model';

@Component({
  selector: 'app-toolbar',
  templateUrl: './toolbar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ToolbarComponent {
  searchQuery = input.required<string>();
  zones = input.required<AzerothZone[]>();
  terrainOpacity = input.required<number>();
  showPvpEvents = input.required<boolean>();
  showDeathStats = input.required<boolean>();

  searchChange = output<string>();
  zonePicked = output<AzerothZone>();
  terrainOpacityChange = output<number>();
  pvpEventsToggle = output<void>();
  deathStatsToggle = output<void>();

  /** Focused index in the search dropdown (-1 = none). */
  focusedIndex = signal(-1);
  private inputEl = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');

  /** Zones matching the current search query (zone name only), for the dropdown. */
  readonly searchMatches = computed<AzerothZone[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return [];
    const matches = this.zones()
      .filter(z => z.name.toLowerCase().includes(q))
      .map(z => {
        const name = z.name.toLowerCase();
        let score = 0;
        if (name === q) score = 1000;
        else if (name.startsWith(q)) score = 800;
        else if (name.includes(` ${q}`)) score = 600;
        else score = 400;
        return { zone: z, score };
      })
      .sort((a, b) => b.score - a.score)
      .map(x => x.zone);
    return matches.slice(0, 8);
  });

  /** Reset focus when matches change. */
  constructor() {
    effect(() => {
      this.searchMatches(); // track
      this.focusedIndex.set(-1);
    });
  }

  readonly pvpEventsButtonClass = computed(() =>
    this.showPvpEvents()
      ? 'bg-gradient-to-r from-[#7f1d1d] to-[#9a3412] border-[#f97316] text-white shadow-[0_0_12px_rgba(249,115,22,0.45)]'
      : 'bg-[#141923] border-[#3d311d] text-[#d6c7ad] hover:border-[#c89b3c]'
  );

  readonly deathStatsButtonClass = computed(() =>
    this.showDeathStats()
      ? 'bg-gradient-to-r from-[#7f1d1d] to-[#9a3412] border-[#f97316] text-white shadow-[0_0_12px_rgba(249,115,22,0.45)]'
      : 'bg-[#141923] border-[#3d311d] text-[#d6c7ad] hover:border-[#c89b3c]'
  );

  onSearchInput(event: Event): void {
    this.searchChange.emit((event.target as HTMLInputElement).value);
  }

  /** Dropdown pick: clear the search and notify the app to zoom to the zone. */
  pickZone(zone: AzerothZone): void {
    this.searchChange.emit('');
    this.zonePicked.emit(zone);
  }

  /** Called when a dropdown item is focused via keyboard. */
  focusItem(index: number): void {
    this.focusedIndex.set(index);
  }

  /** Keyboard navigation in the search input. */
  @HostListener('keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const matches = this.searchMatches();
    if (!matches.length) return;

    const idx = this.focusedIndex();
    let handled = false;

    switch (event.key) {
      case 'ArrowDown':
        handled = true;
        event.preventDefault();
        this.focusedIndex.set(idx < matches.length - 1 ? idx + 1 : 0);
        break;
      case 'ArrowUp':
        handled = true;
        event.preventDefault();
        this.focusedIndex.set(idx > 0 ? idx - 1 : matches.length - 1);
        break;
      case 'Enter':
        if (idx >= 0 && idx < matches.length) {
          handled = true;
          event.preventDefault();
          this.pickZone(matches[idx]);
        }
        break;
      case 'Escape':
        handled = true;
        this.searchChange.emit('');
        this.focusedIndex.set(-1);
        this.inputEl().nativeElement.blur();
        break;
    }

    if (handled && idx >= 0) {
      // Scroll focused item into view
      const list = this.inputEl().nativeElement.nextElementSibling as HTMLElement;
      const item = list?.querySelectorAll('button')[idx] as HTMLElement;
      item?.scrollIntoView({ block: 'nearest' });
    }
  }

  onTerrainOpacityInput(event: Event): void {
    this.terrainOpacityChange.emit(Number((event.target as HTMLInputElement).value));
  }
}