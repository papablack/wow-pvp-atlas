import { app, BrowserWindow } from 'electron';
import { createWindow } from './window';
import { initializeDatabase, appSettingRepository } from './database';
import { syncSavedVariablesToDb } from './saved-vars';
import './ipc'; // registers all IPC handlers via ipcMain.handle side effects


let mainWindow: BrowserWindow | null = null;

app.whenReady().then(async () => {
  await initializeDatabase();
  mainWindow = createWindow();

  // Sync WoW SavedVariables (kills/deaths) into local database on startup
  try {
    const wowDirSetting = await appSettingRepository?.findOne({ where: { key: 'wowGameDirectory' } });
    const wowTypeSetting = await appSettingRepository?.findOne({ where: { key: 'wowGameType' } });
    if (wowDirSetting?.value) {
      await syncSavedVariablesToDb({
        wowGameDirectory: wowDirSetting.value,
        wowGameType: wowTypeSetting?.value ?? 'retail',
      });
    }
  } catch (error) {
    console.warn('[SavedVars] Sync failed on startup:', error);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (typeof (global as any).pixelCaptureInterval !== 'undefined' && (global as any).pixelCaptureInterval) clearInterval((global as any).pixelCaptureInterval);
});
