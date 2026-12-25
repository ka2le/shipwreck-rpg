// How finely the picture is drawn. Phones start with enough pixels for smooth edges. When frames come late,
// the picture gets a small step coarser, and finer again only after a long calm stretch. A step that has
// once been too much is not tried again, so the sharpness never flickers.
const steps=[.5,.62,.77,.92,1.1,1.3,1.55,1.85,2.2]; // million pixels
const usual=3; // what a big screen gets without having to prove that it is fast
export function sharpness(renderer,camera,touch) {
  const gaps=[];
  let step=touch ? 5 : usual, ceiling=steps.length-1, calm=0, last=0, work=0, stale=true;
  // How often this screen shows a new picture at best, learnt while the first course is being built. A phone
  // that saves its battery shows only thirty a second, and fewer pixels would not change that.
  let pace=99, seen=0, begun=false;
  const watch=t=>{ if(seen) pace=Math.min(pace,Math.max(8,t-seen)); seen=t; if(!begun) requestAnimationFrame(watch); };
  requestAnimationFrame(watch);
  addEventListener('resize',()=>{ stale=true; });
  function fit() {
    const w=innerWidth, h=innerHeight;
    camera.aspect=w/h;
    renderer.setDrawingBufferSize(w,h,Math.min(devicePixelRatio,Math.sqrt(steps[step]*1e6/(w*h))));
    stale=false;
  }
  fit();
  return {
    // At the start of a drawing. Only a flight that is under way tells how fast this device is.
    begin(flying) {
      const now=performance.now(), gap=now-last;
      last=now;
      begun=true;
      if(!flying || gap>400) { gaps.length=0; work=0; }
      else if(gaps.push(gap)>=50) {
        // Extra sharpness is only worth having while the flight stays perfectly smooth.
        const limit=Math.max(touch || step>usual ? 23 : 36,pace<60 ? pace*1.4 : 0);
        const late=gaps.filter(g=>g>limit).length, mean=gaps.reduce((a,b)=>a+b)/50, busy=work/50;
        gaps.length=0; work=0;
        if(late>11 && busy<mean*.6 && step) { ceiling=--step; calm=0; stale=true; }
        else if(late>2) calm=0;
        else if(++calm>=8 && step<ceiling && steps[step]*1e6<innerWidth*innerHeight*devicePixelRatio**2) { step++; calm=0; stale=true; }
      }
      if(stale) fit();
    },
    end() { work+=performance.now()-last; }
  };
}
