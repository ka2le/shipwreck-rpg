// A bed is a course of neighbouring rock shelves with a common dip. The
// soil remains a continuous height field underneath the overhanging stone.
import * as THREE from 'three';
import { Rand, clamp, lerp, smooth } from '../../../valley-01/util.js';
import { LAKE, PADS, PLACES, VIEWS, BASINS, TARNS } from './geography.js';
import { BRIDGE, CAVE, FALLS, HOLLOW, SLIDE } from './gorge.js';
import { MELT, meltCourse } from './relief.js';
import { CLOSE, horizonOf, outcrop, surface } from './outcrop.js';

const {abs,atan2,cos,floor,hypot,max,min,PI,sin}=Math;
const CELL=12;
const key=(i,j)=>i+512*j;

// Keep the full outline away from the maintained trails, encounter clearings,
// the ends of the crossing and the foundations of the larger landmarks.
function reservations(clearings) {
  const zones=[...PADS.map(([x,z,r])=>({x,z,r:r+2})),...BASINS.map(([x,z,w,d])=>({x,z,r:max(w,d)+1})),
    ...TARNS.map(({x,z,rx})=>({x,z,r:rx+2})),...VIEWS.map(({x,z})=>({x,z,r:4})),
    {...PLACES.hull,r:29},{...PLACES.bones,r:26},{...BRIDGE,r:16},{...CAVE,r:11},{...HOLLOW,r:6}];
  for (let x=SLIDE.foot;x<=SLIDE.head+2;x+=2.5) zones.push({x,z:FALLS.z,r:2.6});
  for (const {x,z,r,start,kind} of clearings) {
    zones.push({x,z,r:kind==='snowkeel' ? max(23,r) : r+2});
    if (start) {
      const n=Math.ceil(hypot(start.x-x,start.z-z)/3);
      for (let i=1;i<=n;i++) zones.push({x:lerp(x,start.x,i/n),z:lerp(z,start.z,i/n),r:3});
    }
  }
  return (x,z,r)=>{
    for (const p of zones) if (abs(x-p.x)<r+p.r && (x-p.x)**2+(z-p.z)**2<(r+p.r)**2) return true;
    return false;
  };
}

function index({sample},list) {
  const cells=new Map();
  for (const b of list) {
    const {x,z}=b, r=b.r+.75;
    for (let i=floor((x-r)/CELL);i<=floor((x+r)/CELL);i++)
      for (let j=floor((z-r)/CELL);j<=floor((z+r)/CELL);j++) {
        const k=key(i,j);
        if (!cells.has(k)) cells.set(k,[]);
        cells.get(k).push(b);
      }
  }
  function height(x,z,top=sample) {
    const here=cells.get(key(floor(x/CELL),floor(z/CELL)));
    if (!here) return -Infinity;
    let high=-Infinity;
    for (const b of here) {
      const dx=x-b.x,dz=z-b.z;
      const u=(dx*b.c-dz*b.s)/b.rx, v=(dz*b.c+dx*b.s)/b.rz;
      if (abs(u)>1.12 || abs(v)>.91) continue;
      high=max(high,b.y+dx*b.dipX+dz*b.dipZ+b.ry*top(u,v));
    }
    return high;
  }
  const nearby=(x,z)=>cells.has(key(floor(x/CELL),floor(z/CELL)));
  return {height,nearby,each:fn=>list.forEach(fn),count:list.length};
}

