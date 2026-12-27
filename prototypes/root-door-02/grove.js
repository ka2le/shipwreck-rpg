import * as T from 'three';
import { Geo, Rand, TAU, chunked, place, smooth, sweep } from '../valley-01/util.js';
import { blade, leafBlade, twig } from '../valley-01/foliage.js';
import { districtTrees } from '../valley-sword-01/environment/valley/crowns.js';
import { track, radius } from './scale.js';

const {sin,cos,hypot,abs} = Math;
const V=T.Vector3;

export function terrainHeight(noise) {
  return (x,z)=>{
    const d=hypot(x,z);
    const hill=smooth(2.7,10,d), far=smooth(11,60,d);
    const bank=smooth(.15,.83,track(x,z));
    const dale=.045*noise.fbm(x*1.6,z*1.6,3)+.011*noise.n2(x*12,z*11);
    return smooth(.57,.74,d)*((.25+.75*bank)*dale+.022*bank)
      +hill*(.18+.63*noise.fbm(x*.26,z*.26))
      +far*14*noise.fbm(x*.044,z*.044);
  };
}

// The valley floor's litter and mud are still visible. Add a second grain
// at the scale of a beetle's foot, fading it out along the outer trail.
function soil(mat) {
  const patch=mat.onBeforeCompile;
  mat.onBeforeCompile=(shader,renderer)=>{
    patch(shader,renderer);
    shader.vertexShader=shader.vertexShader.replace('.045 * g;', '.006 * g;');
    shader.fragmentShader=shader.fragmentShader
      .replace('vec3 cE =',`
        float nearSoil=1.-smoothstep(2.,4.,length(gp));
        vec4 grit=texture2D(uEarth,gp*13.7);
        vec4 leafMold=texture2D(uMoss,gp*9.3);
        gEa.rgb=mix(gEa.rgb,grit.rgb,nearSoil*.81);
        gMs.rgb=mix(gMs.rgb,leafMold.rgb,nearSoil*.52);
        litW*=1.-nearSoil*.98;
        vec3 cE =`)
      .replace('float damp =',`
        cG *= mix(vec3(1.25,1.17,1.),vec3(1.59,1.39,1.08)*(.44+grit.r*1.14),nearSoil*(1.-mosW));
        float damp =`);
  };
}

function ground(scene,mats,height,noise,Q) {
  const g=new Geo({aGround:4});
  const n=Q.name==='high'?105:Q.name==='phone'?60:82;
  const axis=Array.from({length:2*n+1},(_,i)=>{
    const t=(i-n)/n;
    return t*(2.5+7*t*t+6*t**8+168*t**22);
  });
  const points=[];
  for(const z of axis) for(const x of axis) points.push(x,height(x,-z),-z);
  g.surface(axis.length,axis.length,points,false,()=>[0,0],(i,j)=>{
    const x=axis[j],z=-axis[i],d=radius(x,z);
    const edge=track(x,z)+noise.fbm(x*8,z*7,3)*.65;
    const path=smooth(1.29,.49,edge)*(.87+.13*smooth(6,2,d));
    const moss=smooth(.6,1.5,edge)*(.55+.35*noise.n2(x*1.45,z*1.45)+.28*smooth(6,1,d));
    const ao=.58+.32*path+.18*noise.n2(x*7,z*7);
    return [[path,.014,moss,ao]];
  });
  soil(mats.ground);
  const surface=new T.Mesh(g.build(),mats.ground);
  surface.receiveShadow=true;
  scene.add(surface);
}

