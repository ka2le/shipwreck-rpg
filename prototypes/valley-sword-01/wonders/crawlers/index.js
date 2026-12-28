import { Matrix4, MathUtils, Vector3 } from 'three';
import { bearing } from '../../sword/combat.js';
import { beetles } from './beetles.js';
import { colony, crawl, occupied } from './runs.js';

const {sin,cos,hypot}=Math;
const limit=4, range=8;

// A passing fist or blade lifts the whole little group. They never enter
// combat's targets list, intercept a blow or change the player's footing.
function startled(player,cut,bug) {
  const {point:p,normal:n}=bug;
  const x=player.x-p.x,y=player.y-p.y,z=player.z-p.z;
  return !bug.flight && hypot(x,y,z)<=cut.reach*player.scale && x*n.x+y*n.y+z*n.z>0 &&
    Math.abs(bearing(player,p))<cut.arc && Math.abs(Math.atan2(-y,hypot(x,z))-player.pitch)<.66;
}

function takeOff(bug) {
  bug.flight=.001;
  bug.from=bug.point.clone();
  const {normal,phase,index}=bug, across=new Vector3().crossVectors(normal,bug.forward);
  bug.escape=normal.clone().multiplyScalar(1.05+sin(phase)*.34)
    .addScaledVector(across,cos(phase)*1.8);
  bug.escape.y+=.62+.49*index;
  bug.returnAt=6+index*1.1+sin(phase);
}

function fly(bug,dt,time) {
  bug.flight+=dt;
  const left=bug.returnAt-bug.flight;
  if(left<=0) {bug.flight=0;return;}
  if(left<1.22) {
    // Glide back from above, braking just before the feet touch down.
    crawl(bug,time);
    bug.point.addScaledVector(bug.normal,left*left*.78);
    bug.point.y+=left*left;
  } else if(bug.flight<1.22) {
    const t=bug.flight;
    bug.point.copy(bug.from).addScaledVector(bug.escape,t);
    bug.point.y+=.22*t*t+.06*sin(t*16)*t;
    bug.forward.lerp(bug.escape,1-Math.exp(-15*dt)).normalize();
  }
}

export function create(ctx) {
  const {scene,player,sword,terrain}=ctx;
  const shapes=beetles(scene,ctx.shared,limit*3);
  const wood=scene.getObjectByName('treegen-woods'), stones=[];
  scene.traverse(m=>{
    if(m.isInstancedMesh && (m.name==='stone' || m.name==='valley-stones')) stones.push(m);
  });
  const nearby=new Map();
  let time=0,next=0;

  // Read only the streamed close batches, never the valley survey. Unlike
  // a slot in a batch, the root position stays the same as the eye moves.
  function gather() {
    const found=[];
    function visit(mesh,bark) {
      if(!mesh.visible || !mesh.parent.visible) return;
      const data=mesh.instanceMatrix.array;
      for(let i=0;i<mesh.count;i++) {
        const j=i*16,x=data[j+12],y=data[j+13],z=data[j+14];
        const d=(x-player.x)**2+(z-player.z)**2;
        if(d>range**2 || Math.abs(y-player.y)>5 || !occupied(x,z,bark)) continue;
        const r=hypot(data[j],data[j+1],data[j+2]);
        if(r<(bark ? .62 : .54) || data[j+5]<(bark ? .56 : .38)) continue;
        found.push({mesh,bark,i,x,y,z,d,key:x+','+z});
      }
    }
    for(const mesh of stones) visit(mesh,false);
    for(const mesh of wood.children) if(mesh.name.endsWith('-bark')) visit(mesh,true);
    found.sort((a,b)=>a.d-b.d);
    for(const [key,host] of nearby) {
      if(!host.mesh.parent || (player.x-host.x)**2+(player.z-host.z)**2>range**2) nearby.delete(key);
    }
    for(const host of found) {
      if(nearby.has(host.key)) continue;
      if(nearby.size>=limit) {
        const far=[...nearby.values()].sort((a,b)=>b.d-a.d)[0];
        if(far.d<=host.d) break;
        nearby.delete(far.key);
      }
      host.matrix=new Matrix4();
      host.mesh.getMatrixAt(host.i,host.matrix);
      host.geometry=host.mesh.geometry;
      host.bugs=colony(host).filter(({path})=>{
        const {x,y,z}=path[0].point;
        return y>terrain.height(x,z)+.1;
      });
      for(const bug of host.bugs) crawl(bug,time);
      nearby.set(host.key,host);
    }
  }

  return {
    reset(){nearby.clear();time=next=0;},
    update(dt) {
      time+=dt;
      if(ctx.wonders.inside) return;
      if(time>=next) {gather();next=time+.25;}
      const cut=sword.striking;
      for(const host of nearby.values()) {
        host.d=(player.x-host.x)**2+(player.z-host.z)**2;
        if(cut && host.bugs.some(b=>startled(player,cut,b))) {
          for(const bug of host.bugs) if(!bug.flight) takeOff(bug);
        }
        for(const bug of host.bugs) {
          if(bug.flight) fly(bug,dt,time);
          if(!bug.flight) crawl(bug,time);
        }
      }
    },
    view() {
      shapes.begin();
      if(!ctx.wonders.inside) for(const host of nearby.values()) {
        const fade=1-MathUtils.smoothstep(host.d,25,range**2);
        if(!fade || !host.mesh.parent) continue;
        for(const bug of host.bugs) {
          const away=bug.flight && Math.min(bug.flight,bug.returnAt-bug.flight);
          const show=1-MathUtils.smoothstep(away,.68,1.22);
          if(show) shapes.draw(bug,host,time,fade*show);
        }
      }
      shapes.end();
    },
    state:()=>[...nearby.values()].flatMap(host=>host.bugs.map(bug=>({
      host:host.mesh.name,point:bug.point.toArray(),flight:bug.flight
    }))),
    dispose(){nearby.clear();shapes.dispose();}
  };
}
