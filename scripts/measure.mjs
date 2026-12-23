// Measure the first few metres on an actual Windows GPU in a foreground Chromium tab.
import {chromium} from '@playwright/test';
import {preview} from 'vite';
import {mkdir,writeFile} from 'node:fs/promises';

const quality=process.argv[2]||'low';
const [width,height]=quality==='high'?[1920,1080]:[1280,720];
const server=await preview({base:'/shipwreck-rpg/',preview:{host:'127.0.0.1',port:0,open:false}});
const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']});
const folder='artifacts/gpu-'+quality;
await mkdir(folder,{recursive:true});
try {
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(-800))});
  page.on('pageerror',console.error);
  await page.goto(server.resolvedUrls.local[0]+'?debug&quality='+quality);
  await page.locator('#play:visible,#error:visible').waitFor({timeout:90000});
  if(await page.isVisible('#error'))throw Error(await page.locator('#error').textContent());
  await page.screenshot({path:folder+'/entry.jpg',quality:94});
  await page.locator('#play').press('Enter');
  await page.waitForFunction(()=>window.groveReport().frames>=10);
  await page.keyboard.press('r');
  await page.keyboard.down('w');
  const metrics=await page.evaluate(async()=>{
    const frames=[],contacts=[];
    let t=performance.now(),now=t,report;
    do{
      await new Promise(resolve=>requestAnimationFrame(resolve));
      const next=performance.now();
      frames.push(next-now);now=next;
      report=window.groveReport();
      if(report.contact>0)contacts.push(report.position.walked);
    }while(report.position.walked<8 && now-t<15000);
    frames.sort((a,b)=>a-b);
    return {...report,averageFps:1000*frames.length/(now-t),medianMs:frames[Math.floor(frames.length*.5)],
      p95Ms:frames[Math.floor(frames.length*.95)],maxMs:frames.at(-1),firstContact:contacts[0],lastContact:contacts.at(-1)};
  });
  await page.keyboard.up('w');
  console.log(metrics);
  await writeFile(folder+'/metrics.json',JSON.stringify(metrics,null,2));
  await page.screenshot({path:folder+'/path.jpg',quality:93});
  await page.keyboard.press('r');
  await page.screenshot({path:folder+'/grove.jpg',quality:93});
} finally { await browser.close(); await server.close(); }
