import { Injectable, signal, computed, effect, inject } from '@angular/core';
import { ElectronService } from './electron.service';
import { PvPEventService } from './pvp-event.service';
import { DatabaseService } from '../database/database.service';
import { INITIAL_ZONES } from '../data/zones.data';
import { CHUNKS_PER_TILE, ZONE_OUTLINES } from '../data/zone-outlines';
import type { AzerothZone } from '../models/zone.model';
import type { PlayerClass } from '../models/pvp-event.model';
import { CONTINENT_TILE_RANGES } from '../../types/coord.types';
import {
  LiveTrackingConfig,
  DEFAULT_LIVE_TRACKING_CONFIG,
  LiveTrackingStatus,
  LivePosition,
  LiveCombatEvent,
  LiveTrackingMethod,
  WowGameType
} from '../config/live-tracking.config';
import { addonVersion, addonName } from '../config/app.config';

const WOW_ZONE_MAP_IDS: Readonly<Record<number, string>> = {
  1411: 'durotar',
  1412: 'mulgore',
  1413: 'barrens',
  1416: 'alterac',
  1417: 'arathi',
  1418: 'badlands',
  1419: 'blastedlands',
  1420: 'tirisfal',
  1421: 'silverpine',
  1422: 'westernplaguelands',
  1423: 'easternplaguelands',
  1424: 'hillsbrad',
  1425: 'hinterlands',
  1426: 'dunmorogh',
  1427: 'searinggorge',
  1428: 'burningsteppes',
  1429: 'elwynn',
  1430: 'deadwindpass',
  1431: 'duskwood',
  1432: 'lochmodan',
  1433: 'redridge',
  1434: 'stranglethorn',
  1435: 'swampofsorrows',
  1436: 'westfall',
  1437: 'wetlands',
  1438: 'teldrassil',
  1439: 'darkshore',
  1440: 'ashenvale',
  1441: 'thousandneedles',
  1442: 'stonetalon',
  1443: 'desolace',
  1444: 'feralas',
  1445: 'dustwallow',
  1446: 'tanaris',
  1447: 'azshara',
  1448: 'felwood',
  1449: 'ungoro',
  1450: 'moonglade',
  1451: 'silithus',
  1452: 'winterspring',
  2482: 'hyjal',
  2548: 'riverglades'
};
const ZONES_BY_ID = new Map(INITIAL_ZONES.map(zone => [zone.id, zone] as const));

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
    combatLogConnected: false,
    lastUpdate: 0,
    lastPosition: null,
    error: null
  });
  
  private wowWindowId: string | null = null;
  private combatLogEventIds = new Map<string, string>();
  private lastPixelKillCount: number | null = null;
  private lastPixelDeadState: boolean | null = null;
  private lastPixelCombatLogStatus: 'unknown' | 'disabled' | 'enabled' | null = null;
  private lastPixelZoneKey: string | null = null;
  private pendingPixelDeathPosition: LivePosition | null = null;
  private pendingPixelKillEvents: Array<{ id: string; timestamp: number; position: LivePosition }> = [];
  private recentCombatLogDeathEvents: Array<{ id: string; timestamp: number }> = [];
  private recentCombatLogKillEvents: Array<{ id: string; timestamp: number }> = [];
  private gameDirectoryLoaded: Promise<void> = Promise.resolve();
  private gameDirectoryUpdated = false;
  private gameTypeUpdated = false;
  private gameDirectorySaveQueue: Promise<void> = Promise.resolve();
  private directorySaveTimer: ReturnType<typeof setTimeout> | null = null;
  private shouldRetryTrackingOnDirectoryChange = false;
  private directoryRetryTimer: ReturnType<typeof setTimeout> | null = null;
  private pixelDetectionRetryTimer: ReturnType<typeof setTimeout> | null = null;
  private pixelDetectionCheckInProgress = false;
  private pixelBridgeWatchdogTimer: ReturnType<typeof setInterval> | null = null;
  private readonly PIXEL_BRIDGE_TIMEOUT_MS = 30_000;
  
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
              width: 568,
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

    // Ensure the WoW addon is installed and up to date
    if (this.electron.isElectron() && this.config().wowGameDirectory) {
      void this.ensureAddonInstalled();
    }
  }

  public async ensureAddonInstalled(): Promise<void> {
    try {
      const result = await this.electron.ipcRenderer.invoke('addon:ensure-installed', {
        wowGameDirectory: this.config().wowGameDirectory,
        wowGameType: this.config().wowGameType,
      });
      if (result.success) {
        if (result.action !== 'none') {
          console.log(`[Addon] ${result.action} v${result.version} (${addonName})`);
        }
      } else {
        console.warn(`[Addon] Failed to ensure addon installed: ${result.error}`);
      }
    } catch (error) {
      console.warn('[Addon] Error ensuring addon installed:', error);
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
    ipcRenderer.on('live-tracking:combat-event', (event: LiveCombatEvent) => {
      if (event.metadataRefinement) {
        const eventKey = [
          event.type,
          event.timestamp,
          event.killerName,
          event.victimName
        ].join(':');
        const opponentClassId = event.type === 'death' ? event.killerClassId : event.victimClassId;
        const opponentLevel = event.type === 'death' ? event.killerLevel : event.victimLevel;
        const opponentFaction = event.type === 'death' ? event.killerFaction : event.victimFaction;
        this.pvpEvents.updateCombatEventParticipantMetadata(
          this.getCombatLogEventId(eventKey),
          event.type,
          {
            class: this.getClassName(opponentClassId),
            level: opponentLevel ?? 0,
            faction: opponentFaction ?? 'contested'
          }
        );
        return;
      }
      console.log(`[Live Tracking] ${event.type} event received:`, event);
      this.recordCombatLogEvent(event);
    });
    ipcRenderer.on('live-tracking:status', (status: Partial<LiveTrackingStatus>) => {
      this.status.update(current => ({ ...current, ...status }));
    });
    ipcRenderer.on('live-tracking:error', (error: string) => {
      this.stopPixelBridgeWatchdog();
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

  async start(connectionTest?: { pixel: boolean; chatlog: boolean; combatlog: boolean }, preferPixel = false): Promise<void> {
    if (this.status().isActive) return;
    this.clearPixelDetectionRetry();
    this.shouldRetryTrackingOnDirectoryChange = true;
    console.log('[Live Tracking] Starting...');
    this.combatLogEventIds.clear();
    this.lastPixelKillCount = null;
    this.lastPixelDeadState = null;
    this.pendingPixelDeathPosition = null;
    this.lastPixelCombatLogStatus = null;
    this.lastPixelZoneKey = null;
    this.pendingPixelKillEvents = [];
    this.recentCombatLogDeathEvents = [];
    this.recentCombatLogKillEvents = [];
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
          this.startPixelBridgeWatchdog();
          console.log('[Live Tracking] Pixel bridge connected.');
          if (availability.combatlog) {
            const connected = await this.startCombatLogBridge();
            this.status.update(s => ({ ...s, combatLogConnected: connected }));
          }
          if (availability.chatlog && await this.startChatLogBridge()) {
            this.status.update(s => ({ ...s, chatLogConnected: true }));
          }
          return;
        }
      } else if (method === 'auto' || method === 'pixel') {
        console.warn('[Live Tracking] Pixel addon marker was not detected; skipping Pixel Bridge.');
      }
      
      if ((method === 'auto' || method === 'chatlog' || config.fallbackToChatLog) && availability.chatlog) {
        const chatLogResult = await this.startChatLogBridge();
        if (chatLogResult) {
          this.status.update(s => ({ ...s, currentMethod: 'chatlog', chatLogConnected: true }));
          if (availability.combatlog) {
            const connected = await this.startCombatLogBridge();
            this.status.update(s => ({ ...s, combatLogConnected: connected }));
          }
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

    await this.checkPixelDetectionAndRetry();
  }

  private async checkPixelDetectionAndRetry(): Promise<void> {
    if (this.pixelDetectionCheckInProgress || this.status().isActive) return;
    this.pixelDetectionCheckInProgress = true;
    try {
      const availability = await this.testConnection();
      if (!availability.pixel) {
        console.log('[Live Tracking] Pixel marker not detected; retrying in 15 seconds.');
        return;
      }

      await this.start(availability, true);
    } catch (error) {
      console.warn('[Live Tracking] Automatic Pixel startup failed; retrying in 15 seconds:', error);
    } finally {
      this.pixelDetectionCheckInProgress = false;
      if (!this.status().isActive) this.schedulePixelDetectionRetry();
    }
  }

  private schedulePixelDetectionRetry(): void {
    if (this.pixelDetectionRetryTimer || this.status().isActive) return;
    this.pixelDetectionRetryTimer = setTimeout(() => {
      this.pixelDetectionRetryTimer = null;
      void this.checkPixelDetectionAndRetry();
    }, 15_000);
  }

  private clearPixelDetectionRetry(): void {
    if (!this.pixelDetectionRetryTimer) return;
    clearTimeout(this.pixelDetectionRetryTimer);
    this.pixelDetectionRetryTimer = null;
  }

  async stop(): Promise<void> {
    this.shouldRetryTrackingOnDirectoryChange = false;
    this.clearPixelDetectionRetry();
    if (this.directoryRetryTimer) {
      clearTimeout(this.directoryRetryTimer);
      this.directoryRetryTimer = null;
    }
    if (!this.status().isActive) return;
    await this.stopPixelBridge();
    await this.stopChatLogBridge();
    await this.stopCombatLogBridge();
    this.status.update(s => ({ 
      ...s, isActive: false, currentMethod: 'none',
      pixelBridgeConnected: false,
      chatLogConnected: false,
      combatLogConnected: false
    }));
    this.combatLogEventIds.clear();
    this.lastPixelKillCount = null;
    this.lastPixelDeadState = null;
    this.pendingPixelDeathPosition = null;
    this.lastPixelZoneKey = null;
    this.pendingPixelKillEvents = [];
    this.recentCombatLogDeathEvents = [];
    this.recentCombatLogKillEvents = [];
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
    this.stopPixelBridgeWatchdog();
  }

  private startPixelBridgeWatchdog(): void {
    this.stopPixelBridgeWatchdog();
    this.pixelBridgeWatchdogTimer = setInterval(() => {
      const status = this.status();
      if (!status.isActive || status.currentMethod !== 'pixel') return;
      const lastUpdate = status.lastUpdate || 0;
      if (Date.now() - lastUpdate > this.PIXEL_BRIDGE_TIMEOUT_MS) {
        console.warn('[Pixel Bridge] No position updates received for over 30 seconds; marking bridge offline.');
        this.status.update(s => ({ ...s, pixelBridgeConnected: false }));
      }
    }, this.PIXEL_BRIDGE_TIMEOUT_MS);
  }

  private stopPixelBridgeWatchdog(): void {
    if (this.pixelBridgeWatchdogTimer) {
      clearInterval(this.pixelBridgeWatchdogTimer);
      this.pixelBridgeWatchdogTimer = null;
    }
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

  private async startCombatLogBridge(): Promise<boolean> {
    if (!this.electron.isElectron()) return false;
    try {
      await this.gameDirectoryLoaded;
      const { directory, gameType } = await this.getWowGameSettings();
      await this.electron.ipcRenderer.invoke('live-tracking:combatlog:start', {
        wowGameDirectory: directory,
        wowGameType: gameType
      });
      return true;
    } catch (error) {
      console.error('[Live Tracking] Failed to start WoW combat log reader:', error);
      return false;
    }
  }

  private async stopCombatLogBridge(): Promise<void> {
    if (this.electron.isElectron()) {
      try { await this.electron.ipcRenderer.invoke('live-tracking:combatlog:stop'); }
      catch (error) { console.warn('[Live Tracking] Error stopping combat log reader:', error); }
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
    const zone = this.findZoneAtPosition(position);
    const trackedPosition = zone
      ? { ...position, zone: zone.name, zoneId: zone.id, continent: zone.continent }
      : position;
    this.status.update(s => ({ ...s, lastUpdate: Date.now(), lastPosition: trackedPosition, error: null, pixelBridgeConnected: true }));
    this.detectPixelKill(trackedPosition);
    if (trackedPosition.source !== 'pixel') return;

    if (trackedPosition.combatLogStatus &&
        trackedPosition.combatLogStatus !== this.lastPixelCombatLogStatus) {
      this.lastPixelCombatLogStatus = trackedPosition.combatLogStatus;
      if (trackedPosition.combatLogStatus === 'disabled') {
        console.warn('[Pixel Bridge] WoW combat-log file logging is disabled. Use /combatlog in-game to enable it.');
      } else if (trackedPosition.combatLogStatus === 'enabled') {
        console.log('[Pixel Bridge] WoW combat-log file logging is enabled.');
      } else {
        console.warn('[Pixel Bridge] Could not read WoW combat-log status.');
      }
    }

    if (trackedPosition.isDead !== undefined &&
        trackedPosition.isDead !== this.lastPixelDeadState) {
      if (trackedPosition.isDead) {
        const matchedCombatLogEvent = this.takeMatchingEvent(
          this.recentCombatLogDeathEvents,
          trackedPosition.timestamp
        );
        if (matchedCombatLogEvent) {
          this.pendingPixelDeathPosition = null;
          this.pvpEvents.updateCombatEventPosition(matchedCombatLogEvent.id, trackedPosition);
          console.log('[Pixel Bridge] Applied the captured death position to its combat-log event.', {
            eventId: matchedCombatLogEvent.id,
            mapId: trackedPosition.mapId,
            rawX: trackedPosition.rawX,
            rawY: trackedPosition.rawY
          });
        } else {
          this.pendingPixelDeathPosition = { ...trackedPosition };
        }
        console.log('[Pixel Bridge] Player death snapshot:', {
          player: {
            level: trackedPosition.level,
            classId: trackedPosition.playerClassId,
            faction: trackedPosition.faction,
            combatLogStatus: trackedPosition.combatLogStatus
          },
          lastHostilePlayerTarget: {
            isPlayer: trackedPosition.targetIsPlayer,
            classId: trackedPosition.targetClassId,
            level: trackedPosition.targetLevel,
            faction: trackedPosition.targetFaction,
            guidHash: trackedPosition.targetGuidHash
          },
          hostileTargetHistory: trackedPosition.hostileTargets
        });
      }
      this.lastPixelDeadState = trackedPosition.isDead;
    }

    const zoneKey = trackedPosition.zoneId ?? `map:${trackedPosition.mapId}`;
    if (zoneKey !== this.lastPixelZoneKey) {
      console.log(this.lastPixelZoneKey === null
        ? '[Pixel Bridge] Current zone detected:'
        : '[Pixel Bridge] Zone changed:', {
        zone: trackedPosition.zone || `Map ${trackedPosition.mapId}`,
        zoneId: trackedPosition.zoneId,
        mapId: trackedPosition.mapId
      });
      this.lastPixelZoneKey = zoneKey;
    }
  }

  private detectPixelKill(position: LivePosition): void {
    const currentCount = position.pixelKillCount;
    if (position.source !== 'pixel' || currentCount === undefined) return;
    if (this.lastPixelKillCount === null) {
      this.lastPixelKillCount = currentCount;
      return;
    }

    const previousCount = this.lastPixelKillCount;
    this.lastPixelKillCount = currentCount;
    const delta = currentCount >= previousCount
      ? currentCount - previousCount
      : previousCount >= 65000 && currentCount <= 100
        ? 65536 - previousCount + currentCount
        : 0;
    if (!delta) return;
    if (position.isPvpInstance) {
      console.log('[Live Tracking] Ignoring Pixel kill signal in a PvP instance.');
      return;
    }

    for (let i = 0; i < delta; i++) {
      const matchedCombatLogEvent = this.takeMatchingEvent(this.recentCombatLogKillEvents, position.timestamp);
      if (matchedCombatLogEvent) {
        this.pvpEvents.updateCombatEventPosition(matchedCombatLogEvent.id, position);
        console.log('[Pixel Bridge] Applied the captured kill position to its combat-log event.', {
          eventId: matchedCombatLogEvent.id,
          mapId: position.mapId,
          rawX: position.rawX,
          rawY: position.rawY
        });
        continue;
      }
      const id = crypto.randomUUID();
      this.pendingPixelKillEvents.push({ id, timestamp: position.timestamp, position: { ...position } });
      if (this.pendingPixelKillEvents.length > 100) {
        this.pendingPixelKillEvents.shift();
        console.warn('[Pixel Bridge] Dropped an unpaired kill position snapshot after reaching the queue limit.');
      }
      this.pvpEvents.addCombatLogEvent('kill', position, id, {
        killerName: position.playerName || 'You',
        victimName: 'Unknown',
        killerClass: this.getClassName(position.playerClassId ?? 0),
        source: 'pixel'
      });
      console.log('[Pixel Bridge] Kill detected by pixel counter; awaiting combat-log details.', {
        hostileTargetsRecorded: position.hostileTargets?.length ?? 0
      });
    }
  }

  private takeMatchingEvent<T extends { id: string; timestamp: number }>(
    events: T[],
    timestamp: number
  ): T | undefined {
    for (let i = events.length - 1; i >= 0; i--) {
      if (Math.abs(events[i].timestamp - timestamp) > 15 * 60_000) events.splice(i, 1);
    }

    let matchIndex = -1;
    let closestDifference = Number.POSITIVE_INFINITY;
    for (let i = 0; i < events.length; i++) {
      const difference = Math.abs(events[i].timestamp - timestamp);
      if (difference < closestDifference) {
        closestDifference = difference;
        matchIndex = i;
      }
    }
    if (matchIndex < 0) return undefined;
    return events.splice(closestDifference <= 10_000 ? matchIndex : 0, 1)[0];
  }

  private findZoneAtPosition(position: LivePosition): AzerothZone | undefined {
    const zoneId = WOW_ZONE_MAP_IDS[position.mapId];
    if (zoneId) return ZONES_BY_ID.get(zoneId);

    const continent = position.continentKey;
    const continentX = position.continentX;
    const continentY = position.continentY;
    if (!continent || continentX === undefined || continentY === undefined ||
        !Number.isFinite(continentX) || !Number.isFinite(continentY) ||
        continentX < 0 || continentX > 1 || continentY < 0 || continentY > 1) {
      return undefined;
    }

    const range = CONTINENT_TILE_RANGES[continent];
    const tileX = range.minX + continentX * (range.maxX - range.minX + 1);
    const tileY = range.minY + continentY * (range.maxY - range.minY + 1);
    const candidates = INITIAL_ZONES.filter(zone => {
      const zoneContinent = zone.continent === 'Kalimdor' ? 'kalimdor' : 'azeroth';
      const bounds = zone.tileBounds;
      return zoneContinent === continent && bounds !== undefined &&
        tileX >= bounds.topLeft.x && tileX < bounds.bottomRight.x + 1 &&
        tileY >= bounds.topLeft.y && tileY < bounds.bottomRight.y + 1;
    });

    const chunkX = tileX * CHUNKS_PER_TILE;
    const chunkY = tileY * CHUNKS_PER_TILE;
    const exactZone = candidates.find(zone =>
      this.isInsideZoneOutline(zone.id, chunkX, chunkY)
    );
    if (exactZone) return exactZone;

    const hasOutlines = candidates.some(zone => ZONE_OUTLINES[zone.id] !== undefined);
    if (hasOutlines || candidates.length === 0) return undefined;

    let smallestZone: AzerothZone | undefined;
    let smallestArea = Number.POSITIVE_INFINITY;
    for (const zone of candidates) {
      const bounds = zone.tileBounds;
      if (!bounds) continue;
      const area = (bounds.bottomRight.x - bounds.topLeft.x + 1) *
        (bounds.bottomRight.y - bounds.topLeft.y + 1);
      if (area < smallestArea) {
        smallestZone = zone;
        smallestArea = area;
      }
    }
    return smallestZone;
  }

  private isInsideZoneOutline(zoneId: string, x: number, y: number): boolean {
    const outline = ZONE_OUTLINES[zoneId];
    if (!outline) return false;

    let inside = false;
    for (const ring of outline.rings) {
      let ringInside = false;
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const xi = ring[i];
        const yi = ring[i + 1];
        const xj = ring[j];
        const yj = ring[j + 1];
        if ((yi > y) !== (yj > y) &&
            x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
          ringInside = !ringInside;
        }
      }
      if (ringInside) inside = !inside;
    }
    return inside;
  }

  private recordCombatLogEvent(event: LiveCombatEvent): void {
    if (!this.status().isActive) return;
    const matchedPixelKill = event.type === 'kill'
      ? this.takeMatchingEvent(this.pendingPixelKillEvents, event.timestamp)
      : undefined;
    const eventPositionSnapshot = event.type === 'death'
      ? this.pendingPixelDeathPosition
      : matchedPixelKill?.position;
    const previous = eventPositionSnapshot ?? this.status().lastPosition;
    if (previous?.isPvpInstance) return;
    const rawX = previous?.rawX ?? 0;
    const rawY = previous?.rawY ?? 0;
    const position: LivePosition = {
      mapId: previous?.mapId ?? 0,
      x: Math.round(rawX * 65535),
      y: Math.round(rawY * 65535),
      rawX,
      rawY,
      zone: previous?.zone ?? '',
      zoneId: previous?.zoneId,
      continent: previous?.continent,
      continentKey: previous?.continentKey,
      continentX: previous?.continentX,
      continentY: previous?.continentY,
      subZone: previous?.subZone ?? '',
      playerName: event.type === 'death' ? event.victimName : event.killerName,
      realm: previous?.realm ?? '',
      faction: event.type === 'death'
        ? event.victimFaction ?? previous?.faction ?? 'contested'
        : event.killerFaction ?? previous?.faction ?? 'contested',
      level: event.type === 'death'
        ? event.victimLevel ?? previous?.level ?? 0
        : event.killerLevel ?? previous?.level ?? 0,
      class: event.type === 'death'
        ? this.getClassName(event.victimClassId)
        : this.getClassName(event.killerClassId),
      timestamp: event.timestamp,
      source: previous?.source ?? 'pixel',
      confidence: 1
    };
    if (event.type === 'death' && eventPositionSnapshot) {
      this.pendingPixelDeathPosition = null;
    }
    const eventKey = [
      event.type,
      event.timestamp,
      event.killerName,
      event.victimName
    ].join(':');
    const eventId = matchedPixelKill?.id ?? this.getCombatLogEventId(eventKey);
    if (event.type === 'death' && !eventPositionSnapshot) {
      this.recentCombatLogDeathEvents.push({ id: eventId, timestamp: event.timestamp });
      if (this.recentCombatLogDeathEvents.length > 100) {
        this.recentCombatLogDeathEvents.shift();
        console.warn('[Combat Log] Dropped an unpaired death event after reaching the queue limit.');
      }
    }
    if (event.type === 'kill' && !matchedPixelKill) {
      this.recentCombatLogKillEvents.push({ id: eventId, timestamp: event.timestamp });
      if (this.recentCombatLogKillEvents.length > 100) {
        this.recentCombatLogKillEvents.shift();
        console.warn('[Combat Log] Dropped an unpaired kill event after reaching the queue limit.');
      }
    }
    this.pvpEvents.addCombatLogEvent(
      event.type,
      position,
      eventId,
      {
        killerName: event.killerName,
        victimName: event.victimName,
        killerClass: this.getClassName(event.killerClassId),
        victimClass: this.getClassName(event.victimClassId),
        killerLevel: event.killerLevel,
        victimLevel: event.victimLevel,
        killerFaction: event.killerFaction,
        victimFaction: event.victimFaction
      }
    );
  }

  private getCombatLogEventId(key: string): string {
    const existing = this.combatLogEventIds.get(key);
    if (existing) return existing;

    const id = crypto.randomUUID();
    this.combatLogEventIds.set(key, id);
    if (this.combatLogEventIds.size > 2000) {
      const oldest = this.combatLogEventIds.keys().next().value;
      if (oldest) this.combatLogEventIds.delete(oldest);
    }
    return id;
  }

  private getClassName(classId: number): PlayerClass {
    const classNames: Record<number, PlayerClass> = {
      1: 'Warrior',
      2: 'Paladin',
      3: 'Hunter',
      4: 'Rogue',
      5: 'Priest',
      6: 'Shaman',
      7: 'Mage',
      8: 'Warlock',
      9: 'Druid',
      10: 'Death Knight',
      11: 'Monk',
      12: 'Demon Hunter',
      13: 'Unknown',
      0: 'Unknown'
    };
    return classNames[classId] ?? 'Unknown';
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

  async testConnection(): Promise<{ pixel: boolean; chatlog: boolean; combatlog: boolean }> {
    const results = { pixel: false, chatlog: false, combatlog: false };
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
      try {
        const { directory, gameType } = await this.getWowGameSettings();
        results.combatlog = await this.electron.ipcRenderer.invoke('live-tracking:combatlog:test', {
          wowGameDirectory: directory,
          wowGameType: gameType
        });
      } catch (error) {
        console.error('[Live Tracking] Combat Log connection test failed:', error);
      }
    }
    return results;
  }
}
