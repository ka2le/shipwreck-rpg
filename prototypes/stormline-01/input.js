import { turn } from '../../shared/walk.js';
import { walkingControls } from '../../site/input.js';

const byId=id=>document.getElementById(id);
export function controls({canvas,player,active,begin,pause,mute,guns,jump,touch}) {
  const aim=byId('aim'), duck=byId('duck'), fire=byId('fire');
  let trigger=false,click=false,sights=false,zoom=false,low=false,crouchTap=false,drag;
  // A keyboard-only start can switch to mouse look. Consume that first
  // click as a capture gesture, including the compatibility mousedown.
  canvas.addEventListener('pointerdown',e=>{
    if(!active() || e.pointerType!=='mouse' || e.button!==0) return;
    if(canvas.requestPointerLock && document.pointerLockElement!==canvas) {
      e.preventDefault();
      e.stopImmediatePropagation();
      pause();
      begin(true);
      return;
    }
    trigger=click=true;
  });
  document.addEventListener('pointerup',e=>{
    if(e.pointerType==='mouse' && e.button===0) trigger=false;
  });
  const speed=()=>Number(byId('speed').value)*(1-guns.aim*.48);
  const storm=byId('storm');
  let priming=false,queued=false,stormDrag;
  function cancelThrow() {
    priming=queued=false;
    stormDrag=null;
  }
  function equip(slot) {
    cancelThrow();
    guns.equip(slot);
  }
  const input=walkingControls({canvas,stick:byId('stick'),pose:()=>player,active,begin,pause,mute,speed,
    reset:guns.load,extraKeys:['Space','KeyQ','KeyF','KeyC','ShiftLeft','ShiftRight']});
  const held=input.held;
  function clear() {
    input.clear();
    cancelThrow();
    trigger=click=sights=zoom=low=crouchTap=false;
    drag=null;
    aim.setAttribute('aria-pressed','false');
    duck.setAttribute('aria-pressed','false');
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('mousedown',e=>{
    if(!active()) return;
    if(e.button===0) trigger=click=true;
    if(e.button===2) sights=true;
  });
  document.addEventListener('mouseup',e=>{
    if(e.button===0) trigger=false;
    if(e.button===2) sights=false;
  });
  canvas.addEventListener('wheel',e=>{
    if(!active()) return;
    e.preventDefault();
    equip();
  },{passive:false});
  addEventListener('keydown',e=>{
    if(e.repeat || e.altKey || e.ctrlKey || e.metaKey || !active() || document.querySelector('dialog[open]')) return;
    if(e.code==='Digit1') equip('rifle');
    if(e.code==='Digit2') equip('pistol');
    if(e.code==='KeyG' && !storm.disabled && !queued) priming=true;
    if(e.code==='Space') jump();
    if(e.code==='KeyF') click=true;
    if(e.code==='KeyC') crouchTap=true;
  });
  addEventListener('keyup',e=>{
    if(e.code!=='KeyG' || !priming || stormDrag) return;
    priming=false;
    queued=active();
  });
  storm.onpointerdown=e=>{
    if(!active() || priming || queued || storm.disabled) return;
    e.preventDefault();
    priming=true;
    stormDrag={id:e.pointerId,x:e.clientX,y:e.clientY};
    storm.setPointerCapture(e.pointerId);
  };
  storm.onpointerup=e=>{
    if(stormDrag?.id!==e.pointerId) return;
    cancelThrow();
    queued=active();
  };
  storm.onpointercancel=storm.onlostpointercapture=e=>{
    if(stormDrag?.id===e.pointerId) cancelThrow();
  };
  fire.onpointerdown=e=>{
    e.preventDefault();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    fire.setPointerCapture(e.pointerId);
    trigger=click=true;
  };
  fire.onpointermove=storm.onpointermove=e=>{
    const pointer=e.currentTarget===storm ? stormDrag:drag;
    if(pointer?.id!==e.pointerId) return;
    const k=3.1/Math.min(innerHeight,innerWidth)*speed();
    turn(player,(e.clientX-pointer.x)*k,(e.clientY-pointer.y)*k);
    pointer.x=e.clientX;
    pointer.y=e.clientY;
  };
  fire.onlostpointercapture=fire.onpointercancel=fire.onpointerup=()=>{trigger=false;drag=null;};
  // A second finger can press and release while the stick is held without
  // ever producing a click. Keep non-pointer activation for keyboard users.
  function press(button,action) {
    button.onpointerdown=e=>{
      if(e.button!==0 || !active()) return;
      e.preventDefault();
      action();
    };
    button.onclick=e=>{ if(!e.detail && active()) action(); };
  }
  press(aim,()=>aim.setAttribute('aria-pressed',String(zoom=!zoom)));
  press(duck,()=>duck.setAttribute('aria-pressed',String(low=!low)));
  press(byId('swap'),()=>equip());
  press(byId('reload'),guns.load);
  press(byId('jump'),jump);
  byId('pause').onclick=pause;

  return {
    clear,
    get priming(){return priming;},
    takeThrow(){const release=queued;queued=false;return release;},
    releaseShot(){click=crouchTap=false;},
    get aim(){return !!(sights || zoom || held('KeyQ'));},
    get fire(){return !!(trigger || click || held('KeyF'));},
    get crouch(){return !!(low || crouchTap || held('KeyC'));},
    move(dt) {
      let [side,forward]=input.move(dt);
      const n=Math.max(1,Math.hypot(side,forward));
      const sprint=!!((held('ShiftLeft') || held('ShiftRight') || touch && forward>.88) &&
        forward>.12 && !this.crouch && !this.aim && !this.fire);
      const pace=this.crouch ? .48:this.aim?.61:1;
      return {side:side/n*pace,forward:forward/n*pace,sprint};
    }
  };
}
