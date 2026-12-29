// Takes the still pictures of the treasures in the Full world's satchel from their models.
// Run again after changing satchel/models.js: node scripts/treasure-pictures.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root=resolve(import.meta.dirname,'..'), out=resolve(root,'prototypes/valley-sword-01/satchel/pictures');
const server=await createServer({root,configFile:false,logLevel:'error',cacheDir:resolve(root,'artifacts/.vite-pictures'),
  optimizeDeps:{noDiscovery:true,include:['three']},server:{host:'127.0.0.1',port:23117,hmr:false,watch:null}});
await server.listen();
const browser=await chromium.launch();
try {
  const page=await browser.newPage();
  page.on('pageerror',error=>{ throw error; });
  const blank='http://127.0.0.1:'+server.httpServer.address().port+'/blank';
  await page.route(blank,route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}));
  await page.goto(blank);
  const pictures=await page.evaluate(async names=>{
    const from='/prototypes/valley-sword-01/satchel/';
    const [{createTurntable},{kinds}]=await Promise.all(['turntable.js','models.js'].map(file=>import(from+file)));
    const canvas=document.createElement('canvas'), small=document.createElement('canvas');
    const table=createTurntable(canvas), size=288, result={};
    table.size(size*3);
    small.width=small.height=size;
    const c=small.getContext('2d');
    c.imageSmoothingQuality='high';
    for(const id of kinds) {
      if(names.length && !names.includes(id)) continue;
      table.show(id);
      table.draw(0,{held:true});
      c.clearRect(0,0,size,size);
      c.drawImage(canvas,0,0,size,size);
      result[id]=small.toDataURL('image/webp',.86).split(',')[1];
    }
    return result;
  },process.argv.slice(2));
  await mkdir(out,{recursive:true});
  for(const [id,data] of Object.entries(pictures)) await writeFile(resolve(out,id+'.webp'),Buffer.from(data,'base64'));
  console.log(Object.keys(pictures).length+' pictures');
} finally {
  await browser.close();
  await server.close();
}
