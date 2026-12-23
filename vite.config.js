import {defineConfig} from 'vite';
import {resolve} from 'node:path';

export default defineConfig({
  base: './',
  server: {watch: {ignored:['**/artifacts/**']}},
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: {
        grove: resolve('index.html'),
        sparring: resolve('prototypes/combat-01/index.html'),
        ventback: resolve('prototypes/creatures-01/index.html'),
        meadow: resolve('prototypes/meadow-01/index.html'),
        octoRat: resolve('prototypes/octo-rat-01/index.html'),
        whaleGrip: resolve('prototypes/octo-rat-02/index.html'),
        reefSnail: resolve('prototypes/reef-snail-01/index.html'),
      }
    }
  }
});
