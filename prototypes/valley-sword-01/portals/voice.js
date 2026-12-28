// What the gates and the hollow sound like. Everything is made from the sound player of the walk.
import { smooth } from '../../valley-01/util.js';

const { random }=Math;

export function voice(forest) {
  let next=.5, side=false, wait=2, breath=0, close=0, hum=null, quiet=null;
  const heard=()=>forest?.ctx && !forest.muted;
  const chime=(at,k)=>{
    // Ice sings when it is cold: a few thin notes of one chord, never in the same order.
    const notes=[1318.5,1568,1975.5,2349.3,2637], n=1+(random()*3|0);
    for (let i=0, t=0; i<n; i++, t+=.09+.22*random()) {
      const f=notes[random()*notes.length|0]*(random()<.3 ? .5 : 1);
      forest.sound(true,at+random()*.4-.2,t,1.5+random(),f,f*.997,.013*k);
      forest.sound(true,at+random()*.4-.2,t,.5,f*2.76,f*2.75,.004*k);
    }
  };
  // One soft layer of high wind that is there from the first gate on, and only heard near one or in the hollow.
  function wind(level,dt) {
    if (!heard()) return;
    hum ??= [forest.layer(620,0,0,-.2),forest.layer(2600,0,0,.3)];
    breath+=dt;
    const gust=.7+.3*Math.sin(breath*.5)*Math.sin(breath*.23+1), t=forest.ctx.currentTime;
    hum[0].setTargetAtTime(level*.20*gust,t,.3); hum[1].setTargetAtTime(level*.028*gust,t,.4);
  }
  function woods(k) {
    if (!forest?.ctx || k===quiet) return;
    quiet=k;
    forest.hush?.(1-.86*k);
  }
  // The wood is itself again, also for somebody who has switched the sound off meanwhile.
  function hush() {
    close=0; woods(0);
    if (hum) for (const level of hum) level.setTargetAtTime(0,forest.ctx.currentTime,.3);
  }
  return {
    hush,
    // Out in the valley: d metres from a gate, v on which side of it.
    near(d,v,dt) {
      const k=smooth(15,3,d)*(v>0 ? 1 : .45);
      if (k<=0 && close<=0) return;
      close=k; wind(k*.8,dt); woods(0);
      if ((wait-=dt)<=0 && k>.12) { wait=5+random()*7; if (heard()) chime(0,.9*k); }
    },
    enter(first) {
      if (!heard()) return;
      forest.sound(false,0,0,1.3,900,260,.5); forest.sound(false,0,.05,.7,5200,1500,.07);
      if (first) for (const [i,f] of [659.3,987.8,1318.5,1975.5].entries()) forest.sound(true,i*.2-.3,.25+i*.16,2.4,f,f,.02);
      wait=4;
    },
    leave() { if (heard()) forest.sound(false,0,0,1.1,420,900,.4); hush(); },
    within(dt) {
      wind(1,dt); woods(1);
      if ((wait-=dt)<=0) { wait=6+random()*9; if (heard()) chime(random()*1.4-.7,1); }
    },
    // Boots in dry snow: a crunch that gives way, and another when the weight goes on. On the ice they tick.
    walk(distance,moving,ice) {
      if (!heard() || !moving) return;
      if (distance<next-1) next=distance+.45;
      if (distance<next) return;
      next=distance+.88; side=!side;
      const pan=side ? .22 : -.22;
      if (ice) { forest.sound(false,pan,0,.09,2400,700,.22); forest.sound(true,pan,.01,.5,310+60*random(),240,.018); return; }
      forest.sound(false,pan,0,.17,1700+500*random(),520,.30);
      forest.sound(false,pan,.05,.20,3600+900*random(),1300,.085);
      forest.sound(false,pan,.13,.13,1200,420,.17);
    },
  };
}
