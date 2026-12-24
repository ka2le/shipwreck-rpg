import {createHash} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import {posix} from 'node:path';

const game = 'prototypes/mat-flight';

// Follow the flight entry through Vite's shared and lazy chunks. Other games
// share the wildlife code but only the flight's own models are needed here.
function flightFiles(bundle) {
  const files = new Set();
  function visit(chunk) {
    if (files.has(chunk.fileName)) return;
    files.add(chunk.fileName);
    for (const css of chunk.viteMetadata.importedCss) files.add(css);
    if (chunk.moduleIds.some(id => id.includes('/'+game+'/'))) {
      for (const asset of chunk.viteMetadata.importedAssets) files.add(asset);
    }
    for (const id of [...chunk.imports, ...chunk.dynamicImports]) visit(bundle[id]);
  }
  visit(Object.values(bundle).find(item => item.isEntry && item.name === 'matFlight'));
  return [...files].map(file => posix.relative(game, file)).sort();
}

export const matFlightPwa = {
  name: 'mat-flight-pwa',
  apply: 'build',
  generateBundle: {
    order: 'post',
    handler(options, bundle) {
      const assets = flightFiles(bundle);
      const icons = readdirSync('public/'+game).sort();
      const files = JSON.stringify(['index.html', ...icons, ...assets]);
      const revision = createHash('sha256').update(files).update(bundle[game+'/index.html'].source);
      for (const name of icons) revision.update(readFileSync('public/'+game+'/'+name));
      const worker = readFileSync(game+'/service-worker.js','utf8');
      const version = revision.update(worker).digest('hex').slice(0,16);
      this.emitFile({
        type: 'asset',
        fileName: game+'/sw.js',
        source: `const version = '${version}';\nconst files = ${files};\n${worker}`
      });
    }
  }
};
