import * as T from 'three';
import { Rand, lerp, smooth, TAU } from '../../prototypes/valley-01/util.js';
import { whirlpool } from './sky-cloud.js';
import { flotsam } from './sky-flotsam.js';

const up=new T.Vector3(0,1,0);
const {sin,cos,hypot}=Math;
const gap=(p,x,z)=>hypot(x-p.x,z-p.z);

function sound({forest,player},site,kind) {
  if(!forest?.ctx || forest.muted) return;
  const d=gap(site,player.x,player.z);
  if(d>=23) return;
  const pan=((site.x-player.x)*cos(player.yaw)-(site.z-player.z)*sin(player.yaw))/Math.max(1,d);
  const layer=(start,seconds,hz,end,volume,tone=false)=>
    forest.sound(tone,pan,start,seconds,hz,end,volume*(1-d/23));
  if(kind==='gust') {
    layer(0,2.4,241,74,.81);
    layer(.32,1.9,1900,280,.21);
    layer(.65,1.4,135,49,.051,true);
  } else if(kind==='whistle') {
    layer(0,.82,2700,650,.16);
  } else if(kind==='fish') {
    layer(0,.26,430,77,1.44);
    layer(.018,.58,5200,1100,.29);
  } else {
    layer(0,.32,760,129,1.01);
    layer(.018,.23,183,114,.18,true);
    layer(.26,.17,640,220,.61);
  }
}

// Pick dry, reachable soil in the direction of travel. Fit the support plane
// through the two ends of the fragment so it also sits on a sloping path.
function touchdown(ctx,random,fish,clear,flight) {
  const {player:p,terrain,height,constrain,clearPath,targets,carrion}=ctx;
  for(let i=0;i<36;i++) {
    const a=p.yaw+random.range(-1,1)*(i<4 && fish ? .09 : .29+i*.016);
    const range=random.range(4.8,fish?5.8:8.8);
    const ahead=flight*(1-smooth(5,25,i));
    const x=p.x-range*sin(a)+p.vx*ahead, z=p.z-range*cos(a)+p.vz*ahead;
    if((i<12 && terrain.pathDist(x,z)>1.15) || terrain.pond(x,z)<1.12 ||
        hypot(x+12,z+60)<4.4 || !clear(x,z) || targets.some(t=>t.hp && gap(t,x,z)<1.24) ||
        carrion.some(c=>gap(c,x,z)<1.65) || gap(constrain(x,z),x,z)>.035 ||
        !clearPath(p.x,p.z,x,z)) continue;
    const yaw=a+random.range(-.59,.59)+(fish?Math.PI:0);
    const scale=fish?random.range(.97,1.2):random.range(.59,1.21);
    const dx=.6*scale*cos(yaw), dz=-.6*scale*sin(yaw);
    if(gap(constrain(x+dx,z+dz),x+dx,z+dz)>.07 || gap(constrain(x-dx,z-dz),x-dx,z-dz)>.07) continue;
    const left=height(x-dx,z-dz),right=height(x+dx,z+dz);
    const y=height(x,z),center=(left+right)*.5;
    if(Math.abs(y-center)>.055 || Math.abs(left-right)>.43*scale) continue;
    const normal=terrain.normal(x,z);
    if(normal.y<.89) continue;
    const rotation=new T.Quaternion().setFromUnitVectors(up,normal)
      .multiply(new T.Quaternion().setFromAxisAngle(up,yaw));
    const axis=new T.Vector3(1,0,0).applyQuaternion(rotation);
    rotation.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),
      Math.atan2(right-left,1.2*scale)-Math.asin(axis.y)));
    return {site:{x,y:Math.max(y,center),z},rotation,scale};
  }
}

// A burst of brine at each impact. The entire shower
// shares one line buffer, with short ballistic arcs above each contact.
function splash(root) {
  const random=Rand(944),velocities=[];
  for(let i=0;i<36;i++) {
    const a=random()*TAU,r=random.range(.45,3.8);
    velocities.push([r*cos(a),random.range(.78,3.12),r*sin(a)]);
  }
  const points=new T.Float32BufferAttribute(new Float32Array(4*36*2*3),3);
  const geometry=new T.BufferGeometry().setAttribute('position',points);
  const lines=new T.LineSegments(geometry,new T.LineBasicMaterial({
    color:0xbce9ef,transparent:true,opacity:.76,depthWrite:false
  }));
  lines.frustumCulled=lines.visible=false;
  root.add(lines);
  return drops=>{
    let k=0;
    for(const {elapsed,site} of drops) {
      if(elapsed<0||elapsed>.7) continue;
      for(const [x,y,z] of velocities) {
        if(elapsed>y/4.9) continue;
        const t=elapsed+.018;
        points.setXYZ(k++,site.x+x*t,site.y+.12+t*(y-4.9*t),site.z+z*t);
        points.setXYZ(k++,site.x+x*elapsed,site.y+.12+elapsed*(y-4.9*elapsed),site.z+z*elapsed);
      }
    }
    lines.visible=k>0;
    if(k) {
      geometry.setDrawRange(0,k);
      points.needsUpdate=true;
    }
  };
}

