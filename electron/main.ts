import 'reflect-metadata';
import { join } from 'node:path';
import { app, BrowserWindow, ipcMain, shell, desktopCapturer, DesktopCapturerSource } from 'electron';
import { DataSource, Repository, EntitySchema } from 'typeorm';

// Define entity schema without decorators (works with esbuild)
const PvPEventEntitySchema = new EntitySchema({
  name: 'PvPEventEntity',
  tableName: 'pvp_events',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    type: { type: 'enum', enum: ['kill', 'death'] },
    timestamp: { type: 'datetime', createDate: true },
    zoneId: { type: 'varchar', length: 100 },
    zoneName: { type: 'varchar', length: 200 },
    continent: { type: 'varchar', length: 50 },
    subZone: { type: 'varchar', length: 200, nullable: true },
    victimName: { type: 'varchar', length: 100 },
    victimClass: { type: 'varchar', length: 50 },
    victimLevel: { type: 'int' },
    victimFaction: { type: 'varchar', length: 20 },
    victimRealm: { type: 'varchar', length: 100, nullable: true },
    victimGuild: { type: 'varchar', length: 200, nullable: true },
    opponentName: { type: 'varchar', length: 100 },
    opponentClass: { type: 'varchar', length: 50 },
    opponentLevel: { type: 'int' },
    opponentFaction: { type: 'varchar', length: 20 },
    opponentRealm: { type: 'varchar', length: 100, nullable: true },
    opponentGuild: { type: 'varchar', length: 200, nullable: true },
    deathCoordX: { type: 'float', nullable: true },
    deathCoordY: { type: 'float', nullable: true },
    deathRawX: { type: 'float', nullable: true },
    deathRawY: { type: 'float', nullable: true },
    honorGained: { type: 'int', nullable: true },
    isHonorableKill: { type: 'boolean', default: true },
    isDishonorableKill: { type: 'boolean', default: false },
    isGroupKill: { type: 'boolean', default: false },
    groupMembers: { type: 'simple-json', nullable: true },
    source: { type: 'varchar', length: 50, default: 'manual' },
    confidence: { type: 'int', default: 0 },
    createdAt: { type: 'datetime', createDate: true },
    updatedAt: { type: 'datetime', updateDate: true },
  },
  indices: [
    { name: 'IDX_ZONE_ID', columns: ['zoneId'] },
    { name: 'IDX_TYPE', columns: ['type'] },
    { name: 'IDX_TIMESTAMP', columns: ['timestamp'] },
    { name: 'IDX_VICTIM_NAME', columns: ['victimName'] },
    { name: 'IDX_OPPONENT_NAME', columns: ['opponentName'] },
  ],
});

type PvPEventEntity = {
  id: string;
  type: 'kill' | 'death';
  timestamp: Date;
  zoneId: string;
  zoneName: string;
  continent: string;
  subZone: string | null;
  victimName: string;
  victimClass: string;
  victimLevel: number;
  victimFaction: string;
  victimRealm: string | null;
  victimGuild: string | null;
  opponentName: string;
  opponentClass: string;
  opponentLevel: number;
  opponentFaction: string;
  opponentRealm: string | null;
  opponentGuild: string | null;
  deathCoordX: number | null;
  deathCoordY: number | null;
  deathRawX: number | null;
  deathRawY: number | null;
  honorGained: number | null;
  isHonorableKill: boolean;
  isDishonorableKill: boolean;
  isGroupKill: boolean;
  groupMembers: any;
  source: string;
  confidence: number;
  createdAt: Date;
  updatedAt: Date;
};

const PvPEventType = { KILL: 'kill', DEATH: 'death' } as const;

declare const __dirname: string;

let mainWindow: BrowserWindow | null = null;
let pixelCaptureInterval: NodeJS.Timeout | null = null;
let chatLogPollInterval: NodeJS.Timeout | null = null;
let wowWindow: Electron.BaseWindow | null = null;
let chatLogFilePath = '';
let chatLogLastPosition = 0;

// Database in main process
let dataSource: DataSource | null = null;
let eventRepository: Repository<PvPEventEntity> | null = null;

