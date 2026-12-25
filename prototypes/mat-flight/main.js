import { Forest } from '../../site/sound.js';
import { advance, newFlight, length, steer, waitsForPilot } from './flight.js';
import { setupSettings } from './settings.js';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'})
    .catch(error=>console.warn('Offline play unavailable',error));
}

const byId=id=>document.getElementById(id);
const play=byId('play'), options=byId('options'), settings=byId('settings');
const cover=byId('cover'), hud=byId('hud'), guide=byId('guide'), arrow=byId('arrow');
const tip=byId('tip'), canvas=byId('world'), lives=byId('lives');
const heading=cover.querySelector('h1'), title=heading.innerHTML;
const config=setupSettings(changedLevel=>{
  wind.mute(!config.sound);
  if(changedLevel) stage?.prepare(config.level).then(startScreen,fail);
  else if(flying) scores();
  else showTip();
});
const wind=new Forest(!config.sound);
let flight=newFlight(config), flying=false, result=false, stage, time=0, last=0, burst=1;
// Frame steps are capped for smooth movement. Judge short taps by their
// event timestamps so a slow frame can't silently extend a turn.
let arrowStart=null, pausedTiming;
const arrowAge=(stamp=performance.now())=>arrowStart===null ? flight.time : (stamp-arrowStart)/1000;
function chime(notes) {
  if(!wind.ctx || wind.muted) return;
  notes.forEach((hz,i)=>wind.sound(true,0,i*.104,.59,hz,hz,.14));
}
// Keep the dialog, HUD and canvas together. The browser can also exit
// fullscreen on its own, so read its state every time the dialog opens.
const full=byId('fullscreen'), screenStatus=byId('screen-status');
const fullscreenDisplay=matchMedia('(display-mode: fullscreen)');
// Some installed apps fall back to standalone. Try once on the first
// user-initiated flight, leaving browser tabs and later exits alone.
let expandOnLaunch=matchMedia('(display-mode: standalone)').matches || navigator.standalone===true;
function syncScreen() {
  const active=!!document.fullscreenElement;
  // The app window itself can't be exited with document.exitFullscreen().
  full.hidden=fullscreenDisplay.matches && !active;
  full.textContent=active?'Exit fullscreen':'Fullscreen';
  full.disabled=!active && !document.fullscreenEnabled;
  screenStatus.textContent=!full.hidden && full.disabled?'Fullscreen is unavailable in this browser.':'';
}
async function toggleScreen() {
  expandOnLaunch=false;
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
fullscreenDisplay.addEventListener('change',syncScreen);
addEventListener('resize',()=>{
  // The animation is paused. Redraw once after the renderer resizes.
  if(settings.open) requestAnimationFrame(()=>{
    if(stage && settings.open) stage.draw(flight,time,0,{burst});
  });
});

function showSettings() {
  if(settings.open || byId('error').open) return;
  if(flight.prompt) {
    flight.time=arrowAge();
    pausedTiming={...config};
    arrowStart=null;
  }
  wind.pause();
  byId('heading').textContent=flying?'Flight paused':'Flight settings';
  byId('resume').textContent=flying?'Resume':'Done';
  byId('restart').hidden=byId('choose-level').hidden=!flying;
  syncScreen();
  settings.showModal();
  settings.scrollTop=0;
}
function resume() {
  settings.close();
  last=0;
  if(flying) {
    if(flight.prompt) {
      // Changing the deadline mid-turn gives the new window in full.
      if(['duration','grace','crashes','hidden'].some(key=>pausedTiming[key]!==config[key])) flight.time=0;
      arrowStart=performance.now()-flight.time*1000;
    }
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
  byId('stars').querySelector('span').textContent=flight.index+' / '+flight.turns.length;
  lives.hidden=!config.crashes;
  lives.querySelector('span').textContent=Math.max(0,config.fails-flight.fails);
}
function begin() {
  if(!stage?.has(config.level) || settings.open) return;
  wind.start();
  if(expandOnLaunch) {
    expandOnLaunch=false;
    if(!fullscreenDisplay.matches && !document.fullscreenElement && document.fullscreenEnabled) toggleScreen();
  }
  chime([392,523,659]);
  last=0;
  arrowStart=null;
  burst=1;
  flight=newFlight(config);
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
byId('choose-level').onclick=()=>{
  settings.close();
  startScreen();
  byId('levels').querySelector('[aria-pressed="true"]').focus({preventScroll:true});
};
function showTip() {
  if(result) return;
  const touch=matchMedia('(pointer:coarse)').matches;
  tip.textContent=(config.hidden ? 'Tap an edge to steer' : 'Tap the side with the arrow')+
    (touch ? '' : ' or use the arrow keys');
}
function startScreen() {
  flying=false;
  result=false;
  hud.hidden=true;
  cover.hidden=false;
  options.querySelector('span').textContent='Settings';
  options.querySelector('svg').innerHTML='<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>';
  flight=newFlight(config);
  heading.innerHTML=title;
  play.querySelector('span').textContent='Fly!';
  showTip();
  burst=1;
}
function finish() {
  const {over,index,firstTries,turns}=flight;
  startScreen();
  result=true;
  play.querySelector('span').textContent='Fly again';
  if(over) {
    heading.innerHTML='Bumpy landing! <span>'+index+' / '+turns.length+' stars</span>';
    tip.textContent='Everyone’s safe. Ready for another flight?';
  } else {
    flight.distance=length;
    heading.innerHTML='You found all <span>'+turns.length+' stars!</span>';
    tip.textContent=firstTries===turns.length ? 'Every turn on the first try!' : firstTries+' of '+turns.length+' turns on the first try';
    burst=0;
    chime([523,659,784,1047,1319]);
  }
  play.focus({preventScroll:true});
}

function controls() {
  const opening=flight.turns[flight.index];
  const visible=flight.prompt && !config.hidden;
  const appear=arrow.hidden && visible;
  arrow.hidden=!visible;
  if(appear) {
    arrow.dataset.dir=opening.dir;
    arrow.setAttribute('aria-label','Fly '+opening.dir.toLowerCase());
    chime([659]);
  }
  if(visible) {
    const remaining=config.duration-flight.time;
    const extra=remaining<=0;
    arrow.classList.toggle('extra',extra);
    arrow.classList.toggle('quick',config.duration<1);
    const fraction=extra ? (waitsForPilot(config)?1:1+remaining/config.grace) : remaining/config.duration;
    byId('timer').style.strokeDashoffset=1-fraction;
  }
  const message=flight.crash ? (flight.fatal ? 'Bump!' : 'Back up we go!') :
    flight.retry>0 ? 'Try again!' : visible && !flight.index ? 'Tap '+opening.dir.toLowerCase()+'!' : '';
  if(guide.textContent!==message) guide.textContent=message;
}
function turn(direction,event) {
  if(!flying || settings.open || !steer(flight,direction,config,arrowAge(event.timeStamp))) return;
  arrowStart=null;
  controls();
  chime(config.hidden?[784]:[784,988]);
}
// The HUD fills the viewport, underneath Pause. A prompted turn takes the
// whole corresponding half. Without arrows, the nearest edge wins after
// normalizing for the screen's aspect ratio.
hud.onpointerdown=e=>{
  if(!e.isPrimary || e.button!==0) return;
  const x=e.clientX/innerWidth-.5, y=e.clientY/innerHeight-.5;
  if(config.hidden) {
    if(Math.max(Math.abs(x),Math.abs(y))<.035) return;
    turn(Math.abs(x)>Math.abs(y) ? (x<0?'Left':'Right') : (y<0?'Up':'Down'),e);
  } else if(!arrow.hidden) {
    const dir=arrow.dataset.dir;
    if(e.target.closest('#arrow') || {Right:x,Left:-x,Up:-y,Down:y}[dir]>0) turn(dir,e);
  }
};
// A keyboard or assistive activation has no corresponding pointerdown.
arrow.onclick=e=>{ if(e.detail===0) turn(arrow.dataset.dir,e); };
addEventListener('keydown',e=>{
  if(e.repeat) return;
  if(e.key==='Escape' && document.fullscreenElement) {
    // Some browsers pass Esc to the dialog instead of leaving fullscreen.
    e.preventDefault();
    toggleScreen();
    return;
  }
  if(settings.open || byId('error').open) return;
  if(e.key==='Escape') { e.preventDefault(); showSettings(); }
  else if(flying && e.key.startsWith('Arrow')) { e.preventDefault(); turn(e.key.slice(5),e); }
  else if(!flying && !play.hidden && (e.key===' ' || e.key==='Enter') && !e.target.closest('button')) {
    e.preventDefault(); begin();
  }
});

function frame(now) {
  if(!stage) return;
  if(document.hidden || settings.open) { last=0; requestAnimationFrame(frame); return; }
  if(!flying && last && now-last<1000/24) { requestAnimationFrame(frame); return; }
  const dt=last ? Math.min(.12,(now-last)/1000) : 0;
  last=now;
  time+=dt;
  burst+=dt*1.25;
  try {
    if(flying) {
      const previous=flight.index, wasCrashing=flight.crash>0;
      advance(flight,config,dt,arrowAge());
      wind.update(0,0,false);
      if(flight.index!==previous) {
        burst=0;
        scores();
        chime([1047,1319,1568]);
      }
      if(flight.crash && !wasCrashing) {
        scores();
        burst=0;
        chime([440,330,262]);
      }
      controls();
      if(flight.over || flight.distance===length) finish();
    }
    stage.draw(flight,time,dt,{burst});
    // Start the countdown only once the first frame with the cue is ready.
    if(flight.prompt) arrowStart??=performance.now();
    else arrowStart=null;
    requestAnimationFrame(frame);
  } catch(error) { fail(error); }
}

function fail(error) {
  stage=null;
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
  const made=await createScene(canvas);
  await made.prepare(config.level);
  stage=made;
  stage.draw(flight,time,0,{burst});
  byId('loading').hidden=true;
  play.hidden=tip.hidden=false;
  showTip();
  requestAnimationFrame(frame);
} catch(error) { fail(error); }
