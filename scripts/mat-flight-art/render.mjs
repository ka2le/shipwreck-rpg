// Makes the pictures of Ellie & Lumi's Flying Mat again:
//   node scripts/mat-flight-art/render.mjs                    all of them, into prototypes/mat-flight/art
//   node scripts/mat-flight-art/render.mjs gentle star        just these
//   node scripts/mat-flight-art/render.mjs gentle --draft     small and grainy but quick, into artifacts/kid-ui/pictures
// Add --samples 600, --scale .5 or --sheet name to change the quality or to save contact sheets.
// The toys are modelled in toys/, lit in trace.js. No server is needed: the page
// reads its files straight from this folder.
import {chromium} from '@playwright/test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {extname,join,resolve} from 'node:path';
import os from 'node:os';
os.setPriority(0,os.constants.priority.PRIORITY_BELOW_NORMAL);
const root=resolve(import.meta.dirname,'../..'), args=process.argv.slice(2);
const flag=n=>args.includes('--'+n), option=(n,d)=>{ const i=args.indexOf('--'+n); return i<0 ? d : args[i+1]; };
const named=args.filter((a,i)=>!a.startsWith('--') && !['--samples','--scale','--sheet','--coarse','--cell','--cols'].includes(args[i-1]));
const draft=flag('draft'), out=resolve(root,draft ? 'artifacts/kid-ui/pictures' : 'prototypes/mat-flight/art'), shots=resolve(root,'artifacts/kid-ui/shots');
const limit={star:28,'star-again':28,hand:28,gentle:45,breezy:45,speedy:45};
const types={'.js':'text/javascript','.html':'text/html','.webp':'image/webp','.png':'image/png'};
const page=`<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">import * as studio from '/scripts/mat-flight-art/studio.js'; import {toys} from '/scripts/mat-flight-art/toys/index.js'; window.studio=studio; window.names=Object.keys(toys);</script>`;
const browser=await chromium.launch({channel:'chromium'});
try {
  const context=await browser.newContext(), tab=await context.newPage();
  const headers={'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Resource-Policy':'same-origin'};
  await context.route('http://localhost/**',async route=>{
    const path=decodeURIComponent(new URL(route.request().url()).pathname);
    if(path==='/') return route.fulfill({contentType:'text/html',body:page,headers});
    const file=join(root,path);
    await route.fulfill({contentType:types[extname(file)] || 'application/octet-stream',body:await readFile(file),headers}).catch(()=>route.abort());
  });
  tab.on('pageerror',e=>console.error('PAGE ERROR',e.stack || e.message));
  tab.on('console',m=>console.log(m.text().slice(0,900)));
  await tab.goto('http://localhost/');
  await tab.waitForFunction(()=>window.studio,null,{timeout:20000});
  const names=named.length ? named : await tab.evaluate(()=>window.names);
  await mkdir(out,{recursive:true}); await mkdir(shots,{recursive:true});
  if(!flag('only-sheet')) for(const name of names) {
    const made=await tab.evaluate(async([name,look,limit])=>{
      const {canvas,note}=await window.studio.shoot(name,look), file=await window.studio.pack(canvas,limit);
      return {note,...file};
    },[name,{scale:+option('scale',draft ? .5 : 1),samples:+option('samples',draft ? 40 : 256),coarse:+option('coarse',draft ? 1.8 : 1)},limit[name] || 90]);
    await writeFile(join(out,name+'.webp'),Buffer.from(made.data,'base64'));
    console.log(made.note+`, ${made.kb.toFixed(1)} kB at quality ${made.q}`);
  }
  if(option('sheet')) {
    const files=names.map(n=>[n,'http://localhost/'+out.slice(root.length+1).replaceAll('\\','/')+'/'+n+'.webp?'+Date.now()]);
    for(const [kind,look] of [['small',{}],['use',{use:true}],['full',{full:+option('cell',420),cols:+option('cols',0)}]]) {
      const file=join(shots,option('sheet')+'-'+kind+'.jpg');
      await writeFile(file,Buffer.from(await tab.evaluate(([f,l])=>window.studio.sheet(f,l),[files,look]),'base64'));
      console.log(file);
    }
  }
} finally { await browser.close(); }
