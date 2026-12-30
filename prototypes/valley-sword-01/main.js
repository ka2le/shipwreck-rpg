// The same walking controls and preferences as Living Grove, with a separate
// save namespace and a retry at the approach to the last encounter.
import * as THREE from 'three';
import { createWalkRenderer, gpuName, showWalkError } from '../../site/walk-renderer.js';
import {setupStudies} from '../../site/studies.js';
import { startPose, resolution, qualities, EXTRA_HIGH } from '../../shared/walk.js';
import { Forest } from '../../site/sound.js';
import { enterShortcut, walkingControls } from '../../site/input.js';
import { retreat } from './trail.js';
import { landingPoint, setFlight } from './flight.js';
import { createBites } from './wildlife/bites.js';
import { clearings as trails, paintStart, trailStart } from './routes.js';
import { sites, featureStart, shapeGround } from './wonders/places.js';
import { grounds } from './wildlife/ranges.js';
import { STROKES } from './environment/valley/brushes.js';
import { createEdges } from './edges.js';
import { createFrameWarp } from './frame-warp.js';
import { trial } from './performance-trials.js';
import { medal } from './sword/fittings.js';
import { arms } from './sword/gear.js';
import { findClearings } from './finds/places.js';
import { createPortals } from './portals/index.js';
import { GATES } from './portals/places.js';
import { mountains } from './environment/valley/mountains.js';
import { GARDEN } from './environment/valley/keeps.js';

const byId=id=>document.getElementById(id);
const canvas=byId('world'), play=byId('play'), studies=byId('studies'), quality=byId('quality');
const settings=byId('settings'), options=byId('options'), meter=byId('meter'), speed=byId('speed');
const args=new URLSearchParams(location.search);
// A crossing can reserve both banks without clearing the whole valley between them.
const clearings=trails.concat(findClearings,sites.flatMap(site=>site.clearings ?? (site.r>0 ? [site] : [])));
let entry=featureStart(args.get('start')) ?? trailStart(args.get('start'));
const travel=args.has('travel');
let destinationId=travel ? args.get('start') : null;
const editing=!travel && args.has('paint'),preview=editing && args.get('walk')==='1';
const namespace=travel ? 'shipwreck.valley-travel.' : 'shipwreck.valley-sword.';
function read(key) { try{return (travel ? sessionStorage : localStorage).getItem(namespace+key);}catch{return null;} }
function save(key,value) { try{(travel ? sessionStorage : localStorage).setItem(namespace+key,value);}catch{/* kept for this visit only */} }
const forest=new Forest(read('mute')==='yes');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch=matchMedia('(pointer:coarse)').matches;
let renderer,edges,warp,world,portals,scene,camera,input,combat,route,active=false,ready=false,starting=false;
const pose={debugFlight:false,scale:1};
const flight=byId('debug-flight'),flightHud=byId('flight-hud');
const bites=createBites(forest,()=>input?.clear());
const heading=document.querySelector('h1'),title=heading.textContent;
function walkTitle() {
  if(travel && destinationId==='fourth-stone') return 'Fourth stone';
  if(travel && destinationId==='fairy-ring') return 'Fairy ring';
  return title;
}
if(travel) {
  document.title='Full world – Teleport · Shipwreck RPG';
  heading.textContent=walkTitle();
  if(destinationId==='fourth-stone') {
    byId('controls').innerHTML=touch ? 'Walk straight to draw the sword. Use the wheel to swap Moss for Ember.' :
      '<span><kbd>W</kbd> Draw and gather</span><span><kbd>1</kbd> Ghost Hare</span><span><kbd>2</kbd> Ember</span><span><kbd>R</kbd> Repeat</span>';
  }
  if(destinationId==='fairy-ring') byId('controls').textContent='Walk into the glowing mushrooms. The ring takes you one step inside. Look around as it protects you and upgrades your sword.';
  byId('keeps').textContent='Teleport with T or the dropdown. Finds stay in this tab. Your regular save is separate.';
}
const frames=[];
let started,firstFrame,elapsed=0,displayFrames=0,displayTime=0,silence;
const errors=[];
speed.value=read('speed')||'1';
speed.oninput=()=>save('speed',speed.value);
const requested=args.get('quality')||read('quality');
quality.value=requested===EXTRA_HIGH || qualities.includes(requested) ? requested : touch?'phone':'low';
byId('fps').checked=read('meter')==='yes';
meter.hidden=!byId('fps').checked;
byId('fps').onchange=()=>{
  meter.hidden=!byId('fps').checked;
  save('meter',meter.hidden?'no':'yes');
};
const frameWarpSetting=byId('frame-warp');
frameWarpSetting.checked=read('frameWarp')!=='no';
frameWarpSetting.onchange=()=>save('frameWarp',frameWarpSetting.checked?'yes':'no');

