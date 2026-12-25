// How finely the picture is drawn. Phones start with enough pixels for smooth edges. When frames come late,
// the picture gets a small step coarser, and finer again only after a long calm stretch. A step that has
// once been too much is not tried again, so the sharpness never flickers.
const steps=[.5,.62,.77,.92,1.1,1.3,1.55,1.85,2.2]; // million pixels
export function sharpness(renderer,camera,touch) {
  const slow=touch ? 23 : 36, fast=touch ? 18.5 : 24, gaps=[];
  let step=touch ? 5 : 3, ceiling=steps.length-1, calm=0, last=0, work=0, stale=true;
  addEventListener('resize',()=>{ stale=true; });
  function fit() {
    const w=innerWidth, h=innerHeight;
    camera.aspect=w/h;
    renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(steps[step]*1e6/(w*h))));
    renderer.setSize(w,h,false);
    stale=false;
  }
  fit();
  return {
    // At the start of a drawing. Only a flight that is under way tells how fast this device is.
    begin(flying) {
      const now=performance.now(), gap=now-last;
      last=now;
      if(!flying || gap>400) { gaps.length=0; work=0; }
      else if(gaps.push(gap)>=50) {
        const usual=gaps.sort((a,b)=>a-b)[34], busy=work/50;
        gaps.length=0; work=0;
        if(usual>slow && busy<usual*.6 && step) { ceiling=--step; calm=0; stale=true; }
        else if(usual>fast) calm=0;
        else if(++calm>=8 && step<ceiling && steps[step]*1e6<innerWidth*innerHeight*devicePixelRatio**2) { step++; calm=0; stale=true; }
      }
      if(stale) fit();
    },
    end() { work+=performance.now()-last; }
  };
}
