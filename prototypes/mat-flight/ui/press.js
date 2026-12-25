// Small hands rest on the glass, slide and tap with several fingers at once.
// React to every pointer. Keys and screen readers still arrive as clicks.
let touched=-1e4;
addEventListener('pointerdown',e=>{ touched=e.timeStamp; },true);

const slack=48; // a finger may slide this far off a button before it lets go

// early: answer the touch itself. Otherwise wait for the release, which is
// also what a browser asks for before it allows fullscreen.
export function press(el,act,{early=false}={}) {
  const lift=()=>el.classList.remove('down');
  el.addEventListener('pointerdown',e=>{
    if(e.button) return;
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
  el.addEventListener('click',e=>{ if(!e.detail || e.timeStamp-touched>1000) act(e); });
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
