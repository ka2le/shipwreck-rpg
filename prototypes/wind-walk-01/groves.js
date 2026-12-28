import * as T from 'three';
import { Geo, Rand, TAU, place, smooth, chunked } from '../valley-01/util.js';
import { growFlora } from '../valley-sword-01/environment/flora.js';
import { timber, shoots } from '../valley-sword-01/environment/trees/light.js';
import { BROAD,FIR,createCards } from '../valley-sword-01/environment/valley/cards.js';
import frames from '../valley-sword-01/environment/trees/models/frames.json' with {type:'json'};
import { path, stacks } from './ravine.js';

const {abs,hypot}=Math;

export function groves(env,trees,plates,obstacles) {
  const {root,terrain,shared,Q}=env;
  const r=Rand(983), range=Q.treeRange, stand=[];
  const names=Object.keys(frames), kinds=names.map(f=>({traits:f==='fir'?FIR:BROAD,broad:f!=='fir'}));
  function sapling(family,x,z,k,autumn=0,y=terrain.height(x,z)-.2) {
    const n=terrain.normal(x,z),dx=abs(z)<10?0:-n.x,dz=abs(z)<10?0:-n.z;
    const a=TAU*r(),m=place(x,y,z,a,k);
    stand.push({x,y,z,m,a,family,k,dx,dz,autumn,tone:r()});
    obstacles.push({x,z,radius:.29+(family==='alder'?.45:.31)*k});
    terrain.shade(x,z,2.1*k);
  }

  // The wind shears past the tall crowns just above the stone needles.
  stacks.forEach(([x,z,y],i)=>sapling(i?'alder':'birch',x,z,i?1.32:1.04,i?.27:.88,y-.5));
  sapling('birch',-4.8,19.65,.9,.72);
  sapling('alder',6.5,20.72,.89,.16);
  sapling('birch',4,-19.05,.96,.93);
  sapling('birch',-6.82,-21.5,1.1,.55);
  sapling('alder',-8.8,-23.65,.97,.06);
  for(const sign of [-1,1]) for(let i=0;i<138;i++) {
    const x=r.range(-35,35),z=sign*r.range(20,46);
    if(terrain.room(x,z)<1.9 || path(x,z)<r.range(3,5) ||
       stand.some(p=>hypot(p.x-x,p.z-z)<4.4)) continue;
    const family=r.pick(['fir','fir','fir','alder','birch']);
    sapling(family,x,z,r.range(.62,1.46),family==='fir'?0:r()*.79);
  }
  const cards=createCards({parent:root,kinds,Q,shared,plates,loaded:kinds.map(()=>1),
    show:[range*.76,range]}).next().value;
  const all=f=>stand.map(f);
  cards.sow({
    x:all(t=>t.x),y:all(t=>t.y),z:all(t=>t.z),a:all(t=>t.a),
    kind:all(t=>names.indexOf(t.family)),snow:all(()=>0),wood:all(()=>.44),
    leanX:all(()=>0),leanZ:all(()=>0),autumn:all(t=>t.autumn)
  },i=>i,(_,i)=>[stand[i].k,stand[i].k]);

  const updates=[];
  for(const [family,tree] of Object.entries(trees)) {
    const list=stand.filter(t=>t.family===family);
    const wood=tree.getObjectByName('Bark'), leaves=tree.getObjectByName('Leaves');
    // Let long surface roots turn down into the rock at the edge of a stack.
    const p=wood.geometry.attributes.position;
    for(let i=0;i<p.count;i++) {
      const tip=smooth(.6,.11,p.getY(i))*smooth(.45,2.1,hypot(p.getX(i),p.getZ(i)));
      p.setXYZ(i,p.getX(i)*(1-.55*tip),p.getY(i)-1.4*tip,p.getZ(i)*(1-.55*tip));
    }
    const foot=new T.InstancedBufferAttribute(new Float32Array(3*list.length),3);
    wood.geometry.setAttribute('aFoot',foot);
    const bole=new T.InstancedMesh(wood.geometry,timber(wood,shared,range),list.length);
    const crown=new T.InstancedMesh(leaves.geometry,shoots(leaves,shared,range),list.length);
    crown.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*list.length),3);
    for(const mesh of [bole,crown]) {
      mesh.renderOrder=mesh===bole?-2:-1;
      mesh.frustumCulled=false;
      mesh.receiveShadow=mesh.castShadow=true;
      root.add(mesh);
    }
    updates.push((x,z)=>{
      let i=0;
      for(const tree of list) {
        const {m,dx,dz,k,autumn,tone}=tree;
        if(hypot(tree.x-x,tree.z-z)>range*Math.min(k,1.2)) continue;
        bole.setMatrixAt(i,m);
        crown.setMatrixAt(i,m);
        foot.setXYZ(i,dx,dz,0);
        crown.instanceColor.setXYZ(i++,0,autumn,tone);
      }
      bole.count=crown.count=i;
      foot.needsUpdate=crown.instanceColor.needsUpdate=true;
      bole.instanceMatrix.needsUpdate=crown.instanceMatrix.needsUpdate=true;
    });
  }
  return (x,z)=>{
    for(const move of updates) move(x,z);
    cards.update(x,z);
  };
}