function toPvPEventEntity(event: any): any {
  const victim = event.victim ?? {};
  const opponent = event.opponent ?? {};
  return {
    ...event,
    timestamp: event.timestamp instanceof Date ? event.timestamp : new Date(event.timestamp ?? Date.now()),
    victimName: event.victimName ?? victim.name,
    victimClass: event.victimClass ?? victim.class,
    victimLevel: event.victimLevel ?? victim.level,
    victimFaction: event.victimFaction ?? victim.faction,
    victimRealm: event.victimRealm ?? victim.realm,
    victimGuild: event.victimGuild ?? victim.guild,
    opponentName: event.opponentName ?? opponent.name,
    opponentClass: event.opponentClass ?? opponent.class,
    opponentLevel: event.opponentLevel ?? opponent.level,
    opponentFaction: event.opponentFaction ?? opponent.faction,
    opponentRealm: event.opponentRealm ?? opponent.realm,
    opponentGuild: event.opponentGuild ?? opponent.guild,
  };
}

async function initializeDatabase(): Promise<void> {
  if (dataSource?.isInitialized) return;
  
  const exePath = app.getPath('exe');
  const exeDirPath = require('path').dirname(exePath);
  const dbPath = join(exeDirPath, 'pvp-events.db');
  
  dataSource = new DataSource({
    type: 'better-sqlite3',
    database: dbPath,
    entities: [PvPEventEntitySchema],
    synchronize: true,
    logging: false,
  });
  
  await dataSource.initialize();
  eventRepository = dataSource.getRepository(PvPEventEntitySchema);
  console.log('Database initialized at:', dbPath);
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 768,
    icon: join(__dirname, '../src/icons/atlas-icon.ico'),
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
    titleBarStyle: 'default',
    show: false,
  });

  if (process.env['NODE_ENV'] === 'development') {
    mainWindow.loadURL('http://localhost:4200');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/black-world-pvp-atlas/browser/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// Store implementation
const Store = {
  get(key: string) {
    try {
      const value = localStorage.getItem('store:' + key);
      return value ? JSON.parse(value) : undefined;
    } catch { return undefined; }
  },
  set(key: string, value: any) {
    try { localStorage.setItem('store:' + key, JSON.stringify(value)); } catch {}
  },
  delete(key: string) {
    try { localStorage.removeItem('store:' + key); } catch {}
  },
  clear() {
    try {
      Object.keys(localStorage).filter(k => k.startsWith('store:')).forEach(k => localStorage.removeItem(k));
    } catch {}
  },
  has(key: string) {
    try { return localStorage.getItem('store:' + key) !== null; } catch { return false; }
  }
};

// Live Tracking State
// Store handlers
ipcMain.handle('store:get', (_event, key: string) => Store.get(key));
ipcMain.handle('store:set', (_event, key: string, value: any) => Store.set(key, value));
ipcMain.handle('store:delete', (_event, key: string) => Store.delete(key));
ipcMain.handle('store:clear', () => Store.clear());
ipcMain.handle('store:has', (_event, key: string) => Store.has(key));

// Database handlers (main process only)
ipcMain.handle('db:initialize', async () => {
  await initializeDatabase();
  return { success: true };
});

ipcMain.handle('db:addEvent', async (_event, event: any) => {
  await initializeDatabase();
  const entity = eventRepository!.create(toPvPEventEntity(event));
  await eventRepository!.save(entity);
  return { success: true, id: entity.id };
});

ipcMain.handle('db:addEvents', async (_event, events: any[]) => {
  await initializeDatabase();
  const entities = events.map(e => eventRepository!.create(toPvPEventEntity(e)));
  await eventRepository!.save(entities);
  return { success: true, count: entities.length };
});

ipcMain.handle('db:getAllEvents', async () => {
  await initializeDatabase();
  const entities = await eventRepository!.find({ order: { timestamp: 'DESC' } });
  return entities.map(e => ({
    id: e.id,
    type: e.type,
    timestamp: e.timestamp.getTime(),
    zoneId: e.zoneId,
    zoneName: e.zoneName,
    continent: e.continent,
    subZone: e.subZone,
    victim: { name: e.victimName, class: e.victimClass, level: e.victimLevel, faction: e.victimFaction, realm: e.victimRealm, guild: e.victimGuild },
    opponent: { name: e.opponentName, class: e.opponentClass, level: e.opponentLevel, faction: e.opponentFaction, realm: e.opponentRealm, guild: e.opponentGuild },
    deathCoordX: e.deathCoordX,
    deathCoordY: e.deathCoordY,
    deathRawX: e.deathRawX,
    deathRawY: e.deathRawY,
    honorGained: e.honorGained,
    isHonorableKill: e.isHonorableKill,
    isDishonorableKill: e.isDishonorableKill,
    isGroupKill: e.isGroupKill,
    groupMembers: e.groupMembers,
    source: e.source,
    confidence: e.confidence,
  }));
});

ipcMain.handle('db:getFilteredEvents', async (_event, filters: any) => {
  await initializeDatabase();
  const query = eventRepository!.createQueryBuilder('event');
  if (filters.eventTypes?.length) query.andWhere('event.type IN (:...types)', { types: filters.eventTypes });
  if (filters.zoneIds?.length) query.andWhere('event.zoneId IN (:...zoneIds)', { zoneIds: filters.zoneIds });
  if (filters.classes?.length) query.andWhere('(event.victimClass IN (:...classes) OR event.opponentClass IN (:...classes))', { classes: filters.classes });
  if (filters.factions?.length) query.andWhere('(event.victimFaction IN (:...factions) OR event.opponentFaction IN (:...factions))', { factions: filters.factions });
  if (filters.levelRange) query.andWhere('event.victimLevel BETWEEN :min AND :max AND event.opponentLevel BETWEEN :min AND :max', { min: filters.levelRange.min, max: filters.levelRange.max });
  if (filters.dateRange) query.andWhere('event.timestamp BETWEEN :start AND :end', { start: new Date(filters.dateRange.start), end: new Date(filters.dateRange.end) });
  if (filters.searchQuery) { const q = `%${filters.searchQuery.toLowerCase()}%`; query.andWhere(`(LOWER(event.victimName) LIKE :q OR LOWER(event.opponentName) LIKE :q OR LOWER(event.zoneName) LIKE :q OR LOWER(event.victimGuild) LIKE :q OR LOWER(event.opponentGuild) LIKE :q)`, { q }); }
  if (!filters.showGroupEvents) query.andWhere('event.isGroupKill = false');
  if (filters.showHonorableOnly) query.andWhere('(event.type = :kill AND event.isHonorableKill = true) OR (event.type = :death AND event.isDishonorableKill = false)', { kill: 'kill', death: 'death' });
  query.orderBy('event.timestamp', 'DESC');
  const entities = await query.getMany();
  return entities.map(e => ({ id: e.id, type: e.type, timestamp: e.timestamp.getTime(), zoneId: e.zoneId, zoneName: e.zoneName, continent: e.continent, subZone: e.subZone, victim: { name: e.victimName, class: e.victimClass, level: e.victimLevel, faction: e.victimFaction, realm: e.victimRealm, guild: e.victimGuild }, opponent: { name: e.opponentName, class: e.opponentClass, level: e.opponentLevel, faction: e.opponentFaction, realm: e.opponentRealm, guild: e.opponentGuild }, deathCoordX: e.deathCoordX, deathCoordY: e.deathCoordY, deathRawX: e.deathRawX, deathRawY: e.deathRawY, honorGained: e.honorGained, isHonorableKill: e.isHonorableKill, isDishonorableKill: e.isDishonorableKill, isGroupKill: e.isGroupKill, groupMembers: e.groupMembers, source: e.source, confidence: e.confidence }));
});

ipcMain.handle('db:getEventById', async (_event, id: string) => {
  await initializeDatabase();
  const entity = await eventRepository!.findOne({ where: { id } });
  if (!entity) return null;
  return { id: entity.id, type: entity.type, timestamp: entity.timestamp.getTime(), zoneId: entity.zoneId, zoneName: entity.zoneName, continent: entity.continent, subZone: entity.subZone, victim: { name: entity.victimName, class: entity.victimClass, level: entity.victimLevel, faction: entity.victimFaction, realm: entity.victimRealm, guild: entity.victimGuild }, opponent: { name: entity.opponentName, class: entity.opponentClass, level: entity.opponentLevel, faction: entity.opponentFaction, realm: entity.opponentRealm, guild: entity.opponentGuild }, deathCoordX: entity.deathCoordX, deathCoordY: entity.deathCoordY, deathRawX: entity.deathRawX, deathRawY: entity.deathRawY, honorGained: entity.honorGained, isHonorableKill: entity.isHonorableKill, isDishonorableKill: entity.isDishonorableKill, isGroupKill: entity.isGroupKill, groupMembers: entity.groupMembers, source: entity.source, confidence: entity.confidence };
});

ipcMain.handle('db:removeEvent', async (_event, id: string) => {
  await initializeDatabase();
  await eventRepository!.delete(id);
  return { success: true };
});

ipcMain.handle('db:clearAllEvents', async () => {
  await initializeDatabase();
  await eventRepository!.clear();
  return { success: true };
});

ipcMain.handle('db:getStats', async () => {
  await initializeDatabase();
  const events = await eventRepository!.find({ order: { timestamp: 'DESC' } });
  const kills = events.filter(e => e.type === PvPEventType.KILL);
  const deaths = events.filter(e => e.type === PvPEventType.DEATH);
  const honorableKills = kills.filter(k => k.isHonorableKill).length;
  const dishonorableKills = kills.filter(k => k.isDishonorableKill).length;
  const totalHonorGained = kills.reduce((sum, k) => sum + (k.honorGained || 0), 0);
  const killsByZone: Record<string, number> = {};
  const deathsByZone: Record<string, number> = {};
  const zoneKillCounts: Record<string, number> = {};
  for (const e of events) {
    if (e.type === 'kill') { killsByZone[e.zoneId] = (killsByZone[e.zoneId] || 0) + 1; zoneKillCounts[e.zoneId] = (zoneKillCounts[e.zoneId] || 0) + 1; }
    else { deathsByZone[e.zoneId] = (deathsByZone[e.zoneId] || 0) + 1; zoneKillCounts[e.zoneId] = (zoneKillCounts[e.zoneId] || 0) + 1; }
  }
  let favoriteZone: { zoneId: string; count: number } | null = null;
  let maxZoneCount = 0;
  for (const [zoneId, count] of Object.entries(zoneKillCounts)) { if (count > maxZoneCount) { maxZoneCount = count; favoriteZone = { zoneId, count }; } }
  const classes = ['Warrior', 'Paladin', 'Hunter', 'Rogue', 'Priest', 'Shaman', 'Mage', 'Warlock', 'Druid', 'Death Knight', 'Monk', 'Demon Hunter', 'Unknown'];
  const killsByClass: Record<string, number> = {}; const deathsByClass: Record<string, number> = {};
  for (const c of classes) { killsByClass[c] = 0; deathsByClass[c] = 0; }
  for (const e of events) { if (e.type === 'kill') killsByClass[e.opponentClass] = (killsByClass[e.opponentClass] || 0) + 1; else deathsByClass[e.victimClass] = (deathsByClass[e.victimClass] || 0) + 1; }
  let favoriteTargetClass: { class: string; count: number } | null = null;
  let maxClassCount = 0;
  for (const [cls, count] of Object.entries(killsByClass)) { if (count > maxClassCount) { maxClassCount = count; favoriteTargetClass = { class: cls, count }; } }
  const timeline = [];
  for (let i = 29; i >= 0; i--) { const date = new Date(Date.now() - i * 86400000); const dateStr = date.toISOString().split('T')[0]; const dayStart = new Date(date).setHours(0, 0, 0, 0); const dayEnd = dayStart + 86400000; const dayEvents = events.filter(e => e.timestamp.getTime() >= dayStart && e.timestamp.getTime() < dayEnd); timeline.push({ date: dateStr, kills: dayEvents.filter(e => e.type === 'kill').length, deaths: dayEvents.filter(e => e.type === 'death').length }); }
  return { totalKills: kills.length, totalDeaths: deaths.length, kdRatio: deaths.length > 0 ? kills.length / deaths.length : kills.length, honorableKills, dishonorableKills, totalHonorGained, favoriteZone, favoriteTargetClass, mostActiveLevel: null, killsByZone, deathsByZone, killsByClass, deathsByClass, killsByLevel: {}, deathsByLevel: {}, timeline };
});

ipcMain.handle('db:exportEvents', async () => {
  await initializeDatabase();
  const entities = await eventRepository!.find({ order: { timestamp: 'DESC' } });
  return JSON.stringify(entities, null, 2);
});

ipcMain.handle('db:importEvents', async (_event, json: string) => {
  await initializeDatabase();
  try { const events = JSON.parse(json); if (!Array.isArray(events)) return { success: false, imported: 0 }; let imported = 0; for (const event of events) { const existing = await eventRepository!.findOne({ where: { id: event.id } }); if (!existing) { const entity = eventRepository!.create(toPvPEventEntity(event)); await eventRepository!.save(entity); imported++; } } return { success: true, imported }; } catch (e) { console.error('Failed to import events:', e); return { success: false, imported: 0, error: String(e) }; }
});

// App info handlers
ipcMain.handle('app:get-path', () => app.getAppPath());
ipcMain.handle('app:get-user-data-path', () => app.getPath('userData'));
ipcMain.handle('app:get-exe-dir-path', () => {
  const exePath = app.getPath('exe');
  return require('path').dirname(exePath);
});
ipcMain.handle('app:get-temp-path', () => app.getPath('temp'));
ipcMain.handle('shell:open-external', (_event, url: string) => shell.openExternal(url));
ipcMain.handle('shell:show-item-in-folder', (_event, path: string) => shell.showItemInFolder(path));
ipcMain.handle('shell:open-path', (_event, path: string) => shell.openPath(path));

// App controls
ipcMain.handle('app:quit', () => app.quit());
ipcMain.handle('app:minimize', () => mainWindow?.minimize());
ipcMain.handle('app:maximize', () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize();
  else mainWindow?.maximize();
});
ipcMain.handle('app:isMaximized', () => mainWindow?.isMaximized() ?? false);

