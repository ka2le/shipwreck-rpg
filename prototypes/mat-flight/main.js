import { Forest } from '../../site/sound.js';
import { advance, courseTurns, levels, newFlight, steer, waitsForPilot } from './flight.js';
import { customized, setupSettings } from './settings.js';
import { dressAgain, dressButtons } from './ui/buttons.js';
import { createChooser } from './ui/choose.js';
import { createCue } from './ui/cue.js';
import { createDissolve } from './ui/dissolve.js';
import { gear } from './ui/drawings.js';
import { setupFullscreen } from './ui/fullscreen.js';
import { press, settle } from './ui/press.js';
import { createResult } from './ui/result.js';
import { createSounds } from './ui/sounds.js';
import { ripple, sparks } from './ui/sparks.js';
import { createTally } from './ui/tally.js';
import { offlinePlay } from './offline.js';

const byId=id=>document.getElementById(id);
const canvas=byId('world'), arrow=byId('arrow'), guide=byId('guide');
const paused=byId('paused'), settings=byId('settings'), broken=byId('error');
const views={choose:byId('choose'),flight:byId('hud'),result:byId('result')};

const {config,change}=setupSettings(applySettings);
const prioritize=import.meta.env.PROD ? offlinePlay(byId('offline'),config) : null;
const wind=new Forest(!config.sound), sounds=createSounds(!config.sound);
const screenMode=setupFullscreen(byId('fullscreen'),byId('screen-status'));
const chooser=createChooser(views.choose,{config,change,sounds,onCourse:()=>{ eager=false; wind.pause(); bring().catch(fail); },onPlay:play});
const tally=createTally(byId('hud')), cue=createCue(arrow,sounds);
const result=createResult(views.result,{sounds,onReady:()=>byId('again').focus({preventScroll:true})});
dressButtons(document);
for(const el of document.querySelectorAll('.gear')) el.innerHTML=gear;

let stage, screen='choose', flight=newFlight(config), party=null, time=0, last=0;
const draw=(dt=0)=>stage.draw(flight,time,dt,{party});
const dissolve=createDissolve(canvas,draw);
const announce=text=>{ if(guide.textContent!==text) guide.textContent=text; };
const talking=()=>paused.open || settings.open || broken.open;

function applySettings() {
  wind.mute(!config.sound);
  sounds.mute(!config.sound);
  showSettings();
}
function showSettings() {
  chooser.show();
  dressAgain(document,config);
  hearts();
  // A mark on the gear when the flight follows a grown-up's own rules.
  const own=customized(config) || config.mode==='turbo';
  for(const el of document.querySelectorAll('.gear')) {
    el.classList.toggle('own',own);
    el.setAttribute('aria-label','Settings for grown-ups'+(own?', changed':''));
  }
  showRoute();
}
function showRoute() {
  const level=levels.find(l=>l.id===config.level);
  const total=courseTurns(level,config.mode).length;
  const switching=paused.open && flight.turns.length!==total;
  byId('route-info').textContent=switching
    ? 'This flight keeps '+flight.turns.length+' stars. Start over for '+total+'.'
    : level.name+' · '+total+' stars';
}
function hearts() {
  // Reducing the limit during a flight never takes away the current life.
  const left=flight.fatal ? 0 : Math.max(1,config.lives-flight.fails);
  tally.hearts(config.crashes,left,config.lives);
}

// ---- One view at a time, over the same world ----

function show(name) {
  screen=name;
  for(const key in views) views[key].inert=key!==name;
  settle();
  layout();
}
// The riders start in the middle of the choose screen and finish in the
// middle of the result. In between the camera follows them on its own.
let framed;
const host=()=>screen==='choose' || (screen==='flight' && flight.distance<20) ? views.choose : views.result;
function layout() {
  result.arrange();
  framed=host();
  const {left,top,width,height}=framed.querySelector('.riders').getBoundingClientRect();
  if(width && height) stage?.frame({left,top,width,height});
}
new ResizeObserver(layout).observe(views.choose.querySelector('.riders'));
addEventListener('resize',()=>{
  layout();
  // The animation is paused. Redraw once after the renderer resizes.
  if(talking()) requestAnimationFrame(()=>{ if(stage && shown && talking() && !broken.open) draw(); });
});

// ---- Choosing ----

