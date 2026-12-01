import { Injectable, signal, computed, effect, inject } from '@angular/core';
import { ElectronService } from './electron.service';
import { PvPEventService } from './pvp-event.service';
import { DatabaseService } from '../database/database.service';
import {
  LiveTrackingConfig,
  DEFAULT_LIVE_TRACKING_CONFIG,
  LiveTrackingStatus,
  LivePosition,
  LiveTrackingMethod,
  WowGameType
} from '../config/live-tracking.config';

@Injectable({ providedIn: 'root' })
export class LiveTrackingService {
  private electron = inject(ElectronService);
  private pvpEvents = inject(PvPEventService);
  private database = inject(DatabaseService);
  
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
  
  private wowWindowId: string | null = null;
  private lastPixelCounters: { kills: number; deaths: number } | null = null;
  private lastPositionLogAt = 0;
  private gameDirectoryLoaded: Promise<void> = Promise.resolve();
  private gameDirectoryUpdated = false;
  private gameTypeUpdated = false;
  private gameDirectorySaveQueue: Promise<void> = Promise.resolve();
  private directorySaveTimer: ReturnType<typeof setTimeout> | null = null;
  private shouldRetryTrackingOnDirectoryChange = false;
  private directoryRetryTimer: ReturnType<typeof setTimeout> | null = null;
  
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
    this.gameDirectoryLoaded = this.loadGameDirectory();
  }

  private loadConfig(): void {
    try {
      const saved = this.electron.store.get('liveTrackingConfig');
      if (saved) {
        this.config.set({
          ...DEFAULT_LIVE_TRACKING_CONFIG,
          ...saved,
          wowGameType: saved.wowGameType === 'forever' ? 'forever' : 'retail',
          pixelBridge: {
            ...DEFAULT_LIVE_TRACKING_CONFIG.pixelBridge,
            ...saved.pixelBridge,
            captureRegion: {
              ...DEFAULT_LIVE_TRACKING_CONFIG.pixelBridge.captureRegion,
              ...saved.pixelBridge?.captureRegion,
              width: 24,
              height: 4
            },
            pixelLayout: DEFAULT_LIVE_TRACKING_CONFIG.pixelBridge.pixelLayout
          }
        });
      }
    } catch (e) { console.warn('Failed to load live tracking config:', e); }
  }

  private saveConfig(config: typeof DEFAULT_LIVE_TRACKING_CONFIG): void {
    try { this.electron.store.set('liveTrackingConfig', config); } 
    catch (e) { console.warn('Failed to save live tracking config:', e); }
  }

  private async loadGameDirectory(): Promise<void> {
    try {
      const [savedDirectory, savedGameType] = await Promise.all([
        this.database.getSetting('wowGameDirectory'),
        this.database.getSetting('wowGameType')
      ]);
      if (!this.gameDirectoryUpdated && savedDirectory !== undefined) {
        this.config.update(current => ({ ...current, wowGameDirectory: savedDirectory }));
      } else if (!this.gameDirectoryUpdated && this.config().wowGameDirectory) {
        await this.database.setSetting('wowGameDirectory', this.config().wowGameDirectory);
        console.log('[Live Tracking] Migrated WoW game directory to database settings.');
      }

      if (!this.gameTypeUpdated && savedGameType !== undefined) {
        this.config.update(current => ({
          ...current,
          wowGameType: savedGameType === 'forever' ? 'forever' : 'retail'
        }));
      } else if (!this.gameTypeUpdated) {
        await this.database.setSetting('wowGameType', this.config().wowGameType);
      }
    } catch (error) {
      console.error('[Live Tracking] Failed to load WoW game settings from database:', error);
    }
  }

  async getWowGameSettings(): Promise<{ directory: string; gameType: WowGameType }> {
    await this.gameDirectoryLoaded;
    return {
      directory: this.config().wowGameDirectory,
      gameType: this.config().wowGameType
    };
  }

  private setupElectronListeners(): void {
    const ipcRenderer = this.electron.ipcRenderer;
    if (!ipcRenderer) return;

    ipcRenderer.on('live-tracking:position', (position: LivePosition) => {
      this.updatePosition(position);
    });
    ipcRenderer.on('live-tracking:status', (status: Partial<LiveTrackingStatus>) => {
      this.status.update(current => ({ ...current, ...status }));
    });
    ipcRenderer.on('live-tracking:error', (error: string) => {
      this.status.update(current => ({ ...current, error, isActive: false }));
    });
  }

  updateConfig(partial: Partial<typeof DEFAULT_LIVE_TRACKING_CONFIG>): void {
    this.config.update(current => ({ ...current, ...partial }));
    if (partial.wowGameDirectory !== undefined || partial.wowGameType !== undefined) {
      if (partial.wowGameDirectory !== undefined) this.gameDirectoryUpdated = true;
      if (partial.wowGameType !== undefined) this.gameTypeUpdated = true;
      if (this.directorySaveTimer) clearTimeout(this.directorySaveTimer);
      this.directorySaveTimer = setTimeout(() => {
        this.directorySaveTimer = null;
        const { wowGameDirectory, wowGameType } = this.config();
        this.gameDirectorySaveQueue = this.gameDirectorySaveQueue
          .catch(() => undefined)
          .then(async () => {
            await this.database.setSetting('wowGameDirectory', wowGameDirectory);
            await this.database.setSetting('wowGameType', wowGameType);
          })
          .catch(error => console.error('[Live Tracking] Failed to save WoW game settings:', error));
      }, 750);
      this.scheduleDirectoryRetry();
    }
  }

  getConfig() { return this.config(); }

  async start(connectionTest?: { pixel: boolean; chatlog: boolean }, preferPixel = false): Promise<void> {
    if (this.status().isActive) return;
    this.shouldRetryTrackingOnDirectoryChange = true;
    console.log('[Live Tracking] Starting...');
    this.lastPixelCounters = null;
    this.status.update(s => ({ ...s, isActive: true, error: null }));
    
    try {
      const config = this.config();
      const method = config.preferredMethod;
      const availability = connectionTest ?? await this.testConnection();
      console.log('[Live Tracking] Connection check:', availability);
      
      if ((preferPixel || method === 'auto' || method === 'pixel') && availability.pixel) {
        const pixelResult = await this.startPixelBridge();
        if (pixelResult) {
          this.status.update(s => ({ ...s, currentMethod: 'pixel', pixelBridgeConnected: true }));
          console.log('[Live Tracking] Pixel bridge connected.');
          return;
        }
      } else if (method === 'auto' || method === 'pixel') {
        console.warn('[Live Tracking] Pixel addon marker was not detected; skipping Pixel Bridge.');
      }
      
      if ((method === 'auto' || method === 'chatlog' || config.fallbackToChatLog) && availability.chatlog) {
        const chatLogResult = await this.startChatLogBridge();
        if (chatLogResult) {
          this.status.update(s => ({ ...s, currentMethod: 'chatlog', chatLogConnected: true }));
          console.log('[Live Tracking] Chat log bridge connected.');
          return;
        }
      }
      throw new Error(this.status().error || 'No working Pixel Bridge or Chat Log connection was detected.');
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Unknown error';
      this.status.update(s => ({ ...s, isActive: false, error: errMsg }));
      throw error;
    }
  }

  async startWhenPixelDetected(): Promise<void> {
    if (!this.electron.isElectron() || this.status().isActive) return;

    const availability = await this.testConnection();
    if (!availability.pixel) return;

    await this.start(availability, true);
  }

  async stop(): Promise<void> {
    this.shouldRetryTrackingOnDirectoryChange = false;
    if (this.directoryRetryTimer) {
      clearTimeout(this.directoryRetryTimer);
      this.directoryRetryTimer = null;
    }
    if (!this.status().isActive) return;
    await this.stopPixelBridge();
    await this.stopChatLogBridge();
    this.status.update(s => ({ 
      ...s, isActive: false, currentMethod: 'none',
      pixelBridgeConnected: false, chatLogConnected: false
    }));
    this.lastPixelCounters = null;
    console.log('[Live Tracking] Stopped.');
  }

  private async startPixelBridge(): Promise<boolean> {
    if (!this.electron.isElectron()) return false;
    try {
      console.log('[Pixel Monitor] Searching for the WoW window...');
      const windowId = await this.findWowWindow();
      if (!windowId) throw new Error('WoW window not found');
      this.wowWindowId = windowId;
      
      const config = this.config().pixelBridge;
      await this.electron.ipcRenderer.invoke('live-tracking:pixel:start', {
        windowId, captureRegion: config.captureRegion,
        pixelLayout: config.pixelLayout, intervalMs: config.captureIntervalMs,
        colorTolerance: config.colorTolerance, confidenceThreshold: config.confidenceThreshold
      });
      console.log(`[Live Tracking] Pixel capture requested for WoW window ${windowId}.`);
      return true;
    } catch (error) {
      console.error('Failed to start pixel bridge:', error);
      return false;
    }
  }

  private async stopPixelBridge(): Promise<void> {
    if (this.wowWindowId && this.electron.isElectron()) {
      try {
        await this.electron.ipcRenderer.invoke('live-tracking:pixel:stop', { windowId: this.wowWindowId });
      } catch (e) { console.warn('Error stopping pixel bridge:', e); }
    }
    this.wowWindowId = null;
  }

  private async startChatLogBridge(): Promise<boolean> {
    if (!this.electron.isElectron()) return false;
    try {
      await this.gameDirectoryLoaded;
      const wowGameDirectory = await this.findWowInstallPath();
      if (!wowGameDirectory) {
        const message = 'WoW game directory not found. Chat Log tracking is disabled until a valid directory is set.';
        this.status.update(current => ({ ...current, chatLogConnected: false, error: message }));
        console.warn(`[Live Tracking] ${message}`);
        return false;
      }

      if (wowGameDirectory !== this.config().wowGameDirectory) {
        this.updateConfig({ wowGameDirectory });
      }

      const config = this.config().chatLogBridge;
      await this.electron.ipcRenderer.invoke('live-tracking:chatlog:start', {
        logPath: config.logPath,
        logPrefix: config.logPrefix,
        parseRegex: config.parseRegex,
        pollIntervalMs: config.pollIntervalMs,
        maxLinesPerPoll: config.maxLinesPerPoll,
        encoding: config.encoding,
        wowGameDirectory,
        wowGameType: this.config().wowGameType
      });
      return true;
    } catch (error) {
      console.error('Failed to start chat log bridge:', error);
      const message = error instanceof Error ? error.message : String(error);
      this.status.update(current => ({ ...current, chatLogConnected: false, error: message }));
      return false;
    }
  }

  private async stopChatLogBridge(): Promise<void> {
    if (this.electron.isElectron()) {
      try { await this.electron.ipcRenderer.invoke('live-tracking:chatlog:stop'); }
      catch (e) { console.warn('Error stopping chat log bridge:', e); }
    }
  }

  private scheduleDirectoryRetry(): void {
    if (!this.shouldRetryTrackingOnDirectoryChange) return;
    const status = this.status();
    if (status.isActive && status.currentMethod !== 'chatlog') return;

    if (this.directoryRetryTimer) clearTimeout(this.directoryRetryTimer);
    this.directoryRetryTimer = setTimeout(() => {
      this.directoryRetryTimer = null;
      void this.retryTrackingAfterDirectoryChange();
    }, 750);
  }

  private async retryTrackingAfterDirectoryChange(): Promise<void> {
    if (!this.shouldRetryTrackingOnDirectoryChange) return;
    const status = this.status();
    if (status.isActive) {
      if (status.currentMethod !== 'chatlog') return;
      await this.stopChatLogBridge();
      this.status.update(current => ({
        ...current,
        isActive: false,
        currentMethod: 'none',
        chatLogConnected: false,
        error: null
      }));
    }

    try {
      await this.start();
    } catch (error) {
      console.warn('[Live Tracking] Retry after game directory change failed:', error);
    }
  }

  private async findWowWindow(): Promise<string | null> {
    if (!this.electron.isElectron()) return null;
    try {
      const config = this.config().windowDetection;
      return await this.electron.ipcRenderer.invoke('live-tracking:find-window', config);
    } catch (e) { console.error('Error finding WoW window:', e); return null; }
  }

  private async findWowInstallPath(): Promise<string | null> {
    if (!this.electron.isElectron()) return null;
    const wowGameDirectory = this.config().wowGameDirectory;
    try { return await this.electron.ipcRenderer.invoke('live-tracking:find-wow-path', wowGameDirectory || undefined); }
    catch (e) { console.error('Error finding WoW path:', e); return null; }
  }

  private updatePosition(position: LivePosition): void {
    this.status.update(s => ({ ...s, lastUpdate: Date.now(), lastPosition: position, error: null }));
    const now = Date.now();
    if (position.source !== 'pixel' && now - this.lastPositionLogAt >= 5000) {
      this.lastPositionLogAt = now;
      console.log('[Live Tracking] Position update:', {
        mapId: position.mapId,
        x: position.rawX,
        y: position.rawY,
        source: position.source
      });
    }

    if (position.source !== 'pixel' ||
        position.pixelKillCount === undefined ||
        position.pixelDeathCount === undefined) {
      return;
    }

    const currentCounters = {
      kills: position.pixelKillCount,
      deaths: position.pixelDeathCount
    };
    if (!this.lastPixelCounters) {
      this.lastPixelCounters = currentCounters;
      console.log('[Live Tracking] Pixel event counters initialized:', currentCounters);
      return;
    }

    const killDelta = this.getPixelCounterDelta(this.lastPixelCounters.kills, currentCounters.kills);
    const deathDelta = this.getPixelCounterDelta(this.lastPixelCounters.deaths, currentCounters.deaths);
    this.lastPixelCounters = currentCounters;
    for (let i = 0; i < (killDelta ?? 0); i++) {
      console.log('[Live Tracking] PvP kill detected by addon.');
      this.pvpEvents.addPixelCombatEvent('kill', position);
    }
    for (let i = 0; i < (deathDelta ?? 0); i++) {
      console.log('[Live Tracking] PvP death detected by addon.');
      this.pvpEvents.addPixelCombatEvent('death', position);
    }
  }

  private getPixelCounterDelta(previous: number, current: number): number | null {
    if (current >= previous) return current - previous;
    if (previous >= 65000 && current <= 100) return 65536 - previous + current;
    console.warn('[Live Tracking] Pixel event counter reset; using the new value as baseline.');
    return null;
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
    if (this.electron.isElectron()) {
      await this.gameDirectoryLoaded;
      try {
        const { captureRegion, colorTolerance } = this.config().pixelBridge;
        results.pixel = await this.electron.ipcRenderer.invoke('live-tracking:pixel:test', {
          captureRegion,
          colorTolerance
        });
      } catch (error) {
        console.error('[Live Tracking] Pixel connection test failed:', error);
      }
      try {
        const config = this.config();
        results.chatlog = await this.electron.ipcRenderer.invoke('live-tracking:chatlog:test', {
          wowGameDirectory: config.wowGameDirectory,
          wowGameType: config.wowGameType,
          logPath: config.chatLogBridge.logPath
        });
      } catch (error) {
        console.error('[Live Tracking] Chat Log connection test failed:', error);
      }
    }
    return results;
  }
}
