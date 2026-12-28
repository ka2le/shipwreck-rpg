import {preview} from 'vite';
import {chromium} from '@playwright/test';
import {mkdir, writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const remote=process.argv[2];
const server=remote?null:await preview({base:'/shipwreck-rpg/',preview:{host:'127.0.0.1',port:0,strictPort:false,open:false}});
const base=remote||'http://127.0.0.1:'+server.httpServer.address().port+'/shipwreck-rpg/';
const browser=await chromium.launch(process.env.GPU_CHECK
  ? {channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}
  : {args:['--enable-unsafe-swiftshader']});
const errors=[];
const output='artifacts/'+(process.env.CAPTURE_SET||(remote?'public':'build'));
await mkdir(output,{recursive:true});
const shot=(page,name)=>page.screenshot({path:output+'/'+name+'.jpg',quality:90,timeout:60000});
async function open(touch=false){
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:720},hasTouch:touch,isMobile:touch,deviceScaleFactor:process.env.CI && !touch ? .65 : 1});
  page.setDefaultTimeout(process.env.CI?90000:45000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text());}});
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  return page;
}
const report=page=>page.evaluate(()=>window.groveReport());
async function grove(page,quality,url=base,armed=false){
  await page.goto(url+'?debug&quality='+quality,{waitUntil:'domcontentloaded'});
  await page.locator('#play:visible,#error:visible').waitFor({timeout:110000});
  assert.equal(await page.isVisible('#error'),false,await page.locator('#error').textContent());
  await page.evaluate(()=>document.fonts.ready);
  const start=await report(page);
  assert.equal(start.quality,quality);
  assert.ok(start.render.triangles>0);
  assert.ok(start.trails>=60);
  const loadedModel=await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('.glb')));
  assert.equal(loadedModel,armed);
  return start;
}
try{
  const page=await open();
  const start=await grove(page,process.env.GROVE_QUALITY||'low');
  console.log('Grove',start);
  await shot(page,'grove');
  await page.click('#options');
  await page.check('#fps');
  await page.keyboard.press('Escape');
  await page.click('#play');
  await page.keyboard.down('w');
  await page.waitForFunction(()=>window.groveReport().position.walked>1.3);
  await page.keyboard.up('w');
  await page.keyboard.down('ArrowLeft');
  await page.waitForFunction(yaw=>window.groveReport().position.yaw>yaw+.08,start.position.yaw);
  await page.keyboard.up('ArrowLeft');
  const metrics=await report(page);
  await writeFile(output+'/metrics.json',JSON.stringify(metrics,null,2));
  console.log('Walk',metrics.p50,metrics.p95,'ms at',metrics.size);
  await page.keyboard.press('r');
  await page.waitForFunction(()=>window.groveReport().position.walked===0);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#reset:visible');
  await page.click('#open-studies');
  const livingUrl=await page.locator('#studies a[href*="living-grove-01"]').evaluate(a=>a.href);
  const swordUrl=await page.locator('#studies a[href*="grove-sword-01"]').evaluate(a=>a.href);
  const valleyUrl=await page.locator('#studies a[href$="valley-sword-01/"]').evaluate(a=>a.href);
  const travelLink=page.locator('#studies a[href$="valley-sword-01/?travel"]');
  assert.equal(await travelLink.evaluate(a=>a.href),valleyUrl+'?travel');
  assert.match(await travelLink.innerText(),/^Full world – Teleport/);
  const treeUrl=await page.locator('#studies a[href*="treegen-01"]').evaluate(a=>a.href);
  const optimizedUrl=await page.locator('#studies a[href*="treegen-03"]').evaluate(a=>a.href);
  const detailUrl=await page.locator('#studies a[href*="treegen-02"]').evaluate(a=>a.href);
  await page.click('#studies a[href*="combat-01"]');
  // The static canvas arrives before the script and key handlers on a cold network.
  await page.waitForSelector('#distance:not(:empty)');
  await page.keyboard.press('j');
  await page.waitForFunction(()=>document.querySelector('#enemy').value<100);
  await shot(page,'sword');
  await page.click('#arc');
  assert.equal(await page.getAttribute('#arc','aria-pressed'),'true');
  await page.click('#repeat');
  await page.click('a[href$="#studies"]');
  await page.click('#studies a[href$="/creatures-01/"]');
  await page.waitForSelector('#animal[data-model=solo]',{timeout:100000});
  await page.click('#play');
  await shot(page,'ventback');
  await page.click('button[data-model=team]');
  await page.waitForSelector('#animal[data-model=team]',{timeout:100000});
  await page.click('#reset');
  await page.click('a[href$="#studies"]');
  await page.click('#studies a[href*="meadow-01"]');
  await page.locator('#mole .single img').evaluate(img=>img.decode());
  await shot(page,'mole');
  await page.click('#mole summary');
  for(const name of ['mole','octo-rat','snail','bloom','ventback']){
    await page.click('nav a[href="#'+name+'"]');
    for(const image of await page.locator('#'+name+' figure img').all()){
      await image.evaluate(img=>img.decode());
      await image.click();
      assert.equal(await page.locator('dialog[open] img').getAttribute('src'),await image.evaluate(img=>img.src));
      await page.keyboard.press('Escape');
      assert.equal(await page.isVisible('dialog'),false);
    }
    await shot(page,name+'-art');
  }
  await page.click('#octo-rat .earlier');
  await page.waitForSelector('#animal[data-model=rat]',{timeout:100000});
  await page.click('#play');
  await shot(page,'octo-rat');
  assert.match(await page.getAttribute('#download','href'),/\.glb$/);
  await page.locator('#clips button').last().click();
  await page.locator('#time').press('Home');
  await page.locator('#time').press('ArrowRight');
  assert.equal(await page.inputValue('#time'),'0.01');
  await page.close();
  console.log('Sword, both Ventbacks and Octo-rat passed');
  for (const section of ['octo-rat','mole','snail','bloom','ventback']) {
    const study = await open();
    await study.emulateMedia({reducedMotion:'reduce'});
    await study.goto(base+'prototypes/meadow-01/#'+section,{waitUntil:'domcontentloaded'});
    await study.click('#'+section+' .model');
    const animal = study.locator('#animal[data-model]');
    await animal.waitFor({timeout:100000});
    const file = await study.getAttribute('#download','href');
    assert.match(file,/\.glb$/);
    await animal.press('ArrowDown');
    await animal.press('+');
    await animal.press('Home');
    await shot(study,section+'-model');
    await study.click('[popovertarget="reference"]:not([popovertargetaction])');
    await study.locator('#reference img').evaluate(img=>img.decode());
    await study.keyboard.press('Escape');
    if (await study.isVisible('#motion')) {
      await study.locator('#time').press('ArrowRight');
      assert.equal(await study.inputValue('#time'),'0.01');
    }
    if (section==='mole') {
      await study.getByRole('button',{name:'Retreat'}).click();
      await study.click('#play');
      await study.getByRole('button',{name:'Play',exact:true}).waitFor();
      assert.equal(await study.inputValue('#time'),'0.78');
      await study.getByRole('button',{name:'Reach'}).click();
      assert.equal(await study.inputValue('#time'),'0.01');
    }
    if (section==='snail'||section==='octo-rat') {
      const variant = study.locator('#models button').last();
      const id = await variant.getAttribute('data-model');
      await variant.click();
      await study.waitForSelector('#animal[data-model="'+id+'"]',{timeout:100000});
      assert.notEqual(await study.getAttribute('#download','href'),file);
      await shot(study,section+'-'+id);
    }
    await study.close();
  }
  console.log('Five new 3D studies, variants and references passed');
  const phone=await open(true);
  const initial=await grove(phone,'phone');
  await shot(phone,'phone');
  await phone.tap('#play');
  const cdp=await phone.context().newCDPSession(phone);
  const finger=(id,x,y)=>({id,x,y});
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',finger(1,73,650));
  await touch('touchMove',finger(1,73,590));
  await phone.waitForFunction(()=>window.groveReport().position.walked>.18);
  await touch('touchEnd');
  await touch('touchStart',finger(2,260,390));
  await touch('touchMove',finger(2,300,390));
  await touch('touchEnd');
  await phone.waitForFunction(yaw=>Math.abs(window.groveReport().position.yaw-yaw)>.1,initial.position.yaw);
  await phone.setViewportSize({width:844,height:390});
  await phone.tap('#pause');
  await phone.waitForSelector('#play:visible');
  await shot(phone,'turned');
  await phone.tap('#open-studies');
  await phone.tap('#close');
  assert.equal(await phone.isVisible('dialog'),false);
  await phone.tap('#open-studies');
  await phone.tap('#studies a[href*="meadow-01"]');
  await phone.tap('#mole .single button');
  await phone.locator('dialog img').evaluate(img=>img.decode());
  await phone.setViewportSize({width:390,height:844});
  await phone.tap('dialog button');
  await phone.tap('nav a[href="#octo-rat"]');
  await phone.locator('#octo-rat img').last().evaluate(img=>img.decode());
  assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),390);
  await shot(phone,'phone-art');
  await phone.tap('#octo-rat .model');
  await phone.waitForSelector('#animal[data-model=grip]',{timeout:100000});
  await shot(phone,'phone-grip');
  await touch('touchStart',finger(1,180,405));
  await touch('touchMove',finger(1,265,350));
  await touch('touchEnd');
  await phone.setViewportSize({width:844,height:390});
  await phone.tap('#reset');
  await phone.tap('#help');
  assert.ok(await phone.isVisible('#instructions'));
  await shot(phone,'turned-grip');
  await phone.close();
  const living=await open();
  const entry=await grove(living,start.quality,livingUrl);
  assert.deepEqual(entry.position,start.position);
  assert.deepEqual(Object.keys(entry.wildlife).sort(),['amber','bloom','mole','rat','turquoise','vent']);
  assert.ok(Object.values(entry.wildlife).every(a=>a.status==='waiting'&&!a.visible));
  await shot(living,'living-grove');
  await living.locator('#play').press('Enter');
  await living.keyboard.down('w');
  await living.waitForFunction(()=>window.groveReport().trailContact>.1);
  await living.keyboard.up('w');
  await living.keyboard.press('Escape');
  await living.click('#open-studies');
  await living.click('#grove-link');
  assert.equal(await living.isVisible('dialog'),false);
  await living.close();
  console.log('Living Grove opening, deferred wildlife and branch contact passed');
  const armed=await open();
  const atRest=await grove(armed,'low',swordUrl,true);
  assert.equal(atRest.position.hp,100);
  assert.equal(atRest.position.z,start.position.z);
  assert.ok(atRest.combat.rats.length>=5);
  assert.deepEqual(Object.keys(atRest.wildlife).sort(),['amber','bloom','turquoise']);
  await armed.locator('#play').press('Enter');
  await armed.keyboard.down('Space');
  await armed.waitForFunction(()=>window.groveReport().combat.sword.swings>=1);
  await armed.keyboard.up('Space');
  await armed.keyboard.down('d');
  await armed.waitForFunction(()=>window.groveReport().position.x>.6);
  await armed.keyboard.up('d');
  await armed.keyboard.press('r');
  await armed.waitForFunction(()=>window.groveReport().combat.sword.swings===0);
  await shot(armed,'grove-sword');
  await armed.keyboard.press('Escape');
  await armed.waitForSelector('#reset:visible');
  await armed.close();
  const handheld=await open(true);
  await grove(handheld,'phone',swordUrl,true);
  await handheld.tap('#play');
  await handheld.tap('#swing');
  await handheld.waitForFunction(()=>window.groveReport().combat.sword.swings>0);
  await shot(handheld,'phone-sword');
  await handheld.setViewportSize({width:844,height:390});
  await handheld.tap('#pause');
  await handheld.waitForSelector('#play:visible');
  await handheld.tap('#reset');
  await handheld.waitForFunction(()=>window.groveReport().combat.sword.swings===0);
  await handheld.close();
  console.log('Sword in the Grove, opening, sidestep, sword, reset and touch controls passed');
  const valley=await open();
  const valleyStart=await grove(valley,'low',valleyUrl,true);
  assert.equal(await valley.locator('#teleport').count(),0);
  // One at the first fish, another on each branch. The ridge pair streams in later.
  assert.equal(valleyStart.combat.carrion.length,3);
  assert.equal(valleyStart.combat.rats.length,3);
  assert.equal(valleyStart.position.hp,100);
  assert.equal(valleyStart.combat.sword.armed,false);
  // Keyboard activation must also work without focusing the button first.
  await valley.keyboard.press('Enter');
  await valley.waitForSelector('body.walking #pause');
  await valley.keyboard.down('w');
  // The walk takes about 27 simulated frames. Software WebGL on a busy
  // runner can take several seconds per frame even at the CI resolution.
  await valley.waitForFunction(()=>window.groveReport().combat.rats.some(t=>t.engaged),null,
    {timeout:process.env.CI?240000:90000});
  await valley.keyboard.up('w');
  await valley.waitForFunction(()=>window.groveReport().combat.rats.some(t=>t.state==='windup'));
  const firstFight=await report(valley);
  assert.deepEqual(firstFight.combat.targets.filter(t=>t.engaged).map(t=>t.id),['rat-1']);
  assert.equal(firstFight.combat.rats.filter(t=>['windup','leap'].includes(t.state)).length,1);
  await shot(valley,'valley-sword');
  await valley.keyboard.press('r');
  await valley.waitForFunction(()=>window.groveReport().position.walked===0);
  // Health and satchel are always at hand. The sword button belongs to touch.
  assert.ok(await valley.isVisible('#health'));
  assert.equal(await valley.isVisible('#swing'),false);
  await valley.keyboard.press('i');
  await valley.waitForSelector('#satchel .rack button');
  await shot(valley,'satchel');
  await valley.keyboard.press('Escape');
  await valley.waitForSelector('#satchel',{state:'hidden'});
  // The mole once raced for treasure without being drawn.
  // The walk goes on a moment after the satchel has closed. Keys do nothing until then.
  await valley.waitForFunction(()=>window.groveReport().active && window.groveReport().combat.loot?.shown);
  await valley.keyboard.press('f');
  await valley.waitForSelector('#flight-hud:visible');
  await valley.keyboard.down('e');
  await valley.waitForFunction(y=>window.groveReport().position.y>y+8,valleyStart.position.y);
  await valley.keyboard.up('e');
  await valley.keyboard.press('f');
  const landed=await report(valley);
  assert.equal(landed.position.debugFlight,false);
  assert.equal(landed.position.y,valleyStart.position.y);
  assert.equal(landed.position.hp,100);
  console.log('Full world lone rat, restart, satchel, debug flight and landing passed');
  // The sword waits in the hollow tree, comes to whoever walks up to it and is still there after a reload.
  const hollow=async()=>{
    await valley.goto(valleyUrl+'?debug&quality=phone&start=hollow',{waitUntil:'domcontentloaded'});
    await valley.locator('#play:visible,#error:visible').waitFor({timeout:110000});
    assert.equal(await valley.isVisible('#error'),false,await valley.locator('#error').textContent());
    return (await report(valley)).combat;
  };
  assert.equal((await hollow()).finds.sword,false);
  await valley.keyboard.press('Enter');
  await valley.waitForSelector('body.walking #pause');
  await valley.keyboard.down('w');
  await valley.waitForFunction(()=>window.groveReport().combat.sword.armed,null,{timeout:process.env.CI?240000:90000});
  await valley.keyboard.up('w');
  assert.equal((await hollow()).sword.armed,true);
  await valley.keyboard.press('Enter');
  await valley.waitForSelector('body.walking #pause');
  await valley.keyboard.press('Escape');
  await valley.click('#reset');
  await valley.click('#bare');
  await valley.waitForSelector('body.walking #pause');
  assert.equal((await report(valley)).combat.sword.armed,false);
  await valley.close();
  console.log('Full world sword found, kept and given back passed');
  const trees=await open();
  await trees.goto(treeUrl+'?quality=phone&debug',{waitUntil:'domcontentloaded'});
  await trees.locator('#play:visible,#error:visible').waitFor({timeout:110000});
  assert.equal(await trees.isVisible('#error'),false,await trees.locator('#error').textContent());
  const treeStart=await report(trees);
  assert.equal(await trees.getAttribute('#treegen','aria-pressed'),'true');
  await trees.click('#original');
  assert.equal(await trees.getAttribute('#original','aria-pressed'),'true');
  await trees.keyboard.press('Enter');
  await trees.waitForSelector('body.walking #pause');
  await trees.keyboard.press('t');
  assert.equal(await trees.getAttribute('#treegen','aria-pressed'),'true');
  assert.deepEqual((await report(trees)).position,treeStart.position);
  await trees.keyboard.down('w');
  await trees.waitForFunction(()=>window.groveReport().position.walked>1);
  await trees.keyboard.up('w');
  await trees.keyboard.press('r');
  await trees.waitForFunction(()=>window.groveReport().position.walked===0);
  await trees.goto(detailUrl+'?quality=phone&debug',{waitUntil:'domcontentloaded'});
  await trees.locator('#play:visible,#error:visible').waitFor({timeout:110000});
  assert.equal(await trees.isVisible('#error'),false,await trees.locator('#error').textContent());
  const willowStart=await report(trees);
  assert.equal(await trees.getAttribute('#detailed','aria-pressed'),'true');
  for(const [key,mode] of [['t','treegen'],['t','detailed'],['o','original'],['t','detailed']]) {
    await trees.keyboard.press(key);
    assert.equal(await trees.getAttribute('#'+mode,'aria-pressed'),'true');
    assert.deepEqual((await report(trees)).position,willowStart.position);
  }
  assert.equal(await trees.evaluate(()=>localStorage.getItem('shipwreck.treegen-01.trees')),'treegen');
  await trees.goto(optimizedUrl+'?quality=phone&debug',{waitUntil:'domcontentloaded'});
  await trees.locator('#play:visible,#error:visible').waitFor({timeout:110000});
  assert.equal(await trees.isVisible('#error'),false,await trees.locator('#error').textContent());
  assert.deepEqual((await report(trees)).position,willowStart.position);
  const treeFiles=await trees.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.endsWith('.glb')).length);
  assert.equal(treeFiles,3);
  assert.equal(await trees.getAttribute('#optimized','aria-pressed'),'true');
  await trees.keyboard.press('Enter');
  await trees.waitForSelector('body.walking #pause');
  for(const mode of ['original','optimized']) {
    await trees.keyboard.press('t');
    assert.equal(await trees.getAttribute('#'+mode,'aria-pressed'),'true');
    assert.deepEqual((await report(trees)).position,willowStart.position);
  }
  assert.equal(await trees.evaluate(()=>localStorage.getItem('shipwreck.treegen-02.trees')),'detailed');
  await trees.close();
  console.log('Lake trail tree comparison, walk and reset passed');
  const clearing=await open();
  await clearing.goto(base+'prototypes/all-creatures-01/?start=cuphorn&quality=phone',
    {waitUntil:'domcontentloaded'});
  assert.ok(await clearing.isVisible('#loading'));
  await clearing.keyboard.press('Enter');
  await clearing.waitForSelector('body.walking #pause',{timeout:110000});
  await clearing.keyboard.press('Escape');
  await clearing.waitForSelector('#play:visible');
  await clearing.locator('#hostility').press('Enter');
  assert.equal(await clearing.getAttribute('#hostility','aria-checked'),'true');
  await clearing.click('#options');
  await clearing.locator('#speed').press('Enter');
  assert.ok(await clearing.isVisible('#play'));
  await clearing.close();
  console.log('Early Enter in the clearing and focused controls passed');

  const mat=await open(true);
  const scope=base+'prototypes/mat-flight/';
  await mat.goto(scope,{waitUntil:'domcontentloaded'});
  const device=await mat.context().newCDPSession(mat);
  // Chromium resolves a relative manifest ID against the origin, which
  // could accidentally give several games the same home screen identity.
  const {manifest}=await device.send('Page.getAppManifest');
  assert.equal(manifest.id,new URL('/shipwreck-rpg/prototypes/mat-flight/',base).href);
  assert.equal(manifest.scope,scope);
  assert.equal(manifest.startUrl,scope);
  assert.equal(manifest.display,'kFullscreen');
  await mat.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:85000});
  assert.equal(await mat.evaluate(async()=>(await navigator.serviceWorker.ready).scope),scope);
  await device.send('Network.clearBrowserCache');
  await mat.context().setOffline(true);
  await mat.reload({waitUntil:'domcontentloaded'});
  await mat.waitForSelector('#play[aria-busy=false],#error:visible',{timeout:110000});
  assert.equal(await mat.isVisible('#error'),false,await mat.locator('#error').textContent());
  await mat.tap('#play');
  await mat.waitForSelector('#arrow:visible',{timeout:65000});
  assert.equal(await mat.evaluate(()=>document.fullscreenElement===null),true);
  await mat.tap('#arrow');
  await mat.waitForFunction(()=>document.querySelector('#stars span').textContent==='1 / 8',null,{timeout:65000});
  await mat.close();
  console.log('Flying Mat install identity, scope and offline first star passed');
  assert.deepEqual(errors,[]);
  console.log('Phone walking, turning, rotation, pause and archive passed at '+base);
} finally {
  await browser.close();
  if(server) await server.close();
}
