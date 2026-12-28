import { app, BrowserWindow, shell, screen } from 'electron';
import { join } from 'node:path';

export function createWindow(): BrowserWindow | null {
  const iconPath = app.isPackaged
    ? join(process.resourcesPath, 'icons', 'atlas-icon.ico')
    : join(app.getAppPath(), 'src', 'icons', 'atlas-icon.ico');
  const primaryDisplay = screen.getPrimaryDisplay();
  const secondaryDisplay = screen.getAllDisplays().find(display => display.id !== primaryDisplay.id);
  const workArea = secondaryDisplay?.workArea;
  const width = workArea ? Math.min(1400, workArea.width) : 1400;
  const height = workArea ? Math.min(900, workArea.height) : 900;

  const mainWindow = new BrowserWindow({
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
    // mainWindow will be nulled by caller
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  return mainWindow;
}