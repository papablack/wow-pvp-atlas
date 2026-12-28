import * as fs from 'node:fs';
import * as path from 'node:path';

export let combatLogPollInterval: NodeJS.Timeout | null = null;
export let combatLogFilePath = '';
export let combatLogLastPosition = 0;
export let combatLogPartialLine = '';
export let combatLogLogsDirectory = '';
export let combatLogTrackingStartedAt = 0;
export let combatLogLastPrunedAt = 0;
export let lastCombatLogError: string | null = null;

export const combatLogDamageByTarget = new Map<string, {
  at: number;
  sourceGUID: string;
  sourceName: string;
  sourceFlags: number;
  targetName: string;
}>();

export const recentCombatLogDeaths = new Map<string, number>();

export type CombatLogPixelEvent = {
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

export const pendingCombatEventsByOpponentGuid = new Map<string, {
  guidHash: number;
  expiresAt: number;
  event: CombatLogPixelEvent;
}>();

export function parseCombatLogFields(line: string): string[] {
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

export function normalizeCombatLogPlayerName(name: string): string {
  return name
    .replace(/-PvP-[^-]+$/i, '')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseCombatLogTimestamp(month: number, day: number, time: string, logYear?: number): number {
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

export function combatLogGuidHash(guid: string): number {
  let hash = 5381;
  for (let i = 0; i < guid.length; i++) {
    hash = (Math.imul(hash, 33) + guid.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getPixelTargetMetadata(guidHash: number, pixelState: {
  lastTargetGuidHash: number; lastTargetIsPlayer: boolean; lastTargetClassId: number;
  lastTargetLevel: number; lastTargetFaction: 'alliance' | 'horde' | 'contested';
  pixelTargetMetadataByGuidHash: Map<number, { classId: number; level: number; faction: 'alliance' | 'horde' | 'contested'; capturedAt: number; }>;
}): { classId: number; level: number; faction: 'alliance' | 'horde' | 'contested'; } | undefined {
  const metadata = pixelState.pixelTargetMetadataByGuidHash.get(guidHash);
  if (pixelState.lastTargetGuidHash === guidHash && pixelState.lastTargetIsPlayer) {
    return { classId: pixelState.lastTargetClassId || metadata?.classId || 0, level: pixelState.lastTargetLevel || metadata?.level || 0, faction: pixelState.lastTargetFaction !== 'contested' ? pixelState.lastTargetFaction : metadata?.faction ?? 'contested' };
  }
  return metadata ? { classId: metadata.classId, level: metadata.level, faction: metadata.faction } : undefined;
}

export function hasCombatLogFlag(flags: number, flag: number): boolean {
  return (flags & flag) !== 0;
}

export function resolvePendingCombatEventsFromPixels(pixelState: {
  lastTargetGuidHash: number; lastTargetIsPlayer: boolean; lastTargetClassId: number;
  lastTargetLevel: number; lastTargetFaction: 'alliance' | 'horde' | 'contested';
  pixelTargetMetadataByGuidHash: Map<number, { classId: number; level: number; faction: 'alliance' | 'horde' | 'contested'; capturedAt: number; }>;
  pendingCombatEventsByOpponentGuid: Map<string, { guidHash: number; expiresAt: number; event: CombatLogPixelEvent; }>;
  mainWindow: { webContents: { send: (channel: string, event: any) => void; } } | null;
}): void {
  const now = Date.now();
  for (const [key, pending] of pendingCombatEventsByOpponentGuid) {
    if (pending.expiresAt <= now) { pendingCombatEventsByOpponentGuid.delete(key); continue; }
    const metadata = getPixelTargetMetadata(pending.guidHash, pixelState);
    if (!metadata?.classId || !metadata.level) continue;
    const event = pending.event.type === 'death'
      ? { ...pending.event, metadataRefinement: true, killerClassId: metadata.classId, killerLevel: metadata.level, killerFaction: metadata.faction }
      : { ...pending.event, metadataRefinement: true, victimClassId: metadata.classId, victimLevel: metadata.level, victimFaction: metadata.faction };
    if (pixelState.mainWindow) {
      pixelState.mainWindow.webContents.send('live-tracking:combat-event', event);
      console.log('[Combat Log] Updated PvP event with late pixel class/level data.', { type: event.type, playerName: event.type === 'death' ? event.killerName : event.victimName, classId: metadata.classId, level: metadata.level });
    }
    pendingCombatEventsByOpponentGuid.delete(key);
  }
}

export function processCombatLogLine(line: string, state: {
  combatLogTrackingStartedAt: number; combatLogLastPrunedAt: number;
  combatLogDamageByTarget: Map<string, { at: number; sourceGUID: string; sourceName: string; sourceFlags: number; targetName: string; }>;
  recentCombatLogDeaths: Map<string, number>;
  lastPixelIsPvpInstance: boolean; lastPlayerGuidHash: number; lastPetGuidHash: number; lastPixelPositionAt: number;
  lastTargetGuidHash: number; lastTargetIsPlayer: boolean; lastTargetClassId: number; lastTargetLevel: number; lastTargetFaction: 'alliance' | 'horde' | 'contested';
  lastPlayerClassId: number; lastPlayerLevel: number; lastPlayerFaction: 'alliance' | 'horde' | 'contested';
  pixelTargetMetadataByGuidHash: Map<number, { classId: number; level: number; faction: 'alliance' | 'horde' | 'contested'; capturedAt: number; }>;
  pendingCombatEventsByOpponentGuid: Map<string, { guidHash: number; expiresAt: number; event: CombatLogPixelEvent; }>;
  mainWindow: { webContents: { send: (channel: string, event: any) => void; } } | null;
}): void {
  const match = line.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\s+(\d{2}:\d{2}:\d+\.\d+)\s+(.*)$/);
  if (!match) return;
  const fields = parseCombatLogFields(match[5]);
  const subEvent = fields[0];
  const sourceGUID = fields[1] && fields[1] !== 'nil' ? fields[1] : '';
  const rawSourceName = fields[2] && fields[2] !== 'nil' ? fields[2] : '';
  const sourceName = sourceGUID.startsWith('Player-') ? normalizeCombatLogPlayerName(rawSourceName) : rawSourceName;
  const sourceFlags = Number.parseInt(fields[3] || '0', 0) || 0;
  const destinationGUID = fields[5] && fields[5] !== 'nil' ? fields[5] : '';
  const rawDestinationName = fields[6] && fields[6] !== 'nil' ? fields[6] : '';
  const destinationName = destinationGUID.startsWith('Player-') ? normalizeCombatLogPlayerName(rawDestinationName) : rawDestinationName;
  const timestamp = parseCombatLogTimestamp(Number(match[1]), Number(match[2]), match[4], match[3] ? Number(match[3]) : undefined);
  if (timestamp < state.combatLogTrackingStartedAt - 1000) return;
  if (subEvent.endsWith('_DAMAGE') || subEvent === 'DAMAGE_SHIELD' || subEvent === 'DAMAGE_SPLIT' || subEvent === 'SPELL_INSTAKILL') {
    if (destinationGUID && sourceGUID) state.combatLogDamageByTarget.set(destinationGUID, { at: timestamp, sourceGUID, sourceName, sourceFlags, targetName: destinationName });
    if (timestamp - state.combatLogLastPrunedAt >= 5000) {
      state.combatLogLastPrunedAt = timestamp;
      for (const [guid, damage] of state.combatLogDamageByTarget) { if (timestamp - damage.at > 8000) state.combatLogDamageByTarget.delete(guid); }
    }
    return;
  }
  if (subEvent !== 'UNIT_DIED' || !destinationGUID || !destinationGUID.startsWith('Player-')) return;
  const lastDamage = state.combatLogDamageByTarget.get(destinationGUID);
  const damageIsRecent = lastDamage && timestamp - lastDamage.at >= 0 && timestamp - lastDamage.at <= 8000;
  const damageAssociation = damageIsRecent && ((!sourceGUID || sourceGUID === '0000000000000000') || (!sourceName && sourceGUID === lastDamage?.sourceGUID)) ? lastDamage : undefined;
  const killerGUID = damageAssociation?.sourceGUID ?? sourceGUID;
  const killerName = damageAssociation?.sourceName ?? sourceName;
  const killerFlags = damageAssociation?.sourceFlags ?? sourceFlags;
  state.combatLogDamageByTarget.delete(destinationGUID);
  const isPlayerControlledKiller = killerGUID.startsWith('Player-') || hasCombatLogFlag(killerFlags, 0x100) || hasCombatLogFlag(killerFlags, 0x400);
  if (!killerGUID || killerGUID === destinationGUID) return;
  if (!isPlayerControlledKiller) {
    if (combatLogGuidHash(destinationGUID) === state.lastPlayerGuidHash) console.log('[Combat Log] Ignoring local player death; the final blow was not player-controlled.', { killer: killerName || killerGUID });
    return;
  }
  if (state.lastPixelIsPvpInstance || !state.lastPlayerGuidHash || Date.now() - state.lastPixelPositionAt > 1500) return;
  const killerGuidHash = combatLogGuidHash(killerGUID);
  const victimGuidHash = combatLogGuidHash(destinationGUID);
  const targetMatchesKiller = state.lastTargetGuidHash !== 0 && state.lastTargetGuidHash === killerGuidHash;
  const targetMatchesVictim = state.lastTargetGuidHash !== 0 && state.lastTargetGuidHash === victimGuidHash;
  const killerPixelMetadata = getPixelTargetMetadata(killerGuidHash, { lastTargetGuidHash: state.lastTargetGuidHash, lastTargetIsPlayer: state.lastTargetIsPlayer, lastTargetClassId: state.lastTargetClassId, lastTargetLevel: state.lastTargetLevel, lastTargetFaction: state.lastTargetFaction, pixelTargetMetadataByGuidHash: state.pixelTargetMetadataByGuidHash });
  const victimPixelMetadata = getPixelTargetMetadata(victimGuidHash, { lastTargetGuidHash: state.lastTargetGuidHash, lastTargetIsPlayer: state.lastTargetIsPlayer, lastTargetClassId: state.lastTargetClassId, lastTargetLevel: state.lastTargetLevel, lastTargetFaction: state.lastTargetFaction, pixelTargetMetadataByGuidHash: state.pixelTargetMetadataByGuidHash });
  const type = victimGuidHash === state.lastPlayerGuidHash ? 'death' : killerGuidHash === state.lastPlayerGuidHash || killerGuidHash === state.lastPetGuidHash ? 'kill' : null;
  if (!type) return;
  const deathKey = timestamp + ':' + destinationGUID;
  if (state.recentCombatLogDeaths.has(deathKey)) return;
  state.recentCombatLogDeaths.set(deathKey, timestamp);
  for (const [key, seenAt] of state.recentCombatLogDeaths) { if (timestamp - seenAt > 120000) state.recentCombatLogDeaths.delete(key); }
  for (const [guid, damage] of state.combatLogDamageByTarget) { if (timestamp - damage.at > 8000) state.combatLogDamageByTarget.delete(guid); }
  const resolvedKillerName = killerName || 'Unknown';
  const resolvedVictimName = destinationName || lastDamage?.targetName || 'Unknown';
  console.log('[Combat Log] Detected local player ' + type + ': ' + resolvedKillerName + ' -> ' + resolvedVictimName + '.');
  const opponentPixelMetadata = type === 'death' ? killerPixelMetadata : victimPixelMetadata;
  if (opponentPixelMetadata) console.log('[Combat Log] Opponent details matched from pixel target history:', { name: type === 'death' ? resolvedKillerName : resolvedVictimName, classId: opponentPixelMetadata.classId, level: opponentPixelMetadata.level, faction: opponentPixelMetadata.faction });
  const combatEvent = { type, killerName: resolvedKillerName, victimName: resolvedVictimName, killerClassId: type === 'kill' ? state.lastPlayerClassId : killerPixelMetadata?.classId ?? (targetMatchesKiller && state.lastTargetIsPlayer ? state.lastTargetClassId : 0), victimClassId: type === 'death' ? state.lastPlayerClassId : victimPixelMetadata?.classId ?? (targetMatchesVictim && state.lastTargetIsPlayer ? state.lastTargetClassId : 0), killerLevel: type === 'kill' ? state.lastPlayerLevel : killerPixelMetadata?.level ?? (targetMatchesKiller ? state.lastTargetLevel : 0), victimLevel: type === 'death' ? state.lastPlayerLevel : victimPixelMetadata?.level ?? (targetMatchesVictim ? state.lastTargetLevel : 0), killerFaction: type === 'kill' ? state.lastPlayerFaction : killerPixelMetadata?.faction ?? (targetMatchesKiller && state.lastTargetIsPlayer ? state.lastTargetFaction : 'contested'), victimFaction: type === 'death' ? state.lastPlayerFaction : victimPixelMetadata?.faction ?? (targetMatchesVictim && state.lastTargetIsPlayer ? state.lastTargetFaction : 'contested'), timestamp };
  if (state.mainWindow) {
    state.mainWindow.webContents.send('live-tracking:combat-event', combatEvent);
    const opponentMetadata = type === 'death' ? killerPixelMetadata : victimPixelMetadata;
    const opponentGuidHash = type === 'death' ? killerGuidHash : victimGuidHash;
    if ((!opponentMetadata?.classId || !opponentMetadata.level) && opponentGuidHash) {
      const key = timestamp + ':' + destinationGUID;
      state.pendingCombatEventsByOpponentGuid.set(key, { guidHash: opponentGuidHash, expiresAt: Date.now() + 15 * 60 * 1000, event: combatEvent as CombatLogPixelEvent });
      console.log('[Combat Log] Waiting for pixel target history to fill the opponent class and level.', { name: type === 'death' ? resolvedKillerName : resolvedVictimName, guidHash: opponentGuidHash });
      while (state.pendingCombatEventsByOpponentGuid.size > 100) { const oldestKey = state.pendingCombatEventsByOpponentGuid.keys().next().value; if (oldestKey === undefined) break; state.pendingCombatEventsByOpponentGuid.delete(oldestKey); }
    }
  }
}

export function pollCombatLogFile(state: {
  combatLogFilePath: string; combatLogLastPosition: number; combatLogPartialLine: string; combatLogLogsDirectory: string;
  combatLogTrackingStartedAt: number; combatLogLastPrunedAt: number;
  combatLogDamageByTarget: Map<string, { at: number; sourceGUID: string; sourceName: string; sourceFlags: number; targetName: string; }>;
  recentCombatLogDeaths: Map<string, number>;
  lastPixelIsPvpInstance: boolean; lastPlayerGuidHash: number; lastPetGuidHash: number; lastPixelPositionAt: number;
  lastTargetGuidHash: number; lastTargetIsPlayer: boolean; lastTargetClassId: number; lastTargetLevel: number; lastTargetFaction: 'alliance' | 'horde' | 'contested';
  lastPlayerClassId: number; lastPlayerLevel: number; lastPlayerFaction: 'alliance' | 'horde' | 'contested';
  pixelTargetMetadataByGuidHash: Map<number, { classId: number; level: number; faction: 'alliance' | 'horde' | 'contested'; capturedAt: number; }>;
  pendingCombatEventsByOpponentGuid: Map<string, { guidHash: number; expiresAt: number; event: CombatLogPixelEvent; }>;
  lastCombatLogError: string | null;
  mainWindow: { webContents: { send: (channel: string, event: any) => void; } } | null;
}): void {
  try {
    const { findNewestCombatLog } = require('./path-utils');
    const activePath = findNewestCombatLog(state.combatLogLogsDirectory);
    if (activePath !== state.combatLogFilePath) {
      state.combatLogFilePath = activePath; state.combatLogLastPosition = 0; state.combatLogPartialLine = ''; state.combatLogDamageByTarget.clear();
      console.log('[Combat Log] Following ' + path.basename(activePath) + '.');
    }
    const stats = fs.statSync(state.combatLogFilePath);
    if (stats.size < state.combatLogLastPosition) { state.combatLogLastPosition = 0; state.combatLogPartialLine = ''; state.combatLogDamageByTarget.clear(); }
    if (stats.size === state.combatLogLastPosition) return;
    const bytesToRead = stats.size - state.combatLogLastPosition;
    const buffer = Buffer.alloc(bytesToRead);
    const fd = fs.openSync(state.combatLogFilePath, 'r');
    let bytesRead: number;
    try { bytesRead = fs.readSync(fd, buffer, 0, bytesToRead, state.combatLogLastPosition); } finally { fs.closeSync(fd); }
    state.combatLogLastPosition += bytesRead;
    const text = state.combatLogPartialLine + buffer.subarray(0, bytesRead).toString('utf8');
    const lines = text.split(/\r?\n/);
    state.combatLogPartialLine = lines.pop() ?? '';
    for (const line of lines) { if (line) processCombatLogLine(line, { combatLogTrackingStartedAt: state.combatLogTrackingStartedAt, combatLogLastPrunedAt: state.combatLogLastPrunedAt, combatLogDamageByTarget: state.combatLogDamageByTarget, recentCombatLogDeaths: state.recentCombatLogDeaths, lastPixelIsPvpInstance: state.lastPixelIsPvpInstance, lastPlayerGuidHash: state.lastPlayerGuidHash, lastPetGuidHash: state.lastPetGuidHash, lastPixelPositionAt: state.lastPixelPositionAt, lastTargetGuidHash: state.lastTargetGuidHash, lastTargetIsPlayer: state.lastTargetIsPlayer, lastTargetClassId: state.lastTargetClassId, lastTargetLevel: state.lastTargetLevel, lastTargetFaction: state.lastTargetFaction, lastPlayerClassId: state.lastPlayerClassId, lastPlayerLevel: state.lastPlayerLevel, lastPlayerFaction: state.lastPlayerFaction, pixelTargetMetadataByGuidHash: state.pixelTargetMetadataByGuidHash, pendingCombatEventsByOpponentGuid: state.pendingCombatEventsByOpponentGuid, mainWindow: state.mainWindow }); }
    state.lastCombatLogError = null;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message !== state.lastCombatLogError) { console.error('[Combat Log] Poll failed:', error); state.lastCombatLogError = message; }
  }
}