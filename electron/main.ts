import 'reflect-metadata';
import { join } from 'node:path';
import { app, BrowserWindow, ipcMain, shell, desktopCapturer, DesktopCapturerSource, screen, dialog } from 'electron';
import { DataSource, Repository, EntitySchema } from 'typeorm';

// Define entity schema without decorators (works with esbuild)
const PvPEventEntitySchema = new EntitySchema({
  name: 'PvPEventEntity',
  tableName: 'pvp_events',
  columns: {
    id: { type: 'uuid', primary: true, generated: 'uuid' },
    type: { type: 'varchar', length: 10 },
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

const AppSettingEntitySchema = new EntitySchema({
  name: 'AppSettingEntity',
  tableName: 'app_settings',
  columns: {
    key: { type: 'varchar', length: 100, primary: true },
    value: { type: 'text' },
  },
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

type AppSettingEntity = {
  key: string;
  value: string;
};

const PvPEventType = { KILL: 'kill', DEATH: 'death' } as const;

declare const __dirname: string;

let mainWindow: BrowserWindow | null = null;
let pixelCaptureInterval: NodeJS.Timeout | null = null;
let pixelCaptureWindowId: string | null = null;
let chatLogPollInterval: NodeJS.Timeout | null = null;
let chatLogFilePath = '';
let chatLogLastPosition = 0;

// Database in main process
let dataSource: DataSource | null = null;
let databaseInitPromise: Promise<void> | null = null;
let eventRepository: Repository<PvPEventEntity> | null = null;
let appSettingRepository: Repository<AppSettingEntity> | null = null;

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

  if (!databaseInitPromise) {
    databaseInitPromise = (async () => {
      const exePath = app.getPath('exe');
      const exeDirPath = require('path').dirname(exePath);
      const dbPath = join(exeDirPath, 'pvp-events.db');
      const source = new DataSource({
        type: 'better-sqlite3',
        database: dbPath,
        entities: [PvPEventEntitySchema, AppSettingEntitySchema],
        synchronize: true,
        logging: false,
      });

      await source.initialize();
      dataSource = source;
      eventRepository = source.getRepository(PvPEventEntitySchema);
      appSettingRepository = source.getRepository(AppSettingEntitySchema);
      console.log('Database initialized at:', dbPath);
    })().catch(error => {
      databaseInitPromise = null;
      throw error;
    });
  }

  await databaseInitPromise;
}

function createWindow(): void {
  const iconPath = app.isPackaged
    ? join(process.resourcesPath, 'icons', 'atlas-icon.ico')
    : join(app.getAppPath(), 'src', 'icons', 'atlas-icon.ico');
  const primaryDisplay = screen.getPrimaryDisplay();
  const secondaryDisplay = screen.getAllDisplays().find(display => display.id !== primaryDisplay.id);
  const workArea = secondaryDisplay?.workArea;
  const width = workArea ? Math.min(1400, workArea.width) : 1400;
  const height = workArea ? Math.min(900, workArea.height) : 900;

  mainWindow = new BrowserWindow({
    width,
    height,
    minWidth: workArea ? Math.min(1024, width) : 1024,
    minHeight: workArea ? Math.min(768, height) : 768,
    x: workArea ? Math.round(workArea.x + (workArea.width - width) / 2) : undefined,
    y: workArea ? Math.round(workArea.y + (workArea.height - height) / 2) : undefined,
    icon: iconPath,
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
  console.log(secondaryDisplay
    ? `Opening app on secondary display ${secondaryDisplay.id}.`
    : 'No secondary display found; opening app on the primary display.');

  const isDevelopment = process.env['NODE_ENV'] === 'development' || app.commandLine.hasSwitch('dev');
  if (isDevelopment) {
    console.log('[Pixel Monitor] Ready. Open PvP Events and click Start Tracking to begin capture.');
    mainWindow.loadURL('http://localhost:4200');
    mainWindow.webContents.once('did-finish-load', () => {
      mainWindow?.webContents.openDevTools({ mode: 'right' });
    });
  } else {
    mainWindow.loadFile(join(__dirname, '../black-world-pvp-atlas/browser/index.html'));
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

ipcMain.handle('dialog:select-wow-directory', async () => {
  const options = {
    title: 'Select World of Warcraft directory',
    properties: ['openDirectory'] as Array<'openDirectory'>
  };
  const result = mainWindow
    ? await dialog.showOpenDialog(mainWindow, options)
    : await dialog.showOpenDialog(options);
  return result.canceled ? null : result.filePaths[0] ?? null;
});

// Database handlers (main process only)
ipcMain.handle('db:initialize', async () => {
  await initializeDatabase();
  return { success: true };
});

ipcMain.handle('db:getSetting', async (_event, key: string) => {
  if (!key) throw new Error('A setting key is required');
  await initializeDatabase();
  const setting = await appSettingRepository!.findOne({ where: { key } });
  return setting?.value;
});

ipcMain.handle('db:setSetting', async (_event, key: string, value: string) => {
  if (!key) throw new Error('A setting key is required');
  if (typeof value !== 'string') throw new Error('Setting values must be strings');
  try {
    await initializeDatabase();
    const setting = await appSettingRepository!.findOne({ where: { key } });
    if (setting) setting.value = value;
    await appSettingRepository!.save(setting ?? { key, value });
    console.log(`[Settings] Saved "${key}" to the database.`);
    return { success: true };
  } catch (error) {
    console.error(`[Settings] Failed to save "${key}" to the database:`, error);
    throw error;
  }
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
    const source = sources.find(candidate =>
      (config.titlePatterns || []).some((pattern: string) => candidate.name.includes(pattern))
    );
    if (!source) {
      console.warn('[Pixel Monitor] No WoW window matched the configured title patterns:', config.titlePatterns);
      return null;
    }
    console.log(`[Pixel Monitor] Found WoW window "${source.name}" (${source.id}).`);
    return source.id;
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

    if (customPath && fs.existsSync(customPath) && fs.statSync(customPath).isDirectory()) {
      const selectedPath = path.resolve(customPath);
      const selectedFolder = path.basename(selectedPath).toLowerCase();
      return selectedFolder === '_retail_' || selectedFolder === '_forever_'
        ? path.dirname(selectedPath)
        : selectedPath;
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
      if (fs.existsSync(basePath) && fs.statSync(basePath).isDirectory()) return basePath;
    }
    return null;
  } catch (error) {
    console.error('Error finding WoW path:', error);
    return null;
  }
});

// Pixel Bridge: Start
function getPrimaryDisplayPixelSize(): { width: number; height: number } {
  const { size, scaleFactor } = screen.getPrimaryDisplay();
  return {
    width: Math.round(size.width * scaleFactor),
    height: Math.round(size.height * scaleFactor)
  };
}

ipcMain.handle('live-tracking:pixel:start', async (_event, config: any) => {
  try {
    if (pixelCaptureInterval) {
      clearInterval(pixelCaptureInterval);
      pixelCaptureInterval = null;
    }
    pixelCaptureWindowId = null;
    const windowId = String(config.windowId || '');
    if (!windowId) throw new Error('WoW window ID is required for pixel capture');

    const thumbnailSize = getPrimaryDisplayPixelSize();
    console.log(`[Pixel Bridge] Primary display: ${thumbnailSize.width}x${thumbnailSize.height}.`);
    const sources = await desktopCapturer.getSources({
      types: ['window'],
      thumbnailSize
    });
    const targetSource = sources.find(source => source.id === windowId);
    if (!targetSource) {
      throw new Error(`WoW window source not found: ${windowId}`);
    }

    pixelCaptureWindowId = targetSource.id;
    const captureWindowId = targetSource.id;
    let captureInProgress = false;
    let missingSourceLogged = false;
    let frameDetected = false;
    let noFrameLogged = false;
    let lastCaptureError: string | null = null;
    const captureStartedAt = Date.now();
    const capture = async () => {
      if (captureInProgress || pixelCaptureWindowId !== captureWindowId) return;
      captureInProgress = true;
      try {
        const currentSources = await desktopCapturer.getSources({
          types: ['window'],
          thumbnailSize: getPrimaryDisplayPixelSize()
        });
        if (pixelCaptureWindowId !== captureWindowId) return;
        const currentSource = currentSources.find(source => source.id === captureWindowId);
        if (!currentSource) {
          if (!missingSourceLogged) {
            console.warn('Pixel capture cannot find the WoW window; waiting for it to become available.');
            missingSourceLogged = true;
          }
          return;
        }
        missingSourceLogged = false;
        const position = capturePixelPosition(currentSource, config);
        lastCaptureError = null;
        if (position && mainWindow) {
          if (!frameDetected) {
            frameDetected = true;
            console.log('[Pixel Bridge] Addon frame detected; position and PvP counters are being read.');
          }
          noFrameLogged = false;
          mainWindow.webContents.send('live-tracking:position', position);
        } else if (!frameDetected && !noFrameLogged && Date.now() - captureStartedAt >= 5000) {
          noFrameLogged = true;
          console.warn('[Pixel Bridge] No addon frame detected yet. Confirm the addon is loaded and visible in WoW.');
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message !== lastCaptureError) {
          console.error('[Pixel Bridge] Capture error:', error);
          lastCaptureError = message;
        }
      } finally {
        captureInProgress = false;
      }
    };

    console.log(`Pixel bridge started for "${targetSource.name}" (${config.intervalMs || 200}ms interval).`);
    await capture();
    pixelCaptureInterval = setInterval(() => { void capture(); }, config.intervalMs || 200);
    return { success: true, windowId: targetSource.id };
  } catch (error) {
    console.error('Failed to start pixel bridge:', error);
    throw error;
  }
});

function capturePixelPosition(source: DesktopCapturerSource, config: any): any | null {
  const image = source.thumbnail;
  const { width, height } = image.getSize();
  const bitmap = image.toBitmap();
  const region = config.captureRegion || { x: 0, y: 0 };
  const tolerance = Math.max(0, config.colorTolerance ?? 2);
  const isMarker = (x: number, y: number): boolean => {
    const offset = (y * width + x) * 4;
    return Math.abs(bitmap[offset + 1] - 0xa7) <= tolerance &&
      Math.abs(bitmap[offset] - 0x51) <= tolerance;
  };
  let markerX = -1;
  let markerY = -1;
  const scanStartX = Math.max(0, Math.floor(region.x || 0));
  const scanStartY = Math.max(0, Math.floor(region.y || 0));
  const scanEndX = Math.min(width, scanStartX + 512);
  const scanEndY = Math.min(height, scanStartY + 512);
  search: for (let y = scanStartY; y < scanEndY; y++) {
    for (let x = scanStartX; x < scanEndX; x++) {
      if (isMarker(x, y)) {
        markerX = x;
        markerY = y;
        break search;
      }
    }
  }
  if (markerX < 0) return null;

  let tileWidth = 0;
  while (markerX + tileWidth < width && isMarker(markerX + tileWidth, markerY)) tileWidth++;
  let tileHeight = 0;
  while (markerY + tileHeight < height &&
    isMarker(markerX + Math.floor(tileWidth / 2), markerY + tileHeight)) tileHeight++;
  if (tileWidth === 0 || tileHeight === 0) return null;

  const pixelData: Array<{ r: number; g: number; b: number }> = [];
  for (let i = 0; i < 6; i++) {
    const x = markerX - 5 * tileWidth + i * tileWidth + Math.floor(tileWidth / 2);
    const y = markerY + Math.floor(tileHeight / 2);
    if (x >= width || y >= height) return null;
    const offset = (y * width + x) * 4;
    pixelData.push({
      r: bitmap[offset + 2],
      g: bitmap[offset + 1],
      b: bitmap[offset]
    });
  }

  if (
    Math.abs(pixelData[5].g - 0xa7) > tolerance ||
    Math.abs(pixelData[5].b - 0x51) > tolerance
  ) {
    return null;
  }

  const mapId = pixelData[0].r * 256 + pixelData[1].r;
  const x = pixelData[2].r * 256 + pixelData[3].r;
  const y = pixelData[4].r * 256 + pixelData[5].r;
  const pixelDeathCount = pixelData[0].b * 256 + pixelData[1].g;
  const pixelKillCount = pixelData[1].b * 256 + pixelData[2].g;
  const continentCode = pixelData[2].b;
  const continentX = (pixelData[3].g * 256 + pixelData[3].b) / 65535;
  const continentY = (pixelData[4].g * 256 + pixelData[4].b) / 65535;
  const rawX = x / 65535;
  const rawY = y / 65535;

  return {
    mapId,
    x,
    y,
    rawX,
    rawY,
    zone: '',
    subZone: '',
    playerName: '',
    realm: '',
    faction: 'contested',
    level: 0,
    class: '',
    timestamp: Date.now(),
    source: 'pixel',
    confidence: 1,
    pixelKillCount,
    pixelDeathCount,
    continentKey: continentCode === 1 ? 'kalimdor' : continentCode === 2 ? 'azeroth' : undefined,
    continentX: continentCode === 1 || continentCode === 2 ? continentX : undefined,
    continentY: continentCode === 1 || continentCode === 2 ? continentY : undefined,
    isDead: pixelData[0].g > 127
  };
}

ipcMain.handle('live-tracking:pixel:stop', async (_event, config: any) => {
  if (pixelCaptureInterval) {
    clearInterval(pixelCaptureInterval);
    pixelCaptureInterval = null;
  }
  pixelCaptureWindowId = null;
  return { success: true };
});

ipcMain.handle('live-tracking:pixel:capture', async (_event, config: any) => {
  if (pixelCaptureWindowId) {
    return { success: true };
  }
  return { success: false, error: 'No active pixel capture' };
});

ipcMain.handle('live-tracking:pixel:test', async (_event, config: any = {}) => {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['window'],
      thumbnailSize: getPrimaryDisplayPixelSize()
    });
    const source = sources.find(candidate =>
      ['World of Warcraft', 'WoW', 'WOW'].some(pattern => candidate.name.includes(pattern))
    );
    if (!source) return false;
    return capturePixelPosition(source, {
      captureRegion: config.captureRegion || { x: 0, y: 0 },
      colorTolerance: config.colorTolerance ?? 2
    }) !== null;
  } catch (error) {
    console.error('[Pixel Bridge] Connection test failed:', error);
    return false;
  }
});

async function resolveWowChatLogPath(config: any): Promise<string> {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const configuredDirectory = config.wowGameDirectory;
  if (!configuredDirectory || !fs.existsSync(configuredDirectory) || !fs.statSync(configuredDirectory).isDirectory()) {
    throw new Error('WoW game directory not found. Browse to the directory containing _retail_ or _forever_.');
  }
  if (typeof config.logPath !== 'string' || !config.logPath) {
    throw new Error('A WoW chat log path is required.');
  }

  const selectedPath = path.resolve(configuredDirectory);
  const selectedFolder = path.basename(selectedPath).toLowerCase();
  const wowGameDirectory = selectedFolder === '_retail_' || selectedFolder === '_forever_'
    ? path.dirname(selectedPath)
    : selectedPath;
  const gameFolder = config.wowGameType === 'forever' ? '_forever_' : '_retail_';
  const logPath = path.isAbsolute(config.logPath)
    ? config.logPath
    : path.join(wowGameDirectory, gameFolder, config.logPath);
  if (!fs.existsSync(logPath) || !fs.statSync(logPath).isFile()) {
    throw new Error(`WoW chat log not found at "${logPath}". Enable /chatlog in WoW and try again.`);
  }
  return logPath;
}

// Chat Log Bridge
ipcMain.handle('live-tracking:chatlog:start', async (_event, config: any) => {
  try {
    if (chatLogPollInterval) {
      clearInterval(chatLogPollInterval);
      chatLogPollInterval = null;
    }
    chatLogFilePath = '';
    chatLogLastPosition = 0;
    const fs = await import('node:fs');
    const logPath = await resolveWowChatLogPath(config);
    chatLogFilePath = logPath;
    const stats = fs.statSync(logPath);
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

ipcMain.handle('live-tracking:chatlog:test', async (_event, config: any) => {
  try {
    await resolveWowChatLogPath(config);
    return true;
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
