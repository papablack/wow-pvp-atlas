import { app, BrowserWindow, ipcMain, shell, dialog, desktopCapturer } from 'electron';
import { Repository } from 'typeorm';
import { initializeDatabase, dataSource, eventRepository, appSettingRepository, toPvPEventEntity, PvPEventEntity } from './database';
import { Store } from './store';
import { ensureAddonInstalled } from './addon';
import { resolveWowGameFolder, resolveWowChatLogPath, resolveWowCombatLogsDirectory, findNewestCombatLog } from './path-utils';
import { PIXEL_PROTOCOL_V4_TARGET_COUNT, PIXEL_PROTOCOL_V4_PIXEL_COUNT, pixelTargetMetadataByGuidHash, getPrimaryDisplayPixelSize, rememberPixelTargetMetadata, capturePixelPosition } from './pixel';
import { CombatLogPixelEvent, resolvePendingCombatEventsFromPixels, processCombatLogLine, pollCombatLogFile } from './combat-log';
import { syncSavedVariablesToDb } from './saved-vars';

export let mainWindowRef: BrowserWindow | null = null;
let chatLogPollInterval: NodeJS.Timeout | null = null;
let chatLogFilePath = '';
let chatLogLastPosition = 0;
let combatLogPollInterval: NodeJS.Timeout | null = null;
let combatLogFilePath = '';
let combatLogLastPosition = 0;
let combatLogLogsDirectory = '';
let combatLogTrackingStartedAt = 0;
let combatLogLastPrunedAt = 0;
let combatLogPartialLine = '';
let combatLogDamageByTarget = new Map<string, { at: number; sourceGUID: string; sourceName: string; sourceFlags: number; targetName: string; }>();
let recentCombatLogDeaths = new Map<string, number>();
let lastCombatLogError: string | null = null;
let pendingCombatEventsByOpponentGuid = new Map<string, { guidHash: number; expiresAt: number; event: CombatLogPixelEvent; }>();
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
let pixelCaptureInterval: NodeJS.Timeout | null = null;
let pixelCaptureWindowId: string | null = null;

// Store handlers
ipcMain.handle('store:get', (_event, key: string) => Store.get(key));
ipcMain.handle('store:set', (_event, key: string, value: any) => Store.set(key, value));
ipcMain.handle('store:delete', (_event, key: string) => Store.delete(key));
ipcMain.handle('store:clear', () => Store.clear());
ipcMain.handle('store:has', (_event, key: string) => Store.has(key));

ipcMain.handle('dialog:select-wow-directory', async () => {
  const options = { title: 'Select World of Warcraft directory', properties: ['openDirectory'] as Array<'openDirectory'> };
  const result = mainWindowRef ? await dialog.showOpenDialog(mainWindowRef, options) : await dialog.showOpenDialog(options);
  return result.canceled ? null : result.filePaths[0] ?? null;
});

ipcMain.handle('db:initialize', async () => { await initializeDatabase(); return { success: true }; });

ipcMain.handle('db:getSetting', async (_event, key: string) => {
  if (!key) throw new Error('A setting key is required');
  await initializeDatabase();
  const setting = await appSettingRepository!.findOne({ where: { key } });
  return setting?.value;
});

ipcMain.handle('db:setSetting', async (_event, key: string, value: string) => {
  if (!key) throw new Error('A setting key is required');
  if (typeof value !== 'string') throw new Error('Setting values must be strings');
  await initializeDatabase();
  const setting = await appSettingRepository!.findOne({ where: { key } });
  if (setting) setting.value = value;
  await appSettingRepository!.save(setting ?? { key, value });
  return { success: true };
});

ipcMain.handle('savedvars:sync', async (_event, config: any) => {
  return await syncSavedVariablesToDb(config);
});

ipcMain.handle('db:addEvent', async (_event, event: any) => {
  await initializeDatabase();
  const entity = eventRepository!.create(toPvPEventEntity(event)) as unknown as PvPEventEntity;
  await eventRepository!.save(entity);
  return { success: true, id: entity.id };
});

ipcMain.handle('db:addEvents', async (_event, events: any[]) => {
  await initializeDatabase();
  const entities = events.map(e => eventRepository!.create(toPvPEventEntity(e))) as unknown as PvPEventEntity[];
  await eventRepository!.save(entities);
  return { success: true, count: entities.length };
});

