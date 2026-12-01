import { Injectable, signal, computed, effect, inject } from '@angular/core';
import { ElectronService } from './electron.service';
import {
  LiveTrackingConfig,
  DEFAULT_LIVE_TRACKING_CONFIG,
  LiveTrackingStatus,
  LivePosition,
  LiveTrackingMethod
} from '../config/live-tracking.config';

@Injectable({ providedIn: 'root' })
export class LiveTrackingService {
  private electron = inject(ElectronService);
  
  private config = signal<typeof DEFAULT_LIVE_TRACKING_CONFIG>(DEFAULT_LIVE_TRACKING_CONFIG);
  
  private status = signal<LiveTrackingStatus>({
    isActive: false,
    currentMethod: 'none',
    pixelBridgeConnected: false,
    chatLogConnected: false,
    lastUpdate: 0,
    lastPosition: null,
    error: null
  });
  
  private wowWindowId: number | null = null;
  
  readonly isActive = computed(() => this.status().isActive);
  readonly currentMethod = computed(() => this.status().currentMethod);
  readonly lastPosition = computed(() => this.status().lastPosition);
  readonly statusText = computed(() => {
    const s = this.status();
    if (!s.isActive) return 'Inactive';
    if (s.error) return `Error: ${s.error}`;
    return `Tracking via ${s.currentMethod} (${s.currentMethod === 'pixel' ? 'Pixel Bridge' : 'Chat Log'})`;
  });
  readonly isStale = computed(() => {
    const pos = this.status().lastPosition;
    if (!pos) return true;
    return Date.now() - pos.timestamp > this.config().maxPositionAgeMs;
  });

  // Public accessors for template usage
  readonly electronService = computed(() => this.electron);
  readonly statusSignal = computed(() => this.status());
  readonly configSignal = computed(() => this.config());

  constructor() {
    this.loadConfig();
    effect(() => { this.saveConfig(this.config()); });
    this.setupElectronListeners();
  }

  private loadConfig(): void {
    try {
      const saved = this.electron.store.get('liveTrackingConfig');
      if (saved) this.config.set({ ...DEFAULT_LIVE_TRACKING_CONFIG, ...saved });
    } catch (e) { console.warn('Failed to load live tracking config:', e); }
  }

  private saveConfig(config: typeof DEFAULT_LIVE_TRACKING_CONFIG): void {
    try { this.electron.store.set('liveTrackingConfig', config); } 
    catch (e) { console.warn('Failed to save live tracking config:', e); }
  }

  private setupElectronListeners(): void {
    this.electron.ipcRenderer.on('live-tracking:position', (_event, position: LivePosition) => {
      this.updatePosition(position);
    });
    this.electron.ipcRenderer.on('live-tracking:status', (_event, status: Partial<LiveTrackingStatus>) => {
      this.status.update(current => ({ ...current, ...status }));
    });
    this.electron.ipcRenderer.on('live-tracking:error', (_event, error: string) => {
      this.status.update(current => ({ ...current, error, isActive: false }));
    });
  }

  updateConfig(partial: Partial<typeof DEFAULT_LIVE_TRACKING_CONFIG>): void {
    this.config.update(current => ({ ...current, ...partial }));
  }

  getConfig() { return this.config(); }

  async start(): Promise<void> {
    if (this.status().isActive) return;
    this.status.update(s => ({ ...s, isActive: true, error: null }));
    
    try {
      const config = this.config();
      const method = config.preferredMethod;
      
      if (method === 'auto' || method === 'pixel') {
        const pixelResult = await this.startPixelBridge();
        if (pixelResult) {
          this.status.update(s => ({ ...s, currentMethod: 'pixel', pixelBridgeConnected: true }));
          return;
        }
      }
      
      if (method === 'auto' || method === 'chatlog' || config.fallbackToChatLog) {
        const chatLogResult = await this.startChatLogBridge();
        if (chatLogResult) {
          this.status.update(s => ({ ...s, currentMethod: 'chatlog', chatLogConnected: true }));
          return;
        }
      }
      throw new Error('No tracking method available');
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Unknown error';
      this.status.update(s => ({ ...s, isActive: false, error: errMsg }));
      throw error;
    }
  }