function setOptions(open){
  settings.hidden=!open;options.setAttribute('aria-expanded',String(open));
}
// Whoever carries the sword may take it along when they start over, or begin as they once came, with bare hands.
const again=byId('reset'), fresh=byId('fresh');
function askAgain(open){
  fresh.hidden=!open;again.setAttribute('aria-expanded',String(open));
}
options.onclick=()=>setOptions(settings.hidden);
settings.addEventListener('focusout',e=>{ if(e.relatedTarget && !settings.contains(e.relatedTarget) && e.relatedTarget!==options) setOptions(false); });
document.addEventListener('pointerdown',e=>{
  if(!settings.contains(e.target)&&!options.contains(e.target))setOptions(false);
},true);
addEventListener('keydown',e=>{
  if(e.code==='Escape'&&!settings.hidden){ setOptions(false); options.focus(); }
});
function updateSound(){
  byId('sound').classList.toggle('active',forest.muted);
  byId('sound').setAttribute('aria-label',forest.muted?'Enable forest sounds':'Mute forest sounds');
}
function mute(){
  forest.mute(!forest.muted); save('mute',forest.muted?'yes':'no');
  if(!forest.muted) forest.start();
  updateSound();
}
byId('sound').onclick=mute;updateSound();
const full=byId('fullscreen');
full.hidden=!document.fullscreenEnabled;
full.onclick=async()=>{
  try{
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { full.setAttribute('aria-label','Fullscreen unavailable in this browser'); }
};
document.addEventListener('fullscreenchange',()=>{
  const on=!!document.fullscreenElement;
  full.classList.toggle('active',on);
  full.setAttribute('aria-label',on?'Exit fullscreen':'Enter fullscreen');
  resize();
});
for(const button of document.querySelectorAll('#tools button,#pause')){
  let timer;
  button.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'){
      button.classList.remove('help');
      timer=setTimeout(()=>button.classList.add('help'),480);
    }
  });
  const stop=()=>{clearTimeout(timer);setTimeout(()=>button.classList.remove('help'),1400);};
  button.addEventListener('pointerup',stop); button.addEventListener('pointercancel',stop);
  button.addEventListener('contextmenu',e=>e.preventDefault());
  button.addEventListener('click',e=>{
    if(button.classList.contains('help')){e.preventDefault();e.stopImmediatePropagation();}
  },true);
}

function showStudies(){
  if(location.hash==='#studies'){
    pause();setOptions(false);
    if(!studies.open) studies.showModal();
  }else{
    if(studies.open)studies.close();
    if(!starting) boot();
  }
}
function closeStudies(){
  history.replaceState(null,'',location.pathname+location.search);
  showStudies(); byId('open-studies').focus();
}
setupStudies(studies,'valley-sword-01',closeStudies,travel);
addEventListener('hashchange',showStudies);

function detailChanged(next){
  if(pose.hp>0 && ready && !combat.practice.active) {
    const {yaw,pitch}=pose;
    const {x,z}=pose.debugFlight ? landingPoint(world,pose) : pose;
    const carried={hp:pose.hp,potions:combat.satchel.bag.potions};
    const position=combat.wonders.outside({x,z,yaw,pitch});
    try{sessionStorage.setItem(namespace+'return',JSON.stringify({...position,...carried}));}catch{}
  }
  save('quality',next);
  const url=new URL(location.href);
  url.searchParams.set('quality',next);
  location.replace(url.href);
}
quality.onchange=()=>detailChanged(quality.value);
byId('retry').onclick=()=>location.reload();
byId('simplify').onclick=()=>detailChanged('phone');

