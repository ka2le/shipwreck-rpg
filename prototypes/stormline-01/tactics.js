import { routes } from './tactics/navigation.js';

const {abs,min,max,sin,cos,hypot,atan2,random}=Math;
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const clamp=(x,lo,hi)=>max(lo,min(hi,x));
const range=(lo,hi)=>lo+random()*(hi-lo);
const raised=(p,h)=>({x:p.x,y:p.y+h,z:p.z});
const kit={
  rifle:{speed:3.6,mag:14,load:1.75,burst:3,interval:.13,rest:1.3,accuracy:.33},
  heavy:{speed:2.9,mag:24,load:2.45,burst:6,interval:.113,rest:1.65,accuracy:.275},
  scout:{speed:4.85,mag:10,load:1.44,burst:2,interval:.11,rest:1.05,accuracy:.31}
};

export function createTactics({world,cover,enemies,player,checkpoint,visible,fire,move}) {
  const {route,clear}=routes(checkpoint,move);
  const bodies=[...enemies,player];
  let lastWing=0;
  const squad=enemies.map((e,i)=>{
    const lateral=(e.x-checkpoint.x)*cos(checkpoint.yaw)-(e.z-checkpoint.z)*sin(checkpoint.yaw);
    let side=abs(lateral)>.8 ? Math.sign(lateral) : i%2 ? -1 : 1;
    if(e.role==='scout') {
      if(lastWing) side=-lastWing;
      lastWing=side;
    }
    return {
      e,weapon:kit[e.role],home:{x:e.x,z:e.z},hp:e.hp,ammo:kit[e.role].mag,
      side,
      path:[],phase:'watch',post:null,rounds:0,scan:i*.05,seen:false,
      ready:0,next:0,pinned:0,flinch:0,aim:0,blind:0,shots:0
    };
  });
  let time=0,active=false,nextBurst=0,lastContact=-Infinity;
  const threat={x:0,y:0,z:0};

  function watch(a,duration) {
    a.phase='watch';
    a.path=[];
    a.blind=0;
    a.next=time+duration;
  }

  function contact(x,z,shot=false) {
    threat.x=x;
    threat.y=player.y;
    threat.z=z;
    lastContact=time;
    if(active) return;
    active=true;
    const anchor=squad.find(a=>a.e.hp>0 && a.seen) ?? squad[0];
    for(const a of squad) {
      const {e}=a;
      if(e.hp<=0) continue;
      e.alert=true;
      a.ready=time+(shot ? .57 : 1.14)+range(0,.35)+.085*e.index;
      a.post=null;
      // One rifle keeps the approach covered while the others break for cover.
      watch(a,a===anchor || e.role==='heavy' ? 2.45 : range(.24,.74));
    }
  }

  function alert(x,z) {
    if(hypot(x-checkpoint.x,z-checkpoint.z)>52) return;
    contact(x,z,true);
    const dx=-sin(player.yaw),dz=-cos(player.yaw),slope=Math.tan(player.pitch);
    for(const a of squad) {
      const {e}=a,u=e.x-x,v=e.z-z,along=u*dx+v*dz;
      const height=player.y+along*slope-e.y;
      if(a.seen && along>0 && abs(u*dz-v*dx)<.86 && height>-.2 && height<2.1 && time>=a.pinned) {
        a.pinned=time+1.35;
        a.evade=true;
      }
    }
  }

  // The HUD samples actual helmet visibility. Only probe here when there is
  // no animated helmet. A clear eye alone never authorizes a shot.
  function sense(a) {
    const {e}=a,d=gap(e,player);
    if(d>(active ? 43 : 32)) a.seen=false;
    else if(e.exposed!==undefined) a.seen=e.exposed;
    else if(time>=a.scan) {
      a.scan=time+.26;
      a.seen=visible(raised(e,1.58-e.crouch*.52),player);
    }
    if(a.seen || d<3.6 || e.hp<a.hp) contact(player.x,player.z);
    if(e.hp<a.hp) {
      a.hp=e.hp;
      a.evade=true;
      a.flinch=time+(e.role==='heavy' ? .14 : .25);
      a.rounds=0;
    }
  }

  function point(x,z) {
    const p=move(x,z);
    if(hypot(p.x-x,p.z-z)>.15 || gap(checkpoint,p)>14.2) return null;
    const y=world.height(p.x,p.z);
    if(!Number.isFinite(y) || world.loose?.level?.(p.x,p.z)>y+.38) return null;
    return {x:p.x,y,z:p.z};
  }

  function taken(a,p) {
    return squad.some(b=>a!==b && b.e.hp>0 &&
      (gap(b.e,p)<1.55 || gap(b.path.at(-1) ?? b.e,p)<1.85 ||
        b.post && min(gap(b.post.peek,p),gap(b.post.hide,p))<1.8));
  }

  function order(a,phase,goal) {
    const path=route(a.e,goal);
    if(!path) return false;
    a.path=path;
    a.phase=phase;
    a.started=time;
    a.progress=Infinity;
    a.rounds=0;
    return true;
  }

  // Project each case away from the last sighting. On a slope even the tall
  // ones can be useless. Require a blocked low ray, a clean firing lane and a
  // walkable step between the two before reserving either position.
  function shelter(a,avoid) {
    const {e}=a;
    const choices=cover.filter(b=>b!==avoid && gap(e,b)<9 && gap(threat,b)>4 &&
      !squad.some(other=>other.e.hp>0 && other.post?.box===b));
    choices.sort((b,c)=>gap(e,b)-gap(e,c));
    for(const box of choices.slice(0,3)) {
      const d=gap(box,threat),u=(box.x-threat.x)/d,v=(box.z-threat.z)/d;
      const depth=.5*(box.w*abs(u)+box.d*abs(v))+.73;
      const width=.5*(box.w*abs(v)+box.d*abs(u));
      const behind=s=>point(box.x+u*depth+v*s,box.z+v*depth-u*s);
      const hide=behind(0);
      if(!hide || taken(a,hide) || visible(raised(hide,1.02),threat)) continue;
      let peek=hide;
      if(!visible(raised(hide,1.39),threat)) {
        peek=null;
        for(const sign of [a.side,-a.side]) {
          const end=behind(sign*(width*(1+depth/d)+.56));
          if(end && !taken(a,end) && clear(hide,end) && visible(raised(end,1.39),threat)) {
            peek=end;
            break;
          }
        }
      }
      if(!peek || !order(a,'hide',hide)) continue;
      a.post={hide,peek,box,volleys:0,sighting:{x:threat.x,z:threat.z}};
      return true;
    }
    return false;
  }

  // Scouts close on the outer lanes. Riflemen cross to a fresh angle and
  // heavy gunners normally stay near the objective. If the squad loses
  // sight, push around the obstruction towards the last known position.
  function reposition(a,urgent=false) {
    const {e}=a,scout=e.role==='scout',heavy=e.role==='heavy';
    const avoid=a.post?.box;
    a.post=null;
    a.rounds=0;
    const searching=!a.seen && a.blind>.8;
    if(!searching && (urgent || !scout || e.reload) && shelter(a,avoid)) return;
    const d=gap(threat,checkpoint);
    const u=d>.1 ? (threat.x-checkpoint.x)/d : sin(checkpoint.yaw);
    const v=d>.1 ? (threat.z-checkpoint.z)/d : cos(checkpoint.yaw);
    const across=(e.x-checkpoint.x)*v-(e.z-checkpoint.z)*u;
    const forward=(e.x-checkpoint.x)*u+(e.z-checkpoint.z)*v;
    const wing=(scout || searching ? range(5.5,9) : range(3.2,6))*a.side;
    const push=clamp(d-(searching ? 3 : scout ? 8 : heavy ? 18 : 13),-4,heavy ? 5 : 10);
    const strafe=across+(abs(across)>6 ? -Math.sign(across) : a.side)*range(3,5);
    const options=[[wing,push],[wing*.75,push-2.7],[strafe,forward],[a.side*1.6,push+1],[-wing*.6,push]];
    let fallback;
    for(const [side,reach] of options) {
      const p=point(checkpoint.x+v*side+u*reach,checkpoint.z-u*side+v*reach);
      if(!p || gap(e,p)<1.9 || gap(threat,p)<2 || taken(a,p)) continue;
      if(!visible(raised(p,1.39),threat)) {
        fallback??=p;
        continue;
      }
      if(!order(a,'move',p)) continue;
      return;
    }
    if(fallback && order(a,'move',fallback)) return;
    watch(a,range(.55,1));
  }

  function retreat(a) {
    const {post}=a;
    if(post && gap(post.sighting,threat)<3 && order(a,'hide',post.hide)) return;
    reposition(a,true);
  }

  function arrive(a) {
    if(a.phase==='hide') {
      a.next=time+range(.45,.88);
    } else {
      watch(a,range(1.75,2.4));
      a.aim=0;
    }
  }

  function walk(a,dt) {
    const {e,path}=a;
    while(path.length && gap(e,path[0])<.15) {
      path.shift();
      a.progress=Infinity;
      if(!path.length) arrive(a);
    }
    const dest=path[0];
    let vx=0,vz=0;
    if(dest) {
      const d=gap(e,dest),speed=min(a.weapon.speed,d*10);
      vx=(dest.x-e.x)*speed/d;
      vz=(dest.z-e.z)*speed/d;
      if(d<a.progress-.07) {
        a.progress=d;
        a.stuck=time+.64;
      } else if(time>a.stuck) {
        a.post=null;
        watch(a,.15);
      }
    }
    // Shed the component of velocity into a teammate and step around them.
    // Both soldiers pass on their right if they're running head-on.
    for(const other of bodies) {
      if(other===e || other.hp<=0) continue;
      const d=gap(e,other);
      if(d>1.85 || d<.001) continue;
      const u=(e.x-other.x)/d,v=(e.z-other.z)/d;
      const brake=max(0,-vx*u-vz*v)*min(1,(1.85-d)/.94);
      const pass=(vx*v-vz*u<-.7 ? -1 : 1)*brake*.67;
      const push=brake+max(0,1.12-d)*5;
      vx+=u*push+v*pass;
      vz+=v*push-u*pass;
    }
    const k=1-Math.exp(-dt*17);
    vx=e.vx+(vx-e.vx)*k;
    vz=e.vz+(vz-e.vz)*k;
    if(hypot(vx,vz)<.08) { e.vx=e.vz=0; return; }
    const p=move(e.x+vx*dt,e.z+vz*dt,e.x,e.z);
    if(gap(e,p)>.35) { e.vx=e.vz=0; return; }
    e.vx=(p.x-e.x)/dt;
    e.vz=(p.z-e.z)/dt;
    e.x=p.x;
    e.z=p.z;
    e.y=world.height(e.x,e.z);
  }

  function friendlyInWay(e,d) {
    const u=(player.x-e.x)/d,v=(player.z-e.z)/d;
    return enemies.some(b=>{
      if(b===e || b.hp<=0) return false;
      const x=b.x-e.x,z=b.z-e.z,t=x*u+z*v;
      return t>0 && t<d && abs(x*v-z*u)<.48 &&
        b.y+1.8-b.crouch*.54>e.y+1.39+(player.y-e.y-1.39)*t/d;
    });
  }

  function shoot(a) {
    const {e,weapon:w}=a,d=gap(e,player);
    if((!a.rounds && time<nextBurst) || d<.01 || d>43) return;
    if(friendlyInWay(e,d) || !visible(raised(e,1.39),player)) {
      a.rounds=0;
      a.ready=time+.23;
      a.next=min(a.next,time+.32);
      return;
    }
    if(!a.rounds) {
      nextBurst=time+range(.24,.35);
      a.rounds=w.burst+(random()<.45 ? 1 : 0);
      a.shots=0;
    }
    const strafe=abs((player.vx*(player.z-e.z)-player.vz*(player.x-e.x))/d);
    const accuracy=w.accuracy*clamp(1.55-.034*d,.27,1.56)
      *clamp(1-.095*strafe,.45,1)*(1-.043*a.shots);
    fire(e,random()<accuracy);
    a.shots++;
    if(--a.ammo===0) {
      e.reload=.001;
      a.rounds=0;
    } else a.rounds--;
    a.ready=time+(a.rounds ? w.interval : w.rest+range(-.16,.31));
    if(a.rounds) return;
    if(a.post) a.post.volleys++;
    const hold=a.post && a.post.volleys<(e.role==='heavy' ? 3 : 2);
    if(e.reload || hold) retreat(a);
    else a.next=time+(e.role==='scout' || a.post ? .14 : range(.25,.65));
  }

  function fight(a,dt) {
    const {e}=a;
    if(e.shock>0) {
      e.vx=e.vz=a.aim=a.rounds=0;
      if(a.path.length) a.stuck=time+.64;
      return;
    }
    if(e.reload) {
      e.reload+=dt/a.weapon.load;
      if(e.reload>=1) { e.reload=0; a.ammo=a.weapon.mag; }
    }
    a.blind=a.seen ? 0 : a.blind+dt;
    if(a.evade) {
      a.evade=false;
      if(a.phase==='watch' || a.phase==='peek') retreat(a);
    }
    // Break off a long run if the player rushes this soldier.
    if(a.path.length && a.seen && !e.reload && gap(e,player)<5 &&
      time>a.started+.4 && time>a.pinned && time>a.ready-.2) {
      a.post=null;
      watch(a,1.3);
    } else if(a.phase==='hide' && !a.path.length && time>=a.next && !e.reload) {
      if(gap(threat,a.post.sighting)>3 || !order(a,'peek',a.post.peek)) reposition(a);
    } else if(a.phase==='watch' && !a.rounds && (time>=a.next || a.blind>.9)) {
      reposition(a);
    }
    walk(a,dt);
    const duck=a.phase==='hide' && !a.path.length;
    e.crouch+=((duck ? 1 : 0)-e.crouch)*(1-Math.exp(-dt*13));
    const dx=threat.x-e.x,dz=threat.z-e.z;
    const angle=atan2(dx,dz)-e.yaw,turn=atan2(sin(angle),cos(angle));
    e.yaw+=clamp(turn,-dt*5.7,dt*5.7);
    const pitch=atan2(threat.y-e.y-1.48+e.crouch*.52,hypot(dx,dz));
    e.pitch+=(clamp(pitch,-.95,.95)-e.pitch)*(1-Math.exp(-dt*11));
    if(a.phase!=='watch' || !a.seen || e.crouch>.12 || e.reload || time<a.flinch || abs(turn)>.15) {
      a.aim=a.rounds=0;
      return;
    }
    a.aim+=dt;
    if(a.aim>.22 && time>=a.ready) shoot(a);
  }

  function update(dt) {
    if(dt<=0) return;
    time+=dt;
    for(const a of squad) if(a.e.hp>0) sense(a);
    if(active && (gap(checkpoint,player)>54 || time-lastContact>12)) {
      active=false;
      for(const a of squad) {
        if(a.e.hp<=0) continue;
        a.e.alert=false;
        a.e.crouch=a.e.reload=a.rounds=a.blind=0;
        a.ammo=a.weapon.mag;
        a.post=null;
        watch(a,0);
        order(a,'return',a.home);
      }
    }
    for(const a of squad) {
      if(a.e.hp<=0) continue;
      if(active) fight(a,dt);
      else if(a.path.length || a.e.vx || a.e.vz) walk(a,dt);
    }
  }

  return {update,alert};
}