ipcMain.handle('db:getAllEvents', async () => {
  await initializeDatabase();
  const entities = await eventRepository!.find({ order: { timestamp: 'DESC' } });
  return entities.map(e => ({ id: e.id, type: e.type, timestamp: e.timestamp.getTime(), zoneId: e.zoneId, zoneName: e.zoneName, continent: e.continent, subZone: e.subZone, victim: { name: e.victimName, class: e.victimClass, level: e.victimLevel, faction: e.victimFaction, realm: e.victimRealm, guild: e.victimGuild }, opponent: { name: e.opponentName, class: e.opponentClass, level: e.opponentLevel, faction: e.opponentFaction, realm: e.opponentRealm, guild: e.opponentGuild }, deathCoordX: e.deathCoordX, deathCoordY: e.deathCoordY, deathRawX: e.deathRawX, deathRawY: e.deathRawY, positionMapId: e.positionMapId, positionRawX: e.positionRawX, positionRawY: e.positionRawY, positionContinentKey: e.positionContinentKey, positionContinentX: e.positionContinentX, positionContinentY: e.positionContinentY, honorGained: e.honorGained, isHonorableKill: e.isHonorableKill, isDishonorableKill: e.isDishonorableKill, isGroupKill: e.isGroupKill, groupMembers: e.groupMembers, source: e.source, confidence: e.confidence }));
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
  if (filters.searchQuery) { const q = '%' + filters.searchQuery.toLowerCase() + '%'; query.andWhere('(LOWER(event.victimName) LIKE :q OR LOWER(event.opponentName) LIKE :q OR LOWER(event.zoneName) LIKE :q OR LOWER(event.victimGuild) LIKE :q OR LOWER(event.opponentGuild) LIKE :q)', { q }); }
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
  const kills = events.filter(e => e.type === 'kill');
  const deaths = events.filter(e => e.type === 'death');
  const honorableKills = kills.filter(k => k.isHonorableKill).length;
  const dishonorableKills = kills.filter(k => k.isDishonorableKill).length;
  const totalHonorGained = kills.reduce((sum, k) => sum + (k.honorGained || 0), 0);
  const zoneKillCounts: Record<string, number> = {};
  for (const e of events) zoneKillCounts[e.zoneId] = (zoneKillCounts[e.zoneId] || 0) + 1;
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
  return { totalKills: kills.length, totalDeaths: deaths.length, kdRatio: deaths.length > 0 ? kills.length / deaths.length : kills.length, honorableKills, dishonorableKills, totalHonorGained, favoriteZone, favoriteTargetClass, mostActiveLevel: null, killsByZone: {}, deathsByZone: {}, killsByClass, deathsByClass, killsByLevel: {}, deathsByLevel: {}, timeline };
});

ipcMain.handle('db:exportEvents', async () => {
  await initializeDatabase();
  const entities = await eventRepository!.find({ order: { timestamp: 'DESC' } });
  return JSON.stringify(entities, null, 2);
});

ipcMain.handle('db:importEvents', async (_event, json: string) => {
  await initializeDatabase();
  try {
    const events = JSON.parse(json);
    if (!Array.isArray(events)) return { success: false, imported: 0 };
    let imported = 0;
    for (const event of events) {
      const existing = await eventRepository!.findOne({ where: { id: event.id } });
      if (!existing) { const entity = eventRepository!.create(toPvPEventEntity(event)); await eventRepository!.save(entity); imported++; }
    }
    return { success: true, imported };
  } catch (e) { console.error('Failed to import events:', e); return { success: false, imported: 0, error: String(e) }; }
});

ipcMain.handle('addon:ensure-installed', async (_event, config: any) => {
  return await ensureAddonInstalled(config);
});

ipcMain.handle('app:get-path', () => app.getAppPath());
ipcMain.handle('app:get-user-data-path', () => app.getPath('userData'));
ipcMain.handle('app:get-exe-dir-path', () => { const { dirname } = require('node:path'); return dirname(app.getPath('exe')); });
ipcMain.handle('app:get-temp-path', () => app.getPath('temp'));
ipcMain.handle('shell:open-external', (_event, url: string) => shell.openExternal(url));
ipcMain.handle('shell:show-item-in-folder', (_event, p: string) => shell.showItemInFolder(p));
ipcMain.handle('shell:open-path', (_event, p: string) => shell.openPath(p));

