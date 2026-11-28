import { Injectable, inject } from '@angular/core';
import { ElectronService } from '../services/electron.service';

@Injectable({ providedIn: 'root' })
export class DatabaseService {
  private readonly electronService = inject(ElectronService);

  async initialize(): Promise<void> {
    const result = await this.electronService.api()?.database?.initialize?.();
    if (!result?.success) throw new Error('Failed to initialize database');
  }

  async addEvent(event: any): Promise<void> {
    const result = await this.electronService.api()?.database?.addEvent?.(event);
    if (!result?.success) throw new Error('Failed to add event');
  }

  async addEvents(events: any[]): Promise<void> {
    const result = await this.electronService.api()?.database?.addEvents?.(events);
    if (!result?.success) throw new Error('Failed to add events');
  }

  async getAllEvents(): Promise<any[]> {
    return await this.electronService.api()?.database?.getAllEvents?.() || [];
  }

  async getFilteredEvents(filters: any): Promise<any[]> {
    return await this.electronService.api()?.database?.getFilteredEvents?.(filters) || [];
  }

  async getEventById(id: string): Promise<any | null> {
    return await this.electronService.api()?.database?.getEventById?.(id) || null;
  }

  async removeEvent(id: string): Promise<void> {
    const result = await this.electronService.api()?.database?.removeEvent?.(id);
    if (!result?.success) throw new Error('Failed to remove event');
  }

  async clearAllEvents(): Promise<void> {
    const result = await this.electronService.api()?.database?.clearAllEvents?.();
    if (!result?.success) throw new Error('Failed to clear events');
  }

  async getStats(): Promise<any> {
    return await this.electronService.api()?.database?.getStats?.() || {
      totalKills: 0, totalDeaths: 0, kdRatio: 0, honorableKills: 0,
      dishonorableKills: 0, totalHonorGained: 0, favoriteZone: null,
      favoriteTargetClass: null, mostActiveLevel: null,
      killsByZone: {}, deathsByZone: {}, killsByClass: {},
      deathsByClass: {}, killsByLevel: {}, deathsByLevel: {}, timeline: [],
    };
  }

  async exportEvents(): Promise<string> {
    return await this.electronService.api()?.database?.exportEvents?.() || '[]';
  }

  async importEvents(json: string): Promise<number> {
    const result = await this.electronService.api()?.database?.importEvents?.(json);
    return result?.imported || 0;
  }

  async destroy(): Promise<void> { /* No-op, managed in main process */ }
}