import * as T from 'three';
import { Rand, lerp, smooth, TAU } from '../valley-01/util.js';
import { whirlpool } from './sky-cloud.js';
import { flotsam } from './sky-flotsam.js';
import { downpour } from './sky-rain.js';
import { caveShelter } from './environment/valley/gorge.js';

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
    layer(0,2.4,241,74,1.17);
    layer(.32,1.9,1900,280,.26);
    layer(.65,1.4,135,49,.073,true);
    layer(1.42,2.7,410,67,1.32);
    layer(1.55,1.9,87,38,.079,true);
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
function touchdown(ctx,random,fish,clear,flight,index) {
  const {player:p,terrain,height,constrain,clearPath,targets,carrion}=ctx;
  const near=index%4===0;
  for(let i=0;i<18;i++) {
    const spread=near ? .08 : index%2 ? .64 : .34;
    const a=p.yaw+random.range(-1,1)*(spread+i*.045);
    const range=random.range(4.75,near?7.8:15.8);
    const ahead=flight*(1-smooth(2,12,i));
    const x=p.x-range*sin(a)+p.vx*ahead, z=p.z-range*cos(a)+p.vz*ahead;
    if((near && i<4 && terrain.pathDist(x,z)>1.15) || terrain.pond(x,z)<1.12 ||
        hypot(x+12,z+60)<4.4 || !clear(x,z) || targets.some(t=>t.hp && gap(t,x,z)<1.1) ||
        carrion.some(c=>gap(c,x,z)<1.4) || gap(constrain(x,z),x,z)>.035 ||
        (near && i<10 && !clearPath(p.x,p.z,x,z))) continue;
    const yaw=a+random.range(-.94,.94)+(fish?Math.PI:0);
    const scale=fish?random.range(.71,1.36):random.range(.58,1.6);
    const dx=.64*scale*cos(yaw), dz=-.64*scale*sin(yaw);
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
      Math.atan2(right-left,1.28*scale)-Math.asin(axis.y)));
    return {site:{x,y:Math.max(y,center),z},rotation,scale};
  }
}

