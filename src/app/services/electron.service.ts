// Re-export all Electron API types from the centralized types directory
export * from '../../types/electron-api.types';

import { Injectable, signal, computed } from '@angular/core';
import type { ElectronApi } from '../../types/electron-api.types';

@Injectable({ providedIn: 'root' })
export class ElectronService {
  private _electronApi = signal<ElectronApi | null>(null);
  
  readonly isElectron = computed(() => !!this._electronApi());
  readonly api = computed(() => this._electronApi());
  
  constructor() {
    this.initializeElectron();
  }
  
  private initializeElectron(): void {
    if (typeof window !== 'undefined' && window.electronAPI) {
      this._electronApi.set(window.electronAPI);
    }
  }
  
  get ipcRenderer() {
    return this._electronApi()?.ipcRenderer;
  }
  
  get store() {
    return this._electronApi()?.store;
  }
  
  get platform() {
    return this._electronApi()?.platform ?? navigator.platform;
  }
  
  get versions() {
    return this._electronApi()?.versions ?? {};
  }
  
  async openExternal(url: string): Promise<void> {
    if (this.isElectron()) {
      return this.api()!.openExternal(url);
    }
    window.open(url, '_blank');
  }
  
  getAppPath(): string {
    return this._electronApi()?.getAppPath() ?? '';
  }
  
  getUserDataPath(): string {
    return this._electronApi()?.getUserDataPath() ?? '';
  }

  getExeDirPath(): string {
    return this._electronApi()?.getExeDirPath() ?? '';
  }
  
  getTempPath(): string {
    return this._electronApi()?.getTempPath() ?? '';
  }
  
  showItemInFolder(path: string): void {
    if (this.isElectron()) {
      this.api()!.showItemInFolder(path);
    }
  }

  async selectWowDirectory(): Promise<string | null> {
    if (!this.isElectron()) return null;
    return this.api()!.selectWowDirectory();
  }
  
  async openPath(path: string): Promise<void> {
    if (this.isElectron()) {
      return this.api()!.openPath(path);
    }
  }
}
