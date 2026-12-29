// The walker's own two feet. On open ground they carry exactly as the shared walk does. An edge no longer stops
// them: they step off, fall, slide down what is too steep to stand on, and swim out of what is too deep. What is
// no higher than the walker they get up on by themselves: a hop onto a low stone, both hands for a tall one.
import { clamp } from '../../shared/walk.js';
import { smooth } from '../valley-01/util.js';
import { STEP } from './environment/valley/scramble.js';
import { FALLS } from './environment/valley/gorge.js';
import { FOOT, WHOLE, course, drawIn, drift, girth, moment, updraft } from './environment/valley/rise.js';

const {abs, cos, exp, hypot, max, min, sin, sqrt}=Math;
export const EYE=1.62;
const G=13, PACE=5.1, TERMINAL=36;
const STAND={soil:1.15,rock:1.5,wood:9}; // steeper than this and the boots lose their hold
const FLOAT=1.27, WADE=1.15, DEEP=1.3, HIGHEST=9;
const REACH=1.85, HOP=.95;                    // metres: about as high as the walker, and where the hands are needed
const LEAP=4.85, GRACE=.1, EARLY=.13;         // m/s off the ground, and seconds a key may come too late or too soon

// How far somebody fell to hit the ground this hard, and what it costs of 100. Three metres are a jump. Deep
// water swallows six more and most of what is left.
export const fallen=speed=>speed*speed/(2*G);
export function toll(height,depth=0) {
  const wet=clamp(depth/1.2,0,1), felt=height+(max(0,height-6)*.35-height)*wet;
  return max(0,Math.round((felt-3)*7));
}

