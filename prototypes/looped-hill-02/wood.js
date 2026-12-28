import * as T from 'three';
import { Geo, Rand, TAU, sweep, smooth, chunked } from '../valley-01/util.js';
import { cellUV } from '../valley-01/textures.js';
import { growFlora } from '../valley-sword-01/environment/flora.js';
import { kin } from '../valley-sword-01/environment/leaf.js';
import { ground, lip, top, path, start, end, width, angle, inverted } from '../looped-hill-01/profile.js';

const {sin,cos,abs}=Math;

function canopy({root,shared}) {
  const seen=new Set();
  for(const tree of root.children) {
    if(!tree.name || !tree.isInstancedMesh) continue;
    const [family,part]=tree.name.split(' ');
    if(part!=='Bark' && part!=='Leaves') continue;
    const mat=tree.material;
    if(seen.has(mat)) continue;
    seen.add(mat);
    if(part==='Bark') {
      mat.map.anisotropy=4;
      mat.normalScale.setScalar(1.37);
      mat.onBeforeCompile=shader=>{
        shader.vertexShader='varying float vFoot;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vFoot=smoothstep(.04,1.95,position.y);
        `);
        shader.fragmentShader='varying float vFoot;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          diffuseColor.rgb*=mix(vec3(.24,.23,.14),vec3(1.01,1.,.92),vFoot);
        `);
      };
      continue;
    }
    const birch=family==='birch';
    tree.geometry.setAttribute('aWind',tree.geometry.attributes.uv1);
    if(birch) mat.color.setRGB(3.41,1.15,.22);
    else if(family==='fir') mat.color.setRGB(.82,1.09,1.17);
    mat.onBeforeCompile=shader=>{
      shader.uniforms.uTime=shared.uTime;
      const vary='varying vec3 vTint;\n';
      shader.vertexShader=vary+'attribute vec2 aWind; uniform float uTime;\n'+shader.vertexShader
        .replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vec3 at=instanceMatrix[3].xyz;
          float phase=dot(at.xyz,vec3(.39,.17,.81))+6.28*aWind.y;
          float open=smoothstep(1.,11.,position.y+.54*length(position.xz));
          float dapple=.5+.5*sin(dot(position,vec3(.92,1.43,1.22))+phase*.18);
          vTint=mix(vec3(.46,.51,.51),vec3(1.43,1.24,.93),open*.71+.29*dapple);
          ${birch ? 'vTint*=mix(vec3(.92,.44,.2),vec3(1.44,1.52,1.05),aWind.y*.64+.36*dapple);' : ''}
          transformed.xz+=aWind.x*vec2(.055*sin(uTime*.87+phase)+.013*sin(3.1*uTime+phase*.91),.046*cos(.7*uTime+phase));
        `);
      shader.fragmentShader=vary+shader.fragmentShader
        .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=vTint;')
        .replace('#include <lights_fragment_begin>',`
          #include <lights_fragment_begin>
          float through=max(dot(directLight.direction,-normalize(vViewPosition)),0.);
          reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*(.056+.23*pow(through,3.));
        `);
    };
    mat.customProgramCacheKey=()=>'curl-leaves-'+family;
  }
}

// Fallen gold drifts toward the nearest face. Opposing birches shed
// their leaves in opposite directions, even in the same view.
function fallingLeaves({root,shared,tex}) {
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r=Rand(871), g=new Geo({flight:4});
  const m=new T.Matrix4(), frames=[];
  for(const tree of root.children) {
    if(tree.name!=='birch Leaves') continue;
    for(let i=0;i<tree.count;i++) {
      tree.getMatrixAt(i,m);
      frames.push(m.clone());
    }
  }
  for(let i=0;i<23;i++){
    const n=g.count, flight=[r.range(-4,4),r.range(-3,3),r(),r.range(.73,1.26)];
    for(const [u,v] of [[0,0],[1,0],[0,1],[1,1]]) {
      g.v((u-.5)*.15,0,(v-.5)*.21,0,1,0,...cellUV('fall'+i%4,u,v),flight);
    }
    g.tri(n,n+2,n+1);
    g.tri(n+1,n+2,n+3);
  }
  const mat=new T.MeshBasicMaterial({map:tex.plants,color:new T.Color(2.5,1.2,.31),alphaTest:.47,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uTime=shared.uTime;
    shader.vertexShader='uniform float uTime; attribute vec4 flight;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        float shift=dot(instanceMatrix[3].xyz,vec3(.18,.22,.07))+flight.z;
        float t=fract(shift+uTime*flight.w*.117);
        float a=t*24.+shift*8.;
        vec3 transformed=position*smoothstep(0.,.09,t)*(1.-smoothstep(.88,1.,t));
        transformed.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*transformed.yz;
        transformed.xy=mat2(cos(2.*a),sin(2.*a),-sin(2.*a),cos(2.*a))*transformed.xy;
        transformed+=vec3(flight.x+.81*sin(a*.63)+t,6.9*(1.-t)+.19*sin(a),flight.y+.81*cos(a*.57));
      `);
  };
  const gold=new T.InstancedMesh(g.build(),mat,frames.length);
  frames.forEach((frame,i)=>gold.setMatrixAt(i,frame));
  gold.frustumCulled=false;
  root.add(gold);
}

