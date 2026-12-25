import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import fs from 'node:fs';

const appVersion = ((): string => { try { return String(JSON.parse(fs.readFileSync('app.config.json', 'utf8')).version || ''); } catch { return ''; } })();

// Website build: the renderer for all screens, written to www-web/ (scripts/web-prepare.mjs runs this and copies the data and models next to it).
// three.js and React are separate files: they hardly change between versions, so the browser keeps them in its cache after an update.
export default defineConfig({
  root: path.resolve(__dirname, 'src/renderer'),
  publicDir: path.resolve(__dirname, 'public'),
  base: './',
  plugins: [react()],
  define: { __OSTEO_BUILD__: JSON.stringify(process.env.OSTEO_BUILD || 'dev'), __OSTEO_APP__: JSON.stringify(appVersion) },
  build: {
    outDir: path.resolve(__dirname, 'www-web'), emptyOutDir: true, target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/three/')) return 'three';
          if (id.includes('node_modules/react-dom/') || id.includes('node_modules/react/') || id.includes('node_modules/scheduler/')) return 'react';
          return undefined;
        },
      },
    },
  },
});
