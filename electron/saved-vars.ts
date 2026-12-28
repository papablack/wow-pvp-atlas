import * as fs from 'node:fs';
import * as path from 'node:path';
import { eventRepository, appSettingRepository, toPvPEventEntity } from './database';
import { initializeDatabase } from './database';

export function resolveSavedVariablesPath(config: { wowGameDirectory: string; wowGameType: string }): string {
  const gamePath = path.join(config.wowGameDirectory, config.wowGameType === 'forever' ? '_forever_' : '_retail_');
  const wtfDir = path.join(gamePath, 'WTF');
  const accountDir = path.join(wtfDir, 'Account');

  if (!fs.existsSync(accountDir) || !fs.statSync(accountDir).isDirectory()) {
    throw new Error(`WoW Account directory not found at "${accountDir}".`);
  }

  const accounts = fs.readdirSync(accountDir)
    .filter(name => {
      const full = path.join(accountDir, name);
      return fs.statSync(full).isDirectory() && fs.existsSync(path.join(full, 'SavedVariables'));
    });

  if (accounts.length === 0) {
    throw new Error(`No WoW account with SavedVariables found in "${accountDir}".`);
  }

  for (const account of accounts) {
    const svPath = path.join(accountDir, account, 'SavedVariables', 'BlackWorldPvPAtlas.lua');
    if (fs.existsSync(svPath)) {
      return svPath;
    }
  }

  return path.join(accountDir, accounts[0], 'SavedVariables', 'BlackWorldPvPAtlas.lua');
}

function parseLuaTable(content: string): any {
  let pos = 0;

  function skipWhitespace(): void {
    while (pos < content.length && /\s/.test(content[pos])) pos++;
  }

  function peek(): string {
    return content[pos] || '';
  }

  function consume(expected: string): boolean {
    if (peek() === expected) { pos++; return true; }
    return false;
  }

  function parseString(): string | null {
    skipWhitespace();
    const quote = peek();
    if (quote !== '"' && quote !== "'") return null;
    pos++;
    let str = '';
    while (pos < content.length && content[pos] !== quote) {
      if (content[pos] === '\\' && pos + 1 < content.length) {
        const next = content[pos + 1];
        const escapes: Record<string, string> = { n: '\n', t: '\t', r: '\r', '"': '"', "'": "'", '\\': '\\' };
        str += escapes[next] ?? next;
        pos += 2;
      } else {
        str += content[pos];
        pos++;
      }
    }
    pos++;
    return str;
  }

  function parseNumber(): number | null {
    skipWhitespace();
    const match = content.slice(pos).match(/^-?\d+(?:\.\d+)?/);
    if (!match) return null;
    pos += match[0].length;
    return parseFloat(match[0]);
  }

  function parseBoolean(): boolean | null {
    skipWhitespace();
    if (content.slice(pos, pos + 4) === 'true') { pos += 4; return true; }
    if (content.slice(pos, pos + 5) === 'false') { pos += 5; return false; }
    return null;
  }

  function parseNil(): null | null {
    skipWhitespace();
    if (content.slice(pos, pos + 3) === 'nil') { pos += 3; return null; }
    return null;
  }

  function parseValue(): any {
    skipWhitespace();
    const ch = peek();

    if (ch === '"' || ch === "'") return parseString();
    if (ch === '-' || /\d/.test(ch)) {
      const num = parseNumber();
      if (num !== null) return num;
    }
    if (ch === 't' || ch === 'f') {
      const bool = parseBoolean();
      if (bool !== null) return bool;
    }
    if (ch === 'n') {
      const nil = parseNil();
      if (nil !== null) return null;
    }
    if (ch === '{') return parseTable();

    return null;
  }

  function parseTable(): any {
    const result: any = {};
    let arrayIndex = 1;

    consume('{');
    skipWhitespace();

    if (consume('}')) return result;

    while (true) {
      skipWhitespace();
      if (consume('}')) break;

      let key: any;
      let value: any;

      if (consume('[')) {
        key = parseValue();
        skipWhitespace();
        consume(']');
        skipWhitespace();
        consume('=');
        skipWhitespace();
        value = parseValue();
      } else {
        key = arrayIndex;
        value = parseValue();
        arrayIndex++;
      }

      if (key !== undefined) {
        result[String(key)] = value;
      }

      skipWhitespace();
      if (consume(',')) continue;
      if (consume('}')) break;
    }

    return result;
  }

  return parseValue();
}

