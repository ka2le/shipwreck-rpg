import * as THREE from 'three';
import { createWalkRenderer, gpuName, showWalkError } from './walk-renderer.js';
import {setupStudies} from './studies.js';
import { advance, startPose, resolution, qualities } from '../shared/walk.js';
import { Forest } from './sound.js';
import { enterShortcut, walkingControls } from './input.js';

const byId=id=>document.getElementById(id);
const canvas=byId('world'), play=byId('play'), studies=byId('studies'), quality=byId('quality');
const settings=byId('settings'), options=byId('options'), meter=byId('meter'), speed=byId('speed');
const args=new URLSearchParams(location.search);
const study=document.body.dataset.study || '';
const namespace='shipwreck.'+(study || 'grove')+'.';
function read(key) { try{return localStorage.getItem(namespace+key);}catch{return null;} }
function save(key,value) { try{localStorage.setItem(namespace+key,value);}catch{/* preference is session-only */} }
const forest=new Forest(read('mute')==='yes');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch=matchMedia('(pointer:coarse)').matches;
let renderer,world,scene,camera,pose,input,active=false,ready=false,starting=false;
const frames=[];
let started,firstFrame,elapsed=0,displayFrames=0,displayTime=0;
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
setupStudies(studies,study,closeStudies);
addEventListener('hashchange',showStudies);

function detailChanged(next){
  if(pose && ready) {
    const {x,z,yaw,pitch}=pose;
    try{sessionStorage.setItem(namespace+'return',JSON.stringify({x,z,yaw,pitch}));}catch{}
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
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(resolution(innerWidth,innerHeight,devicePixelRatio,quality.value));
  renderer.setSize(innerWidth,innerHeight,false);
}
addEventListener('resize',resize);

function reset(){
  pose=startPose(world); input?.clear(); forest.nextStep=.5; elapsed=0;
}
function begin(capture){
  if(!ready||active||studies.open)return;
  setOptions(false);
  active=true; document.body.classList.add('walking');canvas.focus({preventScroll:true});
  if(capture && canvas.requestPointerLock) {
    try {canvas.requestPointerLock()?.catch(()=>{});} catch { /* dragging still works */ }
  }
  byId('pause').hidden=false;
  forest.start();
}
function pause(){
  if(!active)return;
  active=false; input.clear();
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  document.body.classList.remove('walking');
  byId('pause').hidden=true; byId('reset').hidden=false;
  play.querySelector('span').textContent='Continue';
  byId('controls').hidden=true;
  forest.pause();
}
play.onclick=e=>begin(!touch && e.detail>0);
const enterIfRequested=study && enterShortcut(canvas,play);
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
function fail(error){
  pause();ready=false;
  errors.push(String(error));
  showWalkError(error);
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('WebGL context lost');});

