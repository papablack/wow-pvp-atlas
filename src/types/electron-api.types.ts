/**
 * Electron API type definitions
 * Types for Electron main/renderer process communication
 */

export interface ElectronStore {
  get(key: string): any;
  set(key: string, value: any): void;
  delete(key: string): void;
  clear(): void;
  has(key: string): boolean;
}

export interface ElectronIpcRenderer {
  on(channel: string, listener: (...args: any[]) => void): void;
  once(channel: string, listener: (...args: any[]) => void): void;
  removeListener(channel: string, listener: (...args: any[]) => void): void;
  removeAllListeners(channel: string): void;
  invoke(channel: string, ...args: any[]): Promise<any>;
  send(channel: string, ...args: any[]): void;
  sendSync(channel: string, ...args: any[]): any;
}

export interface ElectronDatabaseApi {
  initialize(): Promise<{ success: boolean }>;
  getSetting(key: string): Promise<string | undefined>;
  setSetting(key: string, value: string): Promise<{ success: boolean }>;
  addEvent(event: any): Promise<{ success: boolean; id: string }>;
  addEvents(events: any[]): Promise<{ success: boolean; count: number }>;
  getAllEvents(): Promise<any[]>;
  getFilteredEvents(filters: any): Promise<any[]>;
  getEventById(id: string): Promise<any | null>;
  removeEvent(id: string): Promise<{ success: boolean }>;
  clearAllEvents(): Promise<{ success: boolean }>;
  getStats(): Promise<any>;
  exportEvents(): Promise<string>;
  importEvents(json: string): Promise<{ success: boolean; imported: number; error?: string }>;
}

export interface ElectronApi {
  isElectron: boolean;
  ipcRenderer: ElectronIpcRenderer;
  store: ElectronStore;
  database: ElectronDatabaseApi;
  platform: string;
  versions: Record<string, string>;
  getAppPath(): string;
  getUserDataPath(): string;
  getExeDirPath(): string;
  getTempPath(): string;
  openExternal(url: string): Promise<void>;
  showItemInFolder(path: string): void;
  openPath(path: string): Promise<void>;
  selectWowDirectory(): Promise<string | null>;
}

declare global {
  interface Window {
    electronAPI?: ElectronApi;
  }
}