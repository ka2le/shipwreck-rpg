import {createHash} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import {posix} from 'node:path';
import {plan} from '../prototypes/mat-flight/animals/plan.js';

const game = 'prototypes/mat-flight';

// Follow the flight entry through Vite's shared and lazy chunks. Other games
// share the wildlife code but only the flight's own models are needed here.
function flightFiles(bundle) {
  const files = new Set();
  const models = Object.fromEntries(Object.keys(plan).map(level => [level,new Set()]));
  const actor = {rimeantler:'stag', alarmcaller:'bird'};
  // Shared rigs own their own textures. Match the original paths before Vite's
  // hash, since unrelated animals can have identically named pictures.
  function collect(asset,local) {
    let wildlife = false;
    for (const path of bundle[asset].originalFileNames) {
      const family = path.match(/^game\/wildlife\/([^/]+)\//)?.[1];
      if (!family) continue;
      wildlife = true;
      for (const [level,homes] of Object.entries(plan)) {
        if (homes.some(h => h.who === (actor[family] ?? family))) models[level].add(asset);
      }
    }
    if (local && !wildlife) files.add(asset);
  }
  function visit(chunk) {
    if (files.has(chunk.fileName)) return;
    files.add(chunk.fileName);
    for (const css of chunk.viteMetadata.importedCss) files.add(css);
    const local = chunk.moduleIds.some(id => id.replaceAll('\\','/').includes('/'+game+'/'));
    for (const asset of chunk.viteMetadata.importedAssets) collect(asset,local);
    for (const id of [...chunk.imports, ...chunk.dynamicImports]) visit(bundle[id]);
  }
  visit(Object.values(bundle).find(item => item.isEntry && item.name === 'matFlight'));
  const paths = set => [...set].map(file => posix.relative(game, file)).sort();
  return {assets:paths(files),models:Object.fromEntries(Object.entries(models).map(([level,set]) => [level,paths(set)]))};
}

export const matFlightPwa = {
  name: 'mat-flight-pwa',
  apply: 'build',
  generateBundle: {
    order: 'post',
    handler(options, bundle) {
      const {assets,models} = flightFiles(bundle);
      const icons = readdirSync('public/'+game).sort();
      const files = JSON.stringify(['index.html', ...icons, ...assets]);
      const wildlife = JSON.stringify(models);
      const revision = createHash('sha256').update(files).update(wildlife).update(bundle[game+'/index.html'].source);
      for (const name of icons) revision.update(readFileSync('public/'+game+'/'+name));
      const worker = readFileSync(game+'/service-worker.js','utf8');
      const version = revision.update(worker).digest('hex').slice(0,16);
      this.emitFile({
        type: 'asset',
        fileName: game+'/sw.js',
        source: `const version = '${version}';\nconst files = ${files};\nconst models = ${wildlife};\n${worker}`
      });
    }
  }
};
