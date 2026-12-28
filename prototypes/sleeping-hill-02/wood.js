import * as T from 'three';
import { Geo, Rand, TAU, place, smooth } from '../valley-01/util.js';
import { blade } from '../valley-01/foliage.js';
import { growFlora } from '../valley-sword-01/environment/flora.js';
import { mineral, stoneShape } from '../valley-sword-01/environment/valley/mineral.js';
import { swap } from '../valley-sword-01/environment/valley/ground.js';
import { BROAD,FIR,createCards } from '../valley-sword-01/environment/valley/cards.js';
import frames from '../valley-sword-01/environment/trees/models/frames.json' with {type:'json'};
import { path, pools } from './land.js';

// The valley stone shader projects its grain, cracks, damp and moss in
// metres. Keep the three projections in the stone's frame. Only the haze
// needs the true altitude at this point in the breath.
export function anchoredMineral(rock) {
  const mat=mineral(rock), compile=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=>rock.customProgramCacheKey()+'-rising-stone';
  mat.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    const varying='varying float vOriginY;\n';
    shader.vertexShader=varying+shader.vertexShader;
    shader.fragmentShader=varying+shader.fragmentShader;
    swap(shader,'vertexShader','vWP = gw.xyz;',`
      vOriginY=org.y;
      vWP=vec3(gw.x,(mat3(instanceMatrix)*transformed).y,gw.z);`);
    swap(shader,'fragmentShader','groveAir(gl_FragColor.rgb, vWP)',
      'groveAir(gl_FragColor.rgb, vWP+vec3(0.,vOriginY,0.))');
  };
  return mat;
}

// A few sprigs stand together. Bury the heel of each blade, bend it in a
// long arc and vary both the width and colour of the ripening tips.
function grass(r,n) {
  const g=new Geo({aFx:4,aCol:3});
  for(let i=0;i<n;i++) {
    const a=TAU*r(), c=Math.cos(a), s=Math.sin(a), d=r()*.14, h=r.range(.19,.46), w=r.range(.008,.017);
    const k=g.count, tip=r()<.2?[.48,.36,.086]:[r.range(.13,.21),r.range(.20,.33),.047], tone=r();
    for(const [t,b] of [[0,-1],[0,1],[.6,-.61],[.6,.61],[1,0]]) {
      const o=d+h*t*t*(.28+tone*.37);
      g.v(c*o-s*b*w,h*t-.04,s*o+c*b*w,-c*.45,1,-s*.45,0,0,
        [t*t,tone,.38+.62*t,0],tip.map(v=>v*(.14+.86*t)));
    }
    g.tri(k,k+1,k+2); g.tri(k+2,k+1,k+3); g.tri(k+2,k+3,k+4);
  }
  return g.build();
}

// Four portraits of each model let the whole valley stay visible even
// when the player looks back from the other side.
export async function treeline() {
  const loader=new T.TextureLoader();
  const [colour,relief]=await Promise.all([
    loader.loadAsync(new URL('../valley-sword-01/environment/trees/models/crowns-light.webp',import.meta.url).href),
    loader.loadAsync(new URL('../valley-sword-01/environment/trees/models/shading-light.webp',import.meta.url).href)
  ]);
  colour.flipY=relief.flipY=false;
  colour.colorSpace=T.SRGBColorSpace;
  return {frames:Object.values(frames),colour,relief};
}

