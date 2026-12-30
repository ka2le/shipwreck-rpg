import * as T from 'three';
import { setupStudies } from '../../site/studies.js';
import { enterShortcut } from '../../site/input.js';
import { createWalkRenderer, showWalkError } from '../../site/walk-renderer.js';
import { Forest } from '../../site/sound.js';
import { resolution, qualities, EXTRA_HIGH } from '../../shared/walk.js';
import { createEdges } from '../valley-sword-01/edges.js';
import { mountTravel } from '../valley-sword-01/travel/index.js';
import { destinations, landscape } from './valley.js';
import { controls } from './input.js';
import { assault } from './assault.js';
import { CHECKPOINTS } from './campaign.js';

const byId=id=>document.getElementById(id);
const canvas=byId('world'),play=byId('play'),quality=byId('quality'),dialog=byId('studies');
const heading=document.querySelector('h1'),mission=byId('mission'),reset=byId('reset'),retry=byId('retry-post');
const settings=byId('settings'),options=byId('options'),speed=byId('speed');
const args=new URLSearchParams(location.search);
const namespace='shipwreck.stormline.';
function read(key) { try{return localStorage.getItem(namespace+key);}catch{return null;} }
function save(key,value) { try{localStorage.setItem(namespace+key,value);}catch{/* Session only. */} }
const forest=new Forest(read('mute')==='yes');
const touch=matchMedia('(pointer:coarse)').matches;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const requested=args.get('quality')||read('quality');
quality.value=requested===EXTRA_HIGH || qualities.includes(requested) ? requested : touch?'phone':'low';
speed.value=read('speed')||'1';
speed.oninput=()=>save('speed',speed.value);
function detail(next) {
  save('quality',next);
  const url=new URL(location.href);
  url.searchParams.set('quality',next);
  location.replace(url.href);
}
quality.onchange=()=>detail(quality.value);
byId('retry').onclick=()=>location.reload();
byId('simplify').onclick=()=>detail('phone');
const sound=byId('sound');
function hear() {
  sound.classList.toggle('active',forest.muted);
  sound.setAttribute('aria-label',forest.muted?'Enable sound':'Mute sound');
}
function mute() {
  forest.mute(!forest.muted);
  if(!forest.muted && active) forest.start();
  save('mute',forest.muted?'yes':'no');
  hear();
}
sound.onclick=mute;
hear();
const full=byId('fullscreen');
full.hidden=!document.fullscreenEnabled;
full.onclick=async()=>{
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { full.setAttribute('aria-label','Fullscreen unavailable'); }
};
document.addEventListener('fullscreenchange',()=>{
  const on=!!document.fullscreenElement;
  full.classList.toggle('active',on);
  full.setAttribute('aria-label',on?'Exit fullscreen':'Enter fullscreen');
  resize();
});
function showOptions(open) {
  settings.hidden=!open;
  options.setAttribute('aria-expanded',String(open));
}
options.onclick=()=>showOptions(settings.hidden);
document.addEventListener('pointerdown',e=>{
  if(!settings.contains(e.target) && !options.contains(e.target)) showOptions(false);
},true);
settings.addEventListener('focusout',e=>{
  if(e.relatedTarget && !settings.contains(e.relatedTarget) && e.relatedTarget!==options) showOptions(false);
});
for(const button of document.querySelectorAll('#tools button,#pause')) {
  let timer;
  button.onpointerdown=e=>{
    if(e.pointerType==='touch') timer=setTimeout(()=>button.classList.add('help'),480);
  };
  button.onpointerup=button.onpointercancel=()=>{
    clearTimeout(timer);
    setTimeout(()=>button.classList.remove('help'),1400);
  };
  button.oncontextmenu=e=>e.preventDefault();
  button.addEventListener('click',e=>{
    if(button.classList.contains('help')) {e.preventDefault();e.stopImmediatePropagation();}
  },true);
}