// Follow each tree's own gravity out from the collar, then split at
// the bank and let the exposed tips hang free over the lip.
function rootstock({root,mats},trunks,hang) {
  const r=Rand(236), wood=new Geo({aBark:4});
  function branch(points,radius,n) {
    const turn=r()*TAU;
    sweep(wood,points,(t,a)=>
      radius*(1.025-t**.72)*(1+.12*sin(3*a+turn+8*t)+.06*cos(5*a-turn-8*t)),
      n,(t,u,d)=>[u,d*1.3],(t,a)=>[[0,.61+.17*cos(a)+.21*sin(Math.PI*t),.26+.23*t,.53]]);
  }
  for(const tree of trunks) {
    const {x,s,radius}=tree;
    for(let i=0;i<6;i++) {
      const length=radius*r.range(2.35,5.46), a=i*TAU/6+r.range(-.47,.47);
      const reach=t=>ground(x+t*length*cos(a+.25*sin(8*t+i)),s+t*length*sin(a),
        .61*radius*(1-t)**9+.075*sin(9*t+i)*sin(Math.PI*t)-.096*t*t);
      branch(Array.from({length:11},(_,j)=>reach(j/10)),radius*r.range(.24,.41),6);
      const p=reach(.4),q=reach(.8);
      branch([p,p.clone().lerp(q,.28).addScalar(.035),q.clone().add(new T.Vector3(.26,.07,0)),reach(1)],.057,4);
    }
  }
  for(let i=0;i<32;i++) {
    const x=r.range(-width+.2,width-.2),s=r.range(inverted-.1,lip+2);
    if(abs(x-path(s))<2.8) continue;
    const start=ground(x,s,-.14), length=r.range(.63,3.6), turn=TAU*r();
    const tip=t=>start.clone().add(new T.Vector3(.21*sin(t*9+turn)*t,-length*t,.38*t+.23*t*cos(t*6+turn)));
    branch(Array.from({length:13},(_,j)=>tip(j/12)),r.range(.074,.21),6);
    for(let j=0;j<4;j++) {
      const p=tip(.2+j*.15),dx=r.sign()*r.range(.15,.43);
      branch([p,p.clone().add(new T.Vector3(.48*dx,-.16,.06)),p.clone().add(new T.Vector3(dx,-.31,.09)),
        p.clone().add(new T.Vector3(dx*1.17,-.53,.17)),p.clone().add(new T.Vector3(dx*1.05,-.74,.22))],r.range(.024,.068),4);
      if(r()<.7) hang(p,r.range(.53,1.32));
    }
  }
  // The cut edge reveals the roots of the trees on top. Their crowns
  // of moss remain tucked under the first layer of stone.
  for(const sign of [-1,1]) {
    for(let i=0;i<9;i++){
      const s=top+r.range(.3,29), a=r()*TAU;
      const depth=r.range(2.5,9), span=r.range(-4.2,3.8);
      const at=t=>{
        const x=sign*(width-.16+smooth(0,.27,t)*1.63-.43*t+.23*sin(a+t*16));
        const p=ground(x,s+span*t+.58*sin(a+t*10),.12-depth*t);
        return p;
      };
      branch(Array.from({length:23},(_,j)=>at(j/22)),r.range(.27,.54),8);
      for(let j=1;j<6;j++){
        const p=at(j/8),sgn=r.sign();
        branch(Array.from({length:7},(_,k)=>{
          const t=k/6;
          return p.clone().add(new T.Vector3(-sign*t*t,.11*sin(t*9)-2.5*t,sgn*(.25*sin(t*7)+t)));
        }),r.range(.093,.16),5);
        hang(p,r.range(.61,1.45));
      }
    }
  }
  const roots=new T.Mesh(wood.build(),mats.bark);
  roots.castShadow=roots.receiveShadow=true;
  root.add(roots);
}