let shown=null, eager=false, selection=0;
// Bring the chosen course into view. After several quick taps only the
// last one lands, and what is on the screen keeps moving meanwhile.
async function bring() {
  const level=config.level, request=++selection;
  prioritize?.();
  chooser.wait(shown!==level,eager);
  if(!stage) return;
  try { await stage.prepare(level); } catch(error) {
    // One course that fails must not end the game. Stay where it works, or
    // fall back on the first course. Only then is it a grown-up's problem.
    if(request!==selection || !stage) return;
    const safe=shown ?? levels[0].id;
    if(level===safe) return fail(error);
    console.error(error);
    chooser.refuse(level);
    change('level',safe);
    return bring();
  }
  if(request!==selection || shown===level || screen!=='choose' || !stage) return;
  if(shown===null) {
    flight=newFlight(config);
    layout();
    draw();
    document.body.classList.add('ready');
    requestAnimationFrame(frame);
  } else dissolve(()=>{ flight=newFlight(config); });
  shown=level;
  chooser.wait(false);
  if(eager && !talking()) begin();
  else sounds.play('ready');
}
// Ellie, Lumi and the world around them tickle back.
for(const view of [views.choose,views.result]) view.addEventListener('pointerdown',e=>{
  if(e.button || e.target.closest('button,.toys')) return;
  ripple(e.clientX,e.clientY,true);
  sparks(e.clientX,e.clientY,80,9);
  sounds.play('tap');
});
function play() {
  // Fullscreen and the wind need the tap itself, also when the flight has to
  // wait for the course.
  screenMode.launch();
  wind.start();
  if(shown===config.level) return begin();
  // Not ready yet. Remember the tap and leave as soon as the course is here.
  eager=true;
  sounds.play('tap');
  chooser.wait(true,true);
}

// ---- Flying ----

// Frame steps are capped for smooth movement. Judge short taps by their
// event timestamps so a slow frame can't silently extend a turn.
let arrowStart=null, before;
const arrowAge=(stamp=performance.now())=>arrowStart===null ? flight.time : (stamp-arrowStart)/1000;

function begin() {
  eager=false;
  wind.start();
  sounds.play('start');
  takeOff();
}
function takeOff() {
  last=0;
  arrowStart=null;
  party=null;
  flight=newFlight(config);
  tally.reset(flight.turns.length);
  hearts();
  cue.update(null);
  announce('');
  show('flight');
  canvas.focus({preventScroll:true});
}
function again() {
  wind.start();
  sounds.play('start');
  dissolve(takeOff);
}
function chooseCourse() {
  wind.pause();
  sounds.play('tap');
  dissolve(()=>{
    party=null;
    flight=newFlight(config);
    show('choose');
  });
  chooser.focus();
}
function finish() {
  const {over,caught,turns}=flight, perfect=!over && caught.every(Boolean);
  const celebrate=()=>{
    party={age:0,perfect};
    cue.update(null);
    result.show({caught:[...caught],total:turns.length,perfect});
    show('result');
  };
  // Everyone is fine after the last bump: back to the start, all smiles.
  if(over) dissolve(()=>{ flight=newFlight(config); celebrate(); });
  else {
    flight.distance=flight.length;
    celebrate();
  }
  announce(over ? caught.length+' of '+turns.length+' stars. Ellie and Lumi are fine.' :
    'You found all '+turns.length+' stars!'+(perfect?' Every turn on the first try!':''));
}

