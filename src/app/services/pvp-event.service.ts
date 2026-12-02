import { Injectable, signal, computed, inject } from '@angular/core';
import { DatabaseService } from '../database/database.service';
import { PvPEvent, PvPEventType, PlayerClass, PvPEventFilters, PvPStats, PvPParticipant, ContinentType, FactionType } from '../models/pvp-event.model';
import type { LivePosition } from '../config/live-tracking.config';
import { AzerothZone } from '../models/zone.model';

const CLASS_COLORS: Record<string, string> = {
  'Warrior': '#C79C6E', 'Paladin': '#F58CBA', 'Hunter': '#ABD473',
  'Rogue': '#FFF569', 'Priest': '#FFFFFF', 'Shaman': '#0070DE',
  'Mage': '#40C7EB', 'Warlock': '#8787ED', 'Druid': '#FF7D0A',
  // 'Death Knight': '#C41F3B', 'Monk': '#00FF96', 'Demon Hunter': '#A330C9',
  'Unknown': '#808080'
};

const CLASS_ICONS: Record<string, string> = {
  'Warrior': 'icons/classes/warrior.png',
  'Paladin': 'icons/classes/paladin.png',
  'Hunter': 'icons/classes/hunter.png',
  'Rogue': 'icons/classes/rogue.png',
  'Priest': 'icons/classes/priest.png',
  'Shaman': 'icons/classes/shaman.png',
  'Mage': 'icons/classes/mage.png',
  'Warlock': 'icons/classes/warlock.png',
  'Druid': 'icons/classes/druid.png',
  // 'Death Knight': 'icons/classes/deathknight.png',
  // 'Monk': 'icons/classes/monk.png',
  // 'Demon Hunter': 'icons/classes/demonhunter.png',
  'Unknown': ''
};

const ALL_CLASSES = [
  'Warrior','Paladin','Hunter','Rogue','Priest','Shaman','Mage','Warlock',
  'Druid',
  // 'Death Knight','Monk','Demon Hunter',
  'Unknown'
];

@Injectable({ providedIn: 'root' })
export class PvPEventService {
  private readonly db = inject(DatabaseService);
  private events = signal<any[]>([]);
  readonly allEvents = this.events.asReadonly();
  private filters = signal<any>({
    eventTypes: ['kill','death'], zoneIds: [], classes: [], factions: [],
    levelRange: { min: 1, max: 60 },
    dateRange: { start: 0, end: Date.now() + 86400000 },
    searchQuery: '', showGroupEvents: true, showHonorableOnly: false
  });
  private _isPanelOpen = signal(false);
  private selectedEventId = signal<string|null>(null);
  private _sortField = signal<string>('timestamp');
  private _sortDirection = signal<'asc'|'desc'>('desc');
  private combatLogEventSaveQueue: Promise<void> = Promise.resolve();
  readonly sortField = this._sortField.asReadonly();
  readonly sortDirection = this._sortDirection.asReadonly();

  constructor() {
    this.loadEvents();
  }

  private async loadEvents(): Promise<void> {
    try {
      const events = await this.db.getAllEvents();
      this.events.set(events);
    } catch (e) { console.warn('Failed to load events from DB:', e); }
  }

  addEvent(event: any): void {
    if (this.events().some(e => e.id === event.id)) return;
    this.events.update(events => [event, ...events].slice(0, 10000));
    this.db.addEvent(event).catch(console.error);
  }

  addEvents(events: any[]): void {
    const existingIds = new Set(this.events().map(e => e.id));
    const newEvents = events.filter(e => !existingIds.has(e.id));
    if (newEvents.length) {
      this.events.update(current => [...newEvents, ...current].slice(0, 10000));
      this.db.addEvents(events).catch(console.error);
    }
  }

