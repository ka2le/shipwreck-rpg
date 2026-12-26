import {turn} from '../shared/walk.js';

// Install before the models load. Remember one press until the first frame,
// unless the player changes focus, cancels or starts using other controls.
export function enterShortcut(canvas,play) {
  let pending=false;
  function cancel(){pending=false;}
  function onStage(target) {
    return (target===document.body || target===canvas) && !document.hidden &&
      !document.body.classList.contains('walking') && !document.querySelector('dialog[open]');
  }
  addEventListener('keydown',e=>{
    if(e.key==='Escape') cancel();
    if(e.key!=='Enter' || e.repeat || e.isComposing || e.defaultPrevented ||
       e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || !onStage(e.target)) return;
    e.preventDefault();
    if(play.hidden) pending=true;
    else play.click();
  });
  addEventListener('blur',cancel);
  addEventListener('pointerdown',cancel);
  document.addEventListener('focusin',cancel);
  document.addEventListener('visibilitychange',cancel);
  return function loaded(){
    if(pending && onStage(document.activeElement)) play.click();
    cancel();
  };
}

export function walkingControls({canvas,stick,pose,active,begin,pause,reset,mute,speed,extraKeys=[]}) {
  const keys=new Set();
  const pointers=new Map();
  let horizontal=0,forward=0;
  const navigation=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'];
  function clear(){
    keys.clear(); pointers.clear(); horizontal=forward=0; stick.hidden=true;
    pose().vx=pose().vz=0;
  }
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||
       ['INPUT','SELECT','SUMMARY'].includes(e.target.tagName)) return;
    if(!active() && navigation.includes(e.code) && !e.repeat && e.target.tagName!=='BUTTON') begin(false);
    if(!active()) return;
    if (navigation.includes(e.code) || extraKeys.includes(e.code)) {
      keys.add(e.code); e.preventDefault();
    }
    if(e.repeat) return;
    if(e.code==='Escape') pause();
    if(e.code==='KeyR') reset();
    if(e.code==='KeyM') mute();
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  canvas.addEventListener('pointerdown', e=>{
    if(e.button!==0) return;
    e.preventDefault();
    if (!active()) begin(e.pointerType==='mouse');
    if (!active() || document.pointerLockElement) return;
    if(e.pointerType==='mouse') {
      pointers.set(e.pointerId,{role:'mouse',x:e.clientX,y:e.clientY});
    } else {
      const role=e.clientX<innerWidth*.45?'move':'look';
      if([...pointers.values()].some(p=>p.role===role)) return;
      pointers.set(e.pointerId,{role,x:e.clientX,y:e.clientY});
      if(role==='move') {
        stick.style.transform='translate('+(e.clientX-53)+'px,'+(e.clientY-53)+'px)';
        stick.firstElementChild.style.transform='none'; stick.hidden=false;
      }
    }
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e=>{
    const p=pointers.get(e.pointerId);
    if(!active()||!p||document.pointerLockElement) return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(p.role==='move'){
      const d=Math.max(42,Math.hypot(dx,dy));
      horizontal=dx/d; forward=-dy/d;
      stick.firstElementChild.style.transform='translate('+(horizontal*39)+'px,'+(-forward*39)+'px)';
    }else{
      const k=(p.role==='mouse' ? .003 : 3.1/Math.min(innerHeight,innerWidth))*speed();
      turn(pose(),dx*k,dy*k);p.x=e.clientX;p.y=e.clientY;
    }
  });
  function drop(e) {
    if(pointers.get(e.pointerId)?.role==='move') { horizontal=forward=0; stick.hidden=true; }
    pointers.delete(e.pointerId);
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,drop);
  document.addEventListener('mousemove',e=>{
    if(!active()||document.pointerLockElement!==canvas||Math.abs(e.movementX)+Math.abs(e.movementY)>550) return;
    turn(pose(),e.movementX*.0022*speed(),e.movementY*.0022*speed());
  });
  document.addEventListener('pointerlockchange',()=>{
    if(!document.pointerLockElement && active()) pause();
    else if(document.pointerLockElement && !active()) document.exitPointerLock();
  });
  addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause(); });
  const held=code=>Number(keys.has(code));
  return {
    clear,held,
    move(dt){
      const k=dt*1.9*speed();
      turn(pose(),(held('ArrowRight')-held('ArrowLeft'))*k,(held('ArrowDown')-held('ArrowUp'))*k);
      return [horizontal+held('KeyD')-held('KeyA'),forward+held('KeyW')-held('KeyS')];
    }
  };
}
