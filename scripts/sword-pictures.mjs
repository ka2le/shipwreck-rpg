// Takes the still pictures of the old sword and its emeralds in the Full world's satchel from their models.
// Run again after changing sword/blade.js, sword/gems.js or the emeralds in sword/gear.js: node scripts/sword-pictures.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root=resolve(import.meta.dirname,'..'), out=resolve(root,'prototypes/valley-sword-01/satchel/pictures');
const server=await createServer({root,configFile:false,logLevel:'error',cacheDir:resolve(root,'artifacts/.vite-pictures'),
  optimizeDeps:{noDiscovery:true,include:['three']},server:{host:'127.0.0.1',port:23118,hmr:false,watch:null}});
await server.listen();
const browser=await chromium.launch();
try {
  const page=await browser.newPage();
  page.on('pageerror',error=>{ throw error; });
  const blank='http://127.0.0.1:'+server.httpServer.address().port+'/blank';
  await page.route(blank,route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}));
  await page.goto(blank);
  const pictures=await page.evaluate(async()=>(await import('/scripts/sword-pictures/stage.js')).shoot());
  await mkdir(out,{recursive:true});
  for(const [id,data] of Object.entries(pictures)) await writeFile(resolve(out,id+'.webp'),Buffer.from(data,'base64'));
  console.log(Object.keys(pictures).length+' pictures');
} finally {
  await browser.close();
  await server.close();
}