const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.045,1800);
const player={},cover=[];
const captureHelp=byId('capture-help');
let capturing=false;
let ready=false,active=false,started=false,game,valley,input,renderer,edges,last=0,elapsed=0;
function resize() {
  if(!renderer) return;
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(resolution(innerWidth,innerHeight,devicePixelRatio,quality.value));
  renderer.setSize(innerWidth,innerHeight,false);
  last=0;
}
addEventListener('resize',resize);
function stats() {
  const {checkpoint,secured,finished}=game.state;
  const lost=player.hp<=0;
  heading.textContent=lost?'Downed':finished?'Valley secured':'Stormline';
  mission.textContent=finished?'Assault complete':lost || started || checkpoint || secured.size?
    CHECKPOINTS[checkpoint].name+' · '+secured.size+' / '+CHECKPOINTS.length+' secured':'Assault the valley';
  play.querySelector('span').textContent=lost?'Retry checkpoint':finished?'Explore':started?'Resume':'Deploy';
  confirmReset(false);
}
function confirmReset(open) {
  byId('confirm').hidden=!open;
  play.hidden=open;
  retry.hidden=open || !started || player.hp<=0 || game.state.finished;
  reset.hidden=open || (!game.state.checkpoint && !game.state.secured.size);
  captureHelp.hidden=true;
  byId('controls').hidden=open;
  if(open) byId('cancel').focus();
}
function pause() {
  capturing=false;
  if(!active) return;
  active=false;
  input.clear();
  game.cancel();
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  document.body.classList.remove('walking');
  forest.pause();
  stats();
  if(!player.hp) play.focus({preventScroll:true});
}
function hold() {
  const locked=document.pointerLockElement===canvas;
  pause();
  return ()=>begin(locked);
}
function atCheckpoint() {
  const url=new URL(location.href);
  if(url.searchParams.has('start')) {
    url.searchParams.delete('start');
    history.replaceState(history.state,'',url);
  }
  markDestination('checkpoint');
}
function markDestination(id) {
  for(const node of document.querySelectorAll('#destinations [aria-current]')) node.removeAttribute('aria-current');
  byId('to-'+id)?.setAttribute('aria-current','location');
}
function deploy(index,fresh=false) {
  game.deploy(index,fresh);
  input?.clear();
  atCheckpoint();
  last=0;
}
function denied() {
  if(!capturing) return;
  capturing=false;
  captureHelp.hidden=false;
  byId('controls').hidden=true;
}
// Register before walkingControls so it sees a successful request as active.
// Losing lock, blur and hidden tabs still use its usual pause path.
document.addEventListener('pointerlockchange',()=>{
  if(!capturing || document.pointerLockElement!==canvas) return;
  capturing=false;
  begin(false);
});
document.addEventListener('pointerlockerror',denied);
function begin(capture) {
  if(!ready || active || capturing || document.hidden || !byId('confirm').hidden ||
      document.querySelector('dialog[open]')) return;
  showOptions(false);
  canvas.focus({preventScroll:true});
  if(capture && canvas.requestPointerLock && document.pointerLockElement!==canvas) {
    // Keep the entire simulation paused until the browser grants mouse look.
    capturing=true;
    try { canvas.requestPointerLock()?.catch(denied); } catch { denied(); }
    return;
  }
  if(player.hp<=0) deploy();
  captureHelp.hidden=true;
  last=0;
  active=started=true;
  document.body.classList.add('walking');
  forest.start();
}
play.onclick=e=>begin(!touch && e.detail>0);
retry.onclick=e=>{deploy();begin(!touch && e.detail>0);};
reset.onclick=()=>confirmReset(true);
byId('cancel').onclick=()=>{confirmReset(false);reset.focus();};
byId('fresh').onclick=e=>{
  deploy(0,true);
  stats();
  begin(!touch && e.detail>0);
};
const enterIfRequested=enterShortcut(canvas,play);
addEventListener('keydown',e=>{
  if(e.code==='Escape') capturing=false;
  if(e.code==='Escape' && !settings.hidden) {showOptions(false);options.focus();}
  else if(e.code==='Escape' && !byId('confirm').hidden) byId('cancel').click();
  if(e.code==='KeyR' && !e.repeat && ready && !active && !player.hp && !document.querySelector('dialog[open]')) begin(!touch);
});
function showStudies() {
  if(location.hash==='#studies') {
    pause();
    showOptions(false);
    if(!dialog.open) dialog.showModal();
  } else if(dialog.open) dialog.close();
}
setupStudies(dialog,'stormline-01',()=>{
  history.replaceState(null,'',location.pathname+location.search);
  showStudies();
  byId('open-studies').focus();
});
addEventListener('hashchange',showStudies);
showStudies();