function controls() {
  const gate=flight.turns[flight.index];
  if(!flight.prompt || config.hidden) {
    cue.update(null);
    announce(flight.crash ? (flight.fatal?'Bump!':'Bump! Back up we go!') : flight.retry>0 ? 'Try again!' : '');
    return;
  }
  const waits=waitsForPilot(config), remaining=config.duration-flight.time, extra=!waits && remaining<=0;
  cue.update(gate.dir,{
    // A mat that waits has no countdown to worry about.
    left:waits ? null : Math.max(0,extra ? 1+remaining/config.grace : remaining/config.duration),
    extra, quick:config.duration<1,
    help:flight.index<2 || flight.retried || flight.time>2.5,
    star:stage.star,
  });
  announce('Turn '+gate.dir.toLowerCase()+'!');
}
function turn(direction,event) {
  if(screen!=='flight' || talking()) return;
  if(!steer(flight,direction,config,arrowAge(event.timeStamp))) {
    if(flight.prompt && direction!==flight.turns[flight.index].dir) cue.wrong();
    return;
  }
  arrowStart=null;
  sounds.play('turn');
  controls();
}
// The whole view listens, underneath Pause. A prompted turn takes the half
// of the screen its arrow points to, and the star itself, which can hang
// just across the middle. Without arrows, the nearest edge wins
// after normalizing for the screen's aspect ratio. Any finger counts, even
// while a thumb rests on the glass.
views.flight.onpointerdown=e=>{
  if(e.button || e.target.closest('#pause')) return;
  const x=e.clientX/innerWidth-.5, y=e.clientY/innerHeight-.5;
  if(config.hidden) {
    if(Math.max(Math.abs(x),Math.abs(y))<.035) return;
    ripple(e.clientX,e.clientY);
    turn(Math.abs(x)>Math.abs(y) ? (x<0?'Left':'Right') : (y<0?'Up':'Down'),e);
  } else if(!arrow.hidden) {
    const dir=arrow.dataset.dir, {star}=stage, reach=Math.min(innerWidth,innerHeight)*.2;
    const hit=e.target.closest('#arrow') || {Right:x,Left:-x,Up:-y,Down:y}[dir]>0 || Math.hypot(e.clientX-star.x,e.clientY-star.y)<reach;
    ripple(e.clientX,e.clientY,!hit);
    if(hit) turn(dir,e);
    else cue.wrong();
  } else ripple(e.clientX,e.clientY,true);
};
// A keyboard or assistive activation has no corresponding pointerdown.
arrow.onclick=e=>{ if(e.detail===0) turn(arrow.dataset.dir,e); };

// ---- Pause, settings and leaving the app ----

function pause() {
  if(screen!=='flight' || talking()) return;
  if(flight.prompt) flight.time=arrowAge();
  arrowStart=null;
  before={...config};
  wind.pause();
  paused.showModal();
  settle();
}
function leavePause() {
  paused.close();
  last=0;
}
function resume() {
  leavePause();
  if(flight.prompt) {
    // Changing the deadline mid-turn gives the new window in full.
    if(['duration','grace','crashes','hidden'].some(key=>before[key]!==config[key])) flight.time=0;
    arrowStart=performance.now()-flight.time*1000;
  }
  canvas.focus({preventScroll:true});
  wind.start();
}
function openSettings() {
  if(settings.open || broken.open) return;
  eager=false;
  chooser.wait(shown!==config.level);
  wind.pause();
  screenMode.sync();
  showRoute();
  settings.showModal();
  byId('controls').scrollTop=0;
}
function closeSettings() {
  settings.close();
  last=0;
}
// Finish the click before replacing Pause with a gear under the same finger.
byId('pause').onclick=()=>{ sounds.play('tap'); pause(); };
press(byId('resume'),()=>{ sounds.play('tap'); resume(); });
press(byId('restart'),()=>{ leavePause(); again(); });
press(byId('choose-level'),()=>{ leavePause(); chooseCourse(); });
// A native button click covers a single tap, mouse, keyboard and assistive
// activation, including the first tap immediately after pausing.
for(const el of document.querySelectorAll('.gear')) el.onclick=openSettings;
press(byId('again'),()=>{ if(result.open) again(); });
press(byId('choose-course'),()=>{ if(result.open) chooseCourse(); });
views.result.addEventListener('pointerdown',()=>result.hurry());
byId('done').onclick=closeSettings;
paused.oncancel=e=>{ e.preventDefault(); resume(); };
settings.oncancel=e=>{ e.preventDefault(); closeSettings(); };
// A tap beside the dialog closes it. A slider drag that ends outside cannot.
let beside=false;
const outside=e=>{
  const box=settings.getBoundingClientRect();
  return e.target===settings && (e.clientX<box.left || e.clientY<box.top || e.clientX>box.right || e.clientY>box.bottom);
};
settings.onpointerdown=e=>{ beside=outside(e); };
settings.onclick=e=>{
  if(beside && outside(e)) closeSettings();
  beside=false;
};
document.addEventListener('visibilitychange',()=>{
  last=0;
  if(document.hidden) {
    pause();
    wind.pause();
    sounds.rest();
  } else if(screen==='result') wind.start();
});
// No menus, dragging or zooming under small fingers.
document.addEventListener('contextmenu',e=>{ if(!e.target.closest('pre')) e.preventDefault(); });
for(const type of ['dragstart','gesturestart']) document.addEventListener(type,e=>e.preventDefault());