  addCombatLogEvent(
    type: 'kill' | 'death',
    position: LivePosition,
    eventId: string,
    details?: {
      killerName: string;
      victimName: string;
      killerClass?: PlayerClass;
      victimClass?: PlayerClass;
      killerLevel?: number;
      victimLevel?: number;
      killerFaction?: FactionType;
      victimFaction?: FactionType;
      source?: 'pixel' | 'combat-log';
    }
  ): void {
    const player: PvPParticipant = {
      name: position.playerName || 'Player',
      class: type === 'kill' ? details?.killerClass ?? 'Unknown' : details?.victimClass ?? 'Unknown',
      level: (type === 'kill' ? details?.killerLevel : details?.victimLevel) ?? position.level ?? 0,
      faction: (type === 'kill' ? details?.killerFaction : details?.victimFaction) ?? position.faction ?? 'contested',
      realm: position.realm || undefined
    };
    const victim: PvPParticipant = type === 'death'
      ? { ...player, name: details?.victimName || player.name }
      : {
          name: details?.victimName || 'Unknown',
          class: details?.victimClass ?? 'Unknown',
          level: details?.victimLevel ?? 0,
          faction: details?.victimFaction ?? 'contested'
        };
    const opponent: PvPParticipant = type === 'death'
      ? {
          name: details?.killerName || 'Unknown',
          class: details?.killerClass ?? 'Unknown',
          level: details?.killerLevel ?? 0,
          faction: details?.killerFaction ?? 'contested'
        }
      : { ...player, name: details?.killerName || player.name };
    const event = {
      id: eventId,
      type,
      timestamp: position.timestamp,
      zoneId: position.zoneId || `map:${position.mapId}`,
      zoneName: position.zone || `Map ${position.mapId}`,
      continent: position.continent || 'Unknown',
      subZone: position.subZone || undefined,
      victim,
      opponent,
      honorGained: 0,
      isHonorableKill: false,
      isDishonorableKill: false,
      positionMapId: position.mapId,
      positionRawX: position.rawX,
      positionRawY: position.rawY,
      positionContinentKey: position.continentKey,
      positionContinentX: position.continentX,
      positionContinentY: position.continentY,
      deathRawX: type === 'death' ? position.rawX : undefined,
      deathRawY: type === 'death' ? position.rawY : undefined,
      source: details?.source ?? 'combat-log',
      confidence: Math.round(position.confidence * 100)
    };

    const existing = this.events().some(item => item.id === eventId);
    if (existing && (!details?.killerName && !details?.victimName)) return;

    this.events.update(events => existing
      ? events.map(item => item.id === eventId ? event : item)
      : [event, ...events].slice(0, 10000));
    this.combatLogEventSaveQueue = this.combatLogEventSaveQueue
      .catch(() => undefined)
      .then(() => this.db.addEvent(event))
      .catch(error => console.error('[PvP Events] Failed to save combat log event:', error));
  }

  updateCombatEventPosition(eventId: string, position: LivePosition): void {
    const event = this.events().find(item => item.id === eventId);
    if (!event) return;

    const updatedEvent = {
      ...event,
      zoneId: position.zoneId || `map:${position.mapId}`,
      zoneName: position.zone || `Map ${position.mapId}`,
      continent: position.continent || event.continent || 'Unknown',
      subZone: position.subZone || undefined,
      positionMapId: position.mapId,
      positionRawX: position.rawX,
      positionRawY: position.rawY,
      positionContinentKey: position.continentKey,
      positionContinentX: position.continentX,
      positionContinentY: position.continentY,
      deathRawX: event.type === 'death' ? position.rawX : event.deathRawX,
      deathRawY: event.type === 'death' ? position.rawY : event.deathRawY,
    };

    this.events.update(events => events.map(item => item.id === eventId ? updatedEvent : item));
    this.combatLogEventSaveQueue = this.combatLogEventSaveQueue
      .catch(() => undefined)
      .then(() => this.db.addEvent(updatedEvent))
      .catch(error => console.error('[PvP Events] Failed to update combat event position:', error));
  }

  updateCombatEventParticipantMetadata(
    eventId: string,
    type: 'kill' | 'death',
    metadata: { class: PlayerClass; level: number; faction: FactionType }
  ): void {
    const event = this.events().find(item => item.id === eventId);
    if (!event) {
      console.warn('[PvP Events] Could not apply late combat-log participant metadata; event was not found.', eventId);
      return;
    }

    const participantKey = type === 'death' ? 'opponent' : 'victim';
    const updatedEvent = {
      ...event,
      [participantKey]: {
        ...event[participantKey],
        class: metadata.class,
        level: metadata.level,
        faction: metadata.faction
      }
    };
    this.events.update(events => events.map(item => item.id === eventId ? updatedEvent : item));
    this.combatLogEventSaveQueue = this.combatLogEventSaveQueue
      .catch(() => undefined)
      .then(() => this.db.addEvent(updatedEvent))
      .catch(error => console.error('[PvP Events] Failed to update combat event participant metadata:', error));
  }

