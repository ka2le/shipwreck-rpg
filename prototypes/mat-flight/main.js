import { Forest } from '../../site/sound.js';
import { advance, newFlight, length, presets, steer, turns, wait } from './flight.js';

const byId=id=>document.getElementById(id);
const play=byId('play'), options=byId('options'), settings=byId('settings');
const cover=byId('cover'), hud=byId('hud'), guide=byId('guide'), arrow=byId('arrow');
const tip=byId('tip'), sound=byId('sound'), canvas=byId('world');
const ranges=[...settings.querySelectorAll('input[type=range]')];
const choices=[...byId('presets').children];
const storage='shipwreck.mat-flight.controls';
let prefs;
try { prefs=JSON.parse(localStorage.getItem(storage)); } catch {}
const config={...presets.gentle};
for(const input of ranges) {
  input.value=Number.isFinite(prefs?.[input.id]) ? prefs[input.id] : config[input.id];
  config[input.id]=input.valueAsNumber;
}
sound.checked=prefs?.sound!==false;
const wind=new Forest(!sound.checked);
let flight=newFlight(), flying=false, draw, time=0, last=0, burst=1;
function chime(notes) {
  if(!wind.ctx || wind.muted) return;
  notes.forEach((hz,i)=>wind.sound(true,0,i*.104,.59,hz,hz,.14));
}
function adjust(save=true) {
  for(const input of ranges) {
    const n=config[input.id];
    input.value=n;
    const value=input.id==='speed' ? n+' m/s' : input.id==='grace' && n===wait ? 'Wait for me' : n+' s';
    input.setAttribute('aria-valuetext',value);
    settings.querySelector('output[for="'+input.id+'"]').value=value;
  }
  for(const choice of choices) {
    const preset=presets[choice.value];
    choice.setAttribute('aria-pressed',String(ranges.every(r=>preset[r.id]===config[r.id])));
  }
  byId('help').textContent=config.grace===wait ? 'The mat waits until you tap the arrow.' : 'If time runs out, the arrow comes back for another try.';
  wind.mute(!sound.checked);
  if(save) try { localStorage.setItem(storage,JSON.stringify({...config,sound:sound.checked})); } catch {}
}
for(const choice of choices) choice.onclick=()=>{ Object.assign(config,presets[choice.value]); adjust(); };
for(const input of ranges) input.oninput=()=>{ config[input.id]=input.valueAsNumber; adjust(); };
sound.oninput=()=>adjust();
adjust(false);

// Keep the dialog, HUD and canvas together. The browser can also exit
// fullscreen on its own, so read its state every time the dialog opens.
const full=byId('fullscreen'), screenStatus=byId('screen-status');
function syncScreen() {
  const active=!!document.fullscreenElement;
  full.textContent=active?'Exit fullscreen':'Fullscreen';
  full.disabled=!active && !document.fullscreenEnabled;
  screenStatus.textContent=full.disabled?'Fullscreen is unavailable in this browser.':'';
}
async function toggleScreen() {
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    syncScreen();
  } catch(error) {
    console.warn('Fullscreen',error);
    syncScreen();
    screenStatus.textContent=document.fullscreenElement
      ? 'Try Esc to exit fullscreen.' : 'Fullscreen was blocked. Try again or keep flying here.';
  }
}
full.onclick=toggleScreen;
document.addEventListener('fullscreenchange',syncScreen);
addEventListener('resize',()=>{
  // The animation is paused. Redraw once after the renderer resizes.
  if(settings.open) requestAnimationFrame(()=>{
    if(draw && settings.open) draw(flight,time,0,burst);
  });
});

function showSettings() {
  if(settings.open || byId('error').open) return;
  wind.pause();
  byId('heading').textContent=flying?'Flight paused':'Flight settings';
  byId('resume').textContent=flying?'Resume':'Done';
  byId('restart').hidden=!flying;
  syncScreen();
  settings.showModal();
}
function resume() {
  settings.close();
  last=0;
  if(flying) {
    canvas.focus({preventScroll:true});
    wind.start();
  }
}
options.onclick=showSettings;
byId('resume').onclick=resume;
settings.oncancel=e=>{ e.preventDefault(); resume(); };
settings.onclick=e=>{
  if(e.target!==settings) return;
  const box=settings.getBoundingClientRect();
  if(e.clientX<box.left || e.clientY<box.top || e.clientX>box.right || e.clientY>box.bottom) resume();
};
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) {
    if(flying) showSettings();
    else wind.pause();
  }
  last=0;
});

