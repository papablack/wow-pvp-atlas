// Custom esbuild plugin to handle electron external for Electron 32+
// This plugin replaces require('electron') with a runtime wrapper

import { resolve } from 'node:path';

export const electronExternalPlugin = {
  name: 'electron-external',
  setup(build) {
    // Mark electron as external (will be resolved at runtime by Electron)
    build.onResolve({ filter: /^electron$/ }, () => ({
      path: 'electron',
      external: true,
    }));

    // Resolve electron-runtime-shim to the actual file
    const shimPath = resolve(process.cwd(), 'dist/electron/electron-runtime-shim.js');
    build.onResolve({ filter: /^electron-runtime-shim$/ }, () => ({
      path: shimPath,
    }));

    // For the main entry point, replace electron imports with runtime shim
    build.onLoad({ filter: /main\.ts$/ }, async (args) => {
      const fs = await import('node:fs');
      const contents = fs.readFileSync(args.path, 'utf-8');
      
      // Replace electron imports with a runtime shim
      // Match both named imports and default imports
      const modifiedContents = contents
        .replace(
          /import\s+\{[^}]*\}\s+from\s+['"]electron-runtime-shim['"]/g,
          "const electron = require('electron-runtime-shim');"
        )
        .replace(
          /import\s+(\w+)\s+from\s+['"]electron-runtime-shim['"]/g,
          "const $1 = require('electron-runtime-shim');"
        )
        .replace(
          /require\(['"]electron-runtime-shim['"]\)/g,
          "require('electron-runtime-shim')"
        );
      
      return {
        contents: modifiedContents,
        loader: 'ts',
      };
    });
  },
};

// Runtime shim that provides Electron APIs at runtime
export const electronRuntimeShim = `
// electron-runtime-shim.js
// This shim provides the Electron APIs at runtime by accessing Electron's internal module

// Try multiple ways to get the internal electron module
let electronInternal = null;
let foundValidModule = false;

try {
  // Way 1: Try to get from process.mainModule (works in some Electron versions)
  if (process.mainModule && process.mainModule.require) {
    const candidate = process.mainModule.require('electron');
    if (candidate && typeof candidate === 'object' && candidate.app) {
      electronInternal = candidate;
      foundValidModule = true;
    }
  }
} catch (e) {}

try {
  // Way 2: Try direct require (might work if module resolution is patched)
  if (!foundValidModule) {
    const candidate = require('electron');
    if (candidate && typeof candidate === 'object' && candidate.app) {
      electronInternal = candidate;
      foundValidModule = true;
    }
  }
} catch (e) {}

try {
  // Way 3: Try to get from global (Electron might expose it)
  if (!foundValidModule && global.electron) {
    const candidate = global.electron;
    if (candidate && typeof candidate === 'object' && candidate.app) {
      electronInternal = candidate;
      foundValidModule = true;
    }
  }
} catch (e) {}

// If we still don't have a valid module, provide a minimal shim for development
if (!foundValidModule) {
  console.warn('[electron-runtime-shim] Could not load internal Electron module. Using minimal shim.');
  
  // Minimal shim for development - only works with electron-builder in production
  const minimalShim = {
    app: {
      whenReady: () => Promise.resolve(),
      on: () => {},
      quit: () => {},
    },
    BrowserWindow: class BrowserWindow {
      constructor(options) { this.options = options; }
      loadFile() {}
      loadURL() {}
      once() {}
      on() {}
      show() {}
      minimize() {}
      maximize() {}
      unmaximize() {}
      isMaximized() { return false; }
      webContents = {
        setWindowOpenHandler: () => {},
        openDevTools: () => {},
      };
    },
    ipcMain: {
      handle: () => {},
    },
    shell: {
      openExternal: () => {},
    },
  };
  
  module.exports = minimalShim;
} else {
  module.exports = electronInternal;
}
`;