let last=0;
function draw(now){
  if(document.hidden||studies.open) {last=0;return;}
  if(last&&!active&&now-last<1000/(reduced?8:24)) return;
  const seconds=last?(now-last)/1000:0;
  const dt=Math.min(.09,Math.max(0,seconds));last=now;
  elapsed+=dt;
  if(active) {
    const [side,forward]=input.move(dt);
    const step=(world.advance || advance)(pose,world,side,forward,dt,!reduced);
    forest.update(pose.walked,world.contact?.()||0,step>.001);
  }
  camera.position.set(pose.x,pose.y+pose.bob,pose.z);
  camera.rotation.set(pose.pitch,pose.yaw,0,'YXZ');
  world.positionCamera?.(camera,pose,active);
  camera.updateMatrixWorld();
  world.update(elapsed,dt,camera);
  renderer.render(scene,camera);
  world.afterRender?.(camera);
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
  try { draw(now); requestAnimationFrame(frame); } catch(error) {fail(error);}
}
function report(){
  const sorted=[...frames].sort((a,b)=>a-b);
  return {ready,active,quality:quality.value,position:{...pose},size:[canvas.width,canvas.height],
    loadMs:firstFrame-started,contact:world.contact?.(),trails:world.interactions?.trailCount,trailContact:world.interactions?.trailContact?.(),frames:sorted.length,
    p50:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)],
    memory:{...renderer.info.memory},render:{...renderer.info.render},jsHeap:performance.memory?.usedJSHeapSize,
    gpu:gpuName(renderer.getContext()),errors};
}
async function boot(){
  starting=true;started=performance.now();
  try{
    const walks={
      'walking-mountain-03':()=>import('../prototypes/walking-mountain-03/trail.js'),
      'night-cave-03':()=>import('../prototypes/night-cave-03/trail.js'),
      'wind-walk-02':()=>import('../prototypes/wind-walk-02/trail.js'),
      'walking-mountain-02':()=>import('../prototypes/walking-mountain-02/trail.js'),
      'night-cave-02':()=>import('../prototypes/night-cave-02/trail.js'),
      'sky-jellies-02':()=>import('../prototypes/sky-jellies-02/trail.js'),
      'wind-walk-01':()=>import('../prototypes/wind-walk-01/trail.js'),
      'walking-mountain-01':()=>import('../prototypes/walking-mountain-01/trail.js'),
      'night-cave-01':()=>import('../prototypes/night-cave-01/trail.js'),
      'sky-jellies-01':()=>import('../prototypes/sky-jellies-01/trail.js'),
      'root-door-03':()=>import('../prototypes/root-door-03/trail.js'),
      'sleeping-hill-03':()=>import('../prototypes/sleeping-hill-03/trail.js'),
      'season-tree-03':()=>import('../prototypes/season-tree-03/trail.js'),
      'rising-falls-02':()=>import('../prototypes/rising-falls-02/trail.js'),
      'looped-hill-02':()=>import('../prototypes/looped-hill-02/trail.js'),
      'tree-portal-02':()=>import('../prototypes/tree-portal-02/trail.js'),
      'root-door-02':()=>import('../prototypes/root-door-02/trail.js'),
      'sleeping-hill-02':()=>import('../prototypes/sleeping-hill-02/trail.js'),
      'season-tree-02':()=>import('../prototypes/season-tree-02/trail.js'),
      'root-door-01':()=>import('../prototypes/root-door-01/trail.js'),
      'sleeping-hill-01':()=>import('../prototypes/sleeping-hill-01/trail.js'),
      'season-tree-01':()=>import('../prototypes/season-tree-01/trail.js'),
      'rising-falls-01':()=>import('../prototypes/rising-falls-01/trail.js'),
      'looped-hill-01':()=>import('../prototypes/looped-hill-01/trail.js'),
      'tree-portal-01':()=>import('../prototypes/tree-portal-01/trail.js'),
      'treegen-01':()=>import('../prototypes/treegen-01/trail.js'),
      'treegen-02':()=>import('../prototypes/treegen-02/trail.js'),
      'treegen-03':()=>import('../prototypes/treegen-03/trail.js'),
      '':()=>import('../prototypes/valley-01/grove.js')
    };
    const {createGrove}=await walks[study]();
    scene=new THREE.Scene();
    camera=new THREE.PerspectiveCamera(68,1,.045,1800);
    const edgePass=['walking-mountain-03','night-cave-03',
      'wind-walk-02','walking-mountain-02','night-cave-02','sky-jellies-02',
      'wind-walk-01','walking-mountain-01','night-cave-01','sky-jellies-01',
      'root-door-03','season-tree-03','sleeping-hill-03','rising-falls-02','looped-hill-02',
      'root-door-02','season-tree-02','sleeping-hill-02',
      'root-door-01','season-tree-01','rising-falls-01','treegen-02','treegen-03'].includes(study)
      || (study==='treegen-01' && qualities.includes(requested));
    renderer=createWalkRenderer(canvas,quality,{touch,requested,edgePass});
    resize();
    world=await createGrove({scene,renderer,quality:quality.value,seed:17653,touch,read,save,forest});
    reset();
    try{
      const data=sessionStorage.getItem(namespace+'return');
      if(data) {sessionStorage.removeItem(namespace+'return'); pose=startPose(world,JSON.parse(data));}
    }catch{reset();}
    input=walkingControls({canvas,stick:byId('stick'),pose:()=>pose,active:()=>active,begin,pause,reset,mute,speed:()=>Number(speed.value)});
    draw(performance.now());
    if(renderer.info.programs?.some(p=>p.diagnostics?.runnable===false))throw new Error('Forest shader compilation failed.');
    firstFrame=performance.now();
    if(!byId('error').hidden)return;
    ready=true;play.hidden=false;byId('controls').hidden=false;byId('loading').hidden=true;
    if(args.has('debug'))window.groveReport=report;
    document.body.dataset.ready='true';
    world.ready?.(reset,()=>pose);
    if(enterIfRequested) enterIfRequested();
    last=0; requestAnimationFrame(frame);
  }catch(error){fail(error);}
}
showStudies();
