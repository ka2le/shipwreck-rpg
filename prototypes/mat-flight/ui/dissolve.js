// The last picture of one place stays on top and melts into the next one.
// change() switches what draw() paints, all within the same task, because
// WebGL only keeps its picture until the task ends.
export function createDissolve(canvas,draw) {
  const sheet=()=>{
    const el=document.createElement('canvas');
    el.className='veil';
    el.hidden=true;
    canvas.after(el);
    return el;
  };
  let veil=sheet(), spare=sheet(), fade;
  return function dissolve(change) {
    draw();
    spare.width=canvas.width;
    spare.height=canvas.height;
    const pen=spare.getContext('2d');
    pen.drawImage(canvas,0,0);
    if(!veil.hidden) {
      // Another quick tap: carry on from the mix that is on the screen.
      pen.globalAlpha=+getComputedStyle(veil).opacity;
      pen.drawImage(veil,0,0,spare.width,spare.height);
    }
    fade?.cancel();
    veil.hidden=true;
    [veil,spare]=[spare,veil];
    veil.hidden=false;
    change();
    draw();
    fade=veil.animate({opacity:[1,0]},{duration:560,easing:'ease-in-out',fill:'forwards'});
    fade.onfinish=()=>{ veil.hidden=true; };
  };
}
