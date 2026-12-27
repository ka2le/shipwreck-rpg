// Casts the Full world's health bar, buttons and frames from the outlines in hud-art/pieces.js.
// Run again after changing them: node scripts/hud-art.mjs [names,…]
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root=resolve(import.meta.dirname,'..'), out=resolve(root,'prototypes/valley-sword-01/sword/fittings'), only=process.argv[2]?.split(',');
const server=await createServer({root,configFile:false,logLevel:'error',cacheDir:resolve(root,'artifacts/.vite-pictures'),
  optimizeDeps:{noDiscovery:true},server:{host:'127.0.0.1',port:23118,hmr:false,watch:null}});
await server.listen();
const browser=await chromium.launch();
try {
  const blank='http://127.0.0.1:'+server.httpServer.address().port+'/blank', context=await browser.newContext();
  await context.route(blank,route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}));
  const cast=async name=>{
    const page=await context.newPage();
    page.on('pageerror',error=>{ throw error; });
    await page.goto(blank);
    const made=await page.evaluate(async name=>{
      const [{relief},{pieces}]=await Promise.all(['relief','pieces'].map(file=>import('/scripts/hud-art/'+file+'.js')));
      return name ? relief(pieces[name]).toDataURL('image/webp',.88).split(',')[1] : Object.keys(pieces);
    },name);
    await page.close();
    return made;
  };
  await mkdir(out,{recursive:true});
  const names=only ?? await cast(), queue=[...names];
  await Promise.all(Array.from({length:3},async()=>{
    for(let name;name=queue.shift();) {
      const data=Buffer.from(await cast(name),'base64');
      await writeFile(resolve(out,name+'.webp'),data);
      console.log(name,Math.round(data.length/1024)+' kB');
    }
  }));
} finally {
  await browser.close();
  await server.close();
}
