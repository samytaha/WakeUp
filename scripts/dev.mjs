// Dev loop: Vite dev server (HMR) for the UI, esbuild watch for main/preload,
// and an Electron process that restarts whenever the main bundle changes.
import { createServer } from 'vite';
import { context } from 'esbuild';
import { spawn } from 'node:child_process';
import electronPath from 'electron';
import { nodeTargets } from './esbuild.common.mjs';

const server = await createServer({ configFile: 'vite.config.mts' });
await server.listen();
const url = server.resolvedUrls.local[0];

let child = null;
let restartTimer = null;
const startElectron = () => {
  if (child) { child.removeAllListeners('exit'); child.kill(); }
  child = spawn(electronPath, ['.'], { stdio: 'inherit', env: { ...process.env, VITE_DEV_SERVER_URL: url } });
  child.on('exit', () => { server.close(); process.exit(0); });
};
const restartPlugin = {
  name: 'restart-electron',
  setup(b) {
    b.onEnd((r) => {
      if (r.errors.length) return;
      clearTimeout(restartTimer);
      restartTimer = setTimeout(startElectron, 150);
    });
  },
};
for (const o of nodeTargets) {
  const ctx = await context({ ...o, plugins: [restartPlugin] });
  await ctx.watch();
}
