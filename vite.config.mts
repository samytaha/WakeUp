import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Strict CSP for packaged builds (the dev server needs inline HMR scripts, so it's build-only).
const csp = {
  name: 'csp',
  apply: 'build' as const,
  transformIndexHtml: (html: string) =>
    html.replace(
      '<head>',
      `<head>\n    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data:" />`,
    ),
};

export default defineConfig({
  root: 'src/renderer',
  base: './',
  plugins: [react(), csp],
  build: { outDir: '../../dist/renderer', emptyOutDir: true },
  server: { port: 5199, strictPort: true },
  test: { root: '.', include: ['tests/**/*.test.ts'] },
});
