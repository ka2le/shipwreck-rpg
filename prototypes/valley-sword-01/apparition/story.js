// What happens at the glade, without anything to look at: where the animal is, what it does and how far it has changed.
// The rabbit nibbles, washes and hops about. It hears somebody, sits up, turns and leaps. In the air it becomes the
// stag, which gallops down the ride, leaps onto the rock, looks back, and goes into the light when it is followed.
import { TAU, clamp, lerp, smooth, wrapPi } from '../../valley-01/util.js';
import { HOME, LANDING, LEDGE, RIDES, SPOTS, openingAt } from './place.js';

const { sin, cos, atan2, hypot, min, max, exp, abs, PI }=Math;
export const HEARS=24, FLEES=14;           // metres
export const LEAP=1.75, LEAPS=14.5, RISE=3.4;  // seconds, metres far, metres high
export const BOUND=1.4, G=9.8;
const FULL=15.5, AWAY=150, REST=100;
const far=(a,b)=>hypot(a.x-b.x,a.z-b.z), heading=(a,b)=>atan2(b.x-a.x,b.z-a.z);

// The ride as a smooth line that can be asked by the metre.
export function ride(points,step=.25) {
  const at=(i,k)=>points[clamp(i,0,points.length-1)][k], list=[], dense=[];
  for(let i=0;i<points.length-1;i++) for(let j=0;j<40;j++) {
    const t=j/40, spline=k=>{ const a=at(i-1,k), b=at(i,k), c=at(i+1,k), d=at(i+2,k); return .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t); };
    dense.push({ x:spline('x'),z:spline('z') });
  }
  dense.push(points.at(-1));
  let s=0, next=0;
  for(let i=1;i<dense.length;i++) {
    const a=dense[i-1], b=dense[i], d=far(a,b);
    while(next<=s+d) { const t=(next-s)/d; list.push({ x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t) }); next+=step; }
    s+=d;
  }
  const point=(s,out={})=>{
    const u=clamp(s/step,0,list.length-1.001), i=Math.floor(u), a=list[i], b=list[i+1];
    out.x=lerp(a.x,b.x,u-i); out.z=lerp(a.z,b.z,u-i);
    return out;
  };
  const p={}, q={};
  return { length:(list.length-1)*step,point,yaw:s=>heading(point(s-1,p),point(s+1,q)) };
}

// What the rabbit does while nobody is there, [what, seconds or the spot it goes to].
const DAY=[['sit',6],['nibble',3.4],['hop',1],['nibble',4.5],['wash',3.6],['sit',2],['hop',2],['nibble',5],['rise',3],['hop',3],
  ['nibble',4],['wash',3],['hop',0]];
const WAYS=['crouch','rise','nibble','wash','stretch','tuck','lay','prick'];