export function coppice(env,trunks) {
  const {root,noise,Q}=env;
  canopy(env);
  fallingLeaves(env);
  const stock=growFlora({...env,Q:{...Q,name:'phone'}}), r=Rand(752);
  const fringe=stock.tassels.variants[0];
  fringe.material=kin(fringe.material,{tintA:[.18,.34,.19],tintB:[.64,.82,.39],amb:1.04});
  const beds=new Map(), close=[];
  function add(kind,p,tilt,size) {
    const {variants}=stock[kind], plant=variants[0];
    const q=new T.Quaternion().setFromEuler(new T.Euler(tilt,r()*TAU,0));
    const m=new T.Matrix4().compose(p,q,new T.Vector3(size,size,size));
    if(!beds.has(plant)) beds.set(plant,[]);
    beds.get(plant).push({x:p.x+9,z:p.z+9,m});
  }
  function grow(kind,x,s,k) {
    if(abs(x)<width && s>start && s<end) {
      const shed=kind==='raked-leaves';
      if(shed && s>lip-.45 && s<top+.45) return;
      add(kind,ground(x,s,shed?-.006:-.015),angle(s),k);
    }
  }
  function hang(p,k) {
    add('tassels',p,0,k);
  }
  rootstock(env,trunks,hang);
  // Bands of pale anemones and buttercups lead the eye around the turn.
  // Leave the path itself mostly bare except for the shed birch leaves.
  const dense=Q.name==='high'?1.3:Q.name==='phone'?.65:1;
  for(let i=0;i<213*dense;i++) {
    const s=r.range(start,end),side=r.sign(),x=path(s)+side*r.range(1.37,5.75);
    const kind=r.pick(['anemone','anemone','kingcup','bracken','bilberry','butterbur']);
    const k={anemone:2.24,kingcup:1.75,bracken:1.26,bilberry:1.7,butterbur:1.26}[kind];
    for(let j=0;j<(kind==='anemone'?9:4);j++) {
      const u=x+r.gauss()*.86,v=s+r.gauss()*.88;
      if(abs(u-path(v))>r.range(.94,1.71)) grow(kind,u,v,r.range(.7,1.19)*k);
    }
  }
  for(let i=0;i<2550*dense;i++){
    const s=r.range(start,end),d=r.range(.77,5.1),x=path(s)+r.sign()*d;
    const k=(.61+.56*noise.fbm(x*.57,s*.3))*smooth(.55,1.91,d);
    grow('sedge',x,s,r.range(.57,1.36)*k);
  }
  for(let i=0;i<690*dense;i++){
    const s=r.range(start,end),x=path(s)+r.sign()*r.range(.56,1.51);
    grow('raked-leaves',x,s,r.range(.67,1.75));
  }
  for(const s of [lip-1.6,top+1.6]) {
    for(let i=0;i<86;i++){
      const side=r.sign(),t=s+r.gauss()*1.34,d=r.range(.88,2.4);
      grow(i<50?'anemone':'raked-leaves',path(t)+side*d,t,r.range(1.1,2.35));
    }
  }
  for(let i=0;i<230;i++){
    const x=r.range(-width,width),s=r.range(lip-.4,top);
    if(abs(x-path(s))<1.33) continue;
    grow('bracken',x,s,r.range(.67,1.34));
    if(s<lip+2.42 && abs(x-path(s))>2.66) hang(ground(x,s,-.04),r.range(.6,1.8));
  }

  function finish() {
    for(const [plant,list] of beds) {
      const {geometry,material}=plant;
      if(plant===fringe) {
        const mesh=new T.InstancedMesh(geometry,material,list.length);
        list.forEach(({m},i)=>mesh.setMatrixAt(i,m));
        mesh.receiveShadow=true;
        root.add(mesh);
      } else {
        const from=root.children.length;
        chunked(root,geometry,material,list,18);
        close.push(...root.children.slice(from));
      }
    }
    beds.clear();
  }
  function update(eye) {
    for(const mesh of close) {
      const {center,radius}=mesh.boundingSphere;
      mesh.visible=center.distanceTo(eye)<radius+32;
    }
  }
  return {hang,finish,update};
}
