import {defineConfig} from 'vite';
import {resolve} from 'node:path';
import {matFlightPwa} from './scripts/mat-flight-pwa.js';

export default defineConfig({
  base: './',
  plugins: [matFlightPwa],
  server: {watch: {ignored:['**/artifacts/**']}},
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: {
        grove: resolve('index.html'),
        livingGrove: resolve('prototypes/living-grove-01/index.html'),
        groveSword: resolve('prototypes/grove-sword-01/index.html'),
        valleySword: resolve('prototypes/valley-sword-01/index.html'),
        stormline: resolve('prototypes/stormline-01/index.html'),
        frameWarp2: resolve('prototypes/frame-warp-02/index.html'),
        frameWarp: resolve('prototypes/frame-warp-01/index.html'),
        walkingMountain3: resolve('prototypes/walking-mountain-03/index.html'),
        nightCave3: resolve('prototypes/night-cave-03/index.html'),
        sleepingHill3: resolve('prototypes/sleeping-hill-03/index.html'),
        rootDoor3: resolve('prototypes/root-door-03/index.html'),
        seasonTree3: resolve('prototypes/season-tree-03/index.html'),
        loopedHill2: resolve('prototypes/looped-hill-02/index.html'),
        treePortal2: resolve('prototypes/tree-portal-02/index.html'),
        whiteStag2: resolve('prototypes/white-stag-02/index.html'),
        risingFalls2: resolve('prototypes/rising-falls-02/index.html'),
        windWalk2: resolve('prototypes/wind-walk-02/index.html'),
        nightCave2: resolve('prototypes/night-cave-02/index.html'),
        walkingMountain2: resolve('prototypes/walking-mountain-02/index.html'),
        skyJellies2: resolve('prototypes/sky-jellies-02/index.html'),
        windWalk: resolve('prototypes/wind-walk-01/index.html'),
        nightCave: resolve('prototypes/night-cave-01/index.html'),
        walkingMountain: resolve('prototypes/walking-mountain-01/index.html'),
        skyJellies: resolve('prototypes/sky-jellies-01/index.html'),
        sleepingHill2: resolve('prototypes/sleeping-hill-02/index.html'),
        rootDoor2: resolve('prototypes/root-door-02/index.html'),
        seasonTree2: resolve('prototypes/season-tree-02/index.html'),
        sleepingHill: resolve('prototypes/sleeping-hill-01/index.html'),
        rootDoor: resolve('prototypes/root-door-01/index.html'),
        seasonTree: resolve('prototypes/season-tree-01/index.html'),
        loopedHill: resolve('prototypes/looped-hill-01/index.html'),
        treePortal: resolve('prototypes/tree-portal-01/index.html'),
        whiteStag: resolve('prototypes/white-stag-01/index.html'),
        risingFalls: resolve('prototypes/rising-falls-01/index.html'),
        treegen: resolve('prototypes/treegen-01/index.html'),
        optimizedTrees: resolve('prototypes/treegen-03/index.html'),
        detailedTrees: resolve('prototypes/treegen-02/index.html'),
        matFlight: resolve('prototypes/mat-flight/index.html'),
        allCreatures: resolve('prototypes/all-creatures-01/index.html'),
        pelicanPlant: resolve('prototypes/pelican-plant-eats-player-01/index.html'),
        valleyFirstWalk: resolve('reviews/valley-v1/index.html'),
        sparring: resolve('prototypes/combat-01/index.html'),
        ventback: resolve('prototypes/creatures-01/index.html'),
        meadow: resolve('prototypes/meadow-01/index.html'),
        octoRat: resolve('prototypes/octo-rat-01/index.html'),
        whaleGrip: resolve('prototypes/octo-rat-02/index.html'),
        wreckMole: resolve('prototypes/wreck-mole-01/index.html'),
        reefSnail: resolve('prototypes/reef-snail-01/index.html'),
        pelicanBloom: resolve('prototypes/pelican-bloom-01/index.html'),
        snowShelf: resolve('prototypes/ventback-02/index.html')
      }
    }
  }
});