function scores() {
  byId('stars').querySelector('span').textContent=flight.index+' / '+turns.length;
}
function begin() {
  if(!draw) return;
  wind.start();
  chime([392,523,659]);
  last=0;
  burst=1;
  flight=newFlight();
  flying=true;
  cover.hidden=true;
  hud.hidden=false;
  options.querySelector('span').textContent='Pause';
  options.querySelector('svg').innerHTML='<path d="M8 5V19M16 5V19" stroke-width="4"/>';
  scores();
  controls();
  canvas.focus({preventScroll:true});
}
play.onclick=begin;
byId('restart').onclick=()=>{ resume(); begin(); };
function finish() {
  flying=false;
  hud.hidden=true;
  cover.hidden=false;
  options.querySelector('span').textContent='Settings';
  options.querySelector('svg').innerHTML='<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>';
  cover.querySelector('h1').innerHTML='You found all <span>'+turns.length+' stars!</span>';
  play.querySelector('span').textContent='Fly again';
  tip.textContent=flight.firstTries===turns.length ? 'Every turn on the first try!' : flight.firstTries+' of '+turns.length+' turns on the first try';
  burst=0;
  chime([523,659,784,1047,1319]);
  play.focus({preventScroll:true});
}

function controls() {
  const opening=turns[flight.index];
  const appear=arrow.hidden && flight.prompt;
  arrow.hidden=!flight.prompt;
  if(appear) {
    arrow.dataset.dir=opening.dir;
    arrow.setAttribute('aria-label','Fly '+opening.dir.toLowerCase());
    chime([659]);
  }
  if(flight.prompt) {
    const remaining=config.duration-flight.time;
    const extra=remaining<=0;
    arrow.classList.toggle('extra',extra);
    const fraction=extra ? (config.grace===wait?1:1+remaining/config.grace) : remaining/config.duration;
    byId('timer').style.strokeDashoffset=1-fraction;
  }
  const message=flight.retry>0 ? 'Try again!' :
    flight.prompt && !flight.index ? 'Tap '+opening.dir.toLowerCase()+'!' : '';
  if(guide.textContent!==message) guide.textContent=message;
}
function turn(direction) {
  if(!flying || settings.open || !steer(flight,direction)) return;
  controls();
  chime([784,988]);
}
arrow.onclick=()=>turn(arrow.dataset.dir);
addEventListener('keydown',e=>{
  if(e.repeat) return;
  if(e.key==='Escape' && document.fullscreenElement) {
    // Some browsers pass Esc to the dialog instead of leaving fullscreen.
    e.preventDefault();
    toggleScreen();
    return;
  }
  if(settings.open || byId('error').open) return;
  if(e.key==='Escape') showSettings();
  else if(flying && e.key.startsWith('Arrow')) { e.preventDefault(); turn(e.key.slice(5)); }
  else if(!flying && !play.hidden && (e.key===' ' || e.key==='Enter') && document.activeElement!==options) {
    e.preventDefault(); begin();
  }
});

function frame(now) {
  if(!draw) return;
  if(document.hidden || settings.open) { last=0; requestAnimationFrame(frame); return; }
  if(!flying && last && now-last<1000/24) { requestAnimationFrame(frame); return; }
  const dt=last ? Math.min(.12,(now-last)/1000) : 0;
  last=now;
  time+=dt;
  burst+=dt*1.25;
  try {
    if(flying) {
      const previous=flight.index;
      advance(flight,config,dt);
      wind.update(0,0,false);
      if(flight.index!==previous) {
        burst=0;
        scores();
        chime([1047,1319,1568]);
      }
      controls();
      if(flight.distance===length) finish();
    }
    draw(flight,time,dt,burst);
    requestAnimationFrame(frame);
  } catch(error) { fail(error); }
}

function fail(error) {
  draw=null;
  wind.pause();
  settings.close();
  const dialog=byId('error');
  dialog.querySelector('pre').textContent=String(error);
  dialog.oncancel=e=>e.preventDefault();
  if(!dialog.open) dialog.showModal();
}
byId('retry').onclick=()=>location.reload();
canvas.addEventListener('webglcontextlost',e=>{ e.preventDefault(); fail('WebGL context lost'); });
try {
  const {createScene}=await import('./scene.js');
  draw=await createScene(canvas);
  draw(flight,time,0,burst);
  byId('loading').hidden=true;
  play.hidden=tip.hidden=false;
  if(matchMedia('(pointer:coarse)').matches) tip.textContent='Tap the arrow when it appears';
  requestAnimationFrame(frame);
} catch(error) { fail(error); }