function fail(error) {
  pause();
  ready=false;
  console.error(error);
  showWalkError(error);
}
canvas.addEventListener('webglcontextlost',e=>{ e.preventDefault();fail('WebGL context lost'); });
function draw(now) {
  if(document.hidden) {last=0;return;}
  if(last && !active && now-last<1000/(reduced?5:18)) return;
  const dt=last ? Math.min(.09,Math.max(0,(now-last)/1000)):0;
  last=now;
  if(active) {
    const before=player.walked, steps=Math.ceil(dt*45);
    for(let i=0;i<steps && player.hp>0;i++) game.step(input,dt/steps);
    forest.update(player.walked,valley.wonders.inside?0:valley.world.contact(),player.walked-before>.001);
    if(player.hp<=0) pause();
  }
  elapsed+=dt;
  game.render(elapsed,active ? dt:0);
  edges?.draw();
}
function frame(now) {
  if(!ready) return;
  try { draw(now); requestAnimationFrame(frame); } catch(error) { fail(error); }
}

async function boot() {
  renderer=createWalkRenderer(canvas,quality,{touch,requested,edgePass:true});
  if(!renderer.getContextAttributes().antialias) edges=createEdges(renderer);
  resize();
  const extraHigh=quality.value===EXTRA_HIGH;
  const context={scene,camera,renderer,forest,player,cover,touch,extraHigh,reduced,save,fail,
    checkpoints:CHECKPOINTS,saved:read('checkpoint'),quality:extraHigh?'high':quality.value,
    bruise:({damage})=>game?.hurt(damage),hurt:({damage})=>game?.hurt(damage)};
  valley=await landscape(context);
  game=assault(context,valley);
  const place=destinations.find(d=>d.id===args.get('start'));
  game.travel(place?.start);
  await valley.world.prepareTrees(player);

  input=controls({canvas,touch,player,active:()=>active,begin,pause,mute,guns:game.guns,
    jump:()=>valley.wonders.jump()
  });
  mountTravel({destinations,initial:place?.id ?? 'checkpoint',touch,active:()=>active,hold,
    choose(start,capture,id) {
      input.clear();
      if(!player.hp) deploy();
      markDestination(id);
      game.travel(start);
      stats();
      begin(capture);
    }
  });
  renderer.compile(scene,camera);
  for(const program of renderer.info.programs) program.getUniforms();
  draw(performance.now());
  if(renderer.info.programs.some(p=>p.diagnostics?.runnable===false)) throw new Error('Shader compilation failed');
  if(!byId('error').hidden) return;
  ready=true;
  stats();
  byId('loading').hidden=true;
  play.hidden=false;
  document.body.dataset.ready='true';
  if(args.has('debug')) {
    window.stormlineReport=()=>({active,quality:quality.value,...game.report()});
    if(import.meta.env.DEV) window.stormlineDeploy=deploy;
  }
  enterIfRequested();
  last=0;
  requestAnimationFrame(frame);
}

addEventListener('pagehide',e=>{
  if(e.persisted || !ready) return;
  ready=active=false;
  game.dispose();
  edges?.dispose();
  valley.dispose();
  renderer.dispose();
});
boot().catch(fail);