function resize(){
  if(!renderer)return;
  warp?.dispose();
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(resolution(innerWidth,innerHeight,devicePixelRatio,quality.value));
  renderer.setSize(innerWidth,innerHeight,false);
  // Resizing the drawing buffer clears the paused view behind an open dialog.
  if(ready && document.querySelector('dialog[open]')) {
    last=0;
    draw(performance.now(),true);
  }
}
addEventListener('resize',resize);

function reset(start=entry,retry=false){
  warp?.invalidate();
  bites.reset(retry);
  pose.debugFlight=false;
  pose.scale=1;
  pose.steady=true;
  flightHud.hidden=true;
  if(ready && !retry) flight.checked=false;
  portals?.reset();
  route.reset(pose,start);
  input?.clear(); combat?.reset(retry,destinationId); forest.nextStep=.5; elapsed=0;
  heading.textContent=walkTitle();
}
function updateFlight(){
  if(!ready || !pose.hp || pose.debugFlight===flight.checked) return;
  if(combat.wonders.inside || combat.ring.locked) {flight.checked=false;return;}
  bites.reset();
  setFlight(world,pose,flight.checked);
  combat.flight();
  if(!pose.debugFlight) route.resume(pose);
  flightHud.hidden=!pose.debugFlight;
}
flight.onchange=updateFlight;
byId('land').onclick=()=>{
  flight.checked=false;
  updateFlight();
  canvas.focus({preventScroll:true});
};
addEventListener('keydown',e=>{
  if(active && e.code==='KeyF' && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    flight.checked=!flight.checked;
    updateFlight();
  }
});
function begin(capture){
  if(!ready||active||document.querySelector('dialog[open]'))return;
  if(pose.hp<=0)reset(route.retry(pose),true);
  updateFlight();
  setOptions(false);
  askAgain(false);
  clearTimeout(silence);
  last=0;
  active=true; document.body.classList.add('walking');canvas.focus({preventScroll:true});
  if(capture && canvas.requestPointerLock) {
    try {canvas.requestPointerLock()?.catch(()=>{});} catch { /* dragging still works */ }
  }
  byId('pause').hidden=false;
  forest.start();
}
function pause(){
  if(!active)return;
  active=false; input.clear(); combat.clear();
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  document.body.classList.remove('walking');
  byId('pause').hidden=true; byId('reset').hidden=false;
  const defeated=pose.hp<=0;
  heading.textContent=defeated?'Defeated':walkTitle();
  play.querySelector('span').textContent=defeated?'Try again':'Continue';
  if(defeated) play.focus({preventScroll:true});
  byId('controls').hidden=true;
  if(defeated) silence=setTimeout(()=>forest.pause(),1900);
  else forest.pause();
}
// The open satchel stops the world without leaving it. Returns the way back.
function hold(){
  const locked=document.pointerLockElement===canvas;
  active=false; input.clear(); combat.clear();
  if(locked) document.exitPointerLock();
  return ()=>begin(locked);
}
play.onclick=e=>begin(!touch && e.detail>0);
const enterIfRequested=enterShortcut(canvas,play);
const pauseButton=byId('pause');
pauseButton.innerHTML=medal('pause');
pauseButton.onclick=pause;
// Chromium can suppress the click after orientation changes, even for a tap
// whose pointer events both reached Pause. Keep holds and drags non-activating.
let tap;
pauseButton.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch') tap={id:e.pointerId,x:e.clientX,y:e.clientY};
});
pauseButton.addEventListener('pointercancel',()=>{tap=null;});
// Pause on release. Suppress the synthetic click that some browsers then
// deliver to the menu button newly under the same finger.
pauseButton.addEventListener('touchend',e=>{ if(e.cancelable) e.preventDefault(); },{passive:false});
pauseButton.addEventListener('pointerup',e=>{
  if(tap?.id!==e.pointerId) return;
  const moved=Math.hypot(e.clientX-tap.x,e.clientY-tap.y);
  tap=null;
  if(moved>10 || pauseButton.classList.contains('help')) return;
  if(pauseButton.contains(document.elementFromPoint(e.clientX,e.clientY))) pause();
});
function startOver(e){reset();begin(!touch&&e.detail>0);}
again.onclick=e=>{
  const {sword,loose}=combat.gear;
  if(combat.practice.active || !sword && !loose.size && !Object.values(combat.gear.stock).some(Boolean)) {startOver(e);return;}
  byId('keep').textContent=sword?'With the sword':loose.size?'With the emeralds':'Keep materials';
  askAgain(fresh.hidden);
  if(!fresh.hidden) byId('keep').focus({preventScroll:true});
};
byId('keep').onclick=startOver;
byId('bare').onclick=e=>{combat.gear.drop();portals.marks.forget();startOver(e);};
addEventListener('keydown',e=>{
  if(ready && !active && pose.hp<=0 && !document.querySelector('dialog[open]') && !e.repeat && e.code==='KeyR'){
    reset(); begin(false);
  }
});
function fail(error,model=error?.model){
  pause();ready=false;
  errors.push(String(error));
  showWalkError(error,model);
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('WebGL context lost');});

