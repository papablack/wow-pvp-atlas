import { Injectable } from '@angular/core';

const DB_NAME = 'AzerothWorldPvPAtlas';
const DB_VERSION = 2;
const STORE_NAME = 'pvp_events';
const SETTINGS_STORE_NAME = 'app_settings';

export interface PvPEventEntity {
  id: string;
  type: 'kill' | 'death';
  timestamp: number;
  zoneId: string;
  zoneName: string;
  continent: string;
  subZone?: string | null;
  victim: any;
  opponent: any;
  honorGained?: number;
  isHonorableKill?: boolean;
  isDishonorableKill?: boolean;
  isGroupKill?: boolean;
  groupMembers?: any;
  source: string;
  confidence?: number;
  deathCoordX?: number;
  deathCoordY?: number;
  deathRawX?: number;
  deathRawY?: number;
  positionMapId?: number;
  positionRawX?: number;
  positionRawY?: number;
  positionContinentKey?: 'kalimdor' | 'azeroth';
  positionContinentX?: number;
  positionContinentY?: number;
  createdAt?: number;
  updatedAt?: number;
}

@Injectable({ providedIn: 'root' })
export class IndexedDBService {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<void> | null = null;

  private normalizeEvent(event: any): PvPEventEntity {
    if (!event || typeof event !== 'object' || !event.id) {
      throw new Error('PvP events must include an id');
    }
    const timestamp = event.timestamp instanceof Date
      ? event.timestamp.getTime()
      : typeof event.timestamp === 'string' ? Date.parse(event.timestamp) : Number(event.timestamp);
    if (!Number.isFinite(timestamp)) throw new Error(`PvP event ${event.id} has an invalid timestamp`);
    return {
      ...event,
      timestamp,
      victim: event.victim ?? {
        name: event.victimName,
        class: event.victimClass,
        level: event.victimLevel,
        faction: event.victimFaction,
        realm: event.victimRealm,
        guild: event.victimGuild,
      },
      opponent: event.opponent ?? {
        name: event.opponentName,
        class: event.opponentClass,
        level: event.opponentLevel,
        faction: event.opponentFaction,
        realm: event.opponentRealm,
        guild: event.opponentGuild,
      },
    };
  }

