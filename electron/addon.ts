import * as fs from 'node:fs';
import * as path from 'node:path';

export function getAddonSourceDir(): string | null {
  const candidates = [
    path.join(process.resourcesPath, 'lua', 'BlackWorldPvPAtlas'),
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

export function readTocVersion(tocPath: string): string | null {
  try {
    const content = fs.readFileSync(tocPath, 'utf-8');
    const match = content.match(/## Version:\s*([^\s]+)/);
    return match ? match[1].trim() : null;
  } catch {
    return null;
  }
}

export function copyDirSync(src: string, dest: string): void {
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

export async function ensureAddonInstalled(config: { wowGameDirectory: string; wowGameType: string }): Promise<{
  success: boolean;
  installed: boolean;
  version?: string;
  action?: 'installed' | 'updated' | 'none';
  error?: string;
}> {
  const { wowGameDirectory, wowGameType } = config;
  if (!wowGameDirectory) {
    return { success: false, installed: false, error: 'WoW game directory not configured' };
  }

  try {
    const { resolveWowGameFolder } = await import('./path-utils');
    const gamePath = resolveWowGameFolder({ wowGameDirectory, wowGameType });
    const addonsDir = path.join(gamePath, 'Interface', 'AddOns');
    const addonDir = path.join(addonsDir, 'BlackWorldPvPAtlas');

    const sourceDir = getAddonSourceDir();
    if (!sourceDir || !fs.existsSync(sourceDir)) {
      return { success: false, installed: false, error: 'Addon source files not found in app bundle' };
    }

    const sourceToc = path.join(sourceDir, 'BlackWorldPvPAtlas.toc');
    const expectedVersion = readTocVersion(sourceToc) || '0.0.0';

    if (!fs.existsSync(addonsDir)) {
      fs.mkdirSync(addonsDir, { recursive: true });
    }

    let installedVersion: string | null = null;
    const tocPath = path.join(addonDir, 'BlackWorldPvPAtlas.toc');
    if (fs.existsSync(addonDir) && fs.existsSync(tocPath)) {
      installedVersion = readTocVersion(tocPath);
    }

    const needsInstall = !installedVersion;
    const needsUpdate = installedVersion && installedVersion !== expectedVersion;

    if (needsInstall || needsUpdate) {
      if (needsUpdate && fs.existsSync(addonDir)) {
        fs.rmSync(addonDir, { recursive: true, force: true });
      }
      copyDirSync(sourceDir, addonDir);
      const action = needsInstall ? 'installed' : 'updated';
      console.log(`[Addon] ${action} BlackWorldPvPAtlas v${expectedVersion} to ${addonDir}`);
      return { success: true, installed: true, version: expectedVersion, action };
    }

    return { success: true, installed: true, version: installedVersion ?? undefined, action: 'none' };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[Addon] Failed to ensure addon installed:', message);
    return { success: false, installed: false, error: message };
  }
}