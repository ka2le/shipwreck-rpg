import * as T from 'three';
import { Geo, Rand, TAU, place, smooth, sweep } from '../valley-01/util.js';
import { kin } from '../valley-sword-01/environment/leaf.js';
import { fitSun, shadowTravel } from '../valley-sword-01/environment/grove.js';
import { routes } from './routes.js';
import { nests } from './wildlife.js';
import { plantBatches } from './understory.js';
import { butterflies, sunbeams } from './air.js';

const {courseX,height,at,heading}=routes.weave;
const V=T.Vector3;

// White peeling bark, horizontal lenticels and dark scars at old forks.
function silverBark() {
  const R=Rand(213), page=document.createElement('canvas');
  page.width=page.height=512;
  const c=page.getContext('2d');
  c.fillStyle='#ddc8ad';
  c.fillRect(0,0,512,512);
  for(let i=0;i<6800;i++){
    const x=R()*512,y=R()*512;
    c.fillStyle=R.pick(['#fffff638','#58283a16','#8b503626','#fffeca20']);
    c.fillRect(x,y,R.range(6,140),R.range(.6,5));
  }
  for(let i=0;i<210;i++){
    const x=R()*512,y=R()*512;
    const r=R()<.08?R.range(7,22):R.range(1,3);
    for(let j=0;j<20;j++){
      c.fillStyle=R.pick(['#302028ab','#382d2dda','#27121c92','#754530a2']);
      c.fillRect(x+R.gauss()*r,y+R.gauss()*r*.56,R.range(3,14)+r,R.range(.7,3));
    }
  }
  const map=new T.CanvasTexture(page);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshLambertMaterial({map});
}

function limb(geo,line,r,end,sides=9,steps=10) {
  const points=new T.CatmullRomCurve3(line.map(([x,y,z=0])=>new V(x,y,z))).getPoints(steps);
  sweep(geo,points,(t,a)=>(r+(end-r)*t)*(1+.054*Math.sin(a*5+t*4)+.32*Math.exp(-t*18)),
    sides,(t,u,l)=>[u,l/Math.max(1.3,6*r)],()=>[]);
}

function birch(R) {
  const geo=new Geo(), lean=R.range(-1,1);
  limb(geo,[[0,-.8],[0,.6],[lean,4],[lean+.2,7],[0,11]],.48,.06);
  for(let i=0;i<8;i++){
    const a=2.4*i,r=R.range(1.3,2.7),x=r*Math.sin(a),z=r*Math.cos(a);
    const y=4.4+i*.59;
    limb(geo,[[lean,y],[lean+x*.55,y+.7,z*.54],[x,y+2,z]],.15,.032,5,6);
    if(i<5) limb(geo,[[0,.55],[x*.36,.1,z*.36],[x*.73,-.22,z*.73]],.2,.043,5,6);
  }
  return geo.build();
}

// Cream gills, a curled rim and confetti on the red caps. Use the same
// fruiting bodies for tiny fairy rings and the giant colonies at the bends.
function mushroom() {
  const R=Rand(474), page=document.createElement('canvas');
  page.width=512;
  page.height=256;
  const c=page.getContext('2d');
  c.fillStyle='#efcf8e';
  c.fillRect(0,0,512,256);
  for(let i=0;i<110;i++){
    c.fillStyle=i%2?'#9b795a':'#ffe6ad';
    c.fillRect(512*i/110,84,3,68);
  }
  const cap=c.createLinearGradient(0,0,0,97);
  cap.addColorStop(0,'#ff9341');
  cap.addColorStop(.55,'#cc1622');
  cap.addColorStop(1,'#69162d');
  c.fillStyle=cap;
  c.fillRect(0,0,512,96);
  c.fillStyle='#fff5bd';
  for(let i=0;i<33;i++){
    c.beginPath();
    c.ellipse(R.range(0,512),R.range(16,87),R.range(4,11),R.range(2,7),0,0,TAU);
    c.fill();
  }
  const map=new T.CanvasTexture(page);
  map.colorSpace=T.SRGBColorSpace;
  const profile=[[.26,-.1],[.31,.1],[.22,.47],[.16,.83],[.39,.8],[.8,.73],[.87,.78],[.79,1.01],[.59,1.24],[.31,1.38],[0,1.43]];
  const geometry=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),19);
  const position=geometry.attributes.position;
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
    position.setXYZ(i,x+.16*y*y,y+.07*x+.041*Math.sin(z*6+x*3),z);
  }
  geometry.computeVertexNormals();
  return {geometry,material:new T.MeshStandardMaterial({map,roughness:.58,side:T.DoubleSide})};
}

