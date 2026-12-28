import * as THREE from 'three';
import { createWalkRenderer, showWalkError } from '../../site/walk-renderer.js';
import { startPose, resolution, qualities } from '../../shared/walk.js';
import { Forest } from '../../site/sound.js';
import { enterShortcut, walkingControls } from '../../site/input.js';
import { createGrove } from '../valley-sword-01/environment/grove.js';
import { walker } from '../valley-sword-01/trail.js';
import { apparition, meadow, start } from './apparition.js';
import '../white-stag-01/study.css';

const byId=id=>document.getElementById(id);
const canvas=byId('world'), play=byId('play'), quality=byId('quality');
const settings=byId('settings'), options=byId('options'), meter=byId('meter'), speed=byId('speed');
const args=new URLSearchParams(location.search);
const namespace='shipwreck.white-stag-02.';
function read(key) { try{return localStorage.getItem(namespace+key);}catch{return null;} }
function save(key,value) { try{localStorage.setItem(namespace+key,value);}catch{/* preference is session-only */} }
const forest=new Forest(read('mute')==='yes');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch=matchMedia('(pointer:coarse)').matches;
let renderer,world,scene,camera,input,animal,move,active=false,ready=false;
const pose={};
const enterWhenReady=enterShortcut(canvas,play);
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
  if(!forest.muted && active) forest.start();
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
  // A leaping animal crosses the view before turning down the shore.
  camera.zoom=THREE.MathUtils.clamp(camera.aspect,.5,1);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(resolution(innerWidth,innerHeight,devicePixelRatio,quality.value));
  renderer.setSize(innerWidth,innerHeight,false);
}
addEventListener('resize',resize);

let form=['rabbit','stag'].includes(args.get('start')) ? args.get('start') : Math.random()<.5?'rabbit':'stag';
const other=byId('other'), pauseButton=byId('pause');
function reset(){
  Object.assign(pose,startPose(world,start));
  animal.reset(form);
  other.textContent=form==='rabbit'?'Find the stag':'Find the rabbit';
  if(!active && byId('reset').hidden) play.querySelector('span').textContent='Find the '+form;
  forest.nextStep=.5;
  input?.clear();
}
function begin(capture){
  if(!ready||active)return;
  setOptions(false);
  last=0;
  active=true; document.body.classList.add('walking');canvas.focus({preventScroll:true});
  if(capture && canvas.requestPointerLock) {
    try {canvas.requestPointerLock()?.catch(()=>{});} catch { /* dragging still works */ }
  }
  pauseButton.hidden=false;
  forest.start();
}
function pause(){
  if(!active)return;
  active=false; input.clear();
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  document.body.classList.remove('walking');
  pauseButton.hidden=true; byId('reset').hidden=false;
  play.querySelector('span').textContent='Continue';
  byId('controls').hidden=true;
  forest.pause();
  play.focus({preventScroll:true});
}
function find(next,capture){
  form=next;
  reset();
  begin(capture);
}
play.onclick=e=>begin(!touch && e.detail>0);
other.onclick=e=>find(form==='rabbit'?'stag':'rabbit',!touch && e.detail>0);
byId('reset').onclick=e=>find(form,!touch && e.detail>0);
pauseButton.onclick=pause;
addEventListener('keydown',e=>{
  if(!ready||e.repeat||e.altKey||e.ctrlKey||e.metaKey||!settings.hidden) return;
  if(e.code==='Digit1'||e.code==='Digit2') find(e.code==='Digit1'?'rabbit':'stag',false);
});
function fail(error){
  pause(); ready=false;
  errors.push(String(error));
  showWalkError(error);
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('WebGL context lost');});

let last=0;
function draw(now){
  if(document.hidden){last=0;return;}
  if(last&&!active&&now-last<1000/(reduced?8:24)) return;
  const seconds=last?(now-last)/1000:0;
  const dt=Math.min(.09,Math.max(0,seconds));last=now;
  if(active) {
    const distance=pose.walked, steps=Math.ceil(dt*60);
    for(let i=0;i<steps;i++){
      const delta=dt/steps;
      const [side,forward]=input.move(delta);
      move(pose,side,forward,delta,false,!reduced);
      animal.step(delta);
    }
    forest.update(pose.walked,world.contact(),pose.walked-distance>.001);
  }
  elapsed+=dt;
  camera.position.set(pose.x,pose.y+pose.bob,pose.z);
  camera.rotation.set(pose.pitch,pose.yaw,0,'YXZ');
  camera.updateMatrixWorld();
  world.update(elapsed,dt,camera);
  renderer.render(scene,camera);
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
    scene=new THREE.Scene();
    camera=new THREE.PerspectiveCamera(66,1,.045,4200);
    renderer=createWalkRenderer(canvas,quality,{touch,requested});
    resize();
    world=await createGrove({scene,renderer,quality:quality.value,seed:17653,clearings:meadow,
      populate:()=>({state:()=>({}),update(){},dispose(){},constrain:(x,z)=>({x,z})})
    });
    move=walker(world,[]);
    animal=await apparition({world,scene,player:pose,forest,reduced,quality:quality.value});
    reset();
    input=walkingControls({canvas,stick:byId('stick'),pose:()=>pose,active:()=>active,begin,pause,reset,mute,speed:()=>Number(speed.value)});
    draw(performance.now());
    if(renderer.info.programs?.some(p=>p.diagnostics?.runnable===false))throw new Error('Forest shader compilation failed.');
    if(!byId('error').hidden)return;
    ready=true;play.hidden=other.hidden=byId('controls').hidden=false;byId('loading').hidden=true;
    if(args.has('debug')) window.groveReport=()=>({
      ready,active,quality:quality.value,position:{...pose},animal:animal.state(),errors
    });
    document.body.dataset.ready='true';
    enterWhenReady();
    last=0; requestAnimationFrame(frame);
  }catch(error){fail(error);}
}
boot();
