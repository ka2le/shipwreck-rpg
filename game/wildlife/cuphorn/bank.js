import {DoubleSide,Group} from 'three';
import {surface,dye,v,TAU,smooth} from '../scavenger/surfaces.js';
import {Rand} from '../../../prototypes/valley-01/util.js';
import {rushes} from './water.js';

const {sin,cos,PI,max} = Math;

// Old mineral pool and a second hollow in the freshly broken sod. These
// are ground-hugging veneers with a raised bank on the valley heightfield.
export function bank(ctx,site,root) {
  const earth=surface(),water=surface(),grass=surface(),debris=surface();
  const rng=Rand(site.seed);
  const phone=ctx.quality==='phone';
  let grain;
  ctx.cuphorn?.traverse(o=>{ if(o.material?.name==='Leather') grain=o.material; });
  const base=site.point(0,0);
  const bed=new Group();
  bed.position.set(site.x,base.y,site.z);
  bed.rotation.y=site.yaw;
  root.add(bed);
  function pebble(batch,x,y,z,r,stone) {
    const sx=r*rng.range(.72,1.4), sz=r*rng.range(.56,1.1);
    const tint=dye(stone).multiplyScalar(rng.range(.73,1.25));
    batch.grid(6,4,(u,t)=>{
      const a=u*TAU, w=sin(PI*t)*(1+.17*sin(a*3+z));
      return [v(x+w*cos(a)*sx,y-r*.81*cos(PI*t),z-w*sin(a)*sz),
        tint.clone().multiplyScalar(.4+t*.63+.11*sin(a*3))];
    },false,1,1);
  }
  function hollow(x,z,rx,rz,fresh) {
    const n=phone ? 36 : 58;
    const lip=fresh ? .71 : .84;
    const ring=(u,k)=>{
      const a=u*TAU, radius=1+.065*sin(3*a+.8)+.052*cos(9*a)+.036*sin(17*a)+.025*sin(29*a);
      const px=x+rx*radius*k*cos(a), pz=z+rz*radius*k*sin(a);
      return v(px,site.point(px,pz).y-base.y,pz);
    };
    earth.grid(n,11,(u,t)=>{
      const p=ring(u,t);
      const top=smooth(lip-.22,lip,t)*(1-smooth(lip,1,t));
      const mound=top*(.086+.032*cos(u*TAU*14)+.026*sin(u*TAU*7));
      p.y+=.02+mound+rng.range(-.023,.024)-.062*smooth(.83,1,t);
      const c=dye(0x48351b).lerp(dye(fresh ? 0x744824 : 0x918055),top);
      return [p,c.multiplyScalar(rng.range(.33,1.53))];
    },false,12,4);
    water.grid(n,8,(u,t)=>{
      const p=ring(u,t*(lip-.084));
      p.y+=.045+.006*sin(u*TAU*7+21*t)*t;
      const c=dye(fresh ? 0x38413a : 0x1e5254).lerp(dye(fresh ? 0x615037 : 0x607a67),smooth(.17,1,t));
      return [p,c.multiplyScalar(.89+.223*cos(31*t)+.15*sin(u*TAU*8+23*t))];
    });
    for(let i=0;i<(phone ? 27 : 53);i++) {
      const p=ring(rng(),lip+rng.range(-.12,.17));
      pebble(earth,p.x,p.y+.032,p.z,rng.range(.038,.148)*(fresh ? .75 : 1),
        fresh ? 0x61412c : rng.pick([0x897456,0x64583d,0xabab84,0x585038]));
    }
    if(!fresh) for(const t of [.042,.083,.46,.51,.59,.63,.69,.74,.8,.93]) {
      const p=ring(t,lip+rng.range(-.12,.09));
      rushes(grass,rng,p.x,p.y,p.z,rng.range(.34,.86),phone ? 7 : 12);
    }
  }
  hollow(1.79,.88,1.18,1.49,false);
  hollow(.038,1.38,.67,.59,true);
  bed.add(earth.build('Broken bank',{map:grain?.map??null,normalMap:grain?.normalMap??null,
    roughness:.74}),water.build('Shallow basins',
    {roughness:.21,metalness:.1,emissive:0x071313}),
    grass.build('Mineral rushes',{side:DoubleSide}));
  for(let i=0;i<10;i++) pebble(debris,rng.range(-.09,.09),rng.range(-.025,.07),rng.range(-.06,.06),
    rng.range(.012,.036),0x6e492e);
  const clods=debris.build('Thrown mud');
  root.add(clods);

  return {update(a,close){
    clods.visible=close && a.kick>.01;
    if(!clods.visible) return;
    const t=max(0,((a.time+.31)%6.68%1.46-.71)/.66);
    const x=a.footX-.51*t*sin(a.yaw+.76), z=a.footZ-.51*t*cos(a.yaw+.76);
    clods.position.set(x,ctx.height(x,z)+.041+.33*sin(PI*t),z);
    clods.scale.setScalar(.48+1.34*t);
    clods.rotation.set(t*9,0,t*3);
  }};
}
