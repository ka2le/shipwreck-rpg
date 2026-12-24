import * as THREE from 'three';
import { startPose, resolution, defaultQuality, qualities } from '../../shared/walk.js';
import { Forest } from '../../site/sound.js';
import { walkingControls } from '../../site/input.js';
import { createBites } from '../valley-sword-01/wildlife/bites.js';
import { clearPath, walker } from '../valley-sword-01/trail.js';
import './study.css';

const byId=id=>document.getElementById(id);
const canvas=byId('world'), play=byId('play'), quality=byId('quality');
const settings=byId('settings'), options=byId('options'), meter=byId('meter'), speed=byId('speed');
const args=new URLSearchParams(location.search);
const namespace='shipwreck.pelican-plant-eats-player-01.';
function read(key) { try{return localStorage.getItem(namespace+key);}catch{return null;} }
function save(key,value) { try{localStorage.setItem(namespace+key,value);}catch{/* preference is session-only */} }
const forest=new Forest(read('mute')==='yes');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch=matchMedia('(pointer:coarse)').matches;
let renderer,world,scene,camera,input,sword,ctx,move,active=false,ready=false;
const pose={};
const bites=createBites(forest,()=>input?.clear());
let elapsed=0,displayFrames=0,displayTime=0;
const errors=[];
speed.value=read('speed')||'1';
speed.oninput=()=>save('speed',speed.value);
const requested=args.get('quality')||read('quality');
quality.value=qualities.includes(requested)?requested:touch?'phone':'low';
byId('fps').checked=read('meter')==='yes';
meter.hidden=!byId('fps').checked;
byId('fps').onchange=()=>{
  meter.hidden=!byId('fps').checked;
  save('meter',meter.hidden?'no':'yes');
};

function setOptions(open){
  settings.hidden=!open;options.setAttribute('aria-expanded',String(open));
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

function detailChanged(next) {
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
  camera.aspect=innerWidth/innerHeight;
  // Keep the tip of the warning bill in view on a portrait screen.
  camera.zoom=THREE.MathUtils.clamp(camera.aspect,.46,1);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(resolution(innerWidth,innerHeight,devicePixelRatio,quality.value));
  renderer.setSize(innerWidth,innerHeight,false);
}
addEventListener('resize',resize);


// Start just over two metres short of the reach of the open bill.
function reset(){
  const {x,z}=world.interactions.wildlife().bloom;
  const start={x:3.05,z:-29.15,pitch:-.145};
  start.yaw=Math.atan2(start.x-x,start.z-z);
  Object.assign(pose,startPose(world,start),{hp:100,maxHp:100});
  bites.reset();
  input?.clear();
  sword?.reset();
  forest.nextStep=.5;
  elapsed=0;
}
function begin(capture){
  if(!ready||active)return;
  if(pose.hp<=0)reset();
  setOptions(false);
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
  active=false; input.clear(); sword.clear();
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  document.body.classList.remove('walking');
  byId('pause').hidden=true; byId('reset').hidden=false;
  play.querySelector('span').textContent=pose.hp<=0?'Try again':'Continue';
  byId('controls').hidden=true;
  forest.pause();
}
play.onclick=e=>begin(!touch && e.detail>0);
const pauseButton=byId('pause');
pauseButton.onclick=pause;
// Chromium can suppress the click after orientation changes, even for a tap
// whose pointer events both reached Pause. Keep holds and drags non-activating.
let tap;
pauseButton.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch') tap={id:e.pointerId,x:e.clientX,y:e.clientY};
});
pauseButton.addEventListener('pointercancel',()=>{tap=null;});
pauseButton.addEventListener('pointerup',e=>{
  if(tap?.id!==e.pointerId) return;
  const moved=Math.hypot(e.clientX-tap.x,e.clientY-tap.y);
  tap=null;
  if(moved>10 || pauseButton.classList.contains('help')) return;
  if(pauseButton.contains(document.elementFromPoint(e.clientX,e.clientY))) pause();
});
byId('reset').onclick=e=>{reset();begin(!touch&&e.detail>0);};
function fail(error,model=error?.model){
  pause();ready=false;
  errors.push(String(error));
  byId('error').hidden=false;
  byId('error').querySelector('p').textContent=model
    ? 'The '+model+' could not load. Check your connection and retry.'
    : 'The grove could not draw in this browser. Check WebGL 2 support or retry with lighter detail.';
  byId('error').querySelector('pre').textContent=String(error);
  for(const id of ['play','reset','controls','loading'])byId(id).hidden=true;
  byId('simplify').hidden=!!model || quality.value==='phone';
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('WebGL context lost');});