function floorMesh(material){
  const geo=new T.PlaneGeometry(116,860,88,724).rotateX(-Math.PI/2).translate(0,0,-394);
  const p=geo.attributes.position, attrs=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i), edge=smooth(.3,4,Math.abs(x-courseX(-z)));
    p.setY(i,height(x,z));
    attrs.push(.84-.79*edge,.05,.22+.38*edge,.94);
  }
  geo.setAttribute('aGround',new T.Float32BufferAttribute(attrs,4));
  geo.computeVertexNormals();
  const floor=new T.Mesh(geo,material);
  floor.receiveShadow=true;
  return floor;
}

// The valley paints its leaves green, and a red tint on green is brown. Keep their light and shade only, and
// lift the darkest strokes, so that an autumn colour comes out clean.
function autumn(material) {
  const compile=material.onBeforeCompile, key=material.customProgramCacheKey(), from='diffuseColor.rgb *= mix(uTintA, uTintB, vFx.x)';
  material.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    if(!shader.fragmentShader.includes(from)) console.warn('[grove] leaf tint not found');
    shader.fragmentShader=shader.fragmentShader.replace(from,'diffuseColor.rgb = mix(uTintA, uTintB, vFx.x)*(.17+1.8*min(dot(diffuseColor.rgb,vec3(.3,.6,.1)),.3))');
  };
  material.customProgramCacheKey=()=>key+'-autumn';
  return material;
}

