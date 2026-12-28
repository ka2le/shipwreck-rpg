import { Raycaster } from 'three';
import { Geo, Rand, TAU, place, chunked } from '../valley-01/util.js';
import { growFlora } from '../valley-sword-01/environment/flora.js';
import { path, stacks } from '../wind-walk-01/ravine.js';
import { lip } from '../wind-walk-01/current.js';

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
    if(!patches.has(variant)) patches.set(variant,{items:[],reach:family.reach,cell:family.cell});
    const m=place(x,h-k*.041,z,TAU*r(),k,n,.6);
    patches.get(variant).items.push({x:x+family.cell*.5,z,m});
    if(k>.85 && name!=='tassels' && name!=='raked-leaves') flex.addCover(x,z,k*.52,.6);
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
    if(Math.hypot(x-u,z-v)>1.65) continue;
    plant(r.pick(['shuttlecock','bracken','kingcup']),x,z,r.range(.83,1.42),h-.22,null);
  }
  // Flowers and curls of dry litter mark both places where the current
  // touches ground. Let some of the shorter stems reach onto the path.
  for(const north of [-1,1]) {
    for(let i=0;i<70;i++){
      const side=r.sign(), z=north*(lip+r.range(.3,4.6));
      const x=side*(r.range(.75,2.1)+.31*Math.sin(z*1.6));
      if(i<11) plant('bracken',x+side*.72,z,r.range(.61,.95));
      if(i<18) plant('anemone',x+side*.28,z,r.range(1.47,2.14));
      if(i<27) plant('bilberry',x+side*.36,z,.92);
      plant('raked-leaves',x*.82,z,r.range(.7,1.71));
    }
  }
  // Anchor the roots to actual stone, a little way below the lip of
  // each block. This runs once, before the first frame.
  const ledges=root.children.filter(m=>m.isInstancedMesh && m.castShadow && m.geometry.attributes.aFault);
  const ray=new Raycaster();
  ray.far=3.6;
  function hang(x,y,z,dx,dz,length) {
    ray.ray.origin.set(x,y,z);
    ray.ray.direction.set(dx,-.29,dz).normalize();
    const hit=ray.intersectObjects(ledges,false)[0];
    if(!hit) return;
    const p=hit.point;
    plant('tassels',p.x+dx*.045,p.z+dz*.045,length,p.y+.038*length,null);
  }
  for(const [u,v,h,w] of stacks) {
    for(let i=0;i<67;i++){
      const a=i/67*TAU, reach=w+1.4;
      const x=u+Math.cos(a)*reach,z=v+Math.sin(a)*reach;
      const len=r.range(.63,1.76)*(1.23+.46*Math.sin(a*5));
      hang(x,h-r.range(.11,1.38),z,-Math.cos(a),-Math.sin(a),len);
    }
  }
  for(const sign of [-1,1]) for(let i=0;i<55;i++){
    const x=r.range(-9,9),z=sign*terrain.edge(x,sign);
    hang(x,terrain.height(x,z+.34*sign)-r.range(0,.84),z-3*sign,0,sign,r.range(.7,1.91));
  }
  const groups=[];
  for(const [{geometry,material},{items,reach,cell}] of patches) {
    const begin=root.children.length;
    // Centre the batch on the path so the two verges share one draw.
    chunked(root,geometry,material,items,cell);
    for(const mesh of root.children.slice(begin)) {
      const {center,radius}=mesh.boundingSphere;
      groups.push({mesh,center,far:radius+reach});
    }
  }
  return (x,z)=>{
    for(const {mesh,center,far} of groups) mesh.visible=Math.hypot(center.x-x,center.z-z)<far;
  };
}
