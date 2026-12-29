import * as THREE from 'three';
import { Geo, Rand, TAU, place, sweep } from '../valley-01/util.js';
import { kin, melt } from '../valley-sword-01/environment/leaf.js';
import { plantView, STEP } from '../valley-sword-01/environment/vegetation.js';
import { LAKE, PLACES } from '../valley-sword-01/environment/valley/geography.js';
import { levels } from './flight.js';
import { fullLength, routes } from './routes.js';
import { butterflies, sunbeams } from './air.js';

const { abs, sin, cos }=Math;
const { at, heading }=routes.forest, turns=levels.find(l=>l.id==='forest').longTurns;

// Thaw just the winter pocket on this flight. Ground tiles are recycled as
// the camera travels, so check the snow channel once per new tile version.
export function spring(scene, shared) {
  const {x,z}=PLACES.hollow, tiles=scene.getObjectByName('valley-ground');
  const ice=scene.getObjectByName('sun-blades'), pond=scene.getObjectByName('frozen-tarn');
  ice.visible=pond.visible=false;
  const seasons=shared.uWoods.value, rect=shared.uWoodsR.value;
  const {width,height,data}=seasons.image, snow=[];
  const inside=(a,b)=>(a-x)**2+(b-z)**2<52**2;
  for(let i=0;i<width*height;i++) {
    if(inside(rect.x+(i%width+.5)/(rect.z*width),rect.y+(Math.floor(i/width)+.5)/(rect.w*height))){
      snow.push([i*4,data[i*4]]);
      data[i*4]=0; // the crowns and drifting pollen read the same map
    }
  }
  seasons.needsUpdate=true;
  const seen=new Map();
  function update(){
    for(const tile of tiles.children) {
      if(!tile.visible) continue;
      const {aLand,position}=tile.geometry.attributes;
      if(seen.get(tile)?.version===aLand.version) continue;
      const tx=tile.matrix.elements[12], tz=tile.matrix.elements[14], cover=[];
      for(let i=0;i<aLand.count;i++) {
        if(aLand.getX(i) && inside(tx+position.getX(i),tz+position.getZ(i))) {
          cover.push([i,aLand.getX(i)]);
          aLand.setX(i,0);
        }
      }
      if(cover.length) aLand.needsUpdate=true;
      seen.set(tile,{version:aLand.version,cover});
    }
  }
  function dispose() {
    for(const [tile,{version,cover}] of seen){
      const {aLand}=tile.geometry.attributes;
      if(aLand.version!==version || !cover.length) continue;
      for(const [i,s] of cover) aLand.setX(i,s);
      aLand.needsUpdate=true;
    }
    for(const [i,s] of snow) data[i]=s;
    seasons.needsUpdate=true;
    ice.visible=pond.visible=true;
  }
  return {update,dispose};
}

// The second row stands behind the grove's fully modelled trees. A lighter
// fluted bole carries the same crown there and lets the wood go on in depth.
function sapwood() {
  const g=new Geo({aBark:4});
  const spine=[[-.12,-.7],[0,.3],[.08,1.3],[.25,4],[.18,7],[.7,10],[.8,14]];
  sweep(g,spine.map(([x,y])=>new THREE.Vector3(x,y,.23*sin(y))),
    (t,a)=>.46*(1-.83*t)*(1+.13*sin(4*a+t*3)+.8*Math.exp(-12*t)),8,
    (t,u,l)=>[u*2,l/2.5],(t,a)=>[[.32,.68+.23*t,.44-.31*t+.15*sin(a),.44]]);
  return g.build();
}

function beside(s,d) {
  const a=heading(s), back=Math.min(0,s)+Math.max(0,s-fullLength), p=at(s);
  p.x+=d*cos(a)-back*sin(a);
  p.z-=d*sin(a)+back*cos(a);
  return p;
}