// felt is told what happens: land({speed,height,damage,depth,steep}), plunge({speed,…}), rush(dt,speed),
// scrape(dt,speed), stroke(dt,speed), climb(metres,low), jump(), caught() and carried(dt,speed,u) by the rising river.
export function createFooting(ctx,felt={}) {
  const {world,targets,obstacles}=ctx, ground=world.loose, groups=[targets,obstacles], wave=ground.breaker;
  const has=id=>ctx.gear?.has(id);
  const reach=()=>has('hare') ? 2.4 : REACH;
  let alongX=0, alongZ=0, landing=0, bound=false;
  const slope={x:0,z:0}, spot={x:0,y:0,z:0,g:0}, river=world.land?.rising, flow={x:0,z:0}, stream={};
  let ride=null, jumpedOff=false;
  let mode, feet, vy, lag, dip, dipping, stagger, stuck, grip, air, battered, astray, pushing, pull, toil, camp, last={};
  let q, hop=0, glide=false; // on the wave: where, how high, or falling off the crest
  let held, look, bold, leap, leapt, ahead=true, busy=false, wedged=false; // held back for, next look for an edge, walk up to it, a jump that is wanted, one that was taken

  // Somebody else may have moved the walker: a reset, a landing after flight or the plant.
  function settle(p) {
    if(p.x===last.x && p.z===last.z && p.y===last.y) return;
    if(ctx.gear) ctx.gear.gust=0;
    landing=0; bound=false;
    mode='walk'; vy=dip=dipping=stagger=stuck=grip=air=battered=pushing=toil=held=look=bold=leap=0; astray=leapt=glide=false; pull=null; camp={x:p.x,z:p.z}; ride=null; jumpedOff=false;
    feet=ground.floor(p.x,p.z,p.y-EYE);
    lag=p.y-EYE-feet;
    if(wave?.within(p.x,p.z)>0) { lag=0; board(p); }
  }
  // Onto the earth that curls over. Down is where its ground is, all the way round (see environment/breaker).
  function board(p) {
    q=wave.board(p.x,p.z,feet);
    const y=wave.at(q,spot).y;
    hop=max(0,feet-y); if(hop<.3) { lag+=feet-y; hop=0; vy=0; }
    enter('wave');
  }
  function surf(p,h) {
    const {ax,az}=wave.way, along=p.vx*ax+p.vz*az, front=p.vz*ax-p.vx*az;
    const flying=q.flight;
    p.walked+=wave.move(q,along*h,front*h,h);
    const {x,y,z,g}=wave.at(q,spot);
    felt.surf?.(h,g);
    if(flying && !q.flight) {
      dipping=max(dipping,4);
      felt.land?.({speed:3.2,height:.4,damage:0,depth:0});
    }
    if(hop>0 || vy>0) {
      vy=fallSpeed(h); hop+=vy*h;
      if(hop<=0) { if(vy<-2.2) felt.land?.(hurt(p,-vy,0,{})); dipping=max(dipping,min(-vy,10)*1.25); hop=vy=0; }
    }
    p.x=x; p.z=z; feet=y+hop;
    if(q.drop) {
      // The outward push clears the whole overhang. Its updraft breaks
      // the fall, but the valley still decides where the feet touch down.
      p.vx-=(7.5-front)*az; p.vz+=(7.5-front)*ax;
      enter('air'); glide=leapt=true;
      return;
    }
    if(!wave.left(q)) return;
    // Back on the valley's own ground, a hand's breadth beyond the seam.
    const l=hypot(p.vx,p.vz) || 1, x1=x+.06*p.vx/l, z1=z+.06*p.vz/l;
    if(wave.within(x1,z1)>0) return;
    p.x=x1; p.z=z1;
    if(hop>0) { enter('air'); air=1; return; }
    const y1=ground.floor(x1,z1,feet); lag+=feet-y1; feet=y1;
    enter('walk'); grip=.3;
  }
  function enter(name) {
    mode=name; air=pushing=held=0;
    if(name!=='air' && name!=='slide') stuck=0;
    if(name!=='climb') pull=null;
    if(name!=='ride') ride=null;
    if(name!=='air' && name!=='swim') jumpedOff=false;
    if(name!=='air') leapt=glide=bound=false;
    if(name==='slide' || name==='swim' || name==='ride') astray=true;
    if(!astray) toil=0;
  }
  // How steep it is under one pair of boots, where a wall or a drop counts as well.
  function pitch(x,z,y) {
    const r=.13, at=(a,b)=>ground.floor(a,b,y+1);
    return hypot(at(x+r,z)-at(x-r,z),at(x,z+r)-at(x,z-r))/(2*r);
  }
  // What stands in the way u,v: the first edge that is too high for a stride, and a place on top of it to stand.
  // far is how many metres to look, reach how high the hands come.
  function edge(p,u,v,far,reach) {
    const trail=Array(7).fill(feet);
    for(let d=.07,at=0;d<=far;d+=.07) {
      const x=p.x+u*d, z=p.z+v*d, y=ground.floor(x,z,feet+reach-STEP);
      const rock=ground.on==='rock';
      if(y>feet+reach || !ground.free(x,z,y)) return null;
      // A bank may rise for as long as it likes, a stone gets steep sooner.
      const from=rock ? trail[at%7] : trail[(at+3)%7];
      if(y-from<=STEP) { trail[at++%7]=y; continue; }
      let best=null, least=1e9, crest=y, top=y;
      for(let e=d;e<d+1.05;e+=.075) {
        const a=p.x+u*e, b=p.z+v*e, h=ground.floor(a,b,feet+reach-STEP);
        if(h>feet+reach || !ground.free(a,b,h)) break;
        top=max(top,h);
        if(h-from<STEP*.75) { if(best) break; continue; }
        const grade=pitch(a,b,h), over=e-d;
        if(grade>.95) continue;
        const cost=grade+.9*max(0,over-.35)+(over<.2 ? 4*(.2-over) : 0);
        if(cost<least && top-h<.45) { least=cost; crest=top; best={x:a,y:h,z:b}; }
      }
      if(!best) return null;
      // Not into a trunk, nor under a roof, nor onto somebody's back.
      const q=ground.fit(best.x,best.z,best.y);
      if(!q) return null;
      const y1=ground.floor(q.x,q.z,best.y);
      if(hypot(q.x-best.x,q.z-best.z)>.3 || abs(y1-best.y)>.35 || !ground.free(q.x,q.z,y1) || !ground.free(p.x,p.z,y1)) return null;
      const s=aside(q.x,q.z);
      if(hypot(s.x-q.x,s.z-q.z)>.05) return null;
      // Where the hands come to lie: just inside the edge.
      let hx=x, hz=z, hy=y;
      for(const e of [d+.07,d+.14]) { const a=p.x+u*e, b=p.z+v*e, h=ground.floor(a,b,feet+reach-STEP); if(h>hy+.04 && h<feet+reach) { hx=a; hz=b; hy=h; } }
      return {d,x:hx,y:hy,z:hz,crest,to:{x:q.x,y:y1,z:q.z}};
    }
    return null;
  }
  // Off the ground and onto it. A low edge is taken in one stride and costs hardly any pace.
  function hoist(p,{x,y,z,to,crest},low=to.y-feet<HOP) {
    const rise=to.y-feet, way=hypot(to.x-p.x,to.z-p.z), pace=hypot(p.vx,p.vz);
    pull={x:p.x,y:feet,z:p.z,to,edge:{x,y,z},rise,way,low,t:0,
      hump:max(0,crest-to.y)+(low ? .1+.05*rise : 0),
      time:low ? clamp(way/max(2.7,pace),.24,.44)+.13*rise : .44+.26*max(rise,0)};
    enter('climb');
    felt.climb?.(rise,low);
  }
  // Is there an edge to climb this way? Held up by it, or about to run into it head on.
  function scale(p,u,v,far,square) {
    const e=edge(p,u,v,far,reach());
    if(!e) return false;
    if(square) for(const s of [-.24,.24]) {
      const o=edge({x:p.x-v*s,z:p.z+u*s},u,v,far+.3,reach());
      if(!o || abs(o.d-e.d)>.4) return false;
    }
    hoist(p,e);
    return true;
  }
  // Whoever has gone over an edge can climb back up a low face, and a higher one the longer they have tried, so
  // that no pit between the rocks holds them. Once they are on a trail again, high rocks are just rocks.
  function clamber(p,tx,tz) {
    const l=hypot(tx,tz), u=tx/l, v=tz/l, reach=min(HIGHEST,2+max(0,toil-2.5)*.9);
    for(const d of [.4,.6,.85,1.1]) {
      const x=p.x+u*d, z=p.z+v*d, y=ground.floor(x,z,feet+reach-STEP);
      if(y>feet+reach) return;
      if(y<=feet+STEP) continue;
      const q=ground.fit(x+.12*u,z+.12*v,y);
      if(!q || hypot(q.x-x,q.z-z)>.4 || !ground.free(q.x,q.z,y)) continue;
      const y1=ground.floor(q.x,q.z,y);
      if(abs(y1-y)>.35) continue;
      hoist(p,{x,y,z,crest:y,to:{x:q.x,y:y1,z:q.z}});
      return;
    }
  }

  // Bodies and wreckage push the walker aside, as they always did.
  function aside(x,z) {
    for(const group of groups) for(const t of group) {
      if(t.hp<=0 || t.bodyRadius===0) continue;
      const dx=x-t.x, dz=z-t.z, r=(t.bodyRadius??.28)+.27;
      if(dx*dx+dz*dz>=r*r || abs((t.y??feet)-feet)>4) continue;
      const d=hypot(dx,dz);
      x=t.x+(d>1e-5?dx*r/d:r);
      z=t.z+(d>1e-5?dz*r/d:0);
    }
    return {x,z};
  }
  const depthAt=(x,z,y)=>ground.level(x,z)-y;
  // Has the walker leaned against something for long enough to take hold of it?
  function grasp(p,tx,tz,way,h) {
    if(hypot(p.x-camp.x,p.z-camp.z)>5) { camp={x:p.x,z:p.z}; toil=0; }
    if(!tx && !tz) { pushing=0; return false; }
    toil+=h;
    pushing=way<.25*h*hypot(p.vx,p.vz) ? pushing+h : max(0,pushing-2*h);
    if(pushing>.26) { pushing=0; clamber(p,tx,tz); }
    return mode==='climb';
  }

  function hurt(p,speed,depth,extra) {
    const height=fallen(speed), damage=has('milkweed') ? 0 : toll(height,depth)+Math.round(battered), blow={speed,height,damage,depth,...extra};
    battered=0;
    if(height>2 && !has('milkweed')) stagger=max(stagger,clamp((height-1.5)/5,0,1)*(1-.6*clamp(depth,0,1)));
    if(damage>0) ctx.bruise({source:'fall',kind:'fall',damage});
    return blow;
  }
  // The feet meet the floor y at the speed the body has. What goes into the ground is spent there, the rest
  // slides on. Coming down at a run along a face is a tumble, so part of that speed is felt as well.
  function touch(p,y,h) {
    const {x:gx,z:gz}=ground.lean(p.x,p.z,feet,slope), kind=ground.on, l=1/sqrt(1+gx*gx+gz*gz), nx=-gx*l, nz=-gz*l;
    const into=-(p.vx*nx+vy*l+p.vz*nz), grade=hypot(gx,gz), steep=grade>STAND[kind] && !ground.beaten(p.x,p.z);
    lag-=y-feet;
    feet=y;
    if(mode==='air' && air>.13) landing=max(landing,-vy);
    if(into>0) {
      p.vx+=nx*into; vy+=l*into; p.vz+=nz*into;
      if(into>2.2) {
        const along=.5*hypot(p.vx,vy,p.vz), felled=mode==='air' ? hypot(into,along) : into;
        const depth=depthAt(p.x,p.z,y), blow=hurt(p,felled,depth,{steep}), keep=bound && !blow.damage ? 1 : 1-min(.55,into*.045);
        p.vx*=keep; p.vz*=keep; vy*=keep;
        dipping=max(dipping,min(into,10)*1.25);
        felt.land?.(blow);
      }
    }
    return {steep,grade,kind,nx,ny:l,nz};
  }

  // The river that climbs the cliff takes along whoever comes to its foot, or drops into it from the edge.
  function caught(p) {
    if(!river || (p.x-FALLS.x)**2+(p.z-FALLS.z)**2>400) return false;
    let t=0;
    if(mode==='swim') {
      if(feet>FALLS.pool+2 || hypot(p.x-FOOT.x,(p.z-FOOT.z)*.87)>5.2) return false;
    } else {
      if((jumpedOff && air<1.4) || feet<FALLS.pool+1 || feet>FALLS.top+1.5) return false;
      const y=feet+.9, {deep,wide}=girth(course(t=moment(y),stream).u,y-FALLS.pool);
      if(((p.x-stream.x)/(deep+.2))**2+((p.z-FALLS.z)/wide)**2>1) return false;
    }
    // A leap can end in the current again. Keep the rider's view on
    // this second ascent, even if they land right at the foot.
    const gentle=mode==='swim', returning=jumpedOff;
    enter('ride');
    ride={t,lane:p.z-FALLS.z,age:gentle ? 0 : 1.1,u:0,returning};
    felt.caught?.(gentle);
    return true;
  }
  // Up in front of the stream, facing whatever one likes, with a say in which part of it. The arc over the edge is
  // no fall that hurts: the river comes down first.
  function carried(p,tz,h) {
    ride.age+=h;
    const pace=min(1.27,.3+ride.age*.4);
    ride.t+=h*pace;
    const {x,y,vx,vy:rise,u}=course(min(ride.t,WHOLE),stream), {deep,wide}=girth(u,u<1 ? y-FALLS.pool : 99), l=hypot(vx,rise), most=wide*.82;
    ride.u=u;
    ride.lane=clamp(ride.lane+tz*.62*h,-most,most);
    const out=deep*sqrt(1-.8*(ride.lane/wide)**2)+.7, nx=rise/l, ny=-vx/l, k=.9+2.4*smooth(0,2.2,ride.age), a=1-exp(-(2.5+5*smooth(0,1.6,ride.age))*h);
    p.vx+=(vx*pace+(x+nx*out-p.x)*k-p.vx)*a;
    vy+=(rise*pace+(y+ny*out-.95-feet)*k-vy)*a;
    p.vz+=((FALLS.z+ride.lane-p.z)*k-p.vz)*a;
    p.x+=p.vx*h; p.z+=p.vz*h;
    const next=feet+vy*h, level=ground.level(p.x,p.z);
    if(u>1.3 && (next<level-.5 || ride.t>WHOLE+.6)) {
      p.vx*=.45; p.vz*=.45; vy*=.35; lag-=next-feet; feet=next;
      enter('swim'); felt.plunge?.({speed:11,height:0,damage:0,depth:2});
      return;
    }
    feet=max(next,u<1 ? FALLS.pool-1.5 : ground.floor(p.x,p.z,feet));
    felt.carried?.(h,hypot(p.vx,vy,p.vz),u);
  }

  function fallSpeed(h) {
    if(vy<=0 && has('milkweed')) return max(-3.2,vy-G*.42*h);
    return max(glide ? -7 : -TERMINAL,vy-G*h);
  }

  function step(p,tx,tz,k,h) {
    if(mode==='ride') { carried(p,tz,h); return; }
    if(mode==='wave') { p.vx+=(tx-p.vx)*k; p.vz+=(tz-p.vz)*k; surf(p,h); return; }
    if(wave && mode!=='climb' && wave.within(p.x+p.vx*h,p.z+p.vz*h)>0) { board(p); surf(p,h); return; }
    if(mode==='walk') {
      p.vx+=(tx-p.vx)*k; p.vz+=(tz-p.vz)*k;
      const to=aside(p.x+p.vx*h,p.z+p.vz*h), q=ground.walk(to.x,to.z,p.x,p.z,feet,bold>0), way=hypot(q.x-p.x,q.z-p.z);
      const y=ground.floor(q.x,q.z,feet), drop=feet-y, pace=hypot(p.vx,p.vz), gain=((q.x-p.x)*p.vx+(q.z-p.z)*p.vz)/(pace*pace*h || 1);
      p.walked+=way; p.x=q.x; p.z=q.z;
      if(up(p,tx,tz,pace,gain,h)) return;
      if(astray && grasp(p,tx,tz,way,h)) return;
      if(drop>way*1.25+.12) {
        // Over the edge. Carry on far enough that the heels come clear of it.
        const v=hypot(p.vx,p.vz), least=1.1;
        if(v<least) { const a=v>.05 ? 1/v : 0; p.vx=(a ? p.vx*a : -sin(p.yaw))*least; p.vz=(a ? p.vz*a : -cos(p.yaw))*least; }
        vy=0; enter('air');
        astray ||=drop>.45;
        return;
      }
      lag+=drop; feet=y;
      if(depthAt(q.x,q.z,y)>DEEP) { enter('swim'); return; }
      if((grip-=h)<=0 && !ground.beaten(q.x,q.z)) {
        const {x:gx,z:gz}=ground.lean(q.x,q.z,feet,slope);
        if(hypot(gx,gz)>STAND[ground.on]) { vy=p.vx*gx+p.vz*gz; enter('slide'); }
      }
      return;
    }
    if(mode==='climb') {
      const {to,low,rise,hump,time,way}=pull, t=pull.t=min(1,pull.t+h/time);
      // Low: one bound in an arc. High: a spring to reach the edge, a pull until the chest is over it, then the step.
      const high=low ? smooth(-.12,.62,t) : .34*smooth(0,.26,t)+.66*smooth(.24,.84,t);
      const on=low ? t*(.72+.28*t) : .12*smooth(0,.3,t)+.88*smooth(.52,1,t), wx=pull.x+(to.x-pull.x)*on, wz=pull.z+(to.z-pull.z)*on;
      const base=smooth(-.12,.62,0), share=low ? (high-base)/(1-base) : high;
      feet=pull.y+rise*share+hump*4*t*(1-t);
      p.vx=(wx-p.x)/h; p.vz=(wz-p.z)/h; p.walked+=low ? hypot(wx-p.x,wz-p.z) : 0; p.x=wx; p.z=wz;
      if(t===1) {
        const l=way || 1, keep=low ? min(PACE,way/time) : 1.7;
        p.vx=(to.x-pull.x)/l*keep; p.vz=(to.z-pull.z)/l*keep;
        feet=to.y; vy=0; dipping=max(dipping,low ? 1.1 : .7);
        enter('walk'); grip=1.1; look=.12;
        astray||=!ground.beaten(p.x,p.z);
      }
      return;
    }
    if(mode==='swim') {
      const s=1-exp(-3.2*h);
      if(river) { if(caught(p)) return; drift(p.x,p.z,feet,flow); }
      p.vx+=(tx*.43+flow.x-p.vx)*s; p.vz+=(tz*.43+flow.z-p.vz)*s;
      const q=ground.fall(p.x+p.vx*h,p.z+p.vz*h,p.x,p.z,feet), y=ground.floor(q.x,q.z,feet), level=ground.level(q.x,q.z), way=hypot(q.x-p.x,q.z-p.z);
      p.x=q.x; p.z=q.z;
      if(grasp(p,tx,tz,way,h)) return;
      if(level-y<WADE) { lag-=y-feet; feet=y; vy=0; enter('walk'); return; }
      // Down as far as the plunge carries, but the eyes stay above the surface.
      vy+=((level-FLOAT-feet)*26-vy*7)*h;
      feet=max(level-1.5,y,feet+vy*h);
      felt.stroke?.(h,hypot(p.vx,p.vz));
      return;
    }

    // In the air, and down a slope.
    const sliding=mode==='slide';
    if(sliding) {
      const {x:gx,z:gz}=ground.lean(p.x,p.z,feet,slope), kind=ground.on, l=1/sqrt(1+gx*gx+gz*gz), grade=hypot(gx,gz);
      const steep=grade>STAND[kind]*.84 && !ground.beaten(p.x,p.z), v=sqrt(p.vx*p.vx+vy*vy+p.vz*p.vz);
      // Gravity along the face, the drag of boots and hands, and a little say in the direction.
      p.vx-=G*l*l*gx*h; p.vz-=G*l*l*gz*h; vy-=G*(1-l*l)*h;
      const drag=v>.01 ? min(1,(steep ? .58 : 1)*G*l*h/v) : 0;
      p.vx*=1-drag; p.vz*=1-drag; vy*=1-drag;
      const a=.75*h; p.vx+=tx*a; p.vz+=tz*a;
      if(!steep && hypot(p.vx,p.vz)<PACE) { vy=0; enter('walk'); return; }
      // Wedged behind a trunk or in a cleft: let the walker climb out.
      if(v<.7) stuck+=h; else if(!wedged) stuck=0;
      if(stuck>.45) { vy=0; enter('walk'); grip=1.2; return; }
      // Too fast for the hands to slow it, stones and roots take their share.
      battered+=max(0,v-8)*2.2*h;
      if(battered>6) { const blow=hurt(p,0,0,{steep}); dipping=max(dipping,3); felt.land?.(blow); }
      felt.scrape?.(h,v);
    } else {
      air+=h;
      vy=fallSpeed(h);
      if(river) {
        // The rising river draws the air along. Beside it one comes down like a leaf.
        if(caught(p)) return;
        const lift=updraft(p.x,feet,p.z), most=TERMINAL+(5.5-TERMINAL)*sqrt(lift);
        if(vy<-most) vy+=(-most-vy)*(1-exp(-(1+5*lift)*h));
        const pull=drawIn(p.x,feet,p.z);
        if(pull) {
          const across=clamp((FALLS.z-p.z)*1.3,-4,4);
          p.vz+=(across+tz-p.vz)*(1-exp(-4*pull*h));
        }
      }
      // The hands find an edge that the jump falls short of.
      if((look-=h)<=0 && vy<1.5 && vy>-4 && ahead && (tx || tz)) {
        look=.03;
        const l=hypot(tx,tz), e=edge(p,tx/l,tz/l,.62,1.3);
        if(e && e.to.y>feet+.25) { hoist(p,e); return; }
      }
      const a=glide && air<.65 || bound && !tx && !tz ? 0 : 1-exp(-(tx||tz || glide ? 1.5 : .35)*h);
      p.vx+=(tx-p.vx)*a; p.vz+=(tz-p.vz)*a;
      if(air>.28) felt.rush?.(h,hypot(p.vx,vy,p.vz));
    }
    const wx=p.x+p.vx*h, wz=p.z+p.vz*h, q=ground.fall(wx,wz,p.x,p.z,feet);
    // Whatever stopped the body took that part of its speed.
    if(abs(q.x-wx)+abs(q.z-wz)>.004) { const m=1/h; p.vx=clamp((q.x-p.x)*m,-abs(p.vx)-1,abs(p.vx)+1); p.vz=clamp((q.z-p.z)*m,-abs(p.vz)-1,abs(p.vz)+1); }
    wedged=sliding && hypot(q.x-p.x,q.z-p.z)<.4*h;
    if(wedged) stuck+=h;
    p.x=q.x; p.z=q.z;
    const y=ground.floor(p.x,p.z,feet), next=feet+vy*h, level=ground.level(p.x,p.z);
    if(level-y>DEEP && next<level-.5) {
      const blow=hurt(p,-vy,level-y,{});
      p.vx*=.3; p.vz*=.3; vy*=.24;
      lag-=next-feet; feet=next;
      enter('swim'); felt.plunge?.(blow);
      return;
    }
    if(next>y+(sliding ? .05 : 0)) {
      feet=next;
      if(sliding) enter('air');
      return;
    }
    const {steep}=touch(p,y,h);
    if(!sliding || steep) {
      if(steep || hypot(p.vx,p.vz)>PACE*1.15*(has('tailwind') ? 1.2 : 1)) enter('slide');
      else { vy=0; enter('walk'); astray||=!ground.beaten(p.x,p.z); }
    }
  }

  // Edges are climbed without being asked, but only those the walker is looking at and going for.
  function up(p,tx,tz,pace,gain,h) {
    bold=max(0,bold-h);
    if(!ahead || !tx && !tz || pace<.5) { held=0; return false; }
    held=gain<.62 ? held+h : max(0,held-3*h);
    if(held>.6 && gain<.01 && wedgedIn(p) && wriggle(p)) return true;
    if((look-=h)>0) return false;
    const l=hypot(tx,tz), u=tx/l, v=tz/l;
    if(held>(busy ? .3 : .07)) {
      look=.1;
      if(scale(p,u,v,1.05)) return true;
      // The ground closes some way before a face that could be climbed. Go right up to it.
      if(bold<=0 && !ground.beaten(p.x+u,p.z+v) && edge(p,u,v,2.8,reach())) { bold=.7; held=0; }
    } else if(!busy && pace>2.4 && (p.vx*u+p.vz*v)>.9*pace) {
      look=.045;
      return scale(p,u,v,.3+.075*pace,true);
    }
    return false;
  }
  // Between trunks there may be a place that can be reached, but not left again. From there it takes one stride
  // out to the nearest open ground.
  function wedgedIn(p) {
    for(let k=0;k<8;k++) {
      const u=.06*cos(k*Math.PI/4), v=.06*sin(k*Math.PI/4);
      let q=p;
      for(let i=0;i<5;i++) q=ground.walk(q.x+u,q.z+v,q.x,q.z,feet);
      if(hypot(q.x-p.x,q.z-p.z)>.15) return false;
    }
    return true;
  }
  function wriggle(p) {
    for(let r=.2;r<1.7;r+=.15) for(let k=0;k<12;k++) {
      const x=p.x+r*cos(k*Math.PI/6+p.yaw), z=p.z-r*sin(k*Math.PI/6+p.yaw), q=ground.fit(x,z,feet);
      if(!q || hypot(q.x-x,q.z-z)>.02 || !ground.free(x,z,feet)) continue;
      const y=ground.floor(x,z,feet);
      if(feet-y>1.5) continue;
      hoist(p,{x,y,z,crest:max(y,feet),to:{x,y,z}},true);
      return true;
    }
    return false;
  }
  // The key was pressed a moment ago. With an edge in front it means that one, otherwise it is a jump.
  function jump(p,tx,tz,dt) {
    leap-=dt;
    if(mode==='ride' && ride.age>1.2 && ride.u<.97) {
      // Off the stream, out into the open.
      leap=0;
      enter('air'); jumpedOff=leapt=true;
      p.vx=max(p.vx,2.6)+max(0,tx)*.5; p.vz+=tz*.7; vy=min(vy*.6,5)+2;
      felt.jump?.();
      return;
    }
    const steady=mode==='walk' || mode==='wave' && !hop && !q.flight || mode==='air' && !leapt && air<GRACE;
    if(!steady) return;
    leap=0;
    // Height scales with the square of the take-off velocity.
    const running=has('hare') && hypot(p.vx,p.vz)>3.7;
    const spring=running ? LEAP*sqrt(4/3) : LEAP;
    if(mode==='wave') { vy=spring; felt.jump?.(); return; }
    const l=hypot(tx,tz), facing=ahead && l>0, u=facing ? tx/l : -sin(p.yaw), v=facing ? tz/l : -cos(p.yaw);
    if((!l || facing) && scale(p,u,v,l ? 1.25 : .95)) return;
    enter('air'); vy=spring; bound=running; leapt=true; look=.12;
    felt.jump?.();
  }

  // Charge on a real run, not against a wall. Gentle bends follow the trail. Keep the
  // gust across a jump, but break it on impact, stopping or changing direction sharply.
  function wind(x,z,dt) {
    const gear=ctx.gear;
    if(!gear) return 1;
    const length=hypot(x,z);
    if(!has('tailwind') || mode==='ride' || mode==='swim' || mode==='slide' ||
       length<.65 && mode!=='air' || length && (alongX*x+alongZ*z)<.72*length) gear.gust=0;
    if(length) {
      const k=gear.gust ? 1-exp(-4*dt) : 1;
      alongX+=(x/length-alongX)*k;
      alongZ+=(z/length-alongZ)*k;
    }
    return gear.gust>=2 ? 1.2 : 1;
  }

  function move(p,side,forward,dt,attacking,bob) {
    settle(p);
    landing=0;
    const s=sin(p.yaw), c=cos(p.yaw), dx=side*c-forward*s, dz=-(side*s+forward*c);
    const pace=PACE*wind(dx,dz,dt)*(attacking ? .84 : 1)*(forward<0 ? .82 : 1)*(1-.62*stagger);
    const speed=pace/max(1,hypot(side,forward)), tx=dx*speed, tz=dz*speed;
    ahead=forward>.5*hypot(side,forward); busy=!!attacking;
    if(leap>0) jump(p,tx,tz,dt);
    const before=p.walked, steps=max(1,Math.ceil(dt*90)), h=dt/steps, response=side||forward?13:16;
    for(let i=0;i<steps && p.hp!==0;i++) {
      const k=1-exp(-response*h);
      step(p,tx,tz,k,h);
      if(vy < -3.2 && has('milkweed') && (mode==='slide' || mode==='air')) vy=-3.2;
      lag*=1-k;
      // The knees give, and straighten again.
      dipping-=(196*dip+23*dipping)*h; dip+=dipping*h;
      stagger=max(0,stagger-h*.95);
    }
    p.y=feet+EYE+lag-clamp(dip,-.1,.62);
    if(mode==='wave') {
      // The head is above the boots, whichever way that is.
      const {x,y,z,g}=wave.at(q,spot), up=EYE+hop+lag-clamp(dip,-.1,.62), out=sin(g)*up;
      p.x=x-wave.way.az*out; p.z=z+wave.way.ax*out; p.y=y+cos(g)*up;
    }
    const moving=p.walked-before, stride=sin(p.walked*Math.PI*2/.88);
    if(has('tailwind') && !landing && (mode==='walk' || mode==='wave') && dt>0) {
      ctx.gear.gust=moving>3.1*dt ? min(2,ctx.gear.gust+dt) : 0;
    }
    p.bob+=((bob ? .022*stride*clamp(moving/(dt||1)/2.5,0,1) : 0)-p.bob)*(1-exp(-14*dt));
    p.steady=mode==='walk' && ground.beaten(p.x,p.z);
    if(astray && p.steady && ground.near(p.x,p.z)) astray=false;
    last={x:p.x,y:p.y,z:p.z};
    return moving;
  }
  return {move,
    // A landing, a fresh start or a locally different way of walking
    // ends the last step, even when it happens to be at the same spot.
    release() {
      last={}; q=undefined; hop=0; glide=false;
      landing=0; bound=false;
      if(ctx.gear) ctx.gear.gust=0;
      ride=pull=null; jumpedOff=false; vy=leap=0; mode='walk';
      busy=wedged=false;
    },
    // Wants to jump as soon as the feet allow it.
    jump() { leap=EARLY; },
    get landing() { return landing; },
    get airborne() { return mode==='air' || mode==='wave' && hop>0; },
    // How far the walker has turned over with the ground, about the way (ax,az), while they stand on the wave.
    lean(p) { return mode==='wave' && p.x===last.x && p.z===last.z && p.y===last.y ? wave.at(q,spot).g : 0; },
    // While the walker gets up on something: how far (0..1), how high, where the edge is.
    get hoist() { return mode==='climb' ? pull : null; },
    // 0 on the ground to 1 in a long fall.
    // Somebody has been set down elsewhere in the middle of a step, dy higher up. Whatever the body was doing goes on.
    carry(p,dy=0) {
      feet+=dy; last={x:p.x,y:p.y,z:p.z}; camp={x:p.x,z:p.z}; astray=false;
      if(mode==='climb') enter('air');
    },
    get rush() { return mode==='air' ? clamp((-vy-5)/14,0,1) : ride ? .5*smooth(.5,2.5,ride.age)+.4*smooth(.9,1.2,ride.u) : 0; },
    // While the river carries the walker: since when, and how far up, 1 at the edge and 2 where it comes down.
    get ride() { return ride; },
    // For tools and tests: as after a fall.
    stray() { astray=true; },
    state:()=>({mode,feet,vy,dip,stagger,astray,...(mode==='wave' && {wave:{...q,hop,turn:wave.at(q,spot).g}})})};
}