// ============================================================================
// LIVE TRACKING HANDLERS
// ============================================================================

// Find WoW window
ipcMain.handle('live-tracking:find-window', async (_event, config: any) => {
  try {
    const sources = await desktopCapturer.getSources({ 
      types: ['window'], 
      thumbnailSize: { width: 0, height: 0 } 
    });
    for (const source of sources) {
      for (const pattern of config.titlePatterns || []) {
        if (source.name.includes(pattern)) return source.id;
      }
    }
    return null;
  } catch (error) {
    console.error('Error finding WoW window:', error);
    return null;
  }
});

// Find WoW installation path (accepts optional custom path from config)
ipcMain.handle('live-tracking:find-wow-path', async (_event, customPath?: string) => {
  try {
    const fs = await import('node:fs');
    const path = await import('node:path');

    // If custom path provided and exists, use it
    if (customPath && fs.existsSync(customPath)) {
      return customPath;
    }

    const homeDir = app.getPath('home');
    const possiblePaths = [
      homeDir + '/Games/World of Warcraft',
      homeDir + '/Program Files (x86)/World of Warcraft',
      homeDir + '/Program Files/World of Warcraft',
      homeDir + '/Applications/World of Warcraft',
      homeDir + '/.local/share/lutris/runners/wine/lutris-*/drive_c/Program Files (x86)/World of Warcraft',
      homeDir + '/.steam/steam/steamapps/common/World of Warcraft',
    ];
    for (const basePath of possiblePaths) {
      if (fs.existsSync(basePath)) {
        const subDirs = ['_retail_', '_classic_', '_ptr_', ''];
        for (const subDir of subDirs) {
          const fullPath = path.join(basePath, subDir);
          if (fs.existsSync(fullPath)) {
            return fullPath;
          }
        }
        return basePath;
      }
    }
    return null;
  } catch (error) {
    console.error('Error finding WoW path:', error);
    return null;
  }
});

