import 'reflect-metadata';
import * as fs from 'node:fs';
import * as path from 'node:path';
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
    positionMapId: { type: 'int', nullable: true },
    positionRawX: { type: 'float', nullable: true },
    positionRawY: { type: 'float', nullable: true },
    positionContinentKey: { type: 'varchar', length: 20, nullable: true },
    positionContinentX: { type: 'float', nullable: true },
    positionContinentY: { type: 'float', nullable: true },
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
  positionMapId: number | null;
  positionRawX: number | null;
  positionRawY: number | null;
  positionContinentKey: 'kalimdor' | 'azeroth' | null;
  positionContinentX: number | null;
  positionContinentY: number | null;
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
let combatLogPollInterval: NodeJS.Timeout | null = null;
let combatLogFilePath = '';
let combatLogLastPosition = 0;
let combatLogPartialLine = '';
let combatLogLogsDirectory = '';
let combatLogTrackingStartedAt = 0;
let combatLogLastPrunedAt = 0;
let lastCombatLogError: string | null = null;
let lastPixelIsPvpInstance = false;
let lastPixelPositionAt = 0;
let lastPlayerGuidHash = 0;
let lastPetGuidHash = 0;
let lastPlayerClassId = 0;
let lastPlayerLevel = 0;
let lastPlayerFaction: 'alliance' | 'horde' | 'contested' = 'contested';
let lastTargetGuidHash = 0;
let lastTargetClassId = 0;
let lastTargetLevel = 0;
let lastTargetFaction: 'alliance' | 'horde' | 'contested' = 'contested';
let lastTargetIsPlayer = false;
const PIXEL_PROTOCOL_V4_TARGET_COUNT = 64;
const PIXEL_PROTOCOL_V4_PIXEL_COUNT = 14 + PIXEL_PROTOCOL_V4_TARGET_COUNT * 2;
const pixelTargetMetadataByGuidHash = new Map<number, {
  classId: number;
  level: number;
  faction: 'alliance' | 'horde' | 'contested';
  capturedAt: number;
}>();
const combatLogDamageByTarget = new Map<string, {
  at: number;
  sourceGUID: string;
  sourceName: string;
  sourceFlags: number;
  targetName: string;
}>();
const recentCombatLogDeaths = new Map<string, number>();
type CombatLogPixelEvent = {
  type: 'kill' | 'death';
  killerName: string;
  victimName: string;
  killerClassId: number;
  victimClassId: number;
  killerLevel: number;
  victimLevel: number;
  killerFaction: 'alliance' | 'horde' | 'contested';
  victimFaction: 'alliance' | 'horde' | 'contested';
  timestamp: number;
  metadataRefinement?: boolean;
};
const pendingCombatEventsByOpponentGuid = new Map<string, {
  guidHash: number;
  expiresAt: number;
  event: CombatLogPixelEvent;
}>();

function rememberPixelTargetMetadata(
  guidHash: number,
  classId: number,
  level: number,
  faction: 'alliance' | 'horde' | 'contested'
): void {
  if (!guidHash) return;
  const previousMetadata = pixelTargetMetadataByGuidHash.get(guidHash);
  pixelTargetMetadataByGuidHash.set(guidHash, {
    classId: classId || previousMetadata?.classId || 0,
    level: level || previousMetadata?.level || 0,
    faction: faction !== 'contested' ? faction : previousMetadata?.faction ?? 'contested',
    capturedAt: Date.now()
  });

  const expiry = Date.now() - 10 * 60 * 1000;
  for (const [targetGuidHash, metadata] of pixelTargetMetadataByGuidHash) {
    if (metadata.capturedAt < expiry) pixelTargetMetadataByGuidHash.delete(targetGuidHash);
  }
  while (pixelTargetMetadataByGuidHash.size > 128) {
    const oldestGuidHash = pixelTargetMetadataByGuidHash.keys().next().value;
    if (oldestGuidHash === undefined) break;
    pixelTargetMetadataByGuidHash.delete(oldestGuidHash);
  }
}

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
    positionMapId: e.positionMapId,
    positionRawX: e.positionRawX,
    positionRawY: e.positionRawY,
    positionContinentKey: e.positionContinentKey,
    positionContinentX: e.positionContinentX,
    positionContinentY: e.positionContinentY,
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
  return entities.map(e => ({ id: e.id, type: e.type, timestamp: e.timestamp.getTime(), zoneId: e.zoneId, zoneName: e.zoneName, continent: e.continent, subZone: e.subZone, victim: { name: e.victimName, class: e.victimClass, level: e.victimLevel, faction: e.victimFaction, realm: e.victimRealm, guild: e.victimGuild }, opponent: { name: e.opponentName, class: e.opponentClass, level: e.opponentLevel, faction: e.opponentFaction, realm: e.opponentRealm, guild: e.opponentGuild }, deathCoordX: e.deathCoordX, deathCoordY: e.deathCoordY, deathRawX: e.deathRawX, deathRawY: e.deathRawY, positionMapId: e.positionMapId, positionRawX: e.positionRawX, positionRawY: e.positionRawY, positionContinentKey: e.positionContinentKey, positionContinentX: e.positionContinentX, positionContinentY: e.positionContinentY, honorGained: e.honorGained, isHonorableKill: e.isHonorableKill, isDishonorableKill: e.isDishonorableKill, isGroupKill: e.isGroupKill, groupMembers: e.groupMembers, source: e.source, confidence: e.confidence }));
});