export function createSkyEvent(ctx,seed=521) {
  const {player,carrion,scene}=ctx;
  const root=new T.Group();
  scene.add(root);
  const spiral=whirlpool(ctx.shared,ctx.quality==='phone');
  const {cloud}=spiral;
  root.add(cloud);
  const pool=flotsam(root,ctx.shared), spray=splash(root);
  let elapsed,random,start,showers,fishTime,opening,course;
  const drops=[];
  function remove(drop) {
    drop.body.visible=drop.shade.visible=false;
    const i=carrion.indexOf(drop.site);
    if(i!==-1) carrion.splice(i,1);
    drops.splice(drops.indexOf(drop),1);
  }
  function reset() {
    for(const drop of [...drops]) remove(drop);
    spray(drops);
    spiral.update(0);
    ctx.world?.overcast?.(0,0,0);
    random=Rand(seed);
    start=fishTime=-Infinity;
    elapsed=showers=0;
    opening=true;
  }
  function clear(x,z) {
    return hypot(x-7.1,z+31.85)>3.8 && !drops.some(d=>gap(d.site,x,z)<1.3);
  }
  function approach(intro=false) {
    if(elapsed-start<(showers===1 && course.intro ? 10.3 : 43)) return false;
    const {x,z,yaw}=player;
    course={x:x-6*sin(yaw)+player.vx*3.65,y:ctx.height(x,z)+19.5,
      z:z-6*cos(yaw)+player.vz*3.65,yaw,intro};
    start=elapsed;
    showers++;
    sound(ctx,player,'gust');
    let delay=1.65;
    const wood=random()<.6?3:2;
    const fish=elapsed-fishTime>44 && (intro || showers===1 || random()<.58);
    for(const object of pool.slice(fish?0:1,wood+1)) {
      const place=touchdown(ctx,random,object.fish,clear,delay+2);
      if(!place) continue;
      const {scale,rotation,site}=place;
      if(object.fish) fishTime=elapsed;
      object.shade.position.copy(site);
      object.shade.quaternion.copy(rotation);
      object.shade.scale.setScalar(scale);
      object.body.scale.setScalar(scale);
      const duration=random.range(1.95,2.26);
      drops.push({...object,...place,origin:null,duration,elapsed:-delay-duration,
        landed:false,spin:random.sign()*random.range(3.6,6.6),
        lifetime:intro?10-duration-delay:random.range(16,25)});
      delay+=random.range(.58,.88);
    }
    return true;
  }
  function update(dt) {
    if(dt<=0 || player.hp<=0) return;
    elapsed+=dt;
    if(opening && elapsed>=3.8) {
      opening=false;
      if(!ctx.targets.some(t=>t.hp && t.engaged)) approach(true);
    }
    const age=elapsed-start;
    if(age<13) {
      const {x,y,z,yaw}=course;
      const reach=41*(1-smooth(0,3.8,age));
      const east=(age-3)*2.2;
      cloud.position.set(x-sin(yaw)*reach+east*.83,y,z-cos(yaw)*reach+east*.55);
      spiral.update(age);
      const shade=smooth(1.3,3.8,age)*(1-smooth(5.5,9.3,age));
      ctx.world?.overcast?.(cloud.position.x,cloud.position.z,
        shade*(1-smooth(11,36,gap(cloud.position,player.x,player.z))));
    }
    for(let i=drops.length-1;i>=0;i--) {
      const d=drops[i];
      const {body,shade,site,rotation,scale,fish,duration}=d;
      const t=d.elapsed+=dt;
      if(t>=d.lifetime) { remove(d); continue; }
      if(t<-duration) continue;
      if(!d.origin) {
        d.origin=cloud.position.clone();
        body.visible=true;
      }
      if(t<-.54 && t+dt>=-.54) sound(ctx,site,'whistle');
      if(t>=0 && !d.landed) {
        d.landed=true;
        sound(ctx,site,fish?'fish':'plank');
        if(fish) {
          d.beat(null);
          carrion.push(site);
        }
      }
      const u=Math.max(0,-t/duration), v=1-u;
      const sink=smooth(d.lifetime-2,d.lifetime,t);
      const bounce=t<0?0:Math.abs(sin(12*t))*(fish ? .082 : .15)*(1-smooth(.02,.59,t));
      const y=site.y+(fish ? .107 : .043)*scale;
      body.position.set(lerp(site.x,d.origin.x,u*u),
        lerp(y,d.origin.y,1-v*v)+bounce-sink*.46,lerp(site.z,d.origin.z,u*u));
      body.quaternion.copy(rotation);
      if(t<0) {
        body.rotateX(t*d.spin);
        body.rotateZ(t*d.spin*(fish ? .36 : .74));
        if(fish) d.beat(t);
      } else {
        body.rotateZ(bounce*.82);
        body.rotateX(bounce*2.7);
      }
      shade.visible=t>-.19;
      shade.material.opacity=smooth(-.19,0,t)*(1-sink)*(1-bounce*3);
    }
    spray(drops);
  }
  function state() {
    return {elapsed,showers,eye:cloud.visible?cloud.position.toArray():null,
      drops:drops.filter(d=>d.body.visible).map(d=>({
        kind:d.fish?'fish':'plank',landed:d.landed,position:d.body.position.toArray(),site:d.site,
        feeding:d.fish && ctx.targets.some(t=>t.hp && t.meal===d.site && t.state==='feed')
      }))};
  }
  function dispose() {
    reset();
    root.removeFromParent();
    const resources=new Set();
    root.traverse(o=>{if(o.geometry) resources.add(o.geometry);if(o.material) resources.add(o.material);});
    for(const resource of resources) resource.dispose();
  }
  return {update,reset,state,dispose,clear,approach,source:()=>cloud.visible?cloud.position.clone():null};
}