addEventListener('keydown',e=>{
  if(e.repeat) return;
  if(e.key==='Escape' && document.fullscreenElement) {
    // Some browsers pass Esc to the dialog instead of leaving fullscreen.
    e.preventDefault();
    screenMode.toggle();
    return;
  }
  if(talking()) return;
  const at=e.target.closest?.('button'), way=e.key.startsWith('Arrow');
  // Enter on a picture starts with it, like sending off a form.
  const go=e.key==='Enter' ? !at || !!at.closest('.toys') : e.key===' ' && !at;
  if(!go && !way && e.key!=='Escape') return;
  if(!go || screen!=='flight') e.preventDefault();
  if(screen==='flight') {
    if(way) turn(e.key.slice(5),e);
    else if(!go) pause();
  } else if(screen==='result') {
    if(!result.open) result.hurry();
    else if(go) again();
    else if(!way) chooseCourse();
  } else if(way) chooser.step(e.key,e.target);
  else if(go) play();
  else openSettings();
});

// ---- Every frame ----

function frame(now) {
  if(!stage) return;
  if(document.hidden || talking()) { last=0; requestAnimationFrame(frame); return; }
  // Save the battery while the riders only hover.
  if(screen==='choose' && last && now-last<1000/33) { requestAnimationFrame(frame); return; }
  const dt=last ? Math.min(.12,(now-last)/1000) : 0;
  last=now;
  time+=dt;
  try {
    if(screen==='flight') {
      const {index,retry}=flight, wasCrashing=flight.crash>0;
      advance(flight,config,dt,arrowAge());
      wind.update(0,0,false);
      if(flight.index!==index) {
        sounds.play('star',index);
        tally.add(index,flight.caught[index],{...stage.star});
      }
      if(flight.crash && !wasCrashing) {
        hearts();
        sounds.play('bump');
      }
      if(flight.retry && !retry) sounds.play('miss');
      controls();
      if(framed!==host()) layout();
      if(flight.over || flight.distance===flight.length) finish();
    } else if(party) {
      party.age+=dt;
      result.update(party.age);
    }
    draw(dt);
    // Start the countdown only once the first frame with the cue is ready.
    if(flight.prompt) arrowStart??=performance.now();
    else arrowStart=null;
    requestAnimationFrame(frame);
  } catch(error) { fail(error); }
}

function fail(error) {
  console.error(error);
  stage=null;
  wind.pause();
  for(const dialog of [paused,settings]) if(dialog.open) dialog.close();
  byId('failure').textContent=shown ? 'The flight stopped' : 'The course couldn’t load';
  broken.querySelector('p').textContent=/WebGL/i.test(String(error))
    ? 'The game needs WebGL 2. Close other apps and try again.'
    : 'Reload the game to try again. Your settings are saved.';
  broken.querySelector('pre').textContent=error.stack || String(error);
  if(!broken.open) broken.showModal();
}
broken.oncancel=e=>e.preventDefault();
byId('retry').onclick=()=>location.reload();
// Phones can take the WebGL context away while another app is open. Keep
// the flight and its timers paused until Three has its drawing surface back.
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();
  if(!stage || !shown) return fail(new Error('WebGL context lost during loading'));
  pause();
  wind.pause();
  byId('failure').textContent='Restoring graphics…';
  broken.querySelector('p').textContent='Your flight is paused. Wait here to keep your progress.';
  broken.querySelector('pre').textContent=e.statusMessage || 'WebGL context lost';
  if(!broken.open) broken.showModal();
});
canvas.addEventListener('webglcontextrestored',()=>requestAnimationFrame(()=>{
  if(!stage || !shown) return;
  try {
    stage.restore();
    draw();
    broken.close();
    last=0;
  } catch(error) { fail(error); }
}));

showSettings();
chooser.wait(true);
chooser.stir();
layout();
try {
  // The pictures come first. They can be tapped while the world is built.
  await chooser.painted();
  const {createScene}=await import('./scene.js');
  stage=await createScene(canvas);
  layout();
  bring().catch(fail);
} catch(error) { fail(error); }
