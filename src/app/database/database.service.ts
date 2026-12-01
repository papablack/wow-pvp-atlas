import { Injectable, inject } from '@angular/core';
import type { ElectronDatabaseApi } from '../../types/electron-api.types';
import { ElectronService } from '../services/electron.service';
import { IndexedDBService } from './indexed-db.service';

type DatabaseBackend = ElectronDatabaseApi | IndexedDBService;

@Injectable({ providedIn: 'root' })
export class DatabaseService {
  private readonly electronService = inject(ElectronService);
  private readonly indexedDB = inject(IndexedDBService);
  private backend: DatabaseBackend | null = null;
  private initPromise: Promise<void> | null = null;

  initialize(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.initializeBackend().catch(error => {
        this.initPromise = null;
        throw error;
      });
    }
    return this.initPromise;
  }

  private async initializeBackend(): Promise<void> {
    if (this.electronService.isElectron()) {
      const database = this.electronService.api()?.database;
      if (!database) throw new Error('Electron database API is not available in the preload bridge');
      const result = await database.initialize();
      if (!result.success) throw new Error('Failed to initialize SQLite database');
      this.backend = database;
      return;
    }

    await this.indexedDB.initialize();
    this.backend = this.indexedDB;
  }

  private async getBackend(): Promise<DatabaseBackend> {
    await this.initialize();
    if (!this.backend) throw new Error('Database backend was not initialized');
    return this.backend;
  }

  async getSetting(key: string): Promise<string | undefined> {
    return (await this.getBackend()).getSetting(key);
  }

  async setSetting(key: string, value: string): Promise<void> {
    const result = await (await this.getBackend()).setSetting(key, value);
    if (!result?.success) throw new Error(`Failed to save setting "${key}"`);
  }

  async addEvent(event: any): Promise<void> {
    const result = await (await this.getBackend()).addEvent(event);
    if (!result?.success) throw new Error('Failed to add event');
  }

  async addEvents(events: any[]): Promise<void> {
    const result = await (await this.getBackend()).addEvents(events);
    if (!result?.success) throw new Error('Failed to add events');
  }

  async getAllEvents(): Promise<any[]> {
    return (await this.getBackend()).getAllEvents();
  }

  async getFilteredEvents(filters: any): Promise<any[]> {
    return (await this.getBackend()).getFilteredEvents(filters);
  }

  async getEventById(id: string): Promise<any | null> {
    return (await this.getBackend()).getEventById(id);
  }

  async removeEvent(id: string): Promise<void> {
    const result = await (await this.getBackend()).removeEvent(id);
    if (!result?.success) throw new Error('Failed to remove event');
  }

  async clearAllEvents(): Promise<void> {
    const result = await (await this.getBackend()).clearAllEvents();
    if (!result?.success) throw new Error('Failed to clear events');
  }

  async getStats(): Promise<any> {
    return (await this.getBackend()).getStats();
  }

  async exportEvents(): Promise<string> {
    return (await this.getBackend()).exportEvents();
  }

  async importEvents(json: string): Promise<number> {
    const result = await (await this.getBackend()).importEvents(json);
    if (!result?.success) {
      const error = 'error' in result ? result.error : undefined;
      throw new Error(typeof error === 'string' ? error : 'Failed to import events');
    }
    return result.imported;
  }

  async destroy(): Promise<void> {
    if (this.backend === this.indexedDB) await this.indexedDB.destroy();
    this.backend = null;
    this.initPromise = null;
  }
}