export function parseSavedVariables(content: string): {
  kills: any[];
  deaths: any[];
  lastModified: number;
} {
  const dbMatch = content.match(/BlackWorldPvPAtlasDB\s*=\s*(\{[\s\S]*\})/);
  if (!dbMatch) {
    return { kills: [], deaths: [], lastModified: 0 };
  }

  const dbTable = parseLuaTable(dbMatch[1]);

  const kills = Array.isArray(dbTable.kills) ? dbTable.kills : [];
  const deaths = Array.isArray(dbTable.deaths) ? dbTable.deaths : [];
  const lastModified = typeof dbTable.last_modified === 'number' ? dbTable.last_modified : 0;

  return { kills, deaths, lastModified };
}

export async function syncSavedVariablesToDb(config: { wowGameDirectory: string; wowGameType: string }): Promise<{
  syncedKills: number;
  syncedDeaths: number;
  lastModified: number;
}> {
  await initializeDatabase();

  const svPath = resolveSavedVariablesPath(config);
  if (!fs.existsSync(svPath)) {
    console.warn(`[SavedVars] File not found: ${svPath}`);
    return { syncedKills: 0, syncedDeaths: 0, lastModified: 0 };
  }

  const content = fs.readFileSync(svPath, 'utf-8');
  const { kills, deaths, lastModified } = parseSavedVariables(content);

  let syncedKills = 0;
  let syncedDeaths = 0;

  const savedLastModified = await appSettingRepository?.findOne({ where: { key: 'savedvars_last_modified' } });
  if (savedLastModified && parseInt(savedLastModified.value, 10) >= lastModified) {
    console.log(`[SavedVars] Already synced (last_modified=${lastModified}).`);
    return { syncedKills: 0, syncedDeaths: 0, lastModified };
  }

  for (const kill of kills) {
    const event: any = {
      type: 'kill',
      timestamp: kill.timestamp ? kill.timestamp * 1000 : Date.now(),
      zoneId: kill.mapID?.toString() ?? 'unknown',
      zoneName: 'WoW',
      continent: kill.continentCode ?? 'unknown',
      victimName: kill.target?.isPlayer ? 'Unknown' : 'Unknown',
      victimClass: kill.target?.classID?.toString() ?? 'Unknown',
      victimLevel: kill.target?.level ?? 0,
      victimFaction: kill.target?.factionCode?.toString() ?? 'contested',
      opponentName: 'Player',
      opponentClass: 'Unknown',
      opponentLevel: 0,
      opponentFaction: 'contested',
      positionMapId: kill.mapID ?? null,
      positionRawX: kill.x ?? null,
      positionRawY: kill.y ?? null,
      positionContinentKey: kill.continentCode ?? null,
      positionContinentX: kill.continentX ?? null,
      positionContinentY: kill.continentY ?? null,
      source: 'savedvars',
      confidence: 0.9,
    };
    const entity = eventRepository!.create(toPvPEventEntity(event));
    await eventRepository!.save(entity);
    syncedKills++;
  }

  for (const death of deaths) {
    const event: any = {
      type: 'death',
      timestamp: death.timestamp ? death.timestamp * 1000 : Date.now(),
      zoneId: death.mapID?.toString() ?? 'unknown',
      zoneName: 'WoW',
      continent: death.continentCode ?? 'unknown',
      victimName: 'Player',
      victimClass: 'Unknown',
      victimLevel: 0,
      victimFaction: 'contested',
      opponentName: death.target?.isPlayer ? 'Unknown' : 'Unknown',
      opponentClass: death.target?.classID?.toString() ?? 'Unknown',
      opponentLevel: death.target?.level ?? 0,
      opponentFaction: death.target?.factionCode?.toString() ?? 'contested',
      positionMapId: death.mapID ?? null,
      positionRawX: death.x ?? null,
      positionRawY: death.y ?? null,
      positionContinentKey: death.continentCode ?? null,
      positionContinentX: death.continentX ?? null,
      positionContinentY: death.continentY ?? null,
      source: 'savedvars',
      confidence: 0.9,
    };
    const entity = eventRepository!.create(toPvPEventEntity(event));
    await eventRepository!.save(entity);
    syncedDeaths++;
  }

  await appSettingRepository?.save({ key: 'savedvars_last_modified', value: String(lastModified) });

  console.log(`[SavedVars] Synced ${syncedKills} kills, ${syncedDeaths} deaths (last_modified=${lastModified}).`);
  return { syncedKills, syncedDeaths, lastModified };
}