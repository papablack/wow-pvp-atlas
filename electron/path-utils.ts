import * as fs from 'node:fs';
import * as path from 'node:path';
import { app } from 'electron';

export function resolveWowGameFolder(config: { wowGameDirectory: string; wowGameType: string }): string {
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

export function resolveWowChatLogPath(config: { logPath: string; wowGameDirectory: string; wowGameType: string }): string {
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

export function resolveWowCombatLogsDirectory(config: { wowGameDirectory: string; wowGameType: string }): string {
  const logsDirectory = path.join(resolveWowGameFolder(config), 'Logs');
  if (!fs.existsSync(logsDirectory) || !fs.statSync(logsDirectory).isDirectory()) {
    throw new Error(`WoW Logs directory not found at "${logsDirectory}".`);
  }
  return logsDirectory;
}

export function findNewestCombatLog(logsDirectory: string): string {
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