export function createUnderstory({scene, terrain, mats, seed, touch, thaw, clearings=[]}) {
  const group=new THREE.Group(), batches=[], R=Rand(seed+47);
  group.name='mat-understory';
  scene.add(group);
  // Borrow the grove's painted geometry and living materials. Only the
  // distance at which a family thins out changes with the scale of flight.
  function batch(name,reach,{cast=false,base,geometry,...look}={}) {
    const source=scene.getObjectByName(name);
    if(touch && !cast) reach*=.84;
    const material=base===mats.bark || base===mats.rock ? melt(base,[reach*.78,reach,reach*.08]) :
      kin(base||source.material,{fade:[reach*.58,reach,reach*.12],...look});
    const matrices=[];
    geometry ||= source.geometry;
    if(!geometry.boundingSphere) geometry.computeBoundingSphere();
    const {radius,center}=geometry.boundingSphere;
    batches.push({name,reach,cast,geometry,material,matrices,radius:radius+center.length()});
    return matrix=>matrices.push(matrix);
  }
  const lightWood=sapwood();
  const trunk=batch('forest-trunks',78,{base:mats.bark});
  const rear=batch('light-trunk',78,{base:mats.bark,geometry:lightWood});
  const crown=batch('valley-crowns',72,{cast:true,base:mats.canopy});
  const bough=batch('canopy',56,{cast:true}), vines=batch('hanging',45);
  const plants={
    shrub:batch('shrub',46,{cast:true}), beech:batch('beech',48), spruce:batch('spruce',48),
    bracken:batch('bracken',39), fern:batch('fern-far',40), butterbur:batch('butterbur',36),
    grass:batch('grass',34), sorrel:batch('sorrel',30), sedge:batch('sedge',36),
    anemone:batch('anemone',32), violet:batch('violet',29), moonbell:batch('moonbell',34),
    litter:batch('raked-leaves',26), moss:batch('hummock',39,{base:mats.bark}),
    pink:batch('anemone',32,{tintA:[1.8,.22,.46],tintB:[1.4,.51,.73],amb:1.75}),
    gold:batch('kingcup',32),
  };
  const path=Array.from({length:202},(_,i)=>at(i));
  for(let s=380;s<=fullLength;s+=2) path.push(at(s));
  const close=(x,z,r)=>path.some(p=>(p.x-x)**2+(p.z-z)**2<r*r);
  const reserved=(s,d)=>clearings.some(([along,side,r])=>(s-along)**2+(d-side)**2<(r+1)**2);
  const falls=(s,d)=>s>57 && s<94 && d>0;
  const elder=(s,d)=>s>118 && s<142 && abs(d)<10;
  const banks=turns.filter(g=>g.kind==='tree' && g.x);

  function plant(name,s,d,size,lean=.3) {
    const {x,z}=beside(s,d), y=terrain.height(x,z);
    if(y<LAKE+.06 || terrain.pond(x,z)<.94) return;
    const n=terrain.normal(x,z);
    if(n.y<.64) return;
    const height=R.range(.86,1.14), a=R()*TAU;
    if(name==='moss' && clearings.some(([along,side,r])=>(s-along)**2+(d-side)**2<r*r)) return;
    // Keep the side of each bank clear for the camera.
    const bank=banks.some(g=>g.x*d>0 && abs(g.s-s)<11 && abs(d)<5.9);
    if(bank && ['beech','spruce','shrub'].includes(name)) return;
    if(bank && ['fern','bracken','moonbell'].includes(name)) size*=.6;
    plants[name](place(x,y-.025*size,z,a,size,n,lean,size*height));
  }

  function tree(s,d,near) {
    const {x,z}=beside(s,d), y=terrain.height(x,z);
    if(y<LAKE+.65 || falls(s,d) || elder(s,d) || reserved(s,d) || close(x,z,6)) return;
    const girth=near ? R.range(1.16,1.65) : R.range(.78,1.26);
    const tall=near ? R.range(1.23,1.6) : R.range(.8,1.52);
    const matrix=place(x,y-.18,z,R()*TAU,girth,null,0,tall);
    (near?trunk:rear)(matrix);
    crown(matrix);
    if(!near) return;
    // Low sprays and curtains of trailing leaves around the forks,
    // stopping short of the mat and the camera even on the inside bend.
    for(let i=0;i<10;i++){
      const a=i*2.4, r=R.range(.8,2.4);
      const X=x+r*sin(a), Y=y+R.range(4.4,7.8), Z=z+r*cos(a);
      if(close(X,Z,5.4)) continue;
      bough(place(X,Y,Z,a,R.range(1.5,2.3)));
      for(let j=0;j<2;j++) vines(place(X+.42*R.gauss(),Y-.52,Z+.42*R.gauss(),a+j,1.35,null,0,R.range(1.1,3.1)));
    }
  }

  for(const sign of [-1,1]){
    for(let s=R.range(.5,4);s<190;s+=R.range(6.7,10.6)) tree(s,sign*R.range(6.4,8.7),true);
    for(let s=-4;s<190;s+=R.range(3.2,5.6)) tree(s,sign*R.range(11,21),false);
    for(let s=-4;s<191;s+=R.range(.7,1.3)){
      const d=sign*R.range(4.9,10.8);
      if(falls(s,d)||elder(s,d)||reserved(s,d)) continue;
      const {x,z}=beside(s,d);
      if(!close(x,z,4.8)){
        plant(R.pick(['beech','spruce','shrub']),s,d,R.range(1.12,1.8),.08);
      }
    }
    // Overlapping banks. Shadier stands have fern and sorrel, the spray
    // garden at the waterfall has broad butterbur leaves and sedges.
    for(let s=-4;s<195;s+=R.range(.75,1.25)){
      const d=sign*R.range(2.1,5.5), wet=falls(s,d);
      if(!reserved(s,d) && !elder(s,d) && abs(d)>3.4 && !wet) {
        plant('shrub',s,d+sign*1.1,R.range(.9,1.56),.12);
      }
      if(!reserved(s,d) && !(s>118 && s<142 && abs(d)<4)){
        plant(wet?'butterbur':R.pick(['fern','fern','bracken']),s,d,R.range(1.05,1.64));
      }
      plant('moss',s,d,R.range(1.35,2.8),1);
      for(let i=0;i<3;i++) {
        const edge=sign*R.range(1.4,4.5);
        plant(wet?'sedge':R.pick(['grass','grass','sorrel']),s+R.gauss(),edge,R.range(.9,1.9),.7);
      }
      plant('litter',s,sign*R.range(.35,2),R.range(.85,1.9),1);
    }
    // White drifts, violet clumps and tall luminous bells at the clearings.
    for(let s=R.range(0,3);s<191;s+=R.range(3.3,6.6)){
      const name=R.pick(['anemone','pink','violet']), d=sign*R.range(1.7,3.2);
      for(let j=0;j<8;j++) plant(name,s+R.gauss()*1.7,d+R.gauss()*.62,R.range(1.8,2.9),.7);
      if(!reserved(s,d) && R()<.5) plant('moonbell',s,d,R.range(1.25,1.8));
    }
  }
  for(const [s,d] of [[1,-2.1],[2,2.5],[5,3],[11,-2.4],[24,3],[63,2.3],[73,-3],[88,3],[116,1.9],[143,-2.7],[158,2.9],[180,-3]]) {
    for(let i=0;i<6;i++) plant('gold',s+R.gauss(),d+.45*R.gauss(),R.range(1.6,2.55),.45);
  }
  for(const gate of turns.filter(g=>g.kind==='tree')) {
    const trunks=gate.x ? [-.35*Math.sign(gate.x),5.9*Math.sign(gate.x)] : [-5,5];
    for(const d of trunks) for(let j=0;j<8;j++) {
      const a=j*TAU/8, s=gate.s+sin(a), side=d+cos(a);
      plant(j%2?'moss':'fern',s,side,j%2?2.45:1.26);
    }
  }
  // The silvery moonbells that mark the Elder's approach in the valley.
  for(const [s,d] of [[119,2.4],[124,-2.1],[130,1.8],[137,-2.2],[141,2.3]]) {
    for(let i=0;i<3;i++) plant('moonbell',s+i*.38,d+R.gauss()*.28,R.range(1.15,1.68));
  }

  // The river mouth. Rocky islets with low green crowns give way to a
  // wooded bank. By the last bend the river is narrow enough for a canopy.
  const stone=batch('stone',104,{base:mats.rock,cast:true});
  for(const [s,d,size] of [[418,12,4],[433,-14,5],[447,16,6],[460,-9,3],[472,10,4],[480,-18,6],
    [500,12,4],[508,-11,5],[519,15,7],[535,-12,6],[542,11,5],[560,-15,6],[588,11,4]]) {
    const p=beside(s,d);
    for(let i=0;i<10;i++) {
      const a=i*TAU/9, r=i?size*.73:0, k=i?R.range(.29,.55):1;
      stone(place(p.x+sin(a)*r,LAKE-.21,p.z+cos(a)*r,a,size*k,null,0,size*k*.75));
    }
    const y=LAKE+.45*size;
    const wood=place(p.x,y,p.z,R()*TAU,.74,null,0,.53+size*.095);
    rear(wood); crown(wood);
    for(let i=0;i<8;i++) {
      const a=i*2.4, r=size*.4;
      plants.shrub(place(p.x+sin(a)*r,y-.1,p.z+cos(a)*r,a,R.range(1.1,2.1)));
    }
  }
  for(const sign of [-1,1]) {
    for(let s=553;s<810;s+=R.range(4.5,7.8)) tree(s,sign*R.range(7.5,11),true);
    for(let s=568;s<827;s+=R.range(3.2,5.6)) tree(s,sign*R.range(13,25),false);
    for(let s=550;s<810;s+=R.range(1.1,2)) {
      const d=sign*R.range(5.5,10);
      if(reserved(s,d)) continue;
      plant(R.pick(['bracken','spruce','shrub','sedge']),s,d,R.range(1.3,2.3),.15);
      const flower=R.pick(['pink','gold','violet','moonbell']);
      for(let j=0;j<4;j++) plant(flower,s+R.gauss(),d+R.gauss(),R.range(1.7,2.9));
    }
  }

  // The first thing the friends fly over is a flower bed, in the light between the crowns.
  for(const [name,s,d] of [['pink',-2.5,-2.4],['anemone',-1,2.5],['gold',.6,-2.9],['violet',1.4,2.9],['anemone',2.6,-1.9],['pink',3.2,2],['gold',4.6,-2.4],
    ['pink',5.6,-1.6],['anemone',6,1.7],['gold',6.6,2.6],['violet',7.4,-2.3],['pink',9,2.2],['gold',10,-2],['anemone',11.5,2.1],['pink',13,-2.2]]) {
    for(let i=0;i<13;i++) plant(name,s+.75*R.gauss(),d+.42*R.gauss(),R.range(2.3,3.5),.6);
  }
  const over=(s,d,h=0)=>{ const p=beside(s,d); p.y=Math.max(p.y,terrain.height(p.x,p.z)+.5)+h; return p; };
  const wings=butterflies(group,[[4,-1.9,.6],[7,2.1,.9],[11,-2.5,1.2],[18,2.1,.9],[31,2.6,1],[44,-2.6,.8],[59,2.4,1],[98,2.5,.8],[121,-2.6,1],[158,2.5,.9],[176,-2.6,1],
    [469,2.6,1],[492,-3,1],[521,3,.6],[563,-2.2,1.2],[613,-2,.6],[616,2.4,1.1],[635,2.6,.7],[673,-2,.85],[698,2.2,.7],[718,3,1],[749,-2.1,.85],[761,3,.9]]
    .map(p=>over(...p)),{colors:['#ffc21f','#fff3cf','#6fc3ff','#ff8a2b'],size:.8});
  const beams=sunbeams(group,[[7,3],[13,-3.4],[23,3.6],[34,-4],[47,2.6],[59,-3.2],[98,-3],[112,3.4],[148,-3.2],[161,3.2],[174,-3.4],
    [554,-3],[581,-3.8],[620,3.1],[632,-2.8],[657,3.6],[690,3.5],[712,-4],[724,-3.1],[752,3.2],[765,-3.5]]
    .map(([s,d])=>({p:over(s,d,-.5),yaw:heading(s)})),{strength:.16});

  const view=plantBatches(group,batches);
  return {
    update(s,time,dt,camera){
      if(s<100) thaw.update();
      view(camera);
      wings(time);
      beams(time);
    },
    dispose(){
      scene.remove(group);
      thaw.dispose();
      for(const b of batches){ b.mesh.dispose(); b.material.dispose(); }
      lightWood.dispose();
    }
  };
}