let last=0;
function draw(now){
  if(document.hidden) {last=0;return;}
  if(last&&!active&&now-last<1000/(reduced?8:24)) return;
  const seconds=last?(now-last)/1000:0;
  const frameTime=Math.min(.09,Math.max(0,seconds));last=now;
  let dt=0;
  if(active) {
    const distance=pose.walked, steps=Math.ceil(frameTime*30);
    for(let i=0;i<steps && pose.hp>0;i++) {
      const slice=frameTime/steps, step=sword.timeStep(slice);
      if(bites.captured) pose.vx=pose.vz=0;
      else {
        const [side,forward]=input.move(slice);
        move(pose,side,forward,step,sword.attacking,!reduced);
      }
      sword.update(step);
      bites.step(step,ctx,sword);
      dt+=step;
    }
    forest.update(pose.walked,world.contact(),pose.walked-distance>.001);
    if(pose.hp<=0) pause();
  }
  elapsed+=active?dt:frameTime;
  camera.position.set(pose.x,pose.y+pose.bob,pose.z);
  camera.rotation.set(pose.pitch,pose.yaw,0,'YXZ');
  sword.camera(dt);
  bites.view(camera);
  camera.updateMatrixWorld();
  world.update(elapsed,active?dt:frameTime,camera);
  renderer.render(scene,camera);
  sword.render(dt);
  if(seconds>0){
    displayTime+=seconds; displayFrames++;
    if(displayTime>.7){
      if(!meter.hidden)meter.textContent=Math.round(displayFrames/displayTime)+' fps';
      displayTime=0;displayFrames=0;
    }
  }
}
function frame(now) {
  if(!ready)return;
  try { draw(now); requestAnimationFrame(frame); } catch(error) {fail(error);}
}
async function boot(){
  try{
    const [{createGrove},{plant},{createSword}]=await Promise.all([
      import('../valley-sword-01/environment/grove.js'),
      import('./plant.js'),
      import('../valley-sword-01/sword/index.js')
    ]);
    scene=new THREE.Scene();
    camera=new THREE.PerspectiveCamera(68,1,.045,1800);
    renderer=new THREE.WebGLRenderer({canvas,antialias:!touch && requested!=='phone',powerPreference:'high-performance'});
    const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
    if(!qualities.includes(requested)) quality.value=defaultQuality(touch,ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'');
    resize();
    let terrain;
    world=await createGrove({scene,renderer,quality:quality.value,seed:17653,
      populate(options) {
        terrain=options.terrain;
        return plant({...options,bites,reduced});
      }
    });
    reset();
    ctx={scene,renderer,camera,canvas,forest,reduced,touch,player:pose,terrain,bites,
      active:()=>active,targets:[],obstacles:[],height:world.height,constrain:world.constrain,
      clearPath:(...points)=>clearPath(world,...points)};
    move=walker(world,ctx.targets,ctx.obstacles);
    sword=createSword(ctx);
    input=walkingControls({canvas,stick:byId('stick'),pose:()=>pose,active:()=>active,begin,pause,reset,mute,speed:()=>Number(speed.value)});
    draw(performance.now());
    if(renderer.info.programs?.some(p=>p.diagnostics?.runnable===false))throw new Error('Forest shader compilation failed.');
    ready=true;play.hidden=false;byId('controls').hidden=false;byId('loading').hidden=true;
    if(args.has('debug')) window.groveReport=()=>({
      ready,active,quality:quality.value,position:{...pose},wildlife:world.interactions.wildlife(),
      bloom:bites.state(),combat:{sword:sword.state()},errors
    });
    document.body.dataset.ready='true';
    last=0; requestAnimationFrame(frame);
  }catch(error){fail(error);}
}
boot();