// Pixel Bridge: Start
ipcMain.handle('live-tracking:pixel:start', async (_event, config: any) => {
  try {
    if (pixelCaptureInterval) {
      clearInterval(pixelCaptureInterval);
    }
    const sources = await desktopCapturer.getSources({ 
      types: ['window'], 
      thumbnailSize: { width: 1920, height: 1080 } 
    });
    let targetSource: DesktopCapturerSource | null = null;
    if (config.windowId) {
      for (const source of sources) {
        if (source.id === config.windowId || source.id.includes(config.windowId.toString())) {
          targetSource = source;
          break;
        }
      }
    }
    if (!targetSource && sources.length > 0) {
      targetSource = sources[0];
    }
    if (!targetSource) {
      throw new Error('No suitable window source found for pixel capture');
    }
    wowWindow = targetSource as any;
    pixelCaptureInterval = setInterval(async () => {
      try {
        const position = await capturePixelPosition(targetSource!, config);
        if (position && mainWindow) {
          mainWindow.webContents.send('live-tracking:position', position);
        }
      } catch (error) {
        console.error('Pixel capture error:', error);
      }
    }, config.intervalMs || 200);
    return { success: true };
  } catch (error) {
    console.error('Failed to start pixel bridge:', error);
    throw error;
  }
});

