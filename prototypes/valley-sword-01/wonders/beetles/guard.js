import { clamp, wrapPi } from '../../../valley-01/util.js';
import { tiny } from '../../../root-door-02/scale.js';
import { foresee, stagger, animalTime } from '../../../../game/wildlife/pursuit.js';
import { door, beetles, distance, inRoom } from '../tiny/place.js';

const {abs,atan2,cos,hypot,max,min,sin}=Math;
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z);
export const warning=.68, rush=.22, rest=.94;
const lock=.39;

// The path's two sentries are bigger than the pair that forage in the
// grass. Scale, heading, health and bite correspond to the four shells.
const shells=[
  [.219,.785,76,25], [.187,-1.03,58,21], [.174,-.46,50,19], [.14,2.3,36,16]
];

function enter(a,state) {
  a.state=state;
  a.age=0;
}

// Footing, bites and cuts share the actual roots and mushroom stems.
// The garden generates these circles in local coordinates on approach.
function blocked(solids,a,b) {
  const dx=b.x-a.x,dz=b.z-a.z,rr=dx*dx+dz*dz;
  if(!rr) return false;
  for(const s of solids) {
    const x=s.cx+door.x-a.x,z=s.cz+door.z-a.z;
    const t=clamp((x*dx+z*dz)/rr,0,1);
    if((x-t*dx)**2+(z-t*dz)**2<s.r*s.r) return true;
  }
  return false;
}