  async initialize(): Promise<{ success: boolean }> {
    if (this.db) return { success: true };
    if (!this.initPromise) {
      this.initPromise = new Promise<void>((resolve, reject) => {
        if (typeof window === 'undefined' || !window.indexedDB) {
          reject(new Error('IndexedDB not available'));
          return;
        }

        const request = window.indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
        request.onblocked = () => reject(new Error('IndexedDB upgrade is blocked by another tab'));
        request.onsuccess = () => {
          this.db = request.result;
          this.db.onversionchange = () => {
            this.db?.close();
            this.db = null;
            this.initPromise = null;
          };
          resolve();
        };
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            store.createIndex('timestamp', 'timestamp', { unique: false });
            store.createIndex('zoneId', 'zoneId', { unique: false });
            store.createIndex('type', 'type', { unique: false });
            store.createIndex('victimName', 'victim.name', { unique: false });
            store.createIndex('opponentName', 'opponent.name', { unique: false });
          }
          if (!db.objectStoreNames.contains(SETTINGS_STORE_NAME)) {
            db.createObjectStore(SETTINGS_STORE_NAME, { keyPath: 'key' });
          }
        };
      }).catch(error => {
        this.initPromise = null;
        throw error;
      });
    }

    await this.initPromise;
    return { success: true };
  }

  private async ensureDb(): Promise<IDBDatabase> {
    if (!this.db) await this.initialize();
    if (!this.db) throw new Error('Database not initialized');
    return this.db;
  }

  private async transact<T>(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => T,
    storeName = STORE_NAME
  ): Promise<T> {
    const db = await this.ensureDb();
    return new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      let result: T;
      try {
        result = operation(transaction.objectStore(storeName));
      } catch (error) {
        transaction.abort();
        reject(error);
        return;
      }

      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed'));
      transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
    });
  }

  private async query<T>(
    requestFactory: (store: IDBObjectStore) => IDBRequest<T>,
    storeName = STORE_NAME
  ): Promise<T> {
    const db = await this.ensureDb();
    return new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readonly');
      const request = requestFactory(transaction.objectStore(storeName));
      let result: T;
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed'));
      transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
    });
  }

  async getSetting(key: string): Promise<string | undefined> {
    const setting = await this.query<{ key: string; value: string } | undefined>(
      store => store.get(key) as IDBRequest<{ key: string; value: string } | undefined>,
      SETTINGS_STORE_NAME
    );
    return setting?.value;
  }

  async setSetting(key: string, value: string): Promise<{ success: boolean }> {
    await this.transact('readwrite', store => {
      store.put({ key, value });
      return undefined;
    }, SETTINGS_STORE_NAME);
    return { success: true };
  }

  async addEvent(event: PvPEventEntity): Promise<{ success: boolean; id: string }> {
    const normalized = this.normalizeEvent(event);
    await this.transact('readwrite', store => {
      store.put(normalized);
      return undefined;
    });
    return { success: true, id: normalized.id };
  }

  async addEvents(events: PvPEventEntity[]): Promise<{ success: boolean; count: number }> {
    await this.transact('readwrite', store => {
      for (const event of events) store.put(this.normalizeEvent(event));
      return undefined;
    });
    return { success: true, count: events.length };
  }

  async getAllEvents(): Promise<PvPEventEntity[]> {
    const events = await this.query(store => store.getAll() as IDBRequest<PvPEventEntity[]>);
    return events.sort((a, b) => b.timestamp - a.timestamp);
  }

  async getFilteredEvents(filters: any): Promise<PvPEventEntity[]> {
    const events = await this.getAllEvents();
    const query = String(filters?.searchQuery ?? '').toLowerCase();
    return events.filter(event => {
      if (filters?.eventTypes?.length && !filters.eventTypes.includes(event.type)) return false;
      if (filters?.zoneIds?.length && !filters.zoneIds.includes(event.zoneId)) return false;
      if (filters?.classes?.length && !filters.classes.includes(event.victim?.class) && !filters.classes.includes(event.opponent?.class)) return false;
      if (filters?.factions?.length && !filters.factions.includes(event.victim?.faction) && !filters.factions.includes(event.opponent?.faction)) return false;
      if (filters?.levelRange && (
        event.victim?.level < filters.levelRange.min || event.victim?.level > filters.levelRange.max ||
        event.opponent?.level < filters.levelRange.min || event.opponent?.level > filters.levelRange.max
      )) return false;
      if (filters?.dateRange && (
        event.timestamp < filters.dateRange.start || event.timestamp > filters.dateRange.end
      )) return false;
      if (query && ![
        event.victim?.name, event.opponent?.name, event.zoneName,
        event.victim?.guild, event.opponent?.guild
      ].some(value => String(value ?? '').toLowerCase().includes(query))) return false;
      if (filters?.showGroupEvents === false && event.isGroupKill) return false;
      if (filters?.showHonorableOnly && (
        event.type === 'kill' ? !event.isHonorableKill : event.isDishonorableKill
      )) return false;
      return true;
    });
  }

  async getEventById(id: string): Promise<PvPEventEntity | null> {
    const event = await this.query(store => store.get(id) as IDBRequest<PvPEventEntity | undefined>);
    return event ?? null;
  }

  async removeEvent(id: string): Promise<{ success: boolean }> {
    await this.transact('readwrite', store => {
      store.delete(id);
      return undefined;
    });
    return { success: true };
  }

  async clearAllEvents(): Promise<{ success: boolean }> {
    await this.transact('readwrite', store => {
      store.clear();
      return undefined;
    });
    return { success: true };
  }

  async getStats(): Promise<any> {
    const events = await this.getAllEvents();
    const kills = events.filter(event => event.type === 'kill');
    const deaths = events.filter(event => event.type === 'death');
    const killsByZone: Record<string, number> = {};
    const deathsByZone: Record<string, number> = {};
    const zoneCounts: Record<string, number> = {};
    const classes = ['Warrior', 'Paladin', 'Hunter', 'Rogue', 'Priest', 'Shaman', 'Mage', 'Warlock', 'Druid', 'Death Knight', 'Monk', 'Demon Hunter', 'Unknown'];
    const killsByClass: Record<string, number> = Object.fromEntries(classes.map(name => [name, 0]));
    const deathsByClass: Record<string, number> = Object.fromEntries(classes.map(name => [name, 0]));

    for (const event of events) {
      const zoneCountsForType = event.type === 'kill' ? killsByZone : deathsByZone;
      zoneCountsForType[event.zoneId] = (zoneCountsForType[event.zoneId] ?? 0) + 1;
      zoneCounts[event.zoneId] = (zoneCounts[event.zoneId] ?? 0) + 1;
      const className = event.type === 'kill' ? event.opponent?.class : event.victim?.class;
      if (className) {
        const counts = event.type === 'kill' ? killsByClass : deathsByClass;
        counts[className] = (counts[className] ?? 0) + 1;
      }
    }

    const favoriteZoneEntry = Object.entries(zoneCounts).sort((a, b) => b[1] - a[1])[0];
    const favoriteClassEntry = Object.entries(killsByClass).sort((a, b) => b[1] - a[1])[0];
    const today = new Date();
    const timeline = Array.from({ length: 30 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (29 - index));
      const dateString = date.toISOString().split('T')[0];
      const dayEvents = events.filter(event => new Date(event.timestamp).toDateString() === date.toDateString());
      return {
        date: dateString,
        kills: dayEvents.filter(event => event.type === 'kill').length,
        deaths: dayEvents.filter(event => event.type === 'death').length,
      };
    });

    return {
      totalKills: kills.length,
      totalDeaths: deaths.length,
      kdRatio: deaths.length ? kills.length / deaths.length : kills.length,
      honorableKills: kills.filter(event => event.isHonorableKill).length,
      dishonorableKills: kills.filter(event => event.isDishonorableKill).length,
      totalHonorGained: kills.reduce((total, event) => total + (event.honorGained || 0), 0),
      favoriteZone: favoriteZoneEntry ? { zoneId: favoriteZoneEntry[0], count: favoriteZoneEntry[1] } : null,
      favoriteTargetClass: favoriteClassEntry?.[1] ? { class: favoriteClassEntry[0], count: favoriteClassEntry[1] } : null,
      mostActiveLevel: null,
      killsByZone,
      deathsByZone,
      killsByClass,
      deathsByClass,
      killsByLevel: {},
      deathsByLevel: {},
      timeline,
    };
  }

  async exportEvents(): Promise<string> {
    return JSON.stringify(await this.getAllEvents(), null, 2);
  }

  async importEvents(json: string): Promise<{ success: boolean; imported: number }> {
    const events: PvPEventEntity[] = JSON.parse(json);
    if (!Array.isArray(events)) throw new Error('Import data must be an array of PvP events');
    const existing = new Set((await this.getAllEvents()).map(event => event.id));
    const imports = events.filter(event => {
      if (!event?.id || existing.has(event.id)) return false;
      existing.add(event.id);
      return true;
    }).map(event => this.normalizeEvent(event));
    await this.addEvents(imports);
    return { success: true, imported: imports.length };
  }

  async destroy(): Promise<void> {
    this.db?.close();
    this.db = null;
    this.initPromise = null;
  }
}