export function* layBeds(land,clearings) {
  const shape=surface(land.noise), {n2}=land.noise, reserved=reservations(clearings);
  const list=[], centres=[];
  function shelf(x,z,rx,rz,yaw,dipX,dipZ,lift,apron=false) {
    if (z>-96 || z<-1460 || abs(x)>622) return;
    const c=cos(yaw), s=sin(yaw), p=land.probe(x,z);
    const {y:soil,snow,wet:bank,level,pool}=p;
    const r=1.16*max(rx,rz);
    if (soil>155 || soil<LAKE-2 || bank<-.7 || pool<1.6 || p.trail<p.half+2.2 || reserved(x,z,r)) return;
    const y=max(LAKE+.09,soil+lift);
    let depth=y-soil, buried=0, toeX=x, toeZ=z;
    for (const pt of shape.footprint) {
      const dx=pt.x*rx*c+pt.z*rz*s, dz=pt.z*rz*c-pt.x*rx*s;
      const X=x+dx, Z=z+dz, b=land.probe(X,Z);
      if (b.trail<b.half+2 || b.wet<-2.2) return;
      if (Z>MELT.source && Z<MELT.impact && abs(X-MELT.x)<12) {
        const run=meltCourse(Z,n2);
        if (abs(X-run.x)<run.width+1) return;
      }
      const gap=y+dx*dipX+dz*dipZ-b.y;
      if (gap<0) buried++;
      if (gap>depth) { depth=gap; toeX=X; toeZ=Z; }
    }
    if (depth>1.31*rx || depth<.38 || buried>shape.footprint.length*.74) return;
    const ry=max(.44*rx,depth*.97+.16);
    // Yaw around a surveyed pivot. The dip tilts the full bedding plane,
    // leaving the plan view unchanged for the inverse lookup above.
    const matrix=new THREE.Matrix4().set(
      c*rx,0,s*rz,x,
      (c*dipX-s*dipZ)*rx,ry,(c*dipZ+s*dipX)*rz,y,
      -s*rx,0,c*rz,z,
      0,0,0,1);
    const wet=max(smooth(4,-.6,soil-max(level,LAKE)),smooth(5,-1,bank));
    const green=clamp(land.paint(x,z).forest+.21*n2(x*.12,z*.12)-.54*snow,.04,1);
    list.push({x,y,z,rx,ry,rz,yaw,dipX,dipZ,snow,green,wet,matrix,c,s,r});
    // On the steep side the last of the lower bed projects beyond the
    // taller wall. Its top follows the wall's dip but has its own breaks.
    if (!apron && depth>3.75 && n2(x*.49,z*.47)>.05) {
      const shoulder=.52+.19*n2(x*.35,z*.28);
      shelf(toeX,toeZ,rx*shoulder,rz*.62,yaw+PI+.43*sin(x+z),dipX,dipZ,min(rx*.21,depth*.31),true);
    }
  }

  function course(x,z,seed,shore=false) {
    const R=Rand(seed), p=land.probe(x,z);
    if (p.y>148 || p.y<LAKE-2 || p.wet<-.6 || p.pool<1.9 || p.trail<5) return;
    const gx=(land.height(x+4,z)-land.height(x-4,z))/8, gz=(land.height(x,z+4)-land.height(x,z-4))/8;
    const grade=hypot(gx,gz), bluff=smooth(2,23,abs(land.paint(x,z).lift));
    const rock=max(bluff,smooth(.14,.79,grade));
    const size=R.range(5.2,8.8)*(1+.63*rock)*(shore ? .93 : 1);
    if (centres.some(p=>abs(p.x-x)<size+p.r && hypot(p.x-x,p.z-z)<size+p.r)) return;
    const angle=grade<.058 ? R()*PI : atan2(gx,gz);
    const nx=sin(angle), nz=cos(angle), dip=R.range(.013,.072)+min(.24,grade*.24);
    const dipX=nx*dip+R.range(-.049,.049), dipZ=nz*dip+R.range(-.049,.049);
    const start=list.length;
    // Let a much broader, steeper copy disappear into the slope below
    // the benches. Its exposed middle carries their toes and bridges the
    // gullies between them. The upper course has split along the dip.
    const slope=smooth(.4,1.24,grade);
    if (slope>.05) {
      const pitch=min(.79,grade*.52);
      const width=size*(1.63+.42*n2(x*.12,z*.12));
      shelf(x+nx*.23*size,z+nz*.23*size,width,size*1.76,angle+.19*sin(z),
        dipX+nx*pitch,dipZ+nz*pitch,size*(.21+.22*slope),true);
    }
    const layers=2+floor(rock*2.7+R()*.95);
    const base=R.range(-.02,.16)*size;
    for (let k=0;k<layers;k++) {
      const count=1+floor(R.range(.3,2.4)+rock);
      const rise=(k-(layers-1)*.52)*size*R.range(.45,.81);
      const shift=R.gauss()*.39*size;
      for (let i=0;i<count;i++) {
        const width=size*R.range(.64,1.21)*(1+.31*slope), thickness=width*R.range(.61,1.12);
        const u=(i-(count-1)*.5)*size*R.range(.79,1.25)+shift;
        const v=rise+R.gauss()*.18*size;
        const lift=base+.12*size*(k-(layers-1)*.5)*(1-rock)+R.range(-.049,.081)*width;
        const yaw=angle+R.range(-.61,.61)+(R()>.48 ? PI : 0)+(R()>.86 ? PI*.5 : 0);
        const lean=.034+.11*slope;
        shelf(x+nx*v+nz*u,z+nz*v-nx*u,width,thickness,yaw,dipX+R.gauss()*lean,dipZ+R.gauss()*lean,lift);
      }
    }
    if (list.length>start) centres.push({x,z,r:size*1.35});
  }

  // Run along the contours on either side of the trails. Gaps are as
  // important as the shelves. A crossing never depends on a random stone.
  for (let j=0;j<land.trails.length;j++) {
    const R=Rand(1523+j*917), {pts}=land.trails[j];
    for (let i=3;i<pts.length;i+=floor(R.range(10,24))) {
      const p=pts[i], a=pts[i-1], length=hypot(p.x-a.x,p.z-a.z);
      if (p.z>-97 || length<.1) continue;
      const u=(p.z-a.z)/length, v=(a.x-p.x)/length;
      const d=R.range(10,23), high=land.height(p.x+u*d,p.z+v*d)>land.height(p.x-u*d,p.z-v*d);
      const side=high===(R()<.68) ? 1 : -1;
      course(p.x+u*d*side,p.z+v*d*side,j*9917+i*431);
    }
    yield;
  }
  // Shorelines have their own smaller, partly drowned shelves.
  for (const stream of land.streams) {
    const R=Rand(457);
    for (let i=5;i<stream.pts.length;i+=floor(R.range(9,24))) {
      const p=stream.pts[i], a=stream.pts[i-1];
      const d=R.sign()*(p.w+R.range(3,8))/hypot(p.x-a.x,p.z-a.z);
      course(p.x+d*(p.z-a.z),p.z+d*(a.x-p.x),i*1741,true);
    }
    yield;
  }
  for (let j=0;j<39;j++) {
    for (let i=0;i<34;i++) {
      const seed=i*13297+j*4411, R=Rand(seed);
      const x=-612+(i+R())*36,z=-88-(j+R())*35;
      const lift=abs(land.paint(x,z).lift), y=land.height(x,z);
      const lake=abs(y-LAKE)<1.7 && land.lakeQ(x,z)<1.4;
      const ridge=abs(land.base(x-7,z)-land.base(x+7,z))+abs(land.base(x,z-7)-land.base(x,z+7));
      if (lake || lift>1.7 || R()<.06+.29*smooth(5,14,ridge)) course(x,z,seed+551,lake);
    }
    if (j%3===0) yield;
  }
  return index(shape,list);
}