export async function monsterGrove({scene:valley,shared,mats,renderer,breathe}) {
  const scene=new T.Scene(), R=Rand(1516);
  scene.background=new T.Color('#ffdfa2');
  scene.fog=new T.FogExp2('#ffd893',.0145);
  const sun=new T.DirectionalLight('#ffdfaa',5.6);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.normalBias=.044;
  sun.shadow.bias=-.0007;
  fitSun(sun);
  const travel=shadowTravel(sun,renderer,shared);
  scene.add(sun,sun.target,new T.HemisphereLight('#fff4e8','#d8a58c',2.7),floorMesh(mats.ground));

  await breathe();
  let room=true; // whether what grows next may stand there
  const batches=[];
  function batch(name,reach,source,{cast=false,dry=false,...look}={}){
    const {geometry,material}=source||valley.getObjectByName(name);
    if(!geometry.boundingSphere) geometry.computeBoundingSphere();
    const {radius,center}=geometry.boundingSphere, matrices=[];
    batches.push({name,reach,cast,geometry,matrices,radius:radius+center.length(),
      material:source?material:(dry?autumn:m=>m)(kin(material,{fade:[reach*(cast?.8:.67),reach,3],...look}))});
    return (x,z,r,y=height(x,z),sy=r,angle=R()*TAU)=>{ if(room) matrices.push(place(x,y,z,angle,r,null,0,sy)); };
  }
  const bark=silverBark();
  const trunks=Array.from({length:3},()=>batch('birch',60,{geometry:birch(R),material:bark},{cast:true}));
  const amber=batch('canopy',66,null,{cast:true,dry:true,tintA:[1,.30,.012],tintB:[1,.50,.02],amb:1.75});
  const scarlet=batch('canopy',66,null,{cast:true,dry:true,tintA:[1,.035,.02],tintB:[1,.16,.025],amb:1.6});
  const bush=batch('shrub',42,null,{dry:true,tintA:[.80,.17,.015],tintB:[.95,.40,.02],amb:1.5});
  const fern=batch('fern-far',35,null,{tintA:[.84,1.41,1.63],tintB:[1.38,1.57,1.13]});
  const blades=batch('grass',30);
  const leaves=batch('raked-leaves',29,null,{tintA:[3.8,.96,.28],tintB:[2.2,1.36,.41]});
  const cups=batch('kingcup',30);
  const cap=batch('fly-agaric',55,mushroom(),{cast:true});
  await breathe();
  const clear=spots=>{
    const list=spots.map(([s,side])=>{
      const a=heading(s);
      return at(s).addScaledVector(new V(Math.cos(a),0,-Math.sin(a)),side);
    });
    return (x,z)=>list.every(p=>(x-p.x)**2+(z-p.z)**2>5);
  };
  // The first clearings decide how the random numbers run on. So every tree keeps its old place, whoever moves in later.
  const known=clear([[12,-4.35],[55,4.7],[88,-5],[130,4.6],[171,-4.6],[215,4.6],[268,-4.7],[310,5],[374,-4.85],
    [15,3.8],[60,-3.6],[95,3.9],[139,-4],[186,4.2],[231,-3.9],[274,3.9],[314,-4],[378,3.85]]), free=clear(nests);
  const grow=(x,z,plant)=>{ if(known(x,z)) { room=free(x,z); plant(); room=true; } };
  // Keep the first trees fixed. Beyond the birches, leave open flower
  // meadows at two bends and a scarlet grove between them.
  for(const [from,to] of [[18,-399],[-399,-809]]) for(const sign of [-1,1]) {
    for(let row=0;row<5;row++) for(let z=from;z>to;z-=R.range(3.2,6.6)){
      if(row<2 && ((z<-433 && z>-474) || (z<-591 && z>-646))) continue;
      const x=courseX(-z)+sign*(R.range(7,10)+row*4.6);
      grow(x,z,()=>{
        const size=R.range(.77,1.57),y=height(x,z);
        R.pick(trunks)(x,z,size,y,size*(row?.84:.96)); // the farther rows have fewer leaves, and no bare tops above them
        const tuft=R()<(z<-400 ? .5+.48*Math.sin(z*.038) : .53)?amber:scarlet;
        for(let j=0;j<(row===0?9:3);j++){
          const a=j*2.4;
          tuft(x+Math.cos(a)*1.58*size,z+Math.sin(a)*1.58*size,R.range(2.2,3.8)*size,y+size*(6+j*.61));
        }
      });
    }
    for(let z=from-11;z>to+18;z-=R.range(.57,1.13)){
      const x=courseX(-z),bank=x+sign*R.range(5.2,9);
      grow(bank,z,()=>bush(bank,z,R.range(1.2,2.6)));
      const shoulder=x+sign*R.range(2.7,5.1);
      grow(shoulder,z,()=>fern(shoulder,z,R.range(.85,1.65)));
      blades(x+sign*R.range(1.45,3.7),z,R.range(.85,1.38));
      leaves(x+sign*R.range(.2,2.8),z,R.range(1.3,2.8));
      if(R()<.25) for(let j=0;j<5;j++) cups(x+sign*R.range(1.5,2.4),z+R.gauss(),R.range(1.15,2.33));
      if(R()<.17) grow(shoulder,z,()=>{
        for(let j=0;j<5;j++) cap(shoulder+R.gauss()*.38,z+R.gauss()*.6,R.range(.12,.6));
      });
    }
  }
  await breathe();
  // Giant colonies mark the launch, the two open glades and the finish.
  for(const [s,side] of [[6,6],[24,-7],[77,7],[114,-7],[147,7],[169,7],[220,-7],[237,7],[262,7],[299,-7],[339,7],[381,7],
    [414,-7],[454,7],[498,7],[529,-7],[547,7],[587,-7],[629,7],[662,-7],[696,7],[730,-7],[751,7]]){
    const p=at(s),a=heading(s);
    const x=p.x+Math.cos(a)*side,z=p.z-Math.sin(a)*side;
    cap(x,z,R.range(2.1,3.7));
    cap(x-2*Math.sign(side),z+2,1.43);
    cap(x+1.6,z-2.5,1.1);
  }

  const light=[], wings=[];
  for(const s of [475,487,503,662,678,693,754]) {
    const a=heading(s), p=at(s);
    for(const side of [-1,1]) {
      const bank=p.clone().addScaledVector(new V(Math.cos(a),0,-Math.sin(a)),side*3.6);
      light.push({p:bank,yaw:a,width:3.4});
      for(let j=0;j<4;j++) wings.push(bank.clone().add(new V(R.gauss(),R.range(-.4,.9),R.gauss()*3)));
      for(let j=0;j<55;j++) {
        const x=bank.x+side*R.range(1,8), z=bank.z+R.gauss()*4;
        if(Math.abs(x-courseX(-z))>4) grow(x,z,()=>cups(x,z,R.range(2,3.8)));
      }
    }
  }
  const flutter=butterflies(scene,wings,{size:.9,colors:['#66d0fa','#fffde0','#ee86ff']});
  const sunlight=sunbeams(scene,light,{strength:.19,color:'#ffeecb'});

  function obstacle(group,{dir,x,s}) {
    const geo=new Geo(),sign=Math.sign(x)||1;
    const tree=(x,y)=>limb(geo,[[x,-4],[x,.15],[x+y,4.2],[x+y*2,9.7]],.86,.31);
    if(s===492 || s===580 || s===657) {
      // Weave through the thick stems, just below the giant caps.
      for(const d of [-1,6.8]) {
        const p=new V(sign*d,0,0).applyQuaternion(group.quaternion).add(group.position);
        cap(p.x,p.z,d<0?3.2:3.9,height(p.x,p.z),7.2,-sign*Math.PI/2);
      }
      return;
    }
    if(x){
      tree(-sign*.33,-sign*.55);
      tree(sign*5.8,sign*.67);
      limb(geo,[[-.66*sign,2.14],[2*sign,4.1],[4*sign,4.3],[6.38*sign,3.5]],.57,.34);
      limb(geo,[[0,-1.45],[-1.3*sign,.28],[-3.4*sign,.52],[-5.3*sign,-2.5]],.69,.32);
    }else{
      const y=dir==='Down'?1.53:.28;
      tree(-5.3,-1);
      tree(5.3,1);
      limb(geo,[[-5.54,y-1],[-3,y+.32],[0,y],[3,y+.24],[5.62,y-.3]],.62,.45);
    }
    const trunk=new T.Mesh(geo.build(),bark);
    trunk.castShadow=trunk.receiveShadow=true;
    group.add(trunk);
    if(x){
      for(const [d,h] of [[-.94*sign,3.7],[-2.8*sign,.74],[5.5*sign,4.3],[-1.42*sign,8.7]]) {
        const p=new V(d,h,0).applyQuaternion(group.quaternion).add(group.position);
        for(let j=0;j<4;j++) amber(p.x+R.gauss()*.39,p.z+R.gauss()*.36,R.range(.8,1.42),p.y+R.gauss()*.31);
      }
    }
    for(const d of x?[-sign*1.75,sign*6.6]:[-6.3,6.3]) {
      const p=new V(d,0,0).applyQuaternion(group.quaternion).add(group.position);
      for(let j=0;j<6;j++) scarlet(p.x+R.gauss(),p.z+R.gauss(),R.range(2.3,3.3),p.y+R.range(5.8,10));
      cap(p.x,p.z,.95);
    }
  }
  let view;
  return {
    scene,obstacle,
    update(s,time,dt,camera){
      shared.uFogP.value.set(.006,.018,0,.6);
      shared.uFogCool.value.setRGB(1,.67,.33);
      shared.uTime.value=time;
      flutter(time);
      sunlight(time);
      travel.update(camera.position,dt);
      view??=plantBatches(scene,batches);
      view(camera);
    }
  };
}
