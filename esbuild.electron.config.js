import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';

const isDev = process.argv.includes('--dev');

// Ensure dist/electron directory exists
mkdirSync('dist/electron', { recursive: true });

// Electron 32+ external plugin - marks electron as external so it uses runtime require
const electronExternalPlugin = {
  name: 'electron-external',
  setup(build) {
    build.onResolve({ filter: /^electron$/ }, () => ({
      path: 'electron',
      external: true,
    }));
  },
};

await build({
  entryPoints: ['electron/main.ts', 'electron/preload.ts'],
  outbase: 'electron',
  outdir: 'dist/electron',
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  external: ['electron', 'typeorm', 'better-sqlite3'],
  sourcemap: isDev,
  tsconfig: 'tsconfig.electron.json',
  define: {
    'process.env.NODE_ENV': isDev ? '"development"' : '"production"'
  },
  plugins: [electronExternalPlugin],
}).catch(() => process.exit(1));