function oakRoots(scene,mats,solids) {
  const g=new Geo({aBark:4});
  const root=(knots,r0,r1,tiles,detail=1)=>{
    const line=new T.CatmullRomCurve3(knots.map(p=>new V(...p))).getPoints(40);
    const thickness=t=>r1+(r0-r1)*(1-t)**1.39;
    sweep(g,line,(t,a)=>{
      const r=thickness(t);
      return r*(1+.083*sin(5*a+t*7)+.043*sin(14*a-t*8)+.052*sin(2*a+t*15));
    },detail===1?32:16,(t,u,l)=>[u*tiles,l*(r0<.19?3.5:1.55)],
    (t,a)=>[[.21,.68+.27*cos(a),.34+.16*cos(a)+.11*sin(t*16),.58]]);
    for(let i=1;i<line.length;i+=2) {
      const {x:cx,y,z:cz}=line[i], r=thickness(i/40);
      if(y+r<.092 || y-r>.158 || abs(cx)-r<.073 && cz>-.15) continue;
      solids.push({cx,cz,r:r*.98});
    }
  };

  // Curl the exposed ribs out of the trunk. Leave an uninterrupted pocket
  // behind the lintel for the chamber and a low skirt to frame the doorway.
  solids.push({cx:0,cz:-1.91,r:1.51});
  for(const side of [-1,1]) {
    const branch=(pts,...args)=>root(pts.map(([x,y,z])=>[x*side,y,z]),...args);
    branch([[.2,3.8,-1.62],[.5,1.86,-1.24],[.61,.91,-.76],[.64,.52,-.41],
      [1,.23,-.27],[1.37,.13,-.09],[1.81,.035,.16+side*.24],[2.43,-.11,.18]],.71,.053,5);
    branch([[.35,2.52,-1.32],[.56,1.45,-.81],[.4,.88,-.43],[.38,.56,-.27],
      [.435,.29,-.072],[.52,.118,.123],[.61,.042,.38],[.82,-.068,.43+side*.19]],.46,.022,4);
    branch([[.01,1.81,-.74],[.085,.84,-.35],[.09,.53,-.147],
      [.22,.345,-.076],[.268,.181,-.017],[.258,.094,.078],[.32,.031,.224],[.409,-.048,.42]],.239,.024,3);
    branch([[.172,.595,-.169],[.127,.37,-.034],[.16,.279,.009],[.199,.178,.002],
      [.181,.064,.03],[.15,.011,.078],[.159,-.014,.174]],.084,.008,2,2);
    branch([[.323,.49,-.103],[.305,.31,-.01],[.348,.14,.08],[.433,.103,.188],
      [.474,.017,.441],[.59,-.009,.584]],.132,.009,2,2);
    branch([[.268,.126,.055],[.231,.091,.119],[.26,.027,.194],[.19,-.009,.35]],.044,.004,1,2);
    // The buttresses on the far side trail off into the ferns.
    for(let i=0;i<3;i++) {
      const a=i*.97+.04;
      const base=[[.42,2],[.98,1.1],[1.27,.62],[1.53,.21],[2.12,.02],[2.63,-.18]];
      branch(base.map(([r,y],j)=>[cos(a+.13*sin(j))*r,y,-1.91-sin(a+.18*sin(j+i))*r]),.61,.06,5);
    }
  }
  // The roof is one continuous root spanning the doorway.
  root([[-.31,.2,-.18],[-.215,.39,-.137],[.046,.463,-.122],[.237,.386,-.15],[.34,.165,-.22]],.129,.098,2);
  const wood=g.build(),p=wood.attributes.position;
  for(let i=0;i<p.count;i++) {
    if(p.getZ(i)>-.021 || abs(p.getX(i))>.25 || p.getZ(i)<-.57 || p.getY(i)>.365) continue;
    if(p.getY(i)>.265) p.setY(i,Math.max(.352,p.getY(i)));
    else p.setX(i,Math.sign(p.getX(i))*.25);
  }
  wood.computeVertexNormals();
  const model=new T.Mesh(wood,mats.bark);
  model.castShadow=model.receiveShadow=true;
  scene.add(model);

  const runners=new Geo({aFx:4}), r=Rand(983);
  for(const s of [-1,1]) {
    for(let j=0;j<20;j++) {
      const a=r.range(.04,1.61),length=r.range(.032,.15);
      const top=new V(s*.221*cos(a),.153+.166*sin(a),.04+r.range(-.009,.021));
      let at=top;
      const line=[top];
      for(let k=1;k<=5;k++) {
        const to=top.clone().add(new V(s*(.012*sin(k*1.5+j)+k*.002),-k*length/5,.004*k));
        const dir=new V(s*((k%2?-.63:1)+.26),-.42,r.range(.37,.99));
        const w=r.range(.019,.047);
        leafBlade(runners,r.pick(['ivyA','ivyB']),at,dir,w,w,2,{droop:.28,roll:.18},t=>[[.14*t,j/20,.61+.39*t,0]]);
        line.push(to); at=to;
      }
      twig(runners,line,.0014,.0005,4,()=>[[0,0,.7,0]]);
    }
  }
  const ivy=new T.Mesh(runners.build(),mats.ivy);
  ivy.castShadow=ivy.receiveShadow=true;
  scene.add(ivy);
}