export function guardGarden(ctx) {
  const {player:p,targets}=ctx;
  const floor=ctx.world.height(door.x,door.z)+.004;
  const outside=()=>p.hp>0 && !p.debugFlight && p.scale===tiny && !ctx.bites?.captured &&
    !inRoom(p.x,p.z) && p.z>door.z+.16;
  const bugs=beetles.map((home,i)=>{
    const [size,heading,maxHp,damage]=shells[i];
    return {
      id:'root-beetle-'+(i+1), kind:'beetle', home, size, heading, maxHp, damage,
      radius:size*.45, bodyRadius:size*.52, combatScale:tiny, empty:true,
      get covered(){ return !outside() || blocked(ctx.gardenSolids??[],this,p); },
      hit(blow) {
        if(!this.hp || (blow.kind!=='fire' && this.covered)) return 'miss';
        this.hp=max(0,this.hp-blow.damage);
        this.vx=blow.dx*blow.knockback;
        this.vz=blow.dz*blow.knockback;
        this.side=blow.side;
        this.flash=.19;
        this.engaged=!!this.hp;
        if(!this.hp) enter(this,'dead');
        else if(blow.impulse || stagger(ctx,this,blow.heavy,blow.glancing)) enter(this,'flinch');
        return 'hit';
      }
    };
  });
  let present=false, wait=0;
  // Keep the health bars, collision and auto-step out of the library
  // and out of the rest of the valley, even while a shell is burning.
  function register(on) {
    if(on===present) return;
    present=on;
    if(on) {
      targets.push(...bugs);
      wait=.65;
    } else for(const a of bugs) {
      const i=targets.indexOf(a);
      if(i>=0) targets.splice(i,1);
      a.engaged=false;
      if(a.hp) enter(a,'forage');
    }
  }
  function reset(retry) {
    register(false);
    for(const [i,a] of bugs.entries()) {
      const cleared=retry && a.hp===0;
      Object.assign(a,a.home,{y:floor+a.size*.34,hp:cleared?0:a.maxHp,
        state:cleared?'dead':'forage',age:cleared?3:0,time:i*2.7,yaw:a.heading,
        engaged:false,steadyUntil:0,walked:0,pace:0,flash:0,vx:0,vz:0,side:1});
    }
    register(outside());
  }

  function move(a,dx,dz,dt) {
    let x=a.x+dx,z=a.z+dz;
    function avoid(cx,cz,r) {
      const u=x-cx,v=z-cz;
      if(abs(u)>=r || abs(v)>=r) return;
      const d=hypot(u,v);
      if(d<r) {
        x=cx+(d?u*r/d:r);
        z=cz+(d?v*r/d:0);
      }
    }
    for(const s of ctx.gardenSolids??[]) avoid(door.x+s.cx,door.z+s.cz,s.r+a.radius);
    for(const other of bugs) if(other!==a && other.hp)
      avoid(other.x,other.z,other.bodyRadius+a.bodyRadius);
    if(!p.debugFlight) avoid(p.x,p.z,a.bodyRadius+.207*tiny);
    // Neither jaws nor shell can follow a visitor through the doorway.
    z=max(z,door.z+.16+.73*a.size);
    const step=hypot(x-a.x,z-a.z);
    a.walked+=step/a.size;
    a.pace+=(min(1,step/(dt*.16))-a.pace)*(1-Math.exp(-18*dt));
    a.x=x;
    a.z=z;
  }

  function step(a,dt) {
    a.age+=dt;
    a.time+=dt;
    a.flash=max(0,a.flash-dt);
    if(!a.hp) return;
    const d=gap(a,p), home=gap(a.home,p);
    const notice=.58+(ctx.sword.noise ? .14 : 0);
    a.engaged=!ctx.ring?.safe && present && home<1.03 && d<(a.engaged ? .93 : notice) && !a.covered;
    let speed=0;
    function face(x,z,rate) {
      const turn=wrapPi(atan2(x-a.x,z-a.z)-a.yaw);
      a.yaw+=clamp(turn,-dt*rate,dt*rate);
      return abs(turn);
    }
    if(!a.engaged) {
      if(a.state!=='forage') enter(a,'forage');
      // Short searches separated by a pause to taste the air.
      const t=a.time*.89, x=a.home.x+.131*sin(t), z=a.home.z+.083*cos(1.7*t);
      const far=hypot(x-a.x,z-a.z);
      if(far>.023 && (far>.17 || sin(t*2.1)<.64)) {
        const turn=face(x,z,3.8);
        if(turn<1) speed=far>.17 ? .23 : .105;
      }
    } else if(a.state==='flinch' || a.state==='recover') {
      if(a.age<(a.state==='flinch' ? .33 : rest)) speed=a.age<.26?-.14:0;
      else enter(a,'stalk');
    } else if(a.state==='windup') {
      // Commit to a line before the snap. Following the walker stops
      // here, so one late sidestep leaves the flank open to a counter.
      if(a.age<lock) {
        const aim=foresee(a,p,warning-a.age+.13,.18);
        face(aim.x,aim.z,6.6);
      }
      if(a.age>=warning) enter(a,'lunge');
    } else if(a.state==='lunge') {
      speed=1.36;
    } else {
      if(a.state!=='stalk') enter(a,'stalk');
      const turn=face(p.x,p.z,6.1);
      if(turn<.29 && d<.24+.55*a.size && wait<=0) {
        enter(a,'windup');
        wait=warning+rush;
      } else if(turn<1 && d>.2+.49*a.size) speed=.302;
    }
    const sx=sin(a.yaw),sz=cos(a.yaw);
    move(a,(speed*sx+a.vx)*dt,(speed*sz+a.vz)*dt,dt);
    a.vx*=Math.exp(-11*dt);
    a.vz*=Math.exp(-11*dt);
    if(a.state==='lunge') {
      const x=p.x-a.x,z=p.z-a.z,along=x*sx+z*sz;
      const caught=along>0 && along<.72*a.size+.025 && abs(x*sz-z*sx)<.17*a.size+.025;
      if(caught && abs(p.y-floor-1.62*tiny)<.061 && !a.covered) {
        ctx.hurt({source:a,x:a.x,z:a.z,damage:a.damage,kind:'bite',knockback:4.2});
        enter(a,'recover');
      } else if(a.age>=rush) enter(a,'recover');
    }
  }

  return {
    bugs,reset,
    update(dt) {
      register(outside());
      if(dt<=0 || distance(p.x,p.z)>12) return;
      // A low frame rate must not carry a pair of jaws past the walker.
      const n=Math.ceil(dt*90);
      for(let i=0;i<n;i++) {
        wait=max(0,wait-dt/n);
        for(const a of bugs) {
          const time=animalTime(a,dt/n);
          if(time) step(a,time);
          else if(ctx.ring?.safe && a.engaged && a.hp) {
            a.engaged=false;
            enter(a,'forage');
          }
        }
      }
    },
    state:()=>bugs.map(({id,x,z,hp,state,age,yaw,engaged})=>({id,x,z,hp,state,age,yaw,engaged})),
    dispose:()=>register(false)
  };
}