export function plantBatches(group,batches) {
  // Pack each species into one moving buffer. The shader has already faded
  // the last leaves before a plant leaves the buffer. Keep the shadow
  // casters on both sides of the viewer, including behind the camera.
  for(const b of batches) {
    const m=b.mesh=new THREE.InstancedMesh(b.geometry,b.material,b.matrices.length);
    m.name='flight-'+b.name;
    m.castShadow=b.cast;
    m.receiveShadow=true;
    m.matrixAutoUpdate=false;
    m.frustumCulled=false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
  }
  const view=plantView();
  return camera=>{
    if(!view.update(camera.position,camera)) return;
    const {x,z}=camera.position;
    for(const b of batches){
      const mesh=b.mesh;
      mesh.count=0;
      for(const m of b.matrices){
        const dx=m.elements[12]-x, dz=m.elements[14]-z;
        if(dx*dx+dz*dz>(b.reach+STEP)**2) continue;
        // A bole extends high above its anchor, even when the forest
        // floor is out of frame. Keep the whole tree in the test.
        if(!b.cast && !view.includes(m.elements[12],m.elements[13],m.elements[14],b.radius*m.getMaxScaleOnAxis()+.5)) continue;
        mesh.setMatrixAt(mesh.count++,m);
      }
      mesh.visible=mesh.count>0;
      if(mesh.count){
        const buffer=mesh.instanceMatrix;
        buffer.clearUpdateRanges();
        buffer.addUpdateRange(0,mesh.count*16);
        buffer.needsUpdate=true;
      }
    }
  };
}