function trees(scene,mats,tex,Q,seed,height) {
  const r=Rand(seed+54);
  const [willow,oak]=districtTrees({Q:{name:Q.name==='high'?'low':'phone'},seed,tex});
  for(const tree of [willow,oak]) {
    const items=[];
    for(let i=0;i<17;i++) {
      const a=i/17*TAU+(tree===oak?0:.18),d=r.range(11.65,23);
      const x=cos(a)*d,z=sin(a)*d;
      items.push({x,z,m:place(x,height(x,z)-.13,z,r()*TAU,r.range(.49,1.28))});
    }
    for (const [part,material] of [[tree.wood,mats.bark],[tree.leaves,mats.canopy]]) {
      chunked(scene,part,material,items,13,{cast:true});
    }
  }
  const matrix=place(0,-.074,-1.91,-.71,1.86);
  for (const [part,material] of [[oak.wood,mats.bark],[oak.leaves,mats.canopy]]) {
    const geometry=part.clone().applyMatrix4(matrix);
    if(part===oak.wood) {
      // Draw in the original feet where the new ribs take over.
      const p=geometry.attributes.position;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),z=p.getZ(i)+1.91,y=p.getY(i);
        const t=Math.min(1,(1.39+.72*smooth(.37,2.7,y))/hypot(x,z));
        p.setX(i,x*t);p.setZ(i,z*t-1.91);
      }
      geometry.computeVertexNormals();
    }
    const model=new T.Mesh(geometry,material);
    model.castShadow=model.receiveShadow=true;
    scene.add(model);
  }
}

function ferns(scene,mats,height,Q) {
  const r=Rand(311),frond=new Geo({aFx:4}),items=[];
  for(let i=0;i<9;i++) {
    blade(frond,i%2?'frondA':'frondB',{yaw:i*2.4,L:r.range(.55,.94),W:.34,p0:r.range(1.09,1.58),
      curl:r.range(1.1,2.36),fold:-.09,rows:6,rnd:r(),twist:r.range(-.45,.45)});
  }
  for(let i=0;i<Q.ferns;i++) {
    const a=TAU*r(),d=r.range(2.68,15.85);
    const x=cos(a)*d,z=sin(a)*d;
    if(track(x,z)<1.17) continue;
    const s=r.range(.41,1.46)*(.66+.34*smooth(2.7,4.35,d));
    items.push({x,z,m:place(x,height(x,z)-s*.04,z,r()*TAU,s)});
  }
  chunked(scene,frond.build(),mats.fern,items,6,{cast:true});
}

export function woodland(scene,mats,tex,Q,seed,noise,height,solids) {
  ground(scene,mats,height,noise,Q);
  trees(scene,mats,tex,Q,seed,height);
  oakRoots(scene,mats,solids);
  ferns(scene,mats,height,Q);
}