// Keep the full-detail shelf underfoot regardless of camera angle, then
// select coarser copies by angular size. All three lists share one material.
export function drawBeds(env) {
  const {parent,land,Q}=env, {beds}=land, rock=outcrop(env);
  const phone=Q.name==='phone', high=Q.name==='high';
  const {end:horizon,span}=horizonOf(Q);
  const batches=['near','mid','far'].map((level,i)=>{
    const m=new THREE.InstancedMesh(rock[level],i===2 ? rock.distant : rock.material,max(1,beds.count));
    m.name='bedded-rock-'+level;
    m.frustumCulled=m.matrixAutoUpdate=false;
    m.receiveShadow=true; m.castShadow=i===0;
    m.setColorAt(0,new THREE.Color());
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count=0; parent.add(m); return m;
  });
  const climate=new THREE.Color(), view=new THREE.Frustum(), matrix=new THREE.Matrix4(), bounds=new THREE.Sphere();
  const look=new THREE.Vector3(), ahead=new THREE.Vector3();
  let lastX=Infinity,lastZ=Infinity;
  return {
    update(eye,camera) {
      camera.getWorldDirection(ahead);
      if (hypot(eye.x-lastX,eye.z-lastZ)<1.9 && look.dot(ahead)>.998) return;
      lastX=eye.x; lastZ=eye.z; look.copy(ahead);
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for (const m of batches) m.count=0;
      beds.each(b=>{
        const x=b.x-eye.x,z=b.z-eye.z, d2=x*x+z*z;
        if (d2>horizon*horizon) return;
        const d=Math.sqrt(d2+(b.y-eye.y)**2);
        if (d>37) {
          bounds.center.set(b.x,b.y-.53*b.ry,b.z);
          bounds.radius=b.r*1.41+.07*d+3;
          if (!view.intersectsSphere(bounds)) return;
        }
        const size=b.r;
        if (d>min(horizon,size*span+CLOSE)) return;
        const tier=d<max(18,size*(phone ? 1.45 : high ? 2.85 : 2.07)) ? 0 :
          d<max(46,size*(phone ? 4.2 : high ? 8.5 : 6.1)) ? 1 : 2;
        const m=batches[tier];
        m.setMatrixAt(m.count,b.matrix);
        m.setColorAt(m.count++,climate.setRGB(b.snow,b.green,b.wet));
      });
      for (const m of batches) {
        m.visible=m.count>0;
        if (!m.visible) continue;
        for (const a of [m.instanceMatrix,m.instanceColor]) {
          a.clearUpdateRanges(); a.addUpdateRange(0,m.count*a.itemSize); a.needsUpdate=true;
        }
      }
    },
    dispose() {
      for (const m of batches) {m.geometry.dispose();m.dispose();}
      rock.material.dispose(); rock.distant.dispose();
    },
  };
}