async function capturePixelPosition(source: DesktopCapturerSource, config: any): Promise<any | null> {
  try {
    const { BrowserWindow } = require('electron');
    const captureWindow = new (require('electron').BrowserWindow)({
      width: 1,
      height: 1,
      show: false,
      webPreferences: { offscreen: true }
    });
    await captureWindow.loadURL(source.id);
    await new Promise(resolve => setTimeout(resolve, 100));
    const image = await captureWindow.webContents.capturePage({
      x: config.captureRegion?.x || 0,
      y: config.captureRegion?.y || 0,
      width: config.captureRegion?.width || 4,
      height: config.captureRegion?.height || 1
    });
    captureWindow.close();
    const pixels = image.toBitmap();
    const pixelData = [];
    for (let i = 0; i < 4; i++) {
      const offset = i * 4;
      const r = pixels[offset];
      const g = pixels[offset + 1];
      const b = pixels[offset + 2];
      pixelData.push({ r, g, b });
    }
    const layout = config.pixelLayout || { mapIdPixels: [0, 1], hashPixels: [2, 3] };
    const mapIdHigh = pixelData[layout.mapIdPixels[0]]?.r || 0;
    const mapIdLow = pixelData[layout.mapIdPixels[1]]?.r || 0;
    const mapId = (mapIdHigh << 8) | mapIdLow;
    const hashHigh = pixelData[layout.hashPixels[0]]?.r || 0;
    const hashLow = pixelData[layout.hashPixels[1]]?.r || 0;
    const hash = (hashHigh << 8) | hashLow;
    const tolerance = config.colorTolerance || 2;
    let confidence = 1.0;
    const nonZero = pixelData.filter(p => p.r > tolerance || p.g > tolerance || p.b > tolerance).length;
    if (nonZero === 0) confidence = 0;
    if (confidence < (config.confidenceThreshold || 0.95)) {
      return null;
    }
    return {
      mapId,
      x: hash & 0xFFFF,
      y: (hash >> 16) & 0xFFFF,
      rawX: 0,
      rawY: 0,
      zone: '',
      subZone: '',
      playerName: '',
      realm: '',
      faction: '',
      level: 0,
      class: '',
      timestamp: Date.now(),
      source: 'pixel',
      confidence
    };
  } catch (error) {
    console.error('Capture pixel position error:', error);
    return null;
  }
}