export function woodland(env,trees,plates) {
  const {root,terrain,noise,mats,Q}=env;
  const {height,swell,normal,shore}=terrain;
  const r=Rand(3843), animate=[], obstacles=[], stand=[];
  const grove={
    birch:[[-3.4,29,.92],[5.3,25,.89],[4,17,.74],[-5.8,11,.83],
      [7.6,4,.86],[-11.3,-1,.86],[11.3,-9,.82],[-8,-17,.94],[4,-19,.61],
      [19,28,.76],[-23,13,.83],[-29,-2,.75],[27,-14,.93],[-19,-27,.82]],
    alder:[[-6.3,38,1.26],[6,33,1.14],[-7.6,22,.95],[11,14,.91],
      [-14,-8,.85],[10,-17,.82],[22,-3,1.04],[24,32,.76],[-16,22,.75]],
    fir:[[10,38,.78],[12,26,.88],[-11,30,1.15],[-13,14,.99],[-14,6,1.06],[15,1,1.23],
      [-15,-16,1.18],[17,-12,1.31],[-5,-25,.89],[8,-24,1.17],[14,-22,.9],
      [-25,31,.94],[23,19,.93],[-27,-16,1.02],[20,-29,1.24]]
  };
  // Leave the shoulders of the side ridges open to look back from.
  for(let i=0;i<42;i++) {
    const a=(i+r())/42*TAU, reach=r.range(42,57);
    const x=Math.sin(a)*reach,z=Math.cos(a)*reach;
    if(z<-26 && Math.abs(x)<11) continue;
    const species=r.pick(['fir','fir','fir','birch','alder']);
    grove[species].push([x,z,r.range(.64,1.38)]);
  }
  for(const [family,list] of Object.entries(grove)) {
    const model=new T.Group();
    for(const part of ['Bark','Leaves']) {
      const {geometry,material}=trees[family].getObjectByName(part), foliage=part==='Leaves';
      const mat=new T.MeshLambertMaterial({
        map:material.map,vertexColors:true,alphaTest:foliage?.32:0,
        side:foliage?T.DoubleSide:T.FrontSide, normalMap:foliage?null:material.normalMap
      });
      if(foliage) {
        const birch=family==='birch';
        mat.color.setRGB(birch?2.45:1.04,birch?1.18:1.07,birch?.42:.91);
      } else {
        // The GLBs grew on flat ground. Turn the lowest roots back into
        // the earth before they clear the downhill edge on a bank.
        const p=geometry.attributes.position;
        for(let i=0;i<p.count;i++) {
          const reach=Math.max(0,Math.hypot(p.getX(i),p.getZ(i))-.39);
          p.setY(i,p.getY(i)-reach*1.65*smooth(.77,.15,p.getY(i)));
        }
        geometry.computeBoundingSphere();
      }
      const mesh=new T.Mesh(geometry,mat);
      mesh.renderOrder=foliage?-1:-2;
      mesh.receiveShadow=true;
      model.add(mesh);
    }
    for(const [x,z,k] of list) {
      const slope=normal(x,z), lift=swell(x,z), tree=model.clone();
      const sink=.19+.78*smooth(.98,.51,slope.y);
      const y=height(x,z)-sink*k;
      tree.name=family;
      tree.position.set(x,y,z);
      tree.rotation.set(0,r()*TAU,0,'ZXY');
      tree.scale.setScalar(k);
      for(const mesh of tree.children) mesh.castShadow=Math.hypot(x,z-8)<21;
      root.add(tree);
      terrain.shade(x,z,1.95*k);
      obstacles.push({x,z,radius:.24+(family==='alder'?.45:.31)*k});
      const leanX=.35*(swell(x,z-.5)-swell(x,z+.5));
      const leanZ=.31*(swell(x+.5,z)-swell(x-.5,z))-.015*lift;
      stand.push({x,y,z,tree,k,family,leanX,leanZ,lift});
    }
  }
  const kinds=Object.keys(frames).map(f=>({traits:f==='fir'?FIR:BROAD,broad:f!=='fir'}));
  const range=Q.name==='high'?47:Q.name==='phone'?22:32;
  const show=[range-4,range];
  const shared={...env.shared,uSunC:{value:new T.Color(2.42,2.1,1.4)}};
  const cards=createCards({parent:root,kinds,Q,shared,plates,loaded:kinds.map(()=>1),
    show}).next().value;
  const map=f=>stand.map(f);
  const [pictures]=cards.sow({
    x:map(p=>p.x),y:map(p=>p.y),z:map(p=>p.z),a:map(p=>p.tree.rotation.y),
    kind:map(p=>Object.keys(frames).indexOf(p.family)),snow:map(()=>0),wood:map(()=>.5),
    leanX:map(()=>0),leanZ:map(()=>0),autumn:map(p=>p.family==='birch'?.25:0)
  },i=>i,(_,i)=>[stand[i].k,stand[i].k],show);
  // One fixed-order block. The portrait matrix keeps the two offsets of
  // its crown in the second column, and the root position in the fourth.
  const rows=pictures.instanceMatrix.array, rest=rows.slice();
  for(let i=0;i<stand.length;i++) rows[i*16+9]=Math.max(.92,rows[i*16+9]);
  animate.push((t,eye)=>{
    for(let i=0;i<stand.length;i++) {
      const {tree,x,y,z,lift,leanX,leanZ}=stand[i], a=i*16;
      tree.visible=Math.hypot(eye.x-x,eye.z-z)<range*rows[a+9];
      if(!lift) continue;
      tree.position.y=y+lift*t;
      tree.rotation.x=leanX*t;
      tree.rotation.z=leanZ*t;
      rows[a+4]=-leanZ*t*rows[a+5];
      rows[a+6]=leanX*t*rows[a+5];
      rows[a+13]=rest[a+13]+lift*t;
    }
    pictures.instanceMatrix.needsUpdate=true;
  });

  // Group by ground cell so a hillside behind the viewer costs little.
  // Only moving cells upload transforms and only their y translations change.
  const beds=new Map();
  function add(kind,x,z,m) {
    if(!beds.has(kind)) beds.set(kind,new Map());
    const cells=beds.get(kind), key=Math.floor(x/12)+':'+Math.floor(z/12);
    if(!cells.has(key)) cells.set(key,[]);
    cells.get(key).push({m,lift:swell(x,z)});
  }
  const cover=growFlora(Q.name==='high'?env:{...env,Q:{...Q,name:'phone'}});
  const herb=(name,x,z,k)=>{
    const species=cover[name];
    const variant=r.pick(species.variants);
    variant.reach=species.reach;
    const n=normal(x,z), tilt=name==='anemone'?.84:.56;
    add(variant,x,z,place(x,height(x,z)-k*.042,z,TAU*r(),k,n,tilt));
  };
  const stone=anchoredMineral(mats.rock);
  const crags=[0,1,2].map(i=>({geometry:stoneShape(noise,53+i,12,22),material:stone,cast:true}));
  const outliers=[0,1].map(i=>({geometry:stoneShape(noise,53+i,7,12),material:stone}));
  const gravel={geometry:stoneShape(noise,631,5,7),material:stone};
  function block(x,z,rx,ry,rz,angle,burial=.28) {
    const n=normal(x,z), base=height(x,z)-ry*burial;
    add(rx<.32?gravel:r.pick(Math.abs(x)>11?outliers:crags),x,z,place(x,base,z,angle,rx,n,.42,ry,rz));
    if(rx>.17) terrain.shade(x,z,.8*(rx+rz));
    if(ry*(1-burial)>.94) obstacles.push({x,z,radius:.15+.54*(rx+rz)});
  }
  // An oblique seam shows through the turf, broken at the low end.
  for(const args of [
    [.19,-3.47,1.12,1.8,1.5,-.35],[-.32,-2,.98,1.63,1.11,-.15],
    [-.56,-.92,.76,1.15,1.25,-.2],[1.11,-3.08,.64,1.15,.85,.27],
    [-1.03,-3.95,.68,.94,.87,-.21],[.54,-4.75,.95,.93,.8,.41],
    [-4.25,4.7,1.1,1.09,1.1,.46],[4.3,8.5,1.1,1.23,1.13,.14],
    [5.4,8.2,.84,.83,.94,-.49],[-4.7,16,.91,1.44,.86,-.56],
    [3.3,23,1.11,1.33,1.53,.1],[-3.1,29.3,.96,.78,1.31,-.34],
  ]) block(...args);
  for(let i=0;i<93;i++) {
    const x=r.range(-49,49), z=r.range(-49,49);
    if(Math.abs(x)<11 || Math.hypot(x,z)>53) continue;
    const width=r.range(.66,2.1);
    for(let j=0;j<4;j++) {
      const s=width*r.range(.33,1.1);
      block(x+r.gauss()*width,z+r.gauss()*width,s,s*r.range(.76,1.48),s*r.range(.86,1.28),TAU*r());
    }
  }
  for(let i=0;i<1700;i++) {
    const x=r.range(-14,14), z=r.range(-14,39);
    const s=.032+.24*r()**3*smooth(.28,2.3,path(x,z));
    block(x,z,s,s*r.range(.39,.92),s*1.14,TAU*r());
  }

  const tuft={geometry:grass(Rand(158),Q.blades),material:mats.grass};
  for(let i=0;i<Q.tufts;i++) {
    const close=i<Q.tufts*.44;
    const x=close?r.range(-14,14):r.range(-50,50);
    const z=close?r.range(-18,39):r.range(-50,50);
    if(Math.hypot(x,z)>55 || path(x,z)<r.range(.46,1.34) || shore(x,z)<1.02) continue;
    const k=r.range(.58,1.68)*(.86+.73*noise.fbm(x*.16,z*.23));
    add(tuft,x,z,place(x,height(x,z)-.035,z,r()*TAU,k,normal(x,z),.75));
  }
  // Sunlit drifts of anemones, islands of bracken and small stands of
  // saplings break up the grass, with distinct species at the water's edge.
  for(let i=0;i<Q.beds;i++) {
    const central=i<Q.beds*.53;
    const u=central?r.range(-14,14):r.range(-47,47), v=central?r.range(-16,36):r.range(-47,47);
    const kind=r.pick(['anemone','anemone','shuttlecock','bracken','sedge','beech','butterbur']);
    const size={anemone:1.75,shuttlecock:.98,bracken:.83,sedge:1,beech:.77,butterbur:.88}[kind];
    const count=kind==='beech'?1:kind==='anemone'?9:4;
    for(let j=0;j<count;j++) {
      const x=u+r.gauss()*.88,z=v+r.gauss()*.71;
      if(shore(x,z)<1.05 || path(x,z)<r.range(.84,1.85) || (kind==='beech' && Math.abs(x)<10)) continue;
      herb(kind,x,z,r.range(.62,1.26)*size);
    }
  }
  for(const p of pools) {
    for(let i=0;i<390;i++) {
      const x=p.x+r.range(-5.4,5.4), z=p.z+r.range(-4.3,4.3);
      const d=shore(x,z);
      if(d<.89 || d>1.26) continue;
      if(r()<.48) {
        const k=r.range(.07,.43);
        block(x,z,k,k*r.range(.57,1.26),k*.86,TAU*r());
      } else if(noise.n2(x*.49,z*.39)>-.18) {
        herb(r.pick(['kingcup','sedge','sedge','butterbur']),x,z,r.range(.69,1.22));
      }
    }
  }

  // Long bands of rock break the steep flanks. Short, dense brakes mark
  // the exposed seams from the opposite bank, past individual grass blades.
  const fern=new Geo({aFx:4}), bank=Rand(823);
  for(let i=0;i<7;i++) blade(fern,i%2?'frondA':'frondB',{
    yaw:i*TAU/7,L:bank.range(.62,1.03),W:.34,p0:bank.range(1.05,1.53),
    curl:bank.range(1.21,2.4),rows:3,fold:-.09,rnd:bank(),twist:bank.range(-.45,.42)
  });
  const brake={geometry:fern.build(),material:mats.fern,reach:54};
  for(const sign of [-1,1]) {
    for(let i=0;i<32;i++) {
      const u=bank.range(13,23),v=bank.range(-16,29);
      for(let j=0;j<4;j++) {
        const x=sign*(u+bank.gauss()*1.7),z=v+bank.gauss()*3.05;
        const s=bank.range(.56,1.22);
        if(Math.abs(z-6)>2) block(x,z,1.04*s,1.5*s,s*1.57,bank.range(-.4,.4),.52);
      }
      for(let j=0;j<25;j++) {
        const x=sign*(u+bank.gauss()*2.2),z=v+bank.gauss()*3.8;
        if(shore(x,z)<1.02) continue;
        const size=bank.range(.83,1.65);
        add(brake,x,z,place(x,height(x,z)-.08,z,bank()*TAU,size,normal(x,z),.42));
      }
    }
  }
  for(const [{geometry,material,cast,reach},cells] of beds) for(const list of cells.values()) {
    const batch=new T.InstancedMesh(geometry,material,list.length);
    if(material===stone) batch.renderOrder=-2;
    batch.receiveShadow=true;
    batch.castShadow=!!cast;
    if(!cast) batch.layers.set(1);
    const moving=[];
    list.forEach(({m,lift},i)=>{
      batch.setMatrixAt(i,m);
      if(lift) moving.push({i:i*16+13,y:m.elements[13],lift});
    });
    batch.computeBoundingSphere();
    const {center,radius}=batch.boundingSphere;
    const far=reach ?? (material===mats.grass ? Q.fadeGrass[1] : geometry===gravel.geometry?14:90);
    animate.push((t,eye)=>{batch.visible=Math.hypot(center.x-eye.x,center.z-eye.z)<far+radius;});
    if(moving.length) {
      batch.boundingSphere.radius+=4;
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      animate.push(t=>{
        const a=batch.instanceMatrix.array;
        for(const {i,y,lift} of moving) a[i]=y+lift*t;
        batch.instanceMatrix.needsUpdate=true;
      });
    }
    root.add(batch);
  }

  return {
    move(t,eye) { for(const update of animate) update(t,eye); },
    constrain(x,z) {
      for(const q of obstacles) {
        const dx=x-q.x, dz=z-q.z;
        if(Math.abs(dx)>=q.radius || Math.abs(dz)>=q.radius) continue;
        const d=Math.hypot(dx,dz);
        if(d>0 && d<q.radius) {
          x=q.x+dx/d*q.radius;
          z=q.z+dz/d*q.radius;
        }
      }
      const k=Math.min(1,51/Math.hypot(x,z));
      return {x:x*k,z:z*k};
    }
  };
}
