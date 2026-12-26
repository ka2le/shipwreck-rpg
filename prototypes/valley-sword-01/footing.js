// The walker's own two feet. On open ground they carry exactly as the shared walk does. An edge no longer stops
// them: they step off, fall, slide down what is too steep to stand on, and swim out of what is too deep.
import { clamp } from '../../shared/walk.js';
import { smooth } from '../valley-01/util.js';
import { STEP } from './environment/valley/scramble.js';

const {abs, cos, exp, hypot, max, min, sin, sqrt}=Math;
export const EYE=1.62;
const G=13, PACE=5.1, TERMINAL=36;
const STAND={soil:1.15,rock:1.5,wood:9}; // steeper than this and the boots lose their hold
const FLOAT=1.27, WADE=1.15, DEEP=1.3, REACH=2, HIGHEST=9; // metres the arms pull somebody up

// How far somebody fell to hit the ground this hard, and what it costs of 100. Three metres are a jump. Deep
// water swallows six more and most of what is left.
export const fallen=speed=>speed*speed/(2*G);
export function toll(height,depth=0) {
  const wet=clamp(depth/1.2,0,1), felt=height+(max(0,height-6)*.35-height)*wet;
  return max(0,Math.round((felt-3)*7));
}

// felt is told what happens: land({speed,height,damage,depth,steep}), plunge({speed,…}), rush(dt,speed),
// scrape(dt,speed), stroke(dt,speed) and climb(metres).
export function createFooting(ctx,felt={}) {
  const {world,targets,obstacles}=ctx, ground=world.loose, groups=[targets,obstacles];
  const slope={x:0,z:0};
  let mode, feet, vy, lag, dip, dipping, stagger, stuck, grip, air, battered, astray, pushing, pull, toil, camp, last={};

  // Somebody else may have moved the walker: a reset, a landing after flight or the plant.
  function settle(p) {
    if(p.x===last.x && p.z===last.z && p.y===last.y) return;
    mode='walk'; vy=dip=dipping=stagger=stuck=grip=air=battered=pushing=toil=0; astray=false; camp={x:p.x,z:p.z};
    feet=ground.floor(p.x,p.z,p.y-EYE);
    lag=p.y-EYE-feet;
  }
  function enter(name) {
    mode=name; stuck=air=pushing=0;
    if(name==='slide' || name==='swim') astray=true;
    if(!astray) toil=0;
  }
  // Whoever has gone over an edge can climb back up a low face, and a higher one the longer they have tried, so
  // that no pit between the rocks holds them. Once they are on a trail again, rocks are just rocks.
  function clamber(p,tx,tz) {
    const l=hypot(tx,tz), u=tx/l, v=tz/l, reach=min(HIGHEST,REACH+max(0,toil-2.5)*.9);
    for(const d of [.4,.6,.85,1.1]) {
      const x=p.x+u*d, z=p.z+v*d, y=ground.floor(x,z,feet+reach-STEP);
      if(y>feet+reach) return;
      if(y<=feet+STEP) continue;
      const q=ground.fall(x+.12*u,z+.12*v,x,z,y);
      if(hypot(q.x-x,q.z-z)>.3 || !ground.free(q.x,q.z,y)) continue;
      pull={x:p.x,y:feet,z:p.z,to:{x:q.x,y:ground.floor(q.x,q.z,y),z:q.z},t:0,time:.42+.34*(y-feet)};
      enter('climb');
      felt.climb?.(y-feet);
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
    const height=fallen(speed), damage=toll(height,depth)+Math.round(battered), blow={speed,height,damage,depth,...extra};
    battered=0;
    if(height>2) stagger=max(stagger,clamp((height-1.5)/5,0,1)*(1-.6*clamp(depth,0,1)));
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
    if(into>0) {
      p.vx+=nx*into; vy+=l*into; p.vz+=nz*into;
      if(into>2.2) {
        const along=.5*hypot(p.vx,vy,p.vz), felled=mode==='air' ? hypot(into,along) : into;
        const depth=depthAt(p.x,p.z,y), blow=hurt(p,felled,depth,{steep}), keep=1-min(.55,into*.045);
        p.vx*=keep; p.vz*=keep; vy*=keep;
        dipping=max(dipping,min(into,10)*1.25);
        felt.land?.(blow);
      }
    }
    return {steep,grade,kind,nx,ny:l,nz};
  }

  function step(p,tx,tz,k,h) {
    if(mode==='walk') {
      p.vx+=(tx-p.vx)*k; p.vz+=(tz-p.vz)*k;
      const to=aside(p.x+p.vx*h,p.z+p.vz*h), q=ground.walk(to.x,to.z,p.x,p.z,feet), way=hypot(q.x-p.x,q.z-p.z);
      const y=ground.floor(q.x,q.z,feet), drop=feet-y;
      p.walked+=way; p.x=q.x; p.z=q.z;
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
      const {to}=pull, t=pull.t=min(1,pull.t+h/pull.time), up=smooth(0,.8,t), on=smooth(.4,1,t);
      feet=pull.y+(to.y-pull.y)*up; p.x=pull.x+(to.x-pull.x)*on; p.z=pull.z+(to.z-pull.z)*on; p.vx=p.vz=0;
      if(t===1) { enter('walk'); grip=1.1; }
      return;
    }
    if(mode==='swim') {
      const s=1-exp(-3.2*h);
      p.vx+=(tx*.43-p.vx)*s; p.vz+=(tz*.43-p.vz)*s;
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
      stuck=v<.7 ? stuck+h : 0;
      if(stuck>.45) { vy=0; enter('walk'); grip=1.2; return; }
      // Too fast for the hands to slow it, stones and roots take their share.
      battered+=max(0,v-8)*2.2*h;
      if(battered>6) { const blow=hurt(p,0,0,{steep}); dipping=max(dipping,3); felt.land?.(blow); }
      felt.scrape?.(h,v);
    } else {
      air+=h;
      vy=max(-TERMINAL,vy-G*h);
      const a=1-exp(-(tx||tz ? 1.5 : .35)*h);
      p.vx+=(tx-p.vx)*a; p.vz+=(tz-p.vz)*a;
      if(air>.28) felt.rush?.(h,hypot(p.vx,vy,p.vz));
    }
    const wx=p.x+p.vx*h, wz=p.z+p.vz*h, q=ground.fall(wx,wz,p.x,p.z,feet);
    // Whatever stopped the body took that part of its speed.
    if(abs(q.x-wx)+abs(q.z-wz)>.004) { const m=1/h; p.vx=clamp((q.x-p.x)*m,-abs(p.vx)-1,abs(p.vx)+1); p.vz=clamp((q.z-p.z)*m,-abs(p.vz)-1,abs(p.vz)+1); }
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
    if(!sliding || steep) { if(steep) mode='slide'; else if(hypot(p.vx,p.vz)>PACE*1.15) mode='slide'; else { vy=0; enter('walk'); } }
  }

  // Takes the place of the shared walk: the same arguments and the same pace.
  function move(p,side,forward,dt,attacking,bob) {
    settle(p);
    const pace=PACE*(attacking ? .84 : 1)*(forward<0 ? .82 : 1)*(1-.62*stagger), speed=pace/max(1,hypot(side,forward));
    const s=sin(p.yaw), c=cos(p.yaw), tx=(side*c-forward*s)*speed, tz=-(side*s+forward*c)*speed;
    const before=p.walked, steps=max(1,Math.ceil(dt*90)), h=dt/steps, response=side||forward?13:16;
    for(let i=0;i<steps && p.hp!==0;i++) {
      const k=1-exp(-response*h);
      step(p,tx,tz,k,h);
      lag*=1-k;
      // The knees give, and straighten again.
      dipping-=(196*dip+23*dipping)*h; dip+=dipping*h;
      stagger=max(0,stagger-h*.95);
    }
    p.y=feet+EYE+lag-clamp(dip,-.1,.62);
    const moving=p.walked-before, stride=sin(p.walked*Math.PI*2/.88);
    p.bob+=((bob ? .022*stride*clamp(moving/(dt||1)/2.5,0,1) : 0)-p.bob)*(1-exp(-14*dt));
    p.steady=mode==='walk' && ground.beaten(p.x,p.z);
    if(astray && p.steady && ground.near(p.x,p.z)) astray=false;
    last={x:p.x,y:p.y,z:p.z};
    return moving;
  }
  return {move,
    // 0 on the ground to 1 in a long fall.
    get rush() { return mode==='air' ? clamp((-vy-5)/14,0,1) : 0; },
    // For tools and tests: as after a fall.
    stray() { astray=true; },
    state:()=>({mode,feet,vy,dip,stagger,astray})};
}