ipcMain.handle('live-tracking:pixel:stop', async (_event, config: any) => {
  if (pixelCaptureInterval) {
    clearInterval(pixelCaptureInterval);
    pixelCaptureInterval = null;
  }
  wowWindow = null;
  return { success: true };
});

ipcMain.handle('live-tracking:pixel:capture', async (_event, config: any) => {
  if (wowWindow) {
    return { success: true };
  }
  return { success: false, error: 'No active pixel capture' };
});

ipcMain.handle('live-tracking:pixel:test', async () => {
  try {
    const sources = await desktopCapturer.getSources({ 
      types: ['window'], 
      thumbnailSize: { width: 100, height: 100 } 
    });
    const wowSources = sources.filter(s => 
      s.name.includes('World of Warcraft') || 
      s.name.includes('WoW') ||
      s.name.includes('WOW')
    );
    return wowSources.length > 0;
  } catch {
    return false;
  }
});

// Chat Log Bridge
ipcMain.handle('live-tracking:chatlog:start', async (_event, config: any) => {
  try {
    if (chatLogPollInterval) {
      clearInterval(chatLogPollInterval);
    }
    const fs = await import('node:fs');
    const path = await import('node:path');
    
    // Resolve log path: if wowGameDirectory is provided, use it as base
    let logPath = config.logPath;
    if (config.wowGameDirectory && !path.isAbsolute(logPath)) {
      logPath = path.join(config.wowGameDirectory, logPath);
    }
    chatLogFilePath = logPath;
    chatLogLastPosition = 0;
    if (!fs.existsSync(chatLogFilePath)) {
      fs.writeFileSync(chatLogFilePath, '');
    }
    const stats = fs.statSync(chatLogFilePath);
    chatLogLastPosition = stats.size;
    const regex = new RegExp(config.parseRegex);
    chatLogPollInterval = setInterval(() => {
      try {
        const stats = fs.statSync(chatLogFilePath);
        if (stats.size > chatLogLastPosition) {
          const fd = fs.openSync(chatLogFilePath, 'r');
          const buffer = Buffer.alloc(stats.size - chatLogLastPosition);
          fs.readSync(fd, buffer, 0, buffer.length, chatLogLastPosition);
          fs.closeSync(fd);
          const newContent = buffer.toString('utf-8');
          const lines = newContent.split('\n');
          for (const line of lines) {
            if (line.includes(config.logPrefix)) {
              const match = line.match(new RegExp(config.parseRegex));
              if (match && mainWindow) {
                mainWindow.webContents.send('live-tracking:position', {
                  mapId: parseInt(match[1]),
                  x: parseInt(match[2]),
                  y: parseInt(match[3]),
                  rawX: parseInt(match[2]) / 1000000,
                  rawY: parseInt(match[3]) / 1000000,
                  zone: match[4] || '',
                  subZone: match[5] || '',
                  playerName: match[6] || '',
                  realm: match[7] || '',
                  faction: match[8] || '',
                  level: parseInt(match[9]) || 0,
                  class: match[9] || '',
                  timestamp: parseInt(match[11]) * 1000,
                  source: 'chatlog',
                  confidence: 1.0
                });
              }
            }
          }
          chatLogLastPosition = stats.size;
        }
      } catch (error) {
        console.error('Chat log poll error:', error);
      }
    }, config.pollIntervalMs || 1000);
    return { success: true };
  } catch (error) {
    console.error('Failed to start chat log bridge:', error);
    throw error;
  }
});

ipcMain.handle('live-tracking:chatlog:stop', async () => {
  if (chatLogPollInterval) {
    clearInterval(chatLogPollInterval);
    chatLogPollInterval = null;
  }
  chatLogFilePath = '';
  chatLogLastPosition = 0;
  return { success: true };
});

ipcMain.handle('live-tracking:chatlog:poll', async () => {
  return { success: true };
});

ipcMain.handle('live-tracking:chatlog:test', async () => {
  try {
    const fs = await import('node:fs');
    const homeDir = app.getPath('home');
    const possiblePaths = [
      homeDir + '/Games/World of Warcraft/Logs/WoWChatLog.txt',
      homeDir + '/Program Files (x86)/World of Warcraft/Logs/WoWChatLog.txt',
      homeDir + '/Applications/World of Warcraft/Logs/WoWChatLog.txt',
    ];
    for (const p of possiblePaths) {
      if (fs.existsSync(p)) return true;
    }
    return false;
  } catch {
    return false;
  }
});

// App lifecycle
app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }

// Cleanup on quit
app.on('before-quit', () => {
  if (pixelCaptureInterval) clearInterval(pixelCaptureInterval);
  if (chatLogPollInterval) clearInterval(chatLogPollInterval);
});
});