let last=0;
function draw(now,refresh=false){
  if(document.hidden||(!refresh && document.querySelector('dialog[open]'))) {last=0;return;}
  if(last&&!active&&now-last<1000/(reduced?8:24)) return;
  const seconds=last?(now-last)/1000:0;
  const frameTime=Math.min(.09,Math.max(0,seconds));last=now;
  let dt=0;
  if(active) {
    const distance=pose.walked;
    const steps=Math.ceil(frameTime*30);
    for(let i=0;i<steps && pose.hp>0;i++) {
      const {x,z}=pose;
      dt+=combat.step(frameTime/steps,input,!reduced);
      if(!combat.ring.locked) portals.step(x,z);
      if(!pose.debugFlight && pose.steady!==false && !combat.wonders.inside) route.record(pose);
    }
    forest.update(pose.walked,combat.wonders.inside ? 0 : world.contact(),pose.walked-distance>.001);
    if(pose.hp<=0) pause();
  }
  const landscape=active ? dt : combat.ring.locked ? 0 : frameTime;
  elapsed+=landscape;
  camera.position.set(pose.x,pose.y+pose.bob,pose.z);
  camera.rotation.set(pose.pitch,pose.yaw,0,'YXZ');
  const viewDt=(active && combat.ring.safe) || pose.hp<=0 ? frameTime : dt;
  combat.before(viewDt,dt);
  bites.view(camera);
  combat.wonders.view(elapsed,dt,camera);
  camera.updateMatrixWorld();
  const gateVisible=portals.update(elapsed,landscape,camera,pose.debugFlight);
  const walking=active && !editing && !pose.debugFlight && !gateVisible && !combat.scriptedView;
  edges?.begin();
  warp.draw(scene,camera,seconds*1000,frameWarpSetting.checked,walking);
  combat.after(viewDt);
  edges?.draw();
  if(seconds>0){
    if(active && args.has('debug')) {
      frames.push(1000*seconds);
      if(frames.length>300)frames.shift();
    }
    displayTime+=seconds; displayFrames++;
    if(displayTime>.7){
      if(!meter.hidden)meter.textContent=Math.round(displayFrames/displayTime)+' fps';
      displayTime=0;displayFrames=0;
    }
  }
}
function frame(now) {
  if(!ready)return;
  try { warp.tick(now); draw(now); requestAnimationFrame(frame); } catch(error) {fail(error);}
}
function report(){
  const sorted=[...frames].sort((a,b)=>a-b);
  return {ready,active,quality:quality.value,position:{...pose},size:[canvas.width,canvas.height],
    warp:{enabled:frameWarpSetting.checked,...warp.report()},edges:edges?.report(),
    loadMs:firstFrame-started,contact:world.contact?.(),trails:world.interactions.trailCount,trailContact:world.interactions.trailContact(),frames:sorted.length,
    p50:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)],
    memory:{...renderer.info.memory},render:{...renderer.info.render},jsHeap:performance.memory?.usedJSHeapSize,
    wildlife:world.interactions.wildlife(),trees:world.treeReport(),bloom:bites.state(),combat:combat.state(),portals:portals.state(),gpu:gpuName(renderer.getContext()),errors};
}
async function boot(){
  starting=true;started=performance.now();
  try{
    const [{createGrove},{createWildlife},{encounters},trees,painter,guide]=await Promise.all([
      import('./environment/grove.js'),
      import('./wildlife/index.js'),
      import('./encounters.js'),
      import('./environment/trees/world.js'),
      editing ? import('./paint.js') : undefined,
      travel ? import('./travel/index.js') : undefined
    ]);
    scene=new THREE.Scene();
    camera=new THREE.PerspectiveCamera(68,1,.045,1800);
    renderer=createWalkRenderer(canvas,quality,{touch,requested,edgePass:true});
    warp=createFrameWarp(renderer,{dynamic:trial(9),sharpen:trial(10),anticipate:trial(16)});
    if(!renderer.getContextAttributes().antialias) edges=createEdges(renderer,trial(14));
    resize();
    let terrain,shared,tex,mats,noise;
    // Keep High's model recipes for every character, landmark and wonder. Only the display adds a tier.
    const seed=17653, extraHigh=quality.value===EXTRA_HIGH;
    const detail={quality:extraHigh ? 'high' : quality.value,extraHigh};
    world=await createGrove({scene,renderer,...detail,seed,clearings,camps:grounds(),dense:true,fullWorld:true,beds:{clearings,shapeGround,garden:GARDEN},rising:true,trees,mountains,
      strokes:preview ? [...STROKES,...painter.loadStrokes()] : undefined,
      populate(options) {
        ({terrain,shared,tex,mats,noise}=options);
        return createWildlife({...options,bites,reduced,onModelError:fail});
      }
    });
    portals=createPortals({scene,world,renderer,...detail,shared,sound:forest,pose,seed,save:!travel,
      open:args.get('portals')==='all' ? GATES.map(g=>g.id) : []});
    entry=portals.start(args.get('start')) ?? entry;
    const destinations=guide?.destinations(sites,world,terrain);
    if(guide) entry=guide.destination(destinations,args.get('start'))?.start ?? entry;
    route=retreat(world);
    if(preview) entry=paintStart(world,args) ?? entry;
    let start;
    try{
      const data=sessionStorage.getItem(namespace+'return');
      if(data) {sessionStorage.removeItem(namespace+'return'); start=JSON.parse(data);}
    }catch{/* Start normally if preferences are unavailable. */}
    reset(start);
    await world.prepareTrees(pose);
    combat=await encounters({travel,destinationId,arms:arms(args.get('arms')),read,save,scene,renderer,camera,canvas,...detail,forest,reduced,touch,
      player:pose,world,shared,terrain,tex,mats,noise,seed,bites,portals,moved:()=>route.resume(pose),active:()=>active,hold,muted:()=>forest.muted,reset,fail});
    if(start) {
      pose.hp=Math.min(pose.maxHp,Math.max(1,start.hp || pose.maxHp));
      combat.satchel.bag.potions=start.potions ?? 0;
    }
    input=walkingControls({canvas,stick:byId('stick'),pose:()=>pose,active:()=>active,begin,pause,reset,mute,
      extraKeys:['KeyE','KeyQ','ShiftLeft','ShiftRight'],speed:()=>Number(speed.value)});
    // The first use of a shader makes everything wait. Here nobody is walking yet, so ask for all of them,
    // also those of what is hidden at first.
    renderer.compile(scene,camera);
    for(const program of renderer.info.programs) program.getUniforms();
    draw(performance.now());
    if(renderer.info.programs?.some(p=>p.diagnostics?.runnable===false))throw new Error('Forest shader compilation failed.');
    firstFrame=performance.now();
    if(!byId('error').hidden)return;
    ready=true;play.hidden=false;byId('controls').hidden=false;byId('loading').hidden=true;
    if(args.has('debug')) {
      window.groveReport=report;
      if(import.meta.env.DEV) window.grovePlace=(x,z,yaw=0,pitch=0)=>{
        Object.assign(pose,startPose(world,{...world.constrain(x,z),yaw,pitch}));
      };
    }
    painter?.mountPainter({world,pose,camera,renderer,scene,terrain,active:()=>active,begin,pause,reset});
    guide?.mountTravel({destinations,initial:args.get('start'),touch,active:()=>active,hold,
      choose(start,capture,id) {
        destinationId=id;
        entry=start;
        reset();
        begin(capture);
      }
    });
    document.body.dataset.ready='true';
    if(preview) begin(false);
    else enterIfRequested();
    last=0; requestAnimationFrame(frame);
  }catch(error){fail(error);}
}
addEventListener('pagehide',event=>{
  if(event.persisted || !ready) return;
  ready=active=false;
  combat.dispose();
  warp.dispose();
  edges?.dispose();
  portals.dispose();
  world.dispose();
  renderer.dispose();
});
showStudies();
