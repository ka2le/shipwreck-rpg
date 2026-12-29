import {Group} from 'three';
import {noticesWalker,animalTime} from './pursuit.js';

const {hypot,min,max,sin,cos,atan2,abs,sign,PI}=Math;
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const bearing=(a,b)=>atan2(b.x-a.x,b.z-a.z);
const wrap=a=>atan2(sin(a),cos(a));
const busy=a=>a.state==='windup' || a.state==='lunge';
const spent=a=>a.state==='recover' || a.state==='flinch' || a.state==='recoil' || a.state==='retreat' || a.pause>0 || a.held>0;

// Predators call their pack. Animals guarding separate patches use their own
// senses instead. Only the ones actually hunting take places in the ring.
export function createBand(ctx,site,rules,createMember,root=new Group()) {
  const {at=2,beat=.6,ring=3.7,reach=3.6,pace=6.2,sight=10,leash=25,room=1.25,close=1.3,rest=.9,around=[],
    independent=false,notice=.38}=rules;
  const {player}=ctx;
  const band={alert:false,move,hunt,rest:a=>{a.pause=rest*(1+.4*abs(sin(a.time*7.3)));}};
  const members=site.band.map((home,slot)=>createMember({...home,slot},band));
  const targets=members.map(m=>m.target);
  for(const m of members) root.add(m.root);
  const open=(a,b)=>ctx.clearPath(a.x,a.z,b.x,b.z);
  let wait=0,turns=0,next=[],pack=[];

  function reset() {
    band.alert=false;
    wait=turns=0;
    pack=[];
    next=[];
    for(const m of members) {
      Object.assign(m.body,{awake:false,watching:0,lost:0,provoked:false,pause:0,held:0,orbit:m.body.slot%2 ? 1 : -1});
      m.reset();
    }
  }
  function notices(a,dt) {
    const d=gap(a,player), noise=ctx.tracks?.noise ?? 0;
    const range=typeof sight==='function' ? sight(a) : sight;
    // A passing step is a reason to look up. An Alarm Caller's whistle
    // still carries across the den. A cut wakes only the animal it struck.
    const heard=noise>10 ? noise : noise*(independent ? .14 : .34);
    if(a.provoked || d<(a.awake ? leash : range+heard) && (a.awake || noticesWalker(ctx,a)) && open(a,player)) {
      a.lost=0;
      a.watching+=dt;
      const close=ctx.gear?.has('moss') ? !ctx.footing?.airborne && d<.92 : d<2;
      return a.awake || a.provoked || close || a.watching>=notice;
    }
    a.watching=0;
    a.lost+=dt;
    return a.awake && a.lost<(independent ? 1.15 : 2.35);
  }
  // Prefer a threat that the player can see, without forbidding a flank
  // when the player turns away. Honour a hunter already on its way in.
  function priority(a) {
    const facing=cos((player.yaw??0)-bearing(a,player));
    return gap(a,player)+1.4*(1-facing)-(next.includes(a) ? .7 : 0);
  }
  function update(dt) {
    wait=max(0,wait-dt);
    const called=band.alert, near=gap(player,site)<leash && ctx.hostile();
    const living=members.filter(m=>m.target.hp>0);
    pack=near ? living.filter(m=>notices(m.body,dt)) : [];
    band.alert=pack.length>0;
    if(band.alert && !independent) pack=living;
    if(band.alert && !called) {
      wait=.3;
      turns=0;
      // The others start a moment after the first one, so that they do not move as one animal.
      const first=pack.reduce((a,b)=>priority(a.body)<priority(b.body) ? a : b);
      for(const m of pack) m.body.held=m===first ? 0 : .14+.13*((m.body.slot*2.6)%2);
    }
    // Whose turn is next. Rested ones come in, the others keep prowling.
    const striking=pack.filter(m=>busy(m.body)).length;
    next=band.alert ? pack.map(m=>m.body).filter(a=>!busy(a) && !spent(a))
      .sort((a,b)=>priority(a)-priority(b)).slice(0,max(0,at-striking)) : [];
    for(const m of members) {
      const {body:a,target}=m;
      a.awake=pack.includes(m);
      a.provoked=false;
      if(!near) a.watching=0;
      a.held=max(0,a.held-dt);
      a.pause=max(0,a.pause-dt);
      const time=animalTime(target,dt);
      if(time || !dt || ctx.ring?.safe) m.update(time);
      target.engaged=a.awake && target.hp>0;
    }
  }

  // Keep off the others, off the walker and off whatever stands in the way. Whoever was held up in the middle of a
  // leap must not turn up at the far side of a rock where the leap would have ended.
  function move(a,x,z,tight=close) {
    const way=hypot(x-a.x,z-a.z),far=min(way,.86);
    if(!far) return;
    let tx=a.x+(x-a.x)*far/way,tz=a.z+(z-a.z)*far/way;
    for(const o of around) {
      const dx=tx-o.x,dz=tz-o.z,d=hypot(dx,dz);
      if(d<o.r && d>.001) { const by=min(far,o.r-d)/d; tx+=dx*by; tz+=dz*by; }
    }
    const p=ctx.constrain(tx,tz,a.x,a.z);
    if(gap(a,p)>far+.08 || gap(p,site)>leash+2 && gap(p,site)>gap(a,site) || far>.2 && !open(a,p)) return;
    if(gap(p,player)<tight && gap(p,player)<gap(a,player)) return;
    for(const {body:b,target} of members) {
      if(a===b || !target.hp) continue;
      if(gap(p,b)<room*(a.state==='lunge' ? .5 : busy(a) ? .74 : 1) && gap(p,b)<gap(a,b)) return a.awake ? undefined : pass(a,b,x-a.x,z-a.z,far);
    }
    a.x=p.x;
    a.z=p.z;
  }
  // On the way home one of them may already lie where the next one has to go. Walk round it.
  function pass(a,b,dx,dz,far) {
    const from=bearing(b,a),ahead=cos(from)*dx-sin(from)*dz;
    const side=abs(ahead)<.1*far ? (a.slot%2 ? 1 : -1) : sign(ahead);
    const to=from+side*far/room,p=ctx.constrain(b.x+sin(to)*room,b.z+cos(to)*room,a.x,a.z);
    if(gap(a,p)<far*2+.03 && members.every(m=>m.body===a || m.body===b || !m.target.hp || gap(p,m.body)>min(room*.8,gap(a,m.body)))) { a.x=p.x; a.z=p.z; }
  }

  // Nobody strikes through a companion.
  function lane(a) {
    const dx=player.x-a.x,dz=player.z-a.z,d2=dx*dx+dz*dz||1;
    return !members.some(({body:b,target})=>{
      if(a===b || !target.hp) return false;
      const t=((b.x-a.x)*dx+(b.z-a.z)*dz)/d2;
      return t>.05 && t<.95 && hypot(a.x+dx*t-b.x,a.z+dz*t-b.z)<room*.5;
    });
  }

  // One moment of the chase. True when this one strikes now.
  function hunt(a,dt,turn) {
    if(a.held>0) { turn(bearing(a,player),dt); return false; }
    if(!open(a,player)) {
      const point=ctx.tracks?.visibleFrom(a);
      if(point && turn(bearing(a,point),dt)<1) move(a,a.x+sin(a.yaw)*pace*.9*dt,a.z+cos(a.yaw)*pace*.9*dt);
      return false;
    }
    const d=gap(a,player),to=bearing(a,player);
    const mine=next.includes(a),there=mine && d<reach;
    if(there && turn(to,dt)<.3 && !wait && lane(a)) {
      // When both are ready in the same frame the nearest visible threat
      // goes first, regardless of the order the models were loaded in.
      const first=next[0];
      if(first!==a && gap(first,player)<reach && abs(wrap(bearing(first,player)-first.yaw))<.3 &&
        open(first,player) && lane(first)) return false;
      // Pause after a volley. A wounded pack never speeds up as it loses
      // members, so clearing a flank actually buys the player time.
      wait=typeof beat==='number' ? beat : beat[turns%beat.length];
      turns++;
      return true;
    }
    // Spread evenly round the walker. Whoever may strike next comes in, the rest prowl.
    const from=bearing(player,a),spread=min(1.5,1.7*PI/pack.length);
    let push=0;
    for(const {body:b} of pack) if(b!==a) {
      const off=wrap(from-bearing(player,b));
      if(abs(off)<spread) push+=sign(off||a.slot-b.slot)*(spread-abs(off));
    }
    if(abs(push)>.35) a.orbit=sign(push);
    const hold=mine ? reach-.45 : ring+.35*sin(a.time*1.7+a.slot*2);
    const angle=from+max(-1.1,min(1.1,push*.8+(independent && pack.length===1 ? 0 : a.orbit*.42)));
    let vx=player.x+sin(angle)*hold-a.x,vz=player.z+cos(angle)*hold-a.z;
    const way=hypot(vx,vz)||1,speed=d>ring+2.2 ? pace : min(pace,1.4+way*2.1);
    // Whoever walks backwards takes the whole ring along.
    const s0=sin(to),c0=cos(to),away=max(0,(player.vx ?? 0)*s0+(player.vz ?? 0)*c0);
    vx=vx*speed/way+s0*away; vz=vz*speed/way+c0*away;
    const fast=max(1,hypot(vx,vz)/pace);
    vx/=fast; vz/=fast;
    // Far off it runs the way it looks. Near the prey it steps sideways and keeps its eyes on it.
    const course=atan2(vx,vz);
    if(!there) turn(d>ring+2 ? course : to+max(-.9,min(.9,wrap(course-to))),dt);
    const s=sin(a.yaw),c=cos(a.yaw),ahead=vx*s+vz*c,beside=(vx*c-vz*s)*(d>ring+2 ? .2 : .7);
    move(a,a.x+(s*ahead+c*beside)*dt,a.z+(c*ahead-s*beside)*dt);
    return false;
  }
  return {
    root,targets,activeRadius:34,obstacles:site.obstacles ?? [],reset,update,members,
    ready:Promise.all(members.map(m=>m.ready)),
    state:()=>({engaged:band.alert && targets.some(t=>t.hp>0),members:members.map(m=>m.state())}),
    dispose() { for(const m of members) m.dispose?.(); }
  };
}