export function story({ height,player,blocked,random=Math.random }) {
  const lines=RIDES.map(way=>ride(way)), a={ x:0,y:0,z:0 };  // a is the animal
  let line=lines[0];
  const events=[], aim={}, foot={}, from={}, to={};
  let act, next, hop, check, offset;
  const say=(name,more)=>events.push({ name,x:a.x,y:a.y,z:a.z,...more });
  const turn=(yaw,rate,dt)=>{ const d=wrapPi(yaw-a.yaw); a.yaw+=clamp(d,-rate*dt,rate*dt); return abs(d); };

  function enter(phase) { a.phase=phase; a.t=0; say(phase); }
  function reset() {
    const initial=openingAt(player) ?? (random()<.5 ? 'rabbit' : 'stag'), grown=+(initial==='stag');
    Object.assign(a,{ ...HOME,initial,phase:'rest',t:0,time:0,rest:0,yaw:-.58,pitch:0,speed:0,s:0,form:grown,wave:-1,grow:grown,gone:0,light:0,lift:0,air:0,land:0,plane:0,rise:0,
      look:0,nod:0,neck:-.7,head:.06,brace:0,drive:0,alarm:0,idle:0,aside:0,side:0,lean:0 });
    a.do=Object.fromEntries(WAYS.map(k=>[k,0]));
    a.y=height(a.x,a.z);
    check=offset=0;
    act=0; next=DAY[0][1]; hop=null; events.length=0;
  }
  // The full spread of the crown is a little over four metres. Sample a stride
  // ahead at a time, using the same trunks, stones and bodies that stop the walker.
  function clear(path,start,end,side=0) {
    if(!blocked) return true;
    const steps=max(1,Math.ceil((end-start)/1.65));
    for(let i=0;i<=steps;i++) {
      const s=lerp(start,end,i/steps), p=path.point(s,aim), yaw=side ? path.yaw(s) : 0;
      if(blocked(p.x+side*cos(yaw),p.z-side*sin(yaw),2.2)) return false;
    }
    return true;
  }
  // Choose a clear landing before take-off. A lateral escape keeps the change in view.
  function choose() {
    const view=heading(player,a), across=l=>{ const d=abs(wrapPi(heading(HOME,l.point(LEAPS))-view)); return abs(d-1.25)+(d>1.75 ? 2*(d-1.75) : 0); };
    const order=lines.slice().sort((l,r)=>across(l)-across(r));
    line=order.find(l=>clear(l,0,LEAPS+6)) ?? order[0];
  }
  // Look well past the leading hoof, commit to one side of an obstruction,
  // and ease back to the middle only once the haunches have cleared it.
  function steer(left,dt) {
    if(a.s>=check) {
      check=a.s+1.6;
      const pass=sidestep(), start=a.s-2, end=min(line.length,a.s+13);
      if(clear(line,start,end,pass)) offset=pass;
      else {
        const cost=side=>abs(side-pass)+.45*abs(side-offset);
        const ways=[0,1.3,-1.3,2.4,-2.4,3.3,-3.3].sort((u,v)=>cost(u)-cost(v));
        offset=ways.find(side=>clear(line,start,end,side)) ?? offset;
      }
    }
    const rate=clamp((offset*smooth(0,7,left)-a.side)*3.8,-6,6);
    a.side+=rate*dt;
    return atan2(rate,a.speed);
  }

  const ease=(goal,rate,dt)=>{ for(const k of WAYS) a.do[k]+=((goal[k]??0)-a.do[k])*(1-exp(-rate*dt)); };

  // One hop, over in under half a second, at most a metre and a half long.
  function hops(dt) {
    if(!hop) {
      const d=far(a,to);
      if(d<.12) return true;
      if(turn(heading(a,to),6,dt)>.25) { a.do.crouch+=(.3-a.do.crouch)*min(1,9*dt); return false; }
      hop={ t:0,x:a.x,z:a.z,go:min(1,1.35/d),pause:.12+.2*abs(sin(a.time*7)) };
    }
    hop.t+=dt;
    const u=clamp(hop.t/.4,0,1);
    a.x=lerp(hop.x,to.x,u*hop.go); a.z=lerp(hop.z,to.z,u*hop.go); a.lift=1.15*u*(1-u);
    a.do.stretch=.5*smooth(0,.3,u)*smooth(.95,.5,u); a.do.tuck=smooth(.3,.7,u)*smooth(1,.85,u); a.do.crouch=.4*smooth(.25,0,u)+.35*smooth(.8,1,u)*smooth(.4+hop.pause,.4,hop.t);
    if(hop.t>.4+hop.pause) hop=null;
    return false;
  }

  function idle(dt) {
    if(a.initial==='stag') {
      // The breeze catches the nose. Only the neck and ears turn until it hears footsteps.
      a.look=lerp(a.look,.46*sin(a.time*.68),min(1,2*dt));
      a.neck=-.71+.065*sin(a.time*1.6);
      a.head=.08+.054*cos(a.time*1.8);
      return;
    }
    const [what,how]=DAY[act];
    if(what==='hop') { Object.assign(to,SPOTS[how]); if(!hops(dt)) return; next=0; }
    else ease({ nibble:+(what==='nibble'),rise:+(what==='rise'),wash:+(what==='wash'),prick:what==='sit' ? .7 : what==='rise' ? 1 : 0 },6,dt);
    if((next-=dt)<=0) { act=(act+1)%DAY.length; next=typeof DAY[act][1]==='number' ? DAY[act][1] : 1; hop=null; }
    a.look+=((what==='sit' || what==='rise' ? .8*sin(a.time*.9) : 0)-a.look)*min(1,3*dt);
  }

  const toward=limit=>clamp(wrapPi(heading(a,player)-a.yaw),-limit,limit);

  // One step of the whole story. gap is how far off the walker is, noise how much further it can be heard.
  function update(dt,noise=0) {
    events.length=0;
    a.time+=dt; a.t+=dt;
    const gap=a.gap=far(a,player), t=a.t, stag=a.initial==='stag';
    switch(a.phase) {
      case 'rest':
        idle(dt); a.y=height(a.x,a.z)+a.lift;
        if(gap<HEARS+1.5*noise && !hop) enter('listen');
        break;
      case 'listen': {
        // Up on its haunches, both ears to the noise. Now and then it drums on the ground.
        a.alarm=min(1,a.alarm+dt);
        const beat=t%2.7, drum=beat>1.1 && beat<1.5 ? sin((beat-1.1)/.2*PI)**2 : 0;
        if(stag) {
          a.neck=lerp(a.neck,-.87,min(1,4*dt));
          a.head=.07+.03*sin(t*2.7);
        } else {
          ease({ rise:.86-.5*drum,prick:1,crouch:.25*drum },7,dt);
          if((t-dt)%2.7<1.2 && beat>=1.2 || (t-dt)%2.7<1.4 && beat>=1.4) say('drum');
        }
        a.look+=(toward(stag ? .88 : 1.25)-a.look)*min(1,6*dt);
        a.y=height(a.x,a.z);
        if(gap<FLEES+.2*noise && (t>.55 || gap<11)) { choose(); a.from=a.yaw; enter('turn'); }
        else if(gap>HEARS+9 && t>4) { a.alarm=0; enter('rest'); }
        break;
      }
      case 'turn': {
        // The rabbit hops around. The heavy crown swings over planted feet.
        const u=clamp(t/(stag ? .54 : .36),0,1), d=wrapPi(line.yaw(1)-a.from);
        a.yaw=a.from+d*smooth(.05,.95,u); a.lift=stag ? 0 : 1.3*u*(1-u); a.y=height(a.x,a.z)+a.lift;
        if(stag) { a.neck=lerp(-.87,-.54,u); a.brace=.42*u; }
        a.look*=1-min(1,9*dt);
        ease({ crouch:.7*smooth(.6,1,u),tuck:.5*sin(PI*u),stretch:.3*sin(PI*u),lay:.4 },16,dt);
        if(u===1) { a.lift=0; enter('crouch'); }
        break;
      }
      case 'crouch':
        ease({ crouch:1,lay:.9 },12,dt);
        a.light=stag ? 0 : smooth(0,.5,t);
        if(stag) a.brace=lerp(.42,1,smooth(0,.2,t));
        a.y=height(a.x,a.z);
        if(t>(stag ? .2 : .52)) {
          Object.assign(from,{ x:a.x,y:a.y,z:a.z }); line.point(LEAPS,to); to.y=height(to.x,to.z);
          // Aside for somebody who stands in the way, if only by a stride.
          a.aside=sidestep();
          enter('leap');
        }
        break;
      case 'leap': {
        const duration=stag ? 1.25 : LEAP, rise=stag ? 1.92 : RISE;
        const u=clamp(t/duration,0,1), join=smooth(0,.35,u), p=line.point(LEAPS*u,foot);
        // The leap starts from wherever the rabbit sat and has come over the ride by a third of the way.
        const yaw=line.yaw(LEAPS*u);
        a.x=lerp(from.x+(p.x-HOME.x),p.x,join)+a.aside*sin(PI*u)*cos(yaw); a.z=lerp(from.z+(p.z-HOME.z),p.z,join)-a.aside*sin(PI*u)*sin(yaw);
        a.y=lerp(from.y,to.y,u)+4*rise*u*(1-u);
        a.lift=a.y-height(a.x,a.z);
        a.speed=LEAPS/duration; a.s=LEAPS*u;
        a.yaw+=wrapPi(yaw-a.yaw)*min(1,8*dt);
        a.pitch=atan2((to.y-from.y+4*rise*(1-2*u))/duration,a.speed)*smooth(0,.12,u);
        if(stag) {
          a.brace=smooth(.25,0,u);
        } else {
          a.form=smooth(.12,.82,u);
          a.wave=a.form>0 && a.form<1 ? lerp(-.14,1.16,a.form) : -1;
          a.grow=smooth(.2,.84,u);
          a.light=smooth(-.3,.2,u)*smooth(1.02,.72,u);
        }
        a.air=smooth(0,.12,u); a.land=smooth(.66,1,u); a.plane=1;
        Object.assign(a.do,{ crouch:smooth(.08,0,u),lay:lerp(.9,.05,smooth(.05,.45,u)),stretch:smooth(0,.1,u),tuck:.5*smooth(.7,1,u),rise:0,nibble:0,wash:0,prick:0 });
        a.neck=lerp(-.62,-.4,u); a.head=lerp(-.1,.08,u); a.look=0;
        if(u===1) { a.form=1; a.wave=-1; a.grow=1; a.light=0; a.y=height(a.x,a.z); a.lift=0; enter('gallop'); }
        break;
      }
      case 'gallop': {
        const left=line.length-a.s, want=min(FULL,9.4+.17*(a.s-LEAPS),sqrt2(11.4,left,5));
        a.speed+=clamp(want-a.speed,-7*dt,8*dt); a.s=min(line.length,a.s+a.speed*dt);
        const p=line.point(a.s,foot), yaw=line.yaw(a.s);
        const bend=steer(left,dt);
        a.x=p.x+a.side*cos(yaw); a.z=p.z-a.side*sin(yaw);
        a.yaw+=wrapPi(yaw+bend-a.yaw)*min(1,9*dt);
        settle(dt);
        // It lies into the curves.
        a.lean+=(clamp(wrapPi(line.yaw(a.s+1)-line.yaw(a.s-1))*.5*a.speed**2*.045,-.24,.24)-a.lean)*min(1,5*dt);
        a.brace=smooth(.32,0,t); a.drive=smooth(9,0,left)*.5;
        a.neck=lerp(a.neck,-.34,min(1,3*dt)); a.head=lerp(a.head,.02,min(1,4*dt));
        if(left<.05) {
          Object.assign(from,{ x:a.x,y:height(a.x,a.z),z:a.z }); Object.assign(to,LANDING,{ y:height(LANDING.x,LANDING.z) });
          a.drive=0; enter('bound');
        }
        break;
      }
      case 'bound': {
        const u=clamp(t/BOUND,0,1), d=far(from,to), yaw=heading(from,to), up=(to.y-from.y)/BOUND+.5*G*BOUND;
        a.x=lerp(from.x,to.x,u); a.z=lerp(from.z,to.z,u); a.y=from.y+up*t-.5*G*t*t;
        if(u===1) a.y=to.y;
        a.speed=d/BOUND; a.lift=max(0,a.y-height(a.x,a.z));
        a.yaw+=wrapPi(yaw-a.yaw)*min(1,9*dt);
        a.pitch=atan2(up-G*t,a.speed)*smooth(1,.8,u); a.lean*=exp(-6*dt);
        a.air=smooth(0,.1,u); a.land=smooth(.45,.85,u); a.plane=1;
        a.neck=lerp(-.34,-.62,u); a.head=lerp(.02,.12,u);
        if(u===1) enter('stand');
        break;
      }
      case 'stand': {
        // It comes to a halt, turns its side to the wood and looks back over it.
        const d=far(a,LEDGE);
        a.speed=max(0,min(a.speed,2.4*d)); if(d>.05) { const yaw=heading(a,LEDGE); a.x+=sin(yaw)*a.speed*dt; a.z+=cos(yaw)*a.speed*dt; }
        settle(dt);
        a.brace=smooth(0,.1,t)*smooth(.9,.3,t);
        if(t>.75) turn(2.62,min(1.7,3*(t-.75)),dt);
        const calls=smooth(2.7,3.3,t)*smooth(5.6,4.7,t);
        a.neck=lerp(lerp(a.neck,-.74,min(1,2*dt)),-.98,calls*.3); a.head=lerp(.07+.03*sin(t*.8),-.5,calls);
        a.look+=(toward(1.15)*(1-calls)*smooth(1.4,2.4,t)-a.look)*min(1,2.6*dt);
        a.light=.35*calls;
        if(t-dt<3.1 && t>=3.1) say('call');
        // Followed, or left alone for long enough, it goes.
        if(gap<22 || t>6.4 && (gap<33 || t>75)) enter('leave');
        break;
      }
      case 'leave':
        a.look+=(toward(1.1)*smooth(2.2,1.2,t)-a.look)*min(1,2*dt);
        a.neck=lerp(a.neck,-.86,min(1,1.4*dt)); a.head=lerp(a.head,-.12,min(1,1.4*dt));
        settle(dt);
        // A shortcut to the ledge can shorten the farewell. Backing off never reverses it.
        a.light=smooth(0,1.4,t)*.8; a.gone=max(a.gone,smooth(.9,5.3,t),smooth(18,8,gap));
        if(t>5.5) enter('away');
        break;
      case 'away':
        // The rabbit is back when somebody has been far off for a while.
        a.form=1; a.gone=1;
        a.rest=far(HOME,player)>AWAY ? (a.rest ?? 0)+dt : 0;
        if(a.rest>REST) { const { time }=a; reset(); a.time=time; }
        break;
    }
    return events;
  }
  // From the plane the leap was flown on back to the ground itself.
  function settle(dt) {
    if(a.phase!=='gallop') a.lean*=exp(-5*dt);
    a.plane=max(0,a.plane-3.2*dt); a.air=max(0,a.air-7*dt); a.pitch*=exp(-9*dt); a.lift=0; a.y=height(a.x,a.z);
  }
  // Which way, and how far, to pass somebody who stands on the ride. To the right is positive.
  function sidestep() {
    const yaw=line.yaw(a.s+4), dx=player.x-a.x, dz=player.z-a.z, ahead=dx*sin(yaw)+dz*cos(yaw), right=dx*cos(yaw)-dz*sin(yaw)+a.side;
    if(ahead<-2 || ahead>26 || abs(right)>4) return 0;
    return (right>0 ? -1 : 1)*max(0,min(1.9,3.4-abs(right)));
  }
  reset();
  return { animal:a,lines,get line() { return line; },update,reset,events };
}
// The speed from which it can still slow down to v within d metres.
const sqrt2=(v,d,brake)=>Math.sqrt(v*v+2*brake*max(0,d));
