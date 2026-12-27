import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  // App controls
  quit: () => ipcRenderer.invoke('app:quit'),
  minimize: () => ipcRenderer.invoke('app:minimize'),
  maximize: () => ipcRenderer.invoke('app:maximize'),
  isMaximized: () => ipcRenderer.invoke('app:isMaximized'),
  onMenuAction: (callback: (action: string) => void) => {
    ipcRenderer.on('menu:action', (_event, action) => callback(action));
    return () => ipcRenderer.removeAllListeners('menu:action');
  },
  
  // Store persistence
  store: {
    get: (key: string) => ipcRenderer.invoke('store:get', key),
    set: (key: string, value: any) => ipcRenderer.invoke('store:set', key, value),
    delete: (key: string) => ipcRenderer.invoke('store:delete', key),
    clear: () => ipcRenderer.invoke('store:clear'),
    has: (key: string) => ipcRenderer.invoke('store:has', key),
  },
  
  // System info
  platform: process.platform,
  versions: process.versions,
  getAppPath: () => ipcRenderer.invoke('app:get-path'),
  getUserDataPath: () => ipcRenderer.invoke('app:get-user-data-path'),
  getExeDirPath: () => ipcRenderer.invoke('app:get-exe-dir-path'),
  getTempPath: () => ipcRenderer.invoke('app:get-temp-path'),
  openExternal: (url: string) => ipcRenderer.invoke('shell:open-external', url),
  showItemInFolder: (path: string) => ipcRenderer.invoke('shell:show-item-in-folder', path),
  openPath: (path: string) => ipcRenderer.invoke('shell:open-path', path),
  selectWowDirectory: () => ipcRenderer.invoke('dialog:select-wow-directory'),

  // Addon management
  addon: {
    ensureInstalled: (config: any) => ipcRenderer.invoke('addon:ensure-installed', config),
  },
  
  // Database API (main process)
  database: {
    initialize: () => ipcRenderer.invoke('db:initialize'),
    getSetting: (key: string) => ipcRenderer.invoke('db:getSetting', key),
    setSetting: (key: string, value: string) => ipcRenderer.invoke('db:setSetting', key, value),
    addEvent: (event: any) => ipcRenderer.invoke('db:addEvent', event),
    addEvents: (events: any[]) => ipcRenderer.invoke('db:addEvents', events),
    getAllEvents: () => ipcRenderer.invoke('db:getAllEvents'),
    getFilteredEvents: (filters: any) => ipcRenderer.invoke('db:getFilteredEvents', filters),
    getEventById: (id: string) => ipcRenderer.invoke('db:getEventById', id),
    removeEvent: (id: string) => ipcRenderer.invoke('db:removeEvent', id),
    clearAllEvents: () => ipcRenderer.invoke('db:clearAllEvents'),
    getStats: () => ipcRenderer.invoke('db:getStats'),
    exportEvents: () => ipcRenderer.invoke('db:exportEvents'),
    importEvents: (json: string) => ipcRenderer.invoke('db:importEvents', json),
  },
  
  // Live Tracking API
  liveTracking: {
    // Pixel Bridge
    pixel: {
      start: (config: any) => ipcRenderer.invoke('live-tracking:pixel:start', config),
      stop: (config: any) => ipcRenderer.invoke('live-tracking:pixel:stop', config),
      capture: (config: any) => ipcRenderer.invoke('live-tracking:pixel:capture', config),
      test: () => ipcRenderer.invoke('live-tracking:pixel:test'),
    },
    
    // Chat Log Bridge
    chatLog: {
      start: (config: any) => ipcRenderer.invoke('live-tracking:chatlog:start', config),
      stop: () => ipcRenderer.invoke('live-tracking:chatlog:stop'),
      poll: () => ipcRenderer.invoke('live-tracking:chatlog:poll'),
      test: () => ipcRenderer.invoke('live-tracking:chatlog:test'),
    },
    
    // Window detection
    findWindow: (config: any) => ipcRenderer.invoke('live-tracking:find-window', config),
    findWowPath: (customPath?: string) => ipcRenderer.invoke('live-tracking:find-wow-path', customPath),
    
    // Event listeners
    onPosition: (callback: (position: any) => void) => {
      const handler = (_event: IpcRendererEvent, position: any) => callback(position);
      ipcRenderer.on('live-tracking:position', handler);
      return () => ipcRenderer.removeListener('live-tracking:position', handler);
    },
    onStatus: (callback: (status: any) => void) => {
      const handler = (_event: IpcRendererEvent, status: any) => callback(status);
      ipcRenderer.on('live-tracking:status', handler);
      return () => ipcRenderer.removeListener('live-tracking:status', handler);
    },
    onError: (callback: (error: string) => void) => {
      const handler = (_event: IpcRendererEvent, error: string) => callback(error);
      ipcRenderer.on('live-tracking:error', handler);
      return () => ipcRenderer.removeListener('live-tracking:error', handler);
    },
  },
  
  // Generic IPC
  ipcRenderer: {
    invoke: (channel: string, ...args: any[]) => ipcRenderer.invoke(channel, ...args),
    on: (channel: string, callback: (...args: any[]) => void) => {
      const handler = (_event: IpcRendererEvent, ...args: any[]) => callback(...args);
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    },
    once: (channel: string, callback: (...args: any[]) => void) => {
      const handler = (_event: IpcRendererEvent, ...args: any[]) => callback(...args);
      ipcRenderer.once(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    },
    send: (channel: string, ...args: any[]) => ipcRenderer.send(channel, ...args),
    removeAllListeners: (channel: string) => ipcRenderer.removeAllListeners(channel),
  },
  
  // App info
});
