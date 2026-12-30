import { turn } from '../../shared/walk.js';
import { walkingControls } from '../../site/input.js';

const byId=id=>document.getElementById(id);
export function controls({canvas,player,active,begin,pause,mute,guns,jump,advance,touch}) {
  const aim=byId('aim'), duck=byId('duck'), fire=byId('fire');
  let trigger=false,click=false,sights=false,zoom=false,low=false,drag;
  // Mouse compatibility events can be suppressed by the walk's
  // pointer capture. Keep firing usable when pointer lock is denied.
  canvas.addEventListener('pointerdown',e=>{
    if(active() && e.pointerType==='mouse' && e.button===0) trigger=click=true;
  });
  document.addEventListener('pointerup',e=>{
    if(e.pointerType==='mouse' && e.button===0) trigger=false;
  });
  const speed=()=>Number(byId('speed').value)*(1-guns.aim*.48);
  const input=walkingControls({canvas,stick:byId('stick'),pose:()=>player,active,begin,pause,mute,speed,
    reset:guns.load,extraKeys:['Space','KeyQ','KeyF','KeyC','ShiftLeft','ShiftRight']});
  const held=input.held;
  function clear() {
    input.clear();
    trigger=click=sights=zoom=low=false;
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
    guns.equip();
  },{passive:false});
  addEventListener('keydown',e=>{
    if(e.repeat || e.altKey || e.ctrlKey || e.metaKey || !active() || document.querySelector('dialog[open]')) return;
    if(e.code==='Digit1') guns.equip('rifle');
    if(e.code==='Digit2') guns.equip('pistol');
    if(e.code==='Space') jump();
    if(e.code==='KeyE') advance();
    if(e.code==='KeyF') click=true;
  });
  fire.onpointerdown=e=>{
    e.preventDefault();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    fire.setPointerCapture(e.pointerId);
    trigger=click=true;
  };
  fire.onpointermove=e=>{
    if(drag?.id!==e.pointerId) return;
    const k=3.1/Math.min(innerHeight,innerWidth)*speed();
    turn(player,(e.clientX-drag.x)*k,(e.clientY-drag.y)*k);
    drag.x=e.clientX;
    drag.y=e.clientY;
  };
  fire.onlostpointercapture=fire.onpointercancel=fire.onpointerup=()=>{trigger=false;drag=null;};
  aim.onclick=()=>aim.setAttribute('aria-pressed',String(zoom=!zoom));
  duck.onclick=()=>duck.setAttribute('aria-pressed',String(low=!low));
  byId('swap').onclick=()=>guns.equip();
  byId('reload').onclick=guns.load;
  byId('jump').onclick=jump;
  byId('advance').onclick=advance;
  byId('pause').onclick=pause;

  return {
    clear,
    releaseShot(){click=false;},
    get aim(){return !!(sights || zoom || held('KeyQ'));},
    get fire(){return !!(trigger || click || held('KeyF'));},
    get crouch(){return !!(low || held('KeyC'));},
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