  removeEvent(id: string): void {
    this.events.update(events => events.filter(e => e.id !== id));
    this.db.removeEvent(id).catch(console.error);
  }

  async clearEvents(): Promise<void> {
    await this.db.clearAllEvents();
    this.events.set([]);
    this.selectedEventId.set(null);
  }

  createKillEvent(params: any): any {
    return {
      id: crypto.randomUUID(), type: 'kill', timestamp: Date.now(),
      zoneId: params.zoneId, zoneName: params.zoneName, continent: params.continent, subZone: params.subZone,
      victim: { ...params.victim, faction: params.opponent.faction === 'alliance' ? 'horde' : 'alliance' },
      opponent: params.opponent, honorGained: params.honorGained, isHonorableKill: params.isHonorableKill ?? true,
      source: params.source || 'manual'
    };
  }

  createDeathEvent(params: any): any {
    return {
      id: crypto.randomUUID(), type: 'death', timestamp: Date.now(),
      zoneId: params.zoneId, zoneName: params.zoneName, continent: params.continent, subZone: params.subZone,
      victim: params.victim, opponent: params.opponent, isDishonorableKill: params.isDishonorableKill ?? false,
      source: params.source || 'manual'
    };
  }

  simulateEvents(zones: any[], count: number = 20): void {
    const classes = ['Warrior','Paladin','Hunter','Rogue','Priest','Shaman','Mage','Warlock','Druid','Death Knight','Monk','Demon Hunter'];
    const factions = ['alliance','horde'];
    const names = ['Arthas','Jaina','Thrall','Sylvanas','Bolvar','Tyrande','Malfurion','Velen','Magni','Moira','Genn','Lor\'themar','Baine','Gallywix','Ji'];
    const events: any[] = [];
    for (let i = 0; i < count; i++) {
      const zone = zones[Math.floor(Math.random() * zones.length)];
      const isKill = Math.random() > 0.5;
      const victimFaction = factions[Math.floor(Math.random() * 2)];
      const opponentFaction = victimFaction === 'alliance' ? 'horde' : 'alliance';
      const victimClass = classes[Math.floor(Math.random() * classes.length)];
      const opponentClass = classes[Math.floor(Math.random() * classes.length)];
      const victim = { name: names[Math.floor(Math.random() * names.length)], class: victimClass, level: Math.floor(Math.random()*60)+1, faction: victimFaction, realm: 'TestRealm', guild: Math.random()>0.5?'TestGuild':undefined };
      const opponent = { name: names[Math.floor(Math.random() * names.length)], class: opponentClass, level: Math.floor(Math.random()*60)+1, faction: opponentFaction, realm: 'TestRealm', guild: Math.random()>0.5?'EnemyGuild':undefined };
      events.push(isKill 
        ? { id: crypto.randomUUID(), type: 'kill', timestamp: Date.now() - Math.random()*86400000*30, zoneId: zone.id, zoneName: zone.name, continent: zone.continent, subZone: zone.subZone, victim, opponent, honorGained: Math.floor(Math.random()*100)+10, isHonorableKill: true, isDishonorableKill: false, isGroupKill: false, groupMembers: undefined, source: 'simulation', confidence: 100 }
        : { id: crypto.randomUUID(), type: 'death', timestamp: Date.now() - Math.random()*86400000*30, zoneId: zone.id, zoneName: zone.name, continent: zone.continent, subZone: zone.subZone, victim, opponent, isDishonorableKill: false, isHonorableKill: false, isGroupKill: false, groupMembers: undefined, honorGained: 0, source: 'simulation', confidence: 100 }
      );
    }
    events.sort((a,b)=>b.timestamp-a.timestamp);
    this.addEvents(events);
  }