ipcMain.handle('app:quit', () => app.quit());
ipcMain.handle('app:minimize', () => mainWindowRef?.minimize());
ipcMain.handle('app:maximize', () => { if (mainWindowRef?.isMaximized()) mainWindowRef.unmaximize(); else mainWindowRef?.maximize(); });
ipcMain.handle('app:isMaximized', () => mainWindowRef?.isMaximized() ?? false);

ipcMain.handle('live-tracking:find-window', async (_event, config: any) => {
  try {
    const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } });
    const source = sources.find(candidate => (config.titlePatterns || []).some((pattern: string) => candidate.name.includes(pattern)));
    if (!source) { console.warn('[Pixel Monitor] No WoW window matched:', config.titlePatterns); return null; }
    console.log('[Pixel Monitor] Found WoW window "' + source.name + '" (' + source.id + ').');
    return source.id;
  } catch (error) { console.error('Error finding WoW window:', error); return null; }
});

ipcMain.handle('live-tracking:find-wow-path', async (_event, customPath?: string) => {
  try {
    const fs = await import('node:fs');
    const path = await import('node:path');
    if (customPath && fs.existsSync(customPath) && fs.statSync(customPath).isDirectory()) {
      const selectedPath = path.resolve(customPath);
      const selectedFolder = path.basename(selectedPath).toLowerCase();
      return selectedFolder === '_retail_' || selectedFolder === '_forever_' ? path.dirname(selectedPath) : selectedPath;
    }
    const homeDir = app.getPath('home');
    const possiblePaths = [homeDir + '/Games/World of Warcraft', homeDir + '/Program Files (x86)/World of Warcraft', homeDir + '/Program Files/World of Warcraft', homeDir + '/Applications/World of Warcraft'];
    for (const basePath of possiblePaths) { if (fs.existsSync(basePath) && fs.statSync(basePath).isDirectory()) return basePath; }
    return null;
  } catch (error) { console.error('Error finding WoW path:', error); return null; }
});

ipcMain.handle('live-tracking:pixel:start', async (_event, config: any) => {
  try {
    if (pixelCaptureInterval) { clearInterval(pixelCaptureInterval); pixelCaptureInterval = null; }
    pixelCaptureWindowId = null;
    lastPixelIsPvpInstance = false; lastPixelPositionAt = 0;
    lastPlayerGuidHash = 0; lastPetGuidHash = 0; lastPlayerClassId = 0; lastPlayerLevel = 0; lastPlayerFaction = 'contested';
    lastTargetGuidHash = 0; lastTargetClassId = 0; lastTargetLevel = 0; lastTargetFaction = 'contested'; lastTargetIsPlayer = false;
    const windowId = String(config.windowId || '');
    if (!windowId) throw new Error('WoW window ID is required for pixel capture');
    const thumbnailSize = getPrimaryDisplayPixelSize();
    console.log('[Pixel Bridge] Primary display: ' + thumbnailSize.width + 'x' + thumbnailSize.height + '.');
    const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize });
    const targetSource = sources.find(source => source.id === windowId);
    if (!targetSource) throw new Error('WoW window source not found: ' + windowId);
    pixelCaptureWindowId = targetSource.id;
    const captureWindowId = targetSource.id;
    let captureInProgress = false; let missingSourceLogged = false; let frameDetected = false; let noFrameLogged = false;
    let lastCaptureError: string | null = null; const captureStartedAt = Date.now();
    const capture = async () => {
      if (captureInProgress || pixelCaptureWindowId !== captureWindowId) return;
      captureInProgress = true;
      try {
        const currentSources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: getPrimaryDisplayPixelSize() });
        if (pixelCaptureWindowId !== captureWindowId) return;
        const currentSource = currentSources.find(source => source.id === captureWindowId);
        if (!currentSource) { if (!missingSourceLogged) { console.warn('Pixel capture cannot find the WoW window; waiting for it to become available.'); missingSourceLogged = true; } return; }
        missingSourceLogged = false;
        const position = capturePixelPosition(currentSource, config);
        lastCaptureError = null;
        if (position && mainWindowRef) {
          const isPvpInstance = position.isPvpInstance === true;
          if (isPvpInstance !== lastPixelIsPvpInstance) combatLogDamageByTarget.clear();
          lastPixelIsPvpInstance = isPvpInstance; lastPixelPositionAt = Date.now();
          lastPlayerGuidHash = position.playerGuidHash || 0; lastPetGuidHash = position.petGuidHash || 0;
          lastPlayerClassId = position.playerClassId || 0; lastPlayerLevel = position.level || 0;
          lastPlayerFaction = position.faction || 'contested';
          lastTargetGuidHash = position.targetGuidHash || 0; lastTargetClassId = position.targetClassId || 0;
          lastTargetLevel = position.targetLevel || 0; lastTargetFaction = position.targetFaction || 'contested';
          lastTargetIsPlayer = position.targetIsPlayer === true;
          for (const target of position.hostileTargets || []) rememberPixelTargetMetadata(target.guidHash, target.classId, target.level, target.faction);
          if (lastTargetIsPlayer) rememberPixelTargetMetadata(lastTargetGuidHash, lastTargetClassId, lastTargetLevel, lastTargetFaction);
          resolvePendingCombatEventsFromPixels({ lastTargetGuidHash, lastTargetIsPlayer, lastTargetClassId, lastTargetLevel, lastTargetFaction, pixelTargetMetadataByGuidHash, pendingCombatEventsByOpponentGuid, mainWindow: mainWindowRef });
          if (!frameDetected) { frameDetected = true; console.log('[Pixel Bridge] Addon frame detected; position and player identity are being read.'); }
          noFrameLogged = false;
          mainWindowRef.webContents.send('live-tracking:position', position);
        } else if (!frameDetected && !noFrameLogged && Date.now() - captureStartedAt >= 5000) { noFrameLogged = true; console.warn('[Pixel Bridge] No addon frame detected yet. Confirm the addon is loaded and visible in WoW.'); }
      } catch (error) { const message = error instanceof Error ? error.message : String(error); if (message !== lastCaptureError) { console.error('[Pixel Bridge] Capture error:', error); lastCaptureError = message; } } finally { captureInProgress = false; }
    };
    console.log('Pixel bridge started for "' + targetSource.name + '" (' + (config.intervalMs || 200) + 'ms interval).');
    await capture();
    pixelCaptureInterval = setInterval(() => { void capture(); }, config.intervalMs || 200);
    return { success: true, windowId: targetSource.id };
  } catch (error) { console.error('Failed to start pixel bridge:', error); throw error; }
});