ipcMain.handle('db:getEventById', async (_event, id: string) => {
  await initializeDatabase();
  const entity = await eventRepository!.findOne({ where: { id } });
  if (!entity) return null;
  return { id: entity.id, type: entity.type, timestamp: entity.timestamp.getTime(), zoneId: entity.zoneId, zoneName: entity.zoneName, continent: entity.continent, subZone: entity.subZone, victim: { name: entity.victimName, class: entity.victimClass, level: entity.victimLevel, faction: entity.victimFaction, realm: entity.victimRealm, guild: entity.victimGuild }, opponent: { name: entity.opponentName, class: entity.opponentClass, level: entity.opponentLevel, faction: entity.opponentFaction, realm: entity.opponentRealm, guild: entity.opponentGuild }, deathCoordX: entity.deathCoordX, deathCoordY: entity.deathCoordY, deathRawX: entity.deathRawX, deathRawY: entity.deathRawY, positionMapId: entity.positionMapId, positionRawX: entity.positionRawX, positionRawY: entity.positionRawY, positionContinentKey: entity.positionContinentKey, positionContinentX: entity.positionContinentX, positionContinentY: entity.positionContinentY, honorGained: entity.honorGained, isHonorableKill: entity.isHonorableKill, isDishonorableKill: entity.isDishonorableKill, isGroupKill: entity.isGroupKill, groupMembers: entity.groupMembers, source: entity.source, confidence: entity.confidence };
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

// Addon install/update handler
ipcMain.handle('addon:ensure-installed', async (_event, config: any) => {
  const { wowGameDirectory, wowGameType } = config;
  if (!wowGameDirectory) {
    return { success: false, installed: false, error: 'WoW game directory not configured' };
  }

  try {
    const gamePath = resolveWowGameFolder({ wowGameDirectory, wowGameType });
    const addonsDir = path.join(gamePath, 'Interface', 'AddOns');
    const addonDir = path.join(addonsDir, 'BlackWorldPvPAtlas');

    const sourceDir = getAddonSourceDir();
    if (!sourceDir || !fs.existsSync(sourceDir)) {
      return { success: false, installed: false, error: 'Addon source files not found in app bundle' };
    }

    // Read expected version from the bundled .toc file
    const sourceToc = path.join(sourceDir, 'BlackWorldPvPAtlas.toc');
    const expectedVersion = readTocVersion(sourceToc) || '0.0.0';

    // Ensure Interface/AddOns exists
    if (!fs.existsSync(addonsDir)) {
      fs.mkdirSync(addonsDir, { recursive: true });
    }

    let installedVersion = null;
    const tocPath = path.join(addonDir, 'BlackWorldPvPAtlas.toc');
    if (fs.existsSync(addonDir) && fs.existsSync(tocPath)) {
      installedVersion = readTocVersion(tocPath);
    }

    const needsInstall = !installedVersion;
    const needsUpdate = installedVersion && installedVersion !== expectedVersion;

    if (needsInstall || needsUpdate) {
      // Remove existing outdated directory if updating
      if (needsUpdate && fs.existsSync(addonDir)) {
        fs.rmSync(addonDir, { recursive: true, force: true });
      }
      copyDirSync(sourceDir, addonDir);
      const action = needsInstall ? 'installed' : 'updated';
      console.log(`[Addon] ${action} BlackWorldPvPAtlas v${expectedVersion} to ${addonDir}`);
      return { success: true, installed: true, version: expectedVersion, action };
    }

    return { success: true, installed: true, version: installedVersion, action: 'none' };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[Addon] Failed to ensure addon installed:', message);
    return { success: false, installed: false, error: message };
  }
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
    lastPixelIsPvpInstance = false;
    lastPixelPositionAt = 0;
    lastPlayerGuidHash = 0;
    lastPetGuidHash = 0;
    lastPlayerClassId = 0;
    lastPlayerLevel = 0;
    lastPlayerFaction = 'contested';
    lastTargetGuidHash = 0;
    lastTargetClassId = 0;
    lastTargetLevel = 0;
    lastTargetFaction = 'contested';
    lastTargetIsPlayer = false;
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
          const isPvpInstance = position.isPvpInstance === true;
          if (isPvpInstance !== lastPixelIsPvpInstance) combatLogDamageByTarget.clear();
          lastPixelIsPvpInstance = isPvpInstance;
          lastPixelPositionAt = Date.now();
          lastPlayerGuidHash = position.playerGuidHash || 0;
          lastPetGuidHash = position.petGuidHash || 0;
          lastPlayerClassId = position.playerClassId || 0;
          lastPlayerLevel = position.level || 0;
          lastPlayerFaction = position.faction || 'contested';
          lastTargetGuidHash = position.targetGuidHash || 0;
          lastTargetClassId = position.targetClassId || 0;
          lastTargetLevel = position.targetLevel || 0;
          lastTargetFaction = position.targetFaction || 'contested';
          lastTargetIsPlayer = position.targetIsPlayer === true;
          for (const target of position.hostileTargets || []) {
            rememberPixelTargetMetadata(
              target.guidHash,
              target.classId,
              target.level,
              target.faction
            );
          }
          if (lastTargetIsPlayer) {
            rememberPixelTargetMetadata(
              lastTargetGuidHash,
              lastTargetClassId,
              lastTargetLevel,
              lastTargetFaction
            );
          }
          resolvePendingCombatEventsFromPixels();
          if (!frameDetected) {
            frameDetected = true;
            console.log('[Pixel Bridge] Addon frame detected; position and player identity are being read.');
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
  const scanEndX = Math.min(width, scanStartX + 768);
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
  const readPixel = (i: number): { r: number; g: number; b: number } | null => {
    const x = markerX - 5 * tileWidth + i * tileWidth + Math.floor(tileWidth / 2);
    const y = markerY + Math.floor(tileHeight / 2);
    if (x < 0 || x >= width || y < 0 || y >= height) return null;
    const offset = (y * width + x) * 4;
    return {
      r: bitmap[offset + 2],
      g: bitmap[offset + 1],
      b: bitmap[offset]
    };
  };
  for (let i = 0; i < 10; i++) {
    const pixel = readPixel(i);
    if (!pixel) return null;
    pixelData.push(pixel);
  }

  const isProtocolV2 =
    Math.abs(pixelData[9].r - 0xb2) <= tolerance &&
    Math.abs(pixelData[9].g - 0x02) <= tolerance;
  const isProtocolV3 =
    Math.abs(pixelData[9].r - 0xb3) <= tolerance &&
    Math.abs(pixelData[9].g - 0x03) <= tolerance;
  const isProtocolV4 =
    Math.abs(pixelData[9].r - 0xb4) <= tolerance &&
    Math.abs(pixelData[9].g - 0x04) <= tolerance;
  if (
    Math.abs(pixelData[5].g - 0xa7) > tolerance ||
    Math.abs(pixelData[5].b - 0x51) > tolerance ||
    (!isProtocolV2 && !isProtocolV3 && !isProtocolV4) ||
    (Math.abs(pixelData[9].b - 0xc3) > tolerance &&
      Math.abs(pixelData[9].b - 0xe3) > tolerance)
  ) {
    return null;
  }

  if (isProtocolV3 || isProtocolV4) {
    for (let i = 10; i < 14; i++) {
      const pixel = readPixel(i);
      if (!pixel) return null;
      pixelData.push(pixel);
    }
  }
  if (isProtocolV4) {
    for (let i = 14; i < PIXEL_PROTOCOL_V4_PIXEL_COUNT; i++) {
      const pixel = readPixel(i);
      if (!pixel) return null;
      pixelData.push(pixel);
    }
  }

  const mapId = pixelData[0].r * 256 + pixelData[1].r;
  const x = pixelData[2].r * 256 + pixelData[3].r;
  const y = pixelData[4].r * 256 + pixelData[5].r;
  const pixelDeathCount = 0;
  const pixelKillCount = pixelData[0].b * 256 + pixelData[1].b;
  const continentCode = pixelData[2].b;
  const continentX = (pixelData[3].g * 256 + pixelData[3].b) / 65535;
  const continentY = (pixelData[4].g * 256 + pixelData[4].b) / 65535;
  const rawX = x / 65535;
  const rawY = y / 65535;
  const playerGuidHash = pixelData[6].g * 16777216 +
    pixelData[6].b * 65536 +
    pixelData[7].r * 256 +
    pixelData[7].g;
  const petGuidHash = pixelData[7].b * 16777216 +
    pixelData[8].r * 65536 +
    pixelData[8].g * 256 +
    pixelData[8].b;
  const factionFromCode = (code: number): 'alliance' | 'horde' | 'contested' =>
    code === 1 ? 'alliance' : code === 2 ? 'horde' : 'contested';
  const targetGuidHash = isProtocolV3 || isProtocolV4
    ? pixelData[11].r * 16777216 +
      pixelData[11].g * 65536 +
      pixelData[11].b * 256 +
      pixelData[12].r
    : 0;
  const combatLogStatusCode = isProtocolV3 || isProtocolV4 ? pixelData[13].g : 0;
  const combatLogStatus: 'unknown' | 'disabled' | 'enabled' | undefined =
    !isProtocolV3 && !isProtocolV4
      ? undefined
      : combatLogStatusCode === 2
        ? 'enabled'
        : combatLogStatusCode === 1 ? 'disabled' : 'unknown';
  const hostileTargets = isProtocolV4
    ? Array.from({ length: PIXEL_PROTOCOL_V4_TARGET_COUNT }, (_, index) => {
        const first = pixelData[14 + index * 2];
        const second = pixelData[15 + index * 2];
        const guidHash = first.r * 16777216 +
          first.g * 65536 +
          first.b * 256 +
          second.r;
        const packedMetadata = second.g;
        return {
          guidHash,
          classId: packedMetadata & 0x0f,
          level: second.b,
          faction: factionFromCode((packedMetadata >> 4) & 0x03)
        };
      }).filter(target => target.guidHash !== 0)
    : [];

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
    faction: isProtocolV3 || isProtocolV4 ? factionFromCode(pixelData[10].g) : 'contested',
    level: isProtocolV3 || isProtocolV4 ? pixelData[10].r : 0,
    class: '',
    timestamp: Date.now(),
    source: 'pixel',
    confidence: 1,
    pixelKillCount,
    pixelDeathCount,
    continentKey: continentCode === 1 ? 'kalimdor' : continentCode === 2 ? 'azeroth' : undefined,
    continentX: continentCode === 1 || continentCode === 2 ? continentX : undefined,
    continentY: continentCode === 1 || continentCode === 2 ? continentY : undefined,
    isDead: pixelData[0].g > 127,
    isPvpInstance: pixelData[9].b === 0xe3,
    playerClassId: pixelData[6].r,
    playerGuidHash,
    petGuidHash,
    targetGuidHash,
    targetClassId: isProtocolV3 || isProtocolV4 ? pixelData[10].b : 0,
    targetLevel: isProtocolV3 || isProtocolV4 ? pixelData[12].g : 0,
    targetFaction: isProtocolV3 || isProtocolV4 ? factionFromCode(pixelData[12].b) : 'contested',
    targetIsPlayer: (isProtocolV3 || isProtocolV4) && pixelData[13].r === 1,
    hostileTargets,
    combatLogStatus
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

function getAddonSourceDir(): string | null {
  // Production: resources are in process.resourcesPath
  const candidates = [
    path.join(process.resourcesPath, 'lua', 'BlackWorldPvPAtlas'),
    // Development: relative to the bundled main.js
    path.join(__dirname, '..', '..', 'lua', 'BlackWorldPvPAtlas'),
    path.join(__dirname, '..', '..', '..', 'lua', 'BlackWorldPvPAtlas'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'BlackWorldPvPAtlas.toc'))) {
      return candidate;
    }
  }
  return null;
}

function readTocVersion(tocPath: string): string | null {
  try {
    const content = fs.readFileSync(tocPath, 'utf-8');
    const match = content.match(/## Version:\s*([^\s]+)/);
    return match ? match[1].trim() : null;
  } catch {
    return null;
  }
}

function copyDirSync(src: string, dest: string): void {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function resolveWowGameFolder(config: any): string {
  const configuredDirectory = config.wowGameDirectory;
  if (!configuredDirectory || !fs.existsSync(configuredDirectory) || !fs.statSync(configuredDirectory).isDirectory()) {
    throw new Error('WoW game directory not found. Browse to the directory containing _retail_ or _forever_.');
  }
  const selectedPath = path.resolve(configuredDirectory);
  const selectedFolder = path.basename(selectedPath).toLowerCase();
  const wowGameDirectory = selectedFolder === '_retail_' || selectedFolder === '_forever_'
    ? path.dirname(selectedPath)
    : selectedPath;
  const gameFolder = config.wowGameType === 'forever' ? '_forever_' : '_retail_';
  const gamePath = path.join(wowGameDirectory, gameFolder);
  if (!fs.existsSync(gamePath) || !fs.statSync(gamePath).isDirectory()) {
    throw new Error(`WoW ${gameFolder} installation not found at "${gamePath}".`);
  }
  return gamePath;
}

function resolveWowChatLogPath(config: any): string {
  if (typeof config.logPath !== 'string' || !config.logPath) {
    throw new Error('A WoW chat log path is required.');
  }
  const gamePath = resolveWowGameFolder(config);
  const logPath = path.isAbsolute(config.logPath)
    ? config.logPath
    : path.join(gamePath, config.logPath);
  if (!fs.existsSync(logPath) || !fs.statSync(logPath).isFile()) {
    throw new Error(`WoW chat log not found at "${logPath}". Enable /chatlog in WoW and try again.`);
  }
  return logPath;
}

function resolveWowCombatLogsDirectory(config: any): string {
  const logsDirectory = path.join(resolveWowGameFolder(config), 'Logs');
  if (!fs.existsSync(logsDirectory) || !fs.statSync(logsDirectory).isDirectory()) {
    throw new Error(`WoW Logs directory not found at "${logsDirectory}".`);
  }
  return logsDirectory;
}

function findNewestCombatLog(logsDirectory: string): string {
  const candidates = fs.readdirSync(logsDirectory)
    .filter(name => /^WoWCombatLog.*\.txt$/i.test(name))
    .map(name => {
      const filePath = path.join(logsDirectory, name);
      const stats = fs.statSync(filePath);
      return stats.isFile() ? { filePath, modifiedAt: stats.mtimeMs } : null;
    })
    .filter((candidate): candidate is { filePath: string; modifiedAt: number } => candidate !== null)
    .sort((left, right) => right.modifiedAt - left.modifiedAt);
  if (!candidates.length) {
    throw new Error(`No WoWCombatLog text file found in "${logsDirectory}". Enable combat logging with /combatlog.`);
  }
  return candidates[0].filePath;
}

function parseCombatLogFields(line: string): string[] {
  const fields: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const character = line[i];
    if (character === '"') {
      if (quoted && line[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (character === ',' && !quoted) {
      fields.push(field);
      field = '';
    } else {
      field += character;
    }
  }
  fields.push(field);
  return fields;
}

function normalizeCombatLogPlayerName(name: string): string {
  return name
    .replace(/-PvP-[^-]+$/i, '')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseCombatLogTimestamp(month: number, day: number, time: string, logYear?: number): number {
  const now = new Date();
  const [hours, minutes, secondsWithMilliseconds] = time.split(':');
  const [seconds, milliseconds = '0'] = secondsWithMilliseconds.split('.');
  const year = logYear ?? now.getFullYear();
  let timestamp = new Date(
    year,
    month - 1,
    day,
    Number(hours),
    Number(minutes),
    Number(seconds),
    Number(milliseconds.padEnd(3, '0').slice(0, 3))
  ).getTime();
  if (logYear === undefined && timestamp > Date.now() + 86400000) {
    timestamp = new Date(
      year - 1,
      month - 1,
      day,
      Number(hours),
      Number(minutes),
      Number(seconds),
      Number(milliseconds.padEnd(3, '0').slice(0, 3))
    ).getTime();
  }
  return timestamp;
}

function combatLogGuidHash(guid: string): number {
  let hash = 5381;
  for (let i = 0; i < guid.length; i++) {
    hash = (Math.imul(hash, 33) + guid.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function getPixelTargetMetadata(guidHash: number): {
  classId: number;
  level: number;
  faction: 'alliance' | 'horde' | 'contested';
} | undefined {
  const metadata = pixelTargetMetadataByGuidHash.get(guidHash);
  if (lastTargetGuidHash === guidHash && lastTargetIsPlayer) {
    return {
      classId: lastTargetClassId || metadata?.classId || 0,
      level: lastTargetLevel || metadata?.level || 0,
      faction: lastTargetFaction !== 'contested'
        ? lastTargetFaction
        : metadata?.faction ?? 'contested'
    };
  }
  return metadata
    ? { classId: metadata.classId, level: metadata.level, faction: metadata.faction }
    : undefined;
}

function resolvePendingCombatEventsFromPixels(): void {
  const now = Date.now();
  for (const [key, pending] of pendingCombatEventsByOpponentGuid) {
    if (pending.expiresAt <= now) {
      pendingCombatEventsByOpponentGuid.delete(key);
      continue;
    }

    const metadata = getPixelTargetMetadata(pending.guidHash);
    if (!metadata?.classId || !metadata.level) continue;

    const event = pending.event.type === 'death'
      ? {
          ...pending.event,
          metadataRefinement: true,
          killerClassId: metadata.classId,
          killerLevel: metadata.level,
          killerFaction: metadata.faction
        }
      : {
          ...pending.event,
          metadataRefinement: true,
          victimClassId: metadata.classId,
          victimLevel: metadata.level,
          victimFaction: metadata.faction
        };
    if (mainWindow) {
      mainWindow.webContents.send('live-tracking:combat-event', event);
      console.log('[Combat Log] Updated PvP event with late pixel class/level data.', {
        type: event.type,
        playerName: event.type === 'death' ? event.killerName : event.victimName,
        classId: metadata.classId,
        level: metadata.level
      });
    }
    pendingCombatEventsByOpponentGuid.delete(key);
  }
}

function hasCombatLogFlag(flags: number, flag: number): boolean {
  return (flags & flag) !== 0;
}

function processCombatLogLine(line: string): void {
  const match = line.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\s+(\d{2}:\d{2}:\d+\.\d+)\s+(.*)$/);
  if (!match) return;
  const fields = parseCombatLogFields(match[5]);
  const subEvent = fields[0];
  const sourceGUID = fields[1] && fields[1] !== 'nil' ? fields[1] : '';
  const rawSourceName = fields[2] && fields[2] !== 'nil' ? fields[2] : '';
  const sourceName = sourceGUID.startsWith('Player-')
    ? normalizeCombatLogPlayerName(rawSourceName)
    : rawSourceName;
  const sourceFlags = Number.parseInt(fields[3] || '0', 0) || 0;
  const destinationGUID = fields[5] && fields[5] !== 'nil' ? fields[5] : '';
  const rawDestinationName = fields[6] && fields[6] !== 'nil' ? fields[6] : '';
  const destinationName = destinationGUID.startsWith('Player-')
    ? normalizeCombatLogPlayerName(rawDestinationName)
    : rawDestinationName;
  const timestamp = parseCombatLogTimestamp(Number(match[1]), Number(match[2]), match[4], match[3] ? Number(match[3]) : undefined);
  if (timestamp < combatLogTrackingStartedAt - 1000) return;

  if (subEvent.endsWith('_DAMAGE') ||
      subEvent === 'DAMAGE_SHIELD' ||
      subEvent === 'DAMAGE_SPLIT' ||
      subEvent === 'SPELL_INSTAKILL') {
    if (destinationGUID && sourceGUID) {
      combatLogDamageByTarget.set(destinationGUID, {
        at: timestamp,
        sourceGUID,
        sourceName,
        sourceFlags,
        targetName: destinationName
      });
    }
    if (timestamp - combatLogLastPrunedAt >= 5000) {
      combatLogLastPrunedAt = timestamp;
      for (const [guid, damage] of combatLogDamageByTarget) {
        if (timestamp - damage.at > 8000) combatLogDamageByTarget.delete(guid);
      }
    }
    return;
  }
  if (subEvent !== 'UNIT_DIED' || !destinationGUID || !destinationGUID.startsWith('Player-')) return;

  const lastDamage = combatLogDamageByTarget.get(destinationGUID);
  const damageIsRecent = lastDamage &&
    timestamp - lastDamage.at >= 0 &&
    timestamp - lastDamage.at <= 8000;
  const damageAssociation = damageIsRecent &&
      ((!sourceGUID || sourceGUID === '0000000000000000') ||
        (!sourceName && sourceGUID === lastDamage?.sourceGUID))
    ? lastDamage
    : undefined;
  const killerGUID = damageAssociation?.sourceGUID ?? sourceGUID;
  const killerName = damageAssociation?.sourceName ?? sourceName;
  const killerFlags = damageAssociation?.sourceFlags ?? sourceFlags;
  combatLogDamageByTarget.delete(destinationGUID);
  const isPlayerControlledKiller = killerGUID.startsWith('Player-') ||
    hasCombatLogFlag(killerFlags, 0x100) ||
    hasCombatLogFlag(killerFlags, 0x400);
  if (!killerGUID || killerGUID === destinationGUID) return;
  if (!isPlayerControlledKiller) {
    if (combatLogGuidHash(destinationGUID) === lastPlayerGuidHash) {
      console.log('[Combat Log] Ignoring local player death; the final blow was not player-controlled.', {
        killer: killerName || killerGUID
      });
    }
    return;
  }
  if (lastPixelIsPvpInstance ||
      !lastPlayerGuidHash ||
      Date.now() - lastPixelPositionAt > 1500) {
    return;
  }

  const killerGuidHash = combatLogGuidHash(killerGUID);
  const victimGuidHash = combatLogGuidHash(destinationGUID);
  const targetMatchesKiller = lastTargetGuidHash !== 0 &&
    lastTargetGuidHash === killerGuidHash;
  const targetMatchesVictim = lastTargetGuidHash !== 0 &&
    lastTargetGuidHash === victimGuidHash;
  const killerPixelMetadata = getPixelTargetMetadata(killerGuidHash);
  const victimPixelMetadata = getPixelTargetMetadata(victimGuidHash);
  const type = victimGuidHash === lastPlayerGuidHash
    ? 'death'
    : killerGuidHash === lastPlayerGuidHash || killerGuidHash === lastPetGuidHash
      ? 'kill'
      : null;
  if (!type) return;

  const deathKey = `${timestamp}:${destinationGUID}`;
  if (recentCombatLogDeaths.has(deathKey)) return;
  recentCombatLogDeaths.set(deathKey, timestamp);
  for (const [key, seenAt] of recentCombatLogDeaths) {
    if (timestamp - seenAt > 120000) recentCombatLogDeaths.delete(key);
  }
  for (const [guid, damage] of combatLogDamageByTarget) {
    if (timestamp - damage.at > 8000) combatLogDamageByTarget.delete(guid);
  }

  const resolvedKillerName = killerName || 'Unknown';
  const resolvedVictimName = destinationName || lastDamage?.targetName || 'Unknown';
  console.log(`[Combat Log] Detected local player ${type}: ${resolvedKillerName} -> ${resolvedVictimName}.`);
  const opponentPixelMetadata = type === 'death' ? killerPixelMetadata : victimPixelMetadata;
  if (opponentPixelMetadata) {
    console.log('[Combat Log] Opponent details matched from pixel target history:', {
      name: type === 'death' ? resolvedKillerName : resolvedVictimName,
      classId: opponentPixelMetadata.classId,
      level: opponentPixelMetadata.level,
      faction: opponentPixelMetadata.faction
    });
  }
  const combatEvent: CombatLogPixelEvent = {
    type,
    killerName: resolvedKillerName,
    victimName: resolvedVictimName,
    killerClassId: type === 'kill'
      ? lastPlayerClassId
      : killerPixelMetadata?.classId ?? (targetMatchesKiller && lastTargetIsPlayer ? lastTargetClassId : 0),
    victimClassId: type === 'death'
      ? lastPlayerClassId
      : victimPixelMetadata?.classId ?? (targetMatchesVictim && lastTargetIsPlayer ? lastTargetClassId : 0),
    killerLevel: type === 'kill'
      ? lastPlayerLevel
      : killerPixelMetadata?.level ?? (targetMatchesKiller ? lastTargetLevel : 0),
    victimLevel: type === 'death'
      ? lastPlayerLevel
      : victimPixelMetadata?.level ?? (targetMatchesVictim ? lastTargetLevel : 0),
    killerFaction: type === 'kill'
      ? lastPlayerFaction
      : killerPixelMetadata?.faction ?? (targetMatchesKiller && lastTargetIsPlayer ? lastTargetFaction : 'contested'),
    victimFaction: type === 'death'
      ? lastPlayerFaction
      : victimPixelMetadata?.faction ?? (targetMatchesVictim && lastTargetIsPlayer ? lastTargetFaction : 'contested'),
    timestamp
  };
  if (mainWindow) {
    mainWindow.webContents.send('live-tracking:combat-event', combatEvent);
    const opponentMetadata = type === 'death' ? killerPixelMetadata : victimPixelMetadata;
    const opponentGuidHash = type === 'death' ? killerGuidHash : victimGuidHash;
    if ((!opponentMetadata?.classId || !opponentMetadata.level) && opponentGuidHash) {
      const key = `${timestamp}:${destinationGUID}`;
      pendingCombatEventsByOpponentGuid.set(key, {
        guidHash: opponentGuidHash,
        expiresAt: Date.now() + 15 * 60 * 1000,
        event: combatEvent
      });
      console.log('[Combat Log] Waiting for pixel target history to fill the opponent class and level.', {
        name: type === 'death' ? resolvedKillerName : resolvedVictimName,
        guidHash: opponentGuidHash
      });
      while (pendingCombatEventsByOpponentGuid.size > 100) {
        const oldestKey = pendingCombatEventsByOpponentGuid.keys().next().value;
        if (oldestKey === undefined) break;
        pendingCombatEventsByOpponentGuid.delete(oldestKey);
      }
    }
  }
}

function pollCombatLogFile(): void {
  try {
    const activePath = findNewestCombatLog(combatLogLogsDirectory);
    if (activePath !== combatLogFilePath) {
      combatLogFilePath = activePath;
      combatLogLastPosition = 0;
      combatLogPartialLine = '';
      combatLogDamageByTarget.clear();
      console.log(`[Combat Log] Following ${path.basename(activePath)}.`);
    }

    const stats = fs.statSync(combatLogFilePath);
    if (stats.size < combatLogLastPosition) {
      combatLogLastPosition = 0;
      combatLogPartialLine = '';
      combatLogDamageByTarget.clear();
    }
    if (stats.size === combatLogLastPosition) return;

    const bytesToRead = stats.size - combatLogLastPosition;
    const buffer = Buffer.alloc(bytesToRead);
    const fd = fs.openSync(combatLogFilePath, 'r');
    let bytesRead: number;
    try {
      bytesRead = fs.readSync(fd, buffer, 0, bytesToRead, combatLogLastPosition);
    } finally {
      fs.closeSync(fd);
    }
    combatLogLastPosition += bytesRead;
    const text = combatLogPartialLine + buffer.subarray(0, bytesRead).toString('utf8');
    const lines = text.split(/\r?\n/);
    combatLogPartialLine = lines.pop() ?? '';
    for (const line of lines) {
      if (line) processCombatLogLine(line);
    }
    lastCombatLogError = null;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message !== lastCombatLogError) {
      console.error('[Combat Log] Poll failed:', error);
      lastCombatLogError = message;
    }
  }
}

ipcMain.handle('live-tracking:combatlog:start', async (_event, config: any) => {
  if (combatLogPollInterval) clearInterval(combatLogPollInterval);
  combatLogPollInterval = null;
  combatLogLogsDirectory = resolveWowCombatLogsDirectory(config);
  combatLogFilePath = findNewestCombatLog(combatLogLogsDirectory);
  combatLogLastPosition = fs.statSync(combatLogFilePath).size;
  combatLogPartialLine = '';
  combatLogTrackingStartedAt = Date.now();
  combatLogLastPrunedAt = combatLogTrackingStartedAt;
  combatLogDamageByTarget.clear();
  recentCombatLogDeaths.clear();
  pendingCombatEventsByOpponentGuid.clear();
  lastCombatLogError = null;
  console.log(`[Combat Log] Tracking new events in ${path.basename(combatLogFilePath)}.`);
  combatLogPollInterval = setInterval(pollCombatLogFile, 60000);
  return { success: true };
});

ipcMain.handle('live-tracking:combatlog:stop', async () => {
  if (combatLogPollInterval) clearInterval(combatLogPollInterval);
  combatLogPollInterval = null;
  combatLogFilePath = '';
  combatLogLogsDirectory = '';
  combatLogLastPosition = 0;
  combatLogPartialLine = '';
  combatLogDamageByTarget.clear();
  recentCombatLogDeaths.clear();
  pendingCombatEventsByOpponentGuid.clear();
  return { success: true };
});

ipcMain.handle('live-tracking:combatlog:test', async (_event, config: any) => {
  try {
    const logsDirectory = resolveWowCombatLogsDirectory(config);
    findNewestCombatLog(logsDirectory);
    return true;
  } catch (error) {
    console.warn('[Combat Log] Connection test failed:', error);
    return false;
  }
});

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
                  class: match[10] || '',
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
  if (combatLogPollInterval) clearInterval(combatLogPollInterval);
});
});
