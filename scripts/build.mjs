// Production build: renderer via Vite, main + preload via esbuild.
import { build as viteBuild } from 'vite';
import { build as esbuild } from 'esbuild';
import { nodeTargets } from './esbuild.common.mjs';

await viteBuild({ configFile: 'vite.config.mts', logLevel: 'warn' });
await Promise.all(nodeTargets.map((o) => esbuild({ ...o, minify: true })));
console.log('Build complete → dist/');