ipcMain.handle('live-tracking:pixel:stop', async () => {
  if (pixelCaptureInterval) { clearInterval(pixelCaptureInterval); pixelCaptureInterval = null; }
  pixelCaptureWindowId = null;
  return { success: true };
});

ipcMain.handle('live-tracking:pixel:capture', async () => {
  if (pixelCaptureWindowId) return { success: true };
  return { success: false, error: 'No active pixel capture' };
});

ipcMain.handle('live-tracking:pixel:test', async (_event, config: any = {}) => {
  try {
    const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: getPrimaryDisplayPixelSize() });
    const source = sources.find(candidate => ['World of Warcraft', 'WoW', 'WOW'].some(pattern => candidate.name.includes(pattern)));
    if (!source) return false;
    return capturePixelPosition(source, { captureRegion: config.captureRegion || { x: 0, y: 0 }, colorTolerance: config.colorTolerance ?? 2 }) !== null;
  } catch (error) { console.error('[Pixel Bridge] Connection test failed:', error); return false; }
});

ipcMain.handle('live-tracking:combatlog:start', async (_event, config: any) => {
  if (combatLogPollInterval) { clearInterval(combatLogPollInterval); combatLogPollInterval = null; }
  combatLogLogsDirectory = resolveWowCombatLogsDirectory(config);
  combatLogFilePath = findNewestCombatLog(combatLogLogsDirectory);
  combatLogLastPosition = require('node:fs').statSync(combatLogFilePath).size;
  combatLogPartialLine = ''; combatLogTrackingStartedAt = Date.now(); combatLogLastPrunedAt = combatLogTrackingStartedAt;
  combatLogDamageByTarget.clear(); recentCombatLogDeaths.clear(); pendingCombatEventsByOpponentGuid.clear(); lastCombatLogError = null;
  console.log('[Combat Log] Tracking new events in ' + require('node:path').basename(combatLogFilePath) + '.');
  combatLogPollInterval = setInterval(() => pollCombatLogFile({ combatLogFilePath, combatLogLastPosition: combatLogLastPosition, combatLogPartialLine: combatLogPartialLine, combatLogLogsDirectory: combatLogLogsDirectory, combatLogTrackingStartedAt: combatLogTrackingStartedAt, combatLogLastPrunedAt: combatLogLastPrunedAt, lastPixelIsPvpInstance: lastPixelIsPvpInstance, lastPlayerGuidHash: lastPlayerGuidHash, lastPetGuidHash: lastPetGuidHash, lastPixelPositionAt: lastPixelPositionAt, lastTargetGuidHash: lastTargetGuidHash, lastTargetIsPlayer: lastTargetIsPlayer, lastTargetClassId: lastTargetClassId, lastTargetLevel: lastTargetLevel, lastTargetFaction: lastTargetFaction, lastPlayerClassId: lastPlayerClassId, lastPlayerLevel: lastPlayerLevel, lastPlayerFaction: lastPlayerFaction, pixelTargetMetadataByGuidHash: pixelTargetMetadataByGuidHash, combatLogDamageByTarget: combatLogDamageByTarget, recentCombatLogDeaths: recentCombatLogDeaths, pendingCombatEventsByOpponentGuid: pendingCombatEventsByOpponentGuid, lastCombatLogError: lastCombatLogError, mainWindow: mainWindowRef }), 60000);
  return { success: true };
});

