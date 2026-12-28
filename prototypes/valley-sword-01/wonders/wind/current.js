import { advance, clamp } from '../../../../shared/walk.js';
import { lerp, smooth } from '../../../valley-01/util.js';
import { EYE } from '../../footing.js';
import { sites } from './place.js';

const { abs, sin, cos, hypot, min, max, PI }=Math;

// Keep the cross-slope of the actual shore at either end. Halfway out
// there is no ground contact. One moving section drives both feet and art.
export function current(site,ground,amount) {
  const {x,z,fx,fz,span,at,curve,extra,arch}=site;
  const along=p=>(p.x-x)*fx+(p.z-z)*fz;
  const across=p=>(p.z-z)*fx-(p.x-x)*fz;
  function bank(d) {
    const height=side=>{
      const p=at(d,side);
      return ground.soil(p.x,p.z);
    };
    return {y:height(0),slope:(height(2)-height(-2))/4};
  }
  const a=bank(0), b=bank(span);
  function section(d,time) {
    const t=clamp(d/span,0,1), arc=sin(t*PI), fade=smooth(0,7,min(d,span-d));
    const wave=amount*sin(.61*time-.077*d-.51), swell=arc*arc;
    const bank=lerp(t<.5?a.slope:b.slope,.065*sin(t*4*PI)+.04*wave,fade);
    const center=curve(t)+.55*swell*amount*sin(.53*time+.28*d);
    const width=2.65+extra+.84*cos(2*t*PI)**2+.19*sin(.62*d);
    const y=lerp(a.y,b.y,t)+.04+arc*arch+fade*(1.78*wave+.2*cos(.4*d))*arc;
    return {center,width,y,bank};
  }
  function contact(p,time) {
    const d=along(p), edge=min(d,span-d), s=section(d,time);
    const offset=across(p)-s.center;
    return {d,edge,offset,room:s.width+.16-abs(offset),height:s.y+s.bank*offset};
  }
  return {...site,section,contact,along,across};
}

export function walkWind({world,reduced,forest}) {
  const amount=reduced?.26:1, ground=world.loose;
  const paths=sites.map(site=>current(site,ground,amount));
  let time=0, path, safe, wait, fall, catchFrom, hop, vy, weight, ripple;
  function release() {
    path=safe=wait=ripple=catchFrom=null;
    fall=hop=vy=weight=0;
  }
  release();

  // Enter from either lip. A swimmer, climber or passing walker underneath
  // a bend must never be dragged up onto the wind.
  function board(p) {
    for(const c of paths) {
      const d=c.along(p);
      if(d<0 || d>c.span || min(d,c.span-d)>1.5 || abs(c.across(p))>5) continue;
      const s=c.contact(p,time);
      const above=p.y-EYE-s.height;
      if(s.room<0 || above<-.57 || above>1.12) continue;
      path=c;
      hop=max(0,above-.18);
      safe=d<c.span/2 ? .7 : c.span-.7;
      return true;
    }
    return false;
  }

  const air={
    constrain:(x,z)=>({x,z}),
    height(x,z) {
      const h=path.contact({x,z},time).height;
      return max(h,ground.floor(x,z,h))+hop;
    }
  };

  function move(p,side,forward,dt,attacking,bob) {
    if(!path && !board(p)) return false;
    if(wait) {
      if(!side && !forward || hypot(side-wait.side,forward-wait.forward)>.3) wait=null;
      else side=forward=0;
    }
    // A stopped walker rides the lateral sway as well as the lift. The
    // current never steers or advances them around the next bend.
    const d=path.along(p);
    if(!fall && !hop) {
      const shift=path.section(d,time+dt).center-path.section(d,time).center;
      p.x-=shift*path.fz; p.z+=shift*path.fx;
    }
    time+=dt;
    if(catchFrom) {
      // The gust cups the walker and rolls them back into its centre.
      fall+=dt;
      const {center,y}=path.section(safe,time), to=path.at(safe,center);
      const k=smooth(.6,1.22,fall);
      p.x=lerp(catchFrom.x,to.x,k);
      p.z=lerp(catchFrom.z,to.z,k);
      p.y=lerp(catchFrom.y,y+EYE,k)+.48*amount*sin(k*PI);
      if(k===1) {
        fall=0;
        catchFrom=null;
        wait={side,forward};
      }
      return true;
    }
    vy-=13*dt;
    hop=max(0,hop+vy*dt);
    if(!hop) vy=0;
    const was=p.walked, before=p.y;
    const pace=5.1*(attacking?.84:1)*(forward<0?.82:1);
    advance(p,air,side,forward,dt,bob,pace,fall?3:14);
    const s=path.contact(p,time);
    p.steady=false;
    const floor=ground.floor(p.x,p.z,s.height);
    if(!fall && (s.edge<0 || s.room<0 && s.height-floor<.55)) {
      release();
      return true;
    }

    // A step back catches the edge. Once below it the gust returns the
    // walker to their last firm section. A held key cannot repeat the fall.
    if(s.room<0 || fall>.19) {
      fall+=dt;
      p.y=max(floor+EYE,before-13*fall*dt);
      p.walked=was;
      weight=0;
      if(fall>=.6) {
        catchFrom={x:p.x,y:p.y,z:p.z};
        p.vx=p.vz=p.bob=hop=vy=0;
        if(forest?.ctx && !forest.muted) forest.sound(false,0,0,.92,420,1730,.23);
      }
      return true;
    }
    fall=0;
    if(s.room>1.35 && !hop) safe=s.d;
    weight=smooth(0,2,s.edge)*smooth(.45,0,hop);
    if(weight && forest?.ctx && !forest.muted && p.walked>=forest.nextStep) {
      forest.sound(false,forest.side?.4:-.4,0,.4,2360,365,.14);
      forest.side=!forest.side;
      forest.nextStep=p.walked+.88;
    }
    if(weight && (!ripple || p.walked-ripple.mark>=.88))
      ripple={x:p.x,z:p.z,time,mark:p.walked};
    return true;
  }
  function outside(p) {
    if(!path) return;
    return {...path.at(path.along(p)<path.span/2 ? -1 : path.span+1),yaw:p.yaw,pitch:p.pitch};
  }
  return {
    amount,paths,move,outside,reset:release,flight:release,
    update(dt) { if(!path) time+=dt; },
    jump() {
      if(!path) return false;
      if(!hop && !fall) vy=4.85;
      return true;
    },
    get time(){return time;},
    get ripple(){return ripple;},
    get weight(){return weight;},
    report(p) {
      return path ? {id:path.id,...path.contact(p,time),fall,hop,waiting:!!wait} : null;
    }
  };
}
