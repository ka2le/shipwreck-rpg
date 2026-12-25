// Small hands rest on the glass, slide and tap with several fingers at once.
// React to every pointer. Keys and screen readers still arrive as clicks.
let touched=-1e4, calm=-1;
addEventListener('pointerdown',e=>{ touched=e.timeStamp; },true);
// The frame around what has the focus is for those who steer with keys. When a
// view moves the focus itself, browsers can show it after a touch as well.
for(const type of ['pointerdown','keydown']) {
  addEventListener(type,()=>document.documentElement.classList.toggle('keys',type==='keydown'),true);
}
// A click that no finger has just made itself.
const plain=e=>!e.detail || e.timeStamp-touched>1000;

// Something new has just come up on the screen. Children often tap twice, and
// the second tap was meant for the button that is gone.
export const settle=()=>{ calm=performance.now()+500; };
export const hasty=e=>e.timeStamp<calm;

const slack=48; // a finger may slide this far off a button before it lets go

// early: answer the touch itself. Otherwise wait for the release, which is
// also what a browser asks for before it allows fullscreen.
export function press(el,act,{early=false}={}) {
  const lift=()=>el.classList.remove('down');
  el.addEventListener('pointerdown',e=>{
    if(e.button || hasty(e)) return;
    el.classList.add('down');
    if(early) act(e);
    else el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointerup',e=>{
    lift();
    if(early || !el.hasPointerCapture(e.pointerId)) return;
    const box=el.getBoundingClientRect(), {clientX:x,clientY:y}=e;
    if(x>box.left-slack && x<box.right+slack && y>box.top-slack && y<box.bottom+slack) act(e);
  });
  el.addEventListener('pointercancel',lift);
  el.addEventListener('pointerleave',lift);
  // The click after a touch is already answered, or belongs to a view that
  // has just closed under the finger.
  el.addEventListener('click',e=>{ if(plain(e)) act(e); });
}

// For grown-ups: a finger has to stay for a second, while a ring fills up. A
// child who taps everything never gets there, and a quick tap lets the ring
// start, to show what it wants. A mouse or a key opens at once.
export function hold(el,act) {
  let timer, since=0, finger=false;
  const stop=()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>el.classList.remove('filling'),450-(performance.now()-since));
  };
  el.addEventListener('pointerdown',e=>{
    finger=e.pointerType!=='mouse';
    if(!finger || hasty(e)) return;
    // Sliding off the button lets go of it.
    if(el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    clearTimeout(timer);
    since=performance.now();
    el.classList.add('filling');
    timer=setTimeout(()=>{ el.classList.remove('filling'); act(e); },1000);
  });
  for(const type of ['pointerup','pointerleave','pointercancel']) el.addEventListener(type,stop);
  el.addEventListener('click',e=>{ if(plain(e) || (!finger && !hasty(e))) act(e); });
}

// A near miss between two pictures goes to the closest one.
export function nearest(group,{clientX:x,clientY:y}) {
  let best, least=Infinity;
  for(const el of group.children) {
    const box=el.getBoundingClientRect();
    const d=Math.hypot(x-box.left-box.width/2,y-box.top-box.height/2);
    if(d<least) { best=el; least=d; }
  }
  return best;
}