// A burst of brine at each impact. The entire shower
// shares one line buffer, with short ballistic arcs above each contact.
function splash(root,count) {
  const random=Rand(944),velocities=[];
  for(let i=0;i<36;i++) {
    const a=random()*TAU,r=random.range(.45,3.8);
    velocities.push([r*cos(a),random.range(.78,3.12),r*sin(a)]);
  }
  const points=new T.Float32BufferAttribute(new Float32Array(count*36*2*3),3);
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
  const weather=downpour(ctx,root);
  const {cloud}=spiral;
  root.add(cloud);
  const count=ctx.quality==='phone'?25:36;
  const pool=flotsam(root,ctx.shared,count), spray=splash(root,count);
  let elapsed,random,start,showers,opening,course,whistle,thud;
  const drops=[];
  function clearForecast() { ctx.world?.avoidDebris?.([]); }
  function forecast(dt) {
    if(!ctx.world?.avoidDebris) return;
    const sites=drops.filter(d=>d.elapsed<dt)
      .sort((a,b)=>b.elapsed-a.elapsed).slice(0,8)
      .map(d=>({x:d.site.x,z:d.site.z,eta:Math.max(0,-d.elapsed),radius:d.radius}));
    ctx.world.avoidDebris(sites);
  }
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
    weather.update(0);
    clearForecast();
    ctx.world?.overcast?.(0,0,0);
    random=Rand(seed);
    start=whistle=thud=-Infinity;
    elapsed=showers=0;
    opening=true;
  }
  function clear(x,z) {
    return !caveShelter(x,z) && hypot(x-8.9,z+31.55)>4.4 &&
      !drops.some(d=>gap(d.site,x,z)<d.radius+.61);
  }
  function approach(intro=false) {
    if(elapsed-start<(showers===1 && course.intro ? 10.3 : 43)) return false;
    const {x,z,yaw}=player;
    course={x:x-7*sin(yaw)+player.vx*3.65,y:ctx.height(x,z)+20.5,
      z:z-7*cos(yaw)+player.vz*3.65,yaw,intro,next:0,meal:false};
    start=elapsed;
    showers++;
    sound(ctx,player,'gust');
    return true;
  }
  // Release successive loads through the same eye. Resolve the ground just
  // before each release, so a moving player can walk through the whole squall.
  function release(index,age) {
    const object=pool[index];
    const duration=random.range(1.88,2.51);
    const place=touchdown(ctx,random,object.fish,clear,duration,index);
    if(!place) return;
    const {scale,rotation,site}=place;
    const angle=random()*TAU,r=random.range(1.7,6.2);
    const origin=cloud.position.clone();
    origin.x+=r*cos(angle);
    origin.z+=r*sin(angle);
    origin.y=Math.max(site.y+14,origin.y+random.range(-1,1.3));
    object.shade.position.copy(site);
    object.shade.quaternion.copy(rotation);
    object.shade.scale.setScalar(scale);
    object.body.scale.setScalar(scale);
    object.body.visible=true;
    const meal=object.fish && !course.meal;
    if(meal) course.meal=true;
    const keep=meal || (!object.fish && index<5);
    const lifetime=keep ? random.range(16,24) : random.range(1.42,3.3);
    drops.push({...object,...place,origin,duration,elapsed:-duration,meal,
      landed:false,radius:scale*(object.fish ? .61 : .77),
      spin:random.sign()*random.range(2.5,6.6),
      lifetime:course.intro ? Math.min(lifetime,10.15-age-duration) : lifetime});
  }
  function update(dt) {
    if(dt<=0 || player.hp<=0) return;
    elapsed+=dt;
    if(opening && elapsed>=3.8) {
      opening=false;
      if(!ctx.targets.some(t=>t.hp && t.engaged)) approach(true);
    }
    const age=elapsed-start;
    if(age<11) {
      const {x,y,z,yaw}=course;
      const reach=41*(1-smooth(0,3.8,age));
      const east=(age-3)*2.2;
      cloud.position.set(x-sin(yaw)*reach+east*.83,y,z-cos(yaw)*reach+east*.55);
      spiral.update(age);
      weather.update(age);
      ctx.world?.overcast?.(cloud.position.x,cloud.position.z,weather.darkness.value);
      while(course.next<count && age>=1.89+3.83*course.next/count) {
        release(course.next++,age);
      }
    }
    for(let i=drops.length-1;i>=0;i--) {
      const d=drops[i];
      const {body,shade,site,rotation,scale,fish,duration}=d;
      const t=d.elapsed+=dt;
      if(t>=d.lifetime) { remove(d); continue; }
      if(t>=-.54 && t-dt<-.54 && elapsed-whistle>.34) {
        sound(ctx,site,'whistle');
        whistle=elapsed;
      }
      if(t>=0 && !d.landed) {
        d.landed=true;
        if(elapsed-thud>.11) {
          sound(ctx,site,fish?'fish':'plank');
          thud=elapsed;
        }
        if(fish) d.beat(null);
        if(d.meal) carrion.push(site);
      }
      const u=Math.max(0,-t/duration), v=1-u;
      const sink=smooth(d.lifetime-.91,d.lifetime,t);
      const bounce=t<0?0:Math.abs(sin(12*t))*(fish ? .082 : .15)*(1-smooth(.02,.59,t));
      const y=site.y+(fish ? .107 : .043)*scale;
      body.position.set(lerp(site.x,d.origin.x,u*u),
        lerp(y,d.origin.y,1-v*v*(1.39-.39*v))+bounce-sink*.46,lerp(site.z,d.origin.z,u*u));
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
    forecast(dt);
  }
  function state() {
    return {elapsed,showers,eye:cloud.visible?cloud.position.toArray():null,
      darkness:weather.darkness.value,rain:weather.rain.value,
      drops:drops.filter(d=>d.body.visible).map(d=>({
        kind:d.fish?'fish':'plank',landed:d.landed,position:d.body.position.toArray(),site:d.site,meal:d.meal,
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
  return {update,reset,state,dispose,clear,clearForecast,approach,source:()=>cloud.visible?cloud.position.clone():null};
}