export function beds(env) {
  const {root,terrain,noise,Q,flex}=env;
  const stock=growFlora({...env,Q:{...Q,name:'phone'}}), patches=new Map(), r=Rand(6475);
  if(Q.name!=='high') {
    // Keep the full sedges for high detail. The smaller blades share
    // the same flex, light and shade with one triangle per blade.
    const g=new Geo({aFx:4,aCol:3}), grass=Rand(13);
    for(let i=0;i<9;i++) {
      const a=i/9*TAU,x=Math.cos(a),z=Math.sin(a),k=g.count;
      const f=grass(),h=.72*grass()+.27;
      for(const s of [-1,1]) {
        g.v(.13*x+.017*z*s,-.03,.13*z-.017*x*s,-x,.76,-z,0,0,[0,f,.4,0],[.03,.046,.01]);
      }
      g.v(.48*x,h,.48*z,-x,1,-z,0,0,[1,f,1,0],[.15+.09*f,.24,.046]);
      g.tri(k,k+1,k+2);
    }
    stock.sedge.variants[0].geometry=g.build();
  }
  function plant(name,x,z,k,h=terrain.height(x,z),n=terrain.normal(x,z)) {
    const family=stock[name];
    const variant=r.pick(family.variants);
    if(!patches.has(variant)) patches.set(variant,{items:[],reach:family.reach});
    const m=place(x,h-k*.041,z,TAU*r(),k,n,.6);
    patches.get(variant).items.push({x,z,m});
    if(k>.85) flex.addCover(x,z,k*.52,.6);
  }
  for(let i=0;i<Q.tufts;i++) {
    const spread=i%2===0;
    const x=r.sign()*r.range(0,spread?29:9),z=r.sign()*r.range(18,spread?37:29);
    if(terrain.room(x,z)<0 || path(x,z)<r.range(.34,1.63)) continue;
    const w=r.range(.36,.78)*(.92+.67*noise.fbm(x*.17,z*.23));
    plant('sedge',x,z,w);
  }
  for(let i=0;i<310;i++) {
    const u=r.range(-22,22),v=r.sign()*r.range(18,35);
    const kind=r.pick(['bracken','shuttlecock','anemone','anemone','bilberry','butterbur','beech','kingcup']);
    const size={bracken:.78,shuttlecock:1,anemone:2,bilberry:1.14,butterbur:.77,beech:.81,kingcup:1.3}[kind];
    for(let j=0;j<(kind==='beech'?1:kind==='anemone'?8:4);j++) {
      const x=u+r.gauss()*1.14,z=v+r.gauss()*.98;
      if(terrain.room(x,z)<0 || path(x,z)<r.range(1,kind==='beech'?8:2)) continue;
      plant(kind,x,z,r.range(.67,1.32)*size);
    }
  }
  for(const [u,v,h] of stacks) for(let j=0;j<48;j++) {
    const x=u+r.gauss(),z=v+r.gauss();
    if(hypot(x-u,z-v)>1.65) continue;
    plant(r.pick(['shuttlecock','bracken','kingcup']),x,z,r.range(.83,1.42),h-.22,null);
  }
  const groups=[];
  for(const [{geometry,material},{items,reach}] of patches) {
    const begin=root.children.length;
    chunked(root,geometry,material,items,11);
    for(const mesh of root.children.slice(begin)) {
      const {center,radius}=mesh.boundingSphere;
      groups.push({mesh,center,far:radius+reach});
    }
  }
  return (x,z)=>{
    for(const {mesh,center,far} of groups) mesh.visible=hypot(center.x-x,center.z-z)<far;
  };
}
