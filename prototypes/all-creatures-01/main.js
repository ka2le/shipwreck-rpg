import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { Forest } from '../../site/sound.js';
import { enterShortcut, walkingControls } from '../../site/input.js';
import { resolution, qualities } from '../../shared/walk.js';
import { clearing } from './clearing.js';

const byId=id=>document.getElementById(id);
const canvas=byId('world'), toggle=byId('hostility'), quality=byId('quality'), speed=byId('speed');
const play=byId('play'), title=document.querySelector('h1'), name=title.textContent;
const species=byId('species'), settings=byId('settings'), options=byId('options');
const touch=matchMedia('(pointer:coarse)').matches;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const args=new URLSearchParams(location.search);
const namespace='shipwreck.all-creatures-01.';
function read(key){try{return localStorage.getItem(namespace+key);}catch{return null;}}
function save(key,value){try{localStorage.setItem(namespace+key,value);}catch{}}
const requested=args.get('quality')||read('quality');
quality.value=qualities.includes(requested)?requested:touch?'phone':'low';
speed.value=read('speed')||'1';
speed.oninput=()=>save('speed',speed.value);
function detail(next){
  save('quality',next);
  const url=new URL(location.href);
  url.searchParams.set('quality',next);
  location.replace(url.href);
}
quality.onchange=()=>detail(quality.value);
byId('retry').onclick=()=>location.reload();
byId('simplify').onclick=()=>detail('phone');

const forest=new Forest(read('mute')==='yes'),player={};
let renderer,camera,game,input,active=false,hostile=false,ready=false,time=0,last=0;
function audio() {
  byId('sound').classList.toggle('active',forest.muted);
  byId('sound').setAttribute('aria-label',forest.muted?'Enable forest sounds':'Mute forest sounds');
}
function mute(){
  forest.mute(!forest.muted);
  save('mute',forest.muted?'yes':'no');
  if(!forest.muted && active) forest.start();
  audio();
}
byId('sound').onclick=mute;
audio();
function display(open) {
  settings.hidden=!open;
  options.setAttribute('aria-expanded',String(open));
}
options.onclick=()=>display(settings.hidden);
document.addEventListener('pointerdown',e=>{
  if(!settings.contains(e.target) && !options.contains(e.target)) display(false);
},true);
for(const button of [options,byId('sound'),byId('pause')]){
  let timer;
  button.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch') timer=setTimeout(()=>button.classList.add('help'),480);
  });
  const stop=()=>{clearTimeout(timer);setTimeout(()=>button.classList.remove('help'),1400);};
  button.addEventListener('pointerup',stop);button.addEventListener('pointercancel',stop);
  button.addEventListener('contextmenu',e=>e.preventDefault());
  button.addEventListener('click',e=>{
    if(button.classList.contains('help')){e.preventDefault();e.stopImmediatePropagation();}
  },true);
}

function changeHostility(){
  hostile=!hostile;
  toggle.setAttribute('aria-checked',String(hostile));
  toggle.querySelector('strong').textContent=hostile?'On':'Off';
  document.body.classList.toggle('hostile',hostile);
  const defeated=player.hp<=0;
  game?.toggle();
  if(defeated && !hostile){
    title.textContent=name;
    play.querySelector('span').textContent='Continue';
  }
  if(active) canvas.focus({preventScroll:true});
}
toggle.onclick=changeHostility;
addEventListener('keydown',e=>{
  if(e.code==='Escape'&&!settings.hidden){display(false);options.focus();}
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.matches?.('input,select')) return;
  if(e.code==='KeyH'){e.preventDefault();changeHostility();}
  if(e.code==='KeyR' && ready && !active){reset();begin();}
});

function reset(){
  time=0;
  game.reset();
  title.textContent=name;
}
// Drag look leaves the pointer free to switch mode mid-attack.
function begin(){
  if(!ready||active) return;
  if(player.hp<=0) reset();
  display(false);
  active=true;
  last=0;
  document.body.classList.add('walking');
  byId('pause').hidden=false;
  canvas.focus({preventScroll:true});
  forest.start();
}
function pause(){
  if(!active)return;
  active=false;
  game.clear();
  document.body.classList.remove('walking');
  byId('pause').hidden=true;
  byId('reset').hidden=false;
  byId('controls').hidden=true;
  title.textContent=player.hp>0?name:'Defeated';
  play.querySelector('span').textContent=player.hp>0?'Continue':'Try again';
  play.focus({preventScroll:true});
  forest.pause();
}
play.onclick=begin;
const enterIfRequested=enterShortcut(canvas,play);
byId('pause').onclick=pause;
byId('reset').onclick=()=>{reset();begin();};

function resize(){
  if(!renderer)return;
  camera.aspect=innerWidth/innerHeight;
  camera.fov=camera.aspect<.9?77:68;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(resolution(innerWidth,innerHeight,devicePixelRatio,quality.value));
  renderer.setSize(innerWidth,innerHeight,false);
}
addEventListener('resize',resize);
function fail(error,model=error?.model) {
  pause();
  ready=false;
  byId('error').hidden=false;
  byId('error').querySelector('p').textContent=model?'Unable to load '+model+'. Retry the clearing.':
    'The clearing could not load. Check WebGL 2 support or retry with lighter detail.';
  byId('error').querySelector('pre').textContent=String(error);
  for(const id of ['play','reset','controls','loading','hostility'])byId(id).hidden=true;
  byId('simplify').hidden=quality.value==='phone';
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('WebGL context lost');});

function draw(now){
  if(document.hidden){last=0;return;}
  if(last&&!active&&now-last<1000/(reduced?8:24))return;
  const seconds=last?Math.min(.09,(now-last)/1000):0;
  last=now;
  let dt=0;
  if(active) {
    const distance=player.walked, steps=Math.ceil(seconds*30);
    for(let i=0;i<steps&&player.hp>0;i++) dt+=game.step(seconds/steps,input);
    forest.update(player.walked,game.contact(),player.walked-distance>.001);
    if(player.hp<=0) pause();
    const label=game.focus();
    if(label!==species.textContent){species.textContent=label;species.hidden=!label;}
  }
  time+=active?dt:seconds;
  game.draw(time,active?dt:seconds);
}
function frame(now) {
  if(!ready)return;
  try {draw(now);requestAnimationFrame(frame);} catch(error){fail(error);}
}

async function boot(){
  try{
    const scene=new Scene();
    camera=new PerspectiveCamera(68,1,.045,4200);
    renderer=new WebGLRenderer({canvas,antialias:!touch&&quality.value!=='phone',powerPreference:'high-performance'});
    resize();
    game=await clearing({scene,renderer,camera,canvas,player,quality:quality.value,forest,reduced,touch,start:args.get('start'),
      active:()=>active,hostile:()=>hostile,clearInput:()=>input?.clear(),fail});
    input=walkingControls({canvas,stick:byId('stick'),pose:()=>player,active:()=>active,begin,pause,reset,mute,speed:()=>Number(speed.value)});
    draw(performance.now());
    if(!byId('error').hidden)return;
    ready=true;
    play.hidden=byId('controls').hidden=false;
    byId('loading').hidden=true;
    if(args.has('debug'))window.creatureReport=()=>({active,hostile,player:{...player},...game.state()});
    document.body.dataset.ready='true';
    enterIfRequested();
    requestAnimationFrame(frame);
  }catch(error){fail(error);}
}
boot();