ipcMain.handle('live-tracking:combatlog:stop', async () => {
  if (combatLogPollInterval) { clearInterval(combatLogPollInterval); combatLogPollInterval = null; }
  combatLogFilePath = ''; combatLogLogsDirectory = ''; combatLogLastPosition = 0; combatLogPartialLine = '';
  combatLogDamageByTarget.clear(); recentCombatLogDeaths.clear(); pendingCombatEventsByOpponentGuid.clear();
  return { success: true };
});

ipcMain.handle('live-tracking:combatlog:test', async (_event, config: any) => {
  try { const logsDirectory = resolveWowCombatLogsDirectory(config); findNewestCombatLog(logsDirectory); return true; } catch (error) { console.warn('[Combat Log] Connection test failed:', error); return false; }
});

ipcMain.handle('live-tracking:chatlog:start', async (_event, config: any) => {
  try {
    if (chatLogPollInterval) { clearInterval(chatLogPollInterval); chatLogPollInterval = null; }
    chatLogFilePath = ''; chatLogLastPosition = 0;
    const fs = await import('node:fs');
    const logPath = await resolveWowChatLogPath(config);
    chatLogFilePath = logPath; const stats = fs.statSync(logPath); chatLogLastPosition = stats.size;
    const regex = new RegExp(config.parseRegex);
    chatLogPollInterval = setInterval(() => {
      try { const stats = fs.statSync(chatLogFilePath); if (stats.size > chatLogLastPosition) { const fd = fs.openSync(chatLogFilePath, 'r'); const buffer = Buffer.alloc(stats.size - chatLogLastPosition); fs.readSync(fd, buffer, 0, buffer.length, chatLogLastPosition); fs.closeSync(fd); const newContent = buffer.toString('utf-8'); const lines = newContent.split('\n'); for (const line of lines) { if (line.includes(config.logPrefix)) { const match = line.match(new RegExp(config.parseRegex)); if (match && mainWindowRef) { mainWindowRef.webContents.send('live-tracking:position', { mapId: parseInt(match[1]), x: parseInt(match[2]), y: parseInt(match[3]), rawX: parseInt(match[2]) / 1000000, rawY: parseInt(match[3]) / 1000000, zone: match[4] || '', subZone: match[5] || '', playerName: match[6] || '', realm: match[7] || '', faction: match[8] || '', level: parseInt(match[9]) || 0, class: match[10] || '', timestamp: parseInt(match[11]) * 1000, source: 'chatlog', confidence: 1.0 }); } } } chatLogLastPosition = stats.size; } } catch (error) { console.error('Chat log poll error:', error); } }, config.pollIntervalMs || 1000);
    return { success: true };
  } catch (error) { console.error('Failed to start chat log bridge:', error); throw error; }
});

ipcMain.handle('live-tracking:chatlog:stop', async () => {
  if (chatLogPollInterval) { clearInterval(chatLogPollInterval); chatLogPollInterval = null; }
  chatLogFilePath = ''; chatLogLastPosition = 0; return { success: true };
});

ipcMain.handle('live-tracking:chatlog:poll', async () => { return { success: true }; });

ipcMain.handle('live-tracking:chatlog:test', async (_event, config: any) => {
  try { await resolveWowChatLogPath(config); return true; } catch { return false; }
});