  getFilters() { return this.filters(); }
  updateFilters(partial: any): void { this.filters.update(current => ({...current, ...partial})); }
  resetFilters(): void { 
    this.filters.set({
      eventTypes: ['kill','death'], zoneIds: [], classes: [], factions: [],
      levelRange: { min: 1, max: 60 },
      dateRange: { start: 0, end: Date.now() + 86400000 },
      searchQuery: '', showGroupEvents: true, showHonorableOnly: false
    });
  }

  filteredEvents = computed(() => {
    const filters = this.filters();
    let result = this.events();
    if (filters.eventTypes.length > 0) result = result.filter(e => filters.eventTypes.includes(e.type));
    if (filters.zoneIds.length > 0) result = result.filter(e => filters.zoneIds.includes(e.zoneId));
    if (filters.classes.length > 0) result = result.filter(e => filters.classes.includes(e.victim.class) || filters.classes.includes(e.opponent.class));
    if (filters.factions.length > 0) result = result.filter(e => filters.factions.includes(e.victim.faction) || filters.factions.includes(e.opponent.faction));
    result = result.filter(e =>
      (!e.victim.level || (e.victim.level >= filters.levelRange.min && e.victim.level <= filters.levelRange.max)) &&
      (!e.opponent.level || (e.opponent.level >= filters.levelRange.min && e.opponent.level <= filters.levelRange.max))
    );
    result = result.filter(e => e.timestamp >= filters.dateRange.start && e.timestamp <= filters.dateRange.end);
    if (filters.searchQuery) { const q = filters.searchQuery.toLowerCase(); result = result.filter(e => e.victim.name.toLowerCase().includes(q) || e.opponent.name.toLowerCase().includes(q) || e.zoneName.toLowerCase().includes(q) || e.victim.guild?.toLowerCase().includes(q) || e.opponent.guild?.toLowerCase().includes(q) ); }
    if (!filters.showGroupEvents) result = result.filter(e => !e.isGroupKill);
    if (filters.showHonorableOnly) result = result.filter(e => e.type === 'kill' ? e.isHonorableKill : !e.isDishonorableKill);
    result.sort((a,b) => { const dir = this._sortDirection() === 'asc' ? 1 : -1; const av = a[this._sortField()]; const bv = b[this._sortField()]; return dir * (av > bv ? 1 : av < bv ? -1 : 0); });
    return result;
  });

  stats = computed(() => {
    const events = this.events();
    const kills = events.filter(e => e.type === 'kill');
    const deaths = events.filter(e => e.type === 'death');
    return { 
      totalKills: kills.length, 
      totalDeaths: deaths.length, 
      kdRatio: deaths.length > 0 ? kills.length / deaths.length : kills.length,
      honorableKills: kills.filter(k => k.isHonorableKill).length,
      dishonorableKills: kills.filter(k => k.isDishonorableKill).length,
      totalHonorGained: kills.reduce((sum, k) => sum + (k.honorGained || 0), 0),
      favoriteZone: null,
      favoriteTargetClass: null,
      mostActiveLevel: null,
      killsByZone: {},
      deathsByZone: {},
      killsByClass: {},
      deathsByClass: {},
      killsByLevel: {},
      deathsByLevel: {},
      timeline: [],
    };
  });

  readonly isPanelOpen = this._isPanelOpen.asReadonly();
  readonly selectedEventIdSignal = computed(() => this.selectedEventId());
  readonly selectedEvent = computed(() => this.events().find(e => e.id === this.selectedEventId()) || null);

  togglePanel(): void { this._isPanelOpen.update(v => !v); }
  openPanel(): void { this._isPanelOpen.set(true); }
  closePanel(): void { this._isPanelOpen.set(false); }
  selectEvent(id: string): void { this.selectedEventId.set(id); }
  setSort(field: string): void { this._sortField.set(field); this._sortDirection.update(d => d === 'asc' ? 'desc' : 'asc'); }

  getClassColor(className:string): string { return CLASS_COLORS[className] || '#808080'; }
  getClassIcon(className:string): string { return CLASS_ICONS[className] || ''; }
  getAllClasses(): string[] { return ALL_CLASSES; }
  getAllFactions(){ return ['alliance','horde','contested']; }
  getAllEventTypes(){ return ['kill','death']; }

  async exportEvents(): Promise<string> { return await this.db.exportEvents(); }
  async importEvents(json: string): Promise<number> { return await this.db.importEvents(json); }
}
