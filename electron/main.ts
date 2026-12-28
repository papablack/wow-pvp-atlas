import { app, BrowserWindow } from 'electron';
import { createWindow } from './window';
import { initializeDatabase } from './database';
import './ipc'; // registers all IPC handlers via ipcMain.handle side effects


let mainWindow: BrowserWindow | null = null;

app.whenReady().then(async () => {
  await initializeDatabase();
  mainWindow = createWindow();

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
