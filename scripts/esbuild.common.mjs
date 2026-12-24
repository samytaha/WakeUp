// Shared esbuild options for the Electron main + preload processes.
export const nodeTargets = [
  { entryPoints: ['src/main/main.ts'], outfile: 'dist/main/main.js' },
  { entryPoints: ['src/preload/preload.ts'], outfile: 'dist/preload/preload.js' },
].map((t) => ({
  ...t,
  bundle: true,
  platform: 'node',
  format: 'cjs', // sandboxed preloads must be CommonJS
  target: 'node22',
  external: ['electron', 'electron-updater'], // updater loads its own files at runtime
  sourcemap: true,
  logLevel: 'warning',
}));