  async stop(): Promise<void> {
    if (!this.status().isActive) return;
    await this.stopPixelBridge();
    await this.stopChatLogBridge();
    this.status.update(s => ({ 
      ...s, isActive: false, currentMethod: 'none',
      pixelBridgeConnected: false, chatLogConnected: false
    }));
  }

  private async startPixelBridge(): Promise<boolean> {
    if (!this.electron.isElectron) return false;
    try {
      const windowId = await this.findWowWindow();
      if (!windowId) throw new Error('WoW window not found');
      this.wowWindowId = windowId;
      
      const config = this.config().pixelBridge;
      await this.electron.ipcRenderer.invoke('live-tracking:pixel:start', {
        windowId, captureRegion: config.captureRegion,
        pixelLayout: config.pixelLayout, intervalMs: config.captureIntervalMs,
        colorTolerance: config.colorTolerance, confidenceThreshold: config.confidenceThreshold
      });
      return true;
    } catch (error) {
      console.error('Failed to start pixel bridge:', error);
      return false;
    }
  }

  private async stopPixelBridge(): Promise<void> {
    if (this.wowWindowId && this.electron.isElectron) {
      try {
        await this.electron.ipcRenderer.invoke('live-tracking:pixel:stop', { windowId: this.wowWindowId });
      } catch (e) { console.warn('Error stopping pixel bridge:', e); }
    }
    this.wowWindowId = null;
  }

  private async startChatLogBridge(): Promise<boolean> {
    if (!this.electron.isElectron) return false;
    try {
      const config = this.config().chatLogBridge;
      const wowGameDirectory = this.config().wowGameDirectory;
      // Pass the wowGameDirectory to the backend so it can resolve the log path
      await this.electron.ipcRenderer.invoke('live-tracking:chatlog:start', {
        logPath: config.logPath,
        logPrefix: config.logPrefix,
        parseRegex: config.parseRegex,
        pollIntervalMs: config.pollIntervalMs,
        maxLinesPerPoll: config.maxLinesPerPoll,
        encoding: config.encoding,
        wowGameDirectory: wowGameDirectory || undefined
      });
      return true;
    } catch (error) {
      console.error('Failed to start chat log bridge:', error);
      return false;
    }
  }

  private async stopChatLogBridge(): Promise<void> {
    if (this.electron.isElectron) {
      try { await this.electron.ipcRenderer.invoke('live-tracking:chatlog:stop'); }
      catch (e) { console.warn('Error stopping chat log bridge:', e); }
    }
  }

  private async findWowWindow(): Promise<number | null> {
    if (!this.electron.isElectron) return null;
    try {
      const config = this.config().windowDetection;
      return await this.electron.ipcRenderer.invoke('live-tracking:find-window', config);
    } catch (e) { console.error('Error finding WoW window:', e); return null; }
  }

  private async findWowInstallPath(): Promise<string | null> {
    if (!this.electron.isElectron) return null;
    const wowGameDirectory = this.config().wowGameDirectory;
    try { return await this.electron.ipcRenderer.invoke('live-tracking:find-wow-path', wowGameDirectory || undefined); }
    catch (e) { console.error('Error finding WoW path:', e); return null; }
  }

  private updatePosition(position: LivePosition): void {
    this.status.update(s => ({ ...s, lastUpdate: Date.now(), lastPosition: position, error: null }));
  }

  getStatus() { return this.status(); }

  async requestUpdate(): Promise<void> {
    const method = this.status().currentMethod;
    if (method === 'pixel') {
      await this.electron.ipcRenderer.invoke('live-tracking:pixel:capture', { windowId: this.wowWindowId });
    } else if (method === 'chatlog') {
      await this.electron.ipcRenderer.invoke('live-tracking:chatlog:poll');
    }
  }

  async testConnection(): Promise<{ pixel: boolean; chatlog: boolean }> {
    const results = { pixel: false, chatlog: false };
    if (this.electron.isElectron) {
      try { results.pixel = await this.electron.ipcRenderer.invoke('live-tracking:pixel:test'); } catch {}
      try { results.chatlog = await this.electron.ipcRenderer.invoke('live-tracking:chatlog:test'); } catch {}
    }
    return results;
  }
}