// Whoever lives below a ledge or behind a trunk never gets to the others. Find the nearest spot with a way there.
export function foothold(ctx,site,spot) {
  const good=p=>gap(ctx.constrain(p.x,p.z),p)<.06 && ctx.clearPath(site.x,site.z,p.x,p.z) && ctx.clearPath(p.x,p.z,site.x,site.z);
  const from=bearing(site,spot), r=gap(site,spot);
  let best=spot;
  for(let i=0;i<36 && !good(best);i++) {
    const a=from+(i%2 ? 1 : -1)*.24*(1+(i%12>>1)), far=r*(1-.24*(i/12|0));
    best={...spot,x:site.x+sin(a)*far,z:site.z+cos(a)*far};
  }
  return good(best) ? best : spot;
}

// Places for n animals round the middle of a site, looking inwards. The first one keeps the spot it always had.
export function gather(ctx,site,first,n,radius,yaw=0) {
  const homes=[foothold(ctx,site,first)];
  for(let i=1;i<n;i++) {
    const a=yaw+i/(n-1||1)*(n>4 ? 2*PI : 1.45*PI)+.23*sin(site.seed*.7+i*2.1), r=radius*(1+.16*sin(site.seed*.31+i*4.7));
    const p=site.point(sin(a)*r,cos(a)*r);
    homes.push(foothold(ctx,site,{x:p.x,z:p.z,yaw:site.yaw+a+PI+.5*sin(site.seed+i)}));
  }
  return homes;
}
