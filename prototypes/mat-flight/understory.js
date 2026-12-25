// The friendly wood around the valley's trail: round trees, blossom, bushes, flowers and butterflies.
import * as THREE from 'three';
import { Rand, TAU, place } from '../valley-01/util.js';
import { LAKE } from '../valley-sword-01/environment/valley/geography.js';
import { at, heading, length, turns } from './flight.js';
import { bush, daisies, fan, pebble, toadstool, tree, tuft } from './clay.js';
import { garden } from './garden.js';
import { butterflies, sunbeams } from './air.js';
import { crab, crowd, duck, toy } from './friends.js';
import { castle, parasol, ball } from './props.js';

const { abs, sin, cos, hypot }=Math;
const fresh=['#23853f','#54b93c','#b2e34e'], lime=['#4f9a2c','#8ccb3a','#dcf069'], cool=['#157a5c','#37ad70','#97e594'], rosy=['#d65a8c','#ff96bd','#ffdfe9'];

// A point beside the trail. Before the start and beyond the end the trail runs straight on.
export function beside(route,s,d,end=length) {
  const a=route.heading(s), over=s<0 ? s : Math.max(0,s-end), p=route.at(s);
  p.x+=d*cos(a)-over*sin(a);
  p.z-=d*sin(a)+over*cos(a);
  return p;
}

export async function createUnderstory({scene,terrain,touch,breathe},hillY) {
  const group=new THREE.Group(), R=Rand(47), route={at,heading};
  group.name='friendly-wood';
  scene.add(group);
  const plot=garden(group,{thin:touch ? .85 : 1});
  const oaks=[['round',1,fresh],['wide',2,lime],['tall',3,cool],['round',4,rosy]].map(([kind,seed,crown],i)=>
    plot.kind('tree-'+i,[[tree(seed,{kind,crown,n:4}),44],[tree(seed,{kind,crown,n:2}),250]],{cast:true}));
  await breathe();
  const bushes=[bush(5,{crown:fresh,n:3}),bush(6,{crown:lime,n:3,berries:'#ff4d5e'}),bush(7,{crown:rosy,n:3})].map((g,i)=>plot.kind('bush-'+i,[[g,72]],{cast:true}));
  const side=THREE.DoubleSide, sway=.05;
  const flowers=[daisies(8),daisies(9,{cup:true,count:4,size:.34})].map((g,i)=>plot.kind('flower-'+i,[[g,40]],{side,sway}));
  const grass=plot.kind('grass',[[tuft(10),34]],{side,sway:.12}), fern=plot.kind('fern',[[fan(11),46]],{side,sway});
  const stool=plot.kind('toadstool',[[toadstool(12),60]],{cast:true}), stone=plot.kind('stone',[[pebble(13,{n:3}),60]],{cast:true});
  await breathe();

  const path=Array.from({length:Math.ceil(length/3)+1},(_,i)=>at(i*3));
  const clear=(x,z)=>{ let d=1e9; for(const p of path) d=Math.min(d,(p.x-x)**2+(p.z-z)**2); return Math.sqrt(d); };
  const falls=(s,d)=>s>66 && s<106 && d>0 && d<34;
  const elder=(s,d)=>s>116 && s<146 && abs(d)<13;
  const gate=(s,d,r)=>turns.some(g=>g.kind==='tree' && abs(g.s-s)<r && abs(d)<10);
  const petals=['#ffffff','#ffe14d','#ff8fc0','#ffffff','#c9a2ff','#ffb347'];

  function put(kind,x,z,size,{lean=0,tint,sink=.03,tall=1}={}) {
    const y=hillY(x,terrain.height(x,z),z);
    if(y<LAKE+.12 || terrain.pond(x,z)<.94) return false;
    const n=terrain.normal(x,z);
    if(n.y<.6) return false;
    kind(place(x,y-sink*size,z,R()*TAU,size,n,lean,size*tall),tint);
    return true;
  }
  const near=(kind,s,d,size,o)=>{ const {x,z}=beside(route,s,d); return put(kind,x,z,size,o); };
  function oak(s,d,size,kind=R.pick([0,0,1,2,2])) {
    const {x,z}=beside(route,s,d);
    if(falls(s,d) || elder(s,d) || gate(s,d,7) || clear(x,z)<6.4+size) return;
    put(oaks[kind],x,z,size*.86,{sink:.12,tall:R.range(.92,1.14)});
  }

  for(const sign of [-1,1]) {
    // Blossom welcomes the riders, then come the great trees. The rows stand open enough to see the sky.
    oak(9,sign*10.5,1.1,3); oak(27,sign*-11.5,1,3);
    for(let s=-16+4*sign;s<206;s+=R.range(9,14)) oak(s,sign*R.range(8,10.6),R.range(.86,1.2));
    for(let s=-20;s<212;s+=R.range(7,11)) oak(s,sign*R.range(14.5,22),R.range(.95,1.35),R.pick([0,0,1,2,2,3]));
    for(let s=-24;s<214;s+=R.range(7,11)) oak(s,sign*R.range(25,40),R.range(1,1.5));
    for(let s=-6;s<206;s+=R.range(3.4,6.2)) {
      const d=sign*R.range(4.4,7.4);
      if(!elder(s,d) && !(falls(s,d) && abs(d)>5) && !gate(s,d,2.5)) near(R.pick([bushes[0],bushes[0],bushes[1],bushes[2]]),s,d,R.range(.9,1.5),{lean:.2});
    }
    for(let s=-6;s<206;s+=R.range(1.7,3.1)) {
      const d=sign*R.range(3.3,6), wet=falls(s,d);
      if(!elder(s,d)) near(fern,s,d,R.range(.7,wet ? 1.6 : 1.15),{lean:.6});
    }
    // Drifts of one colour read from the mat, single blooms do not.
    for(let s=-5;s<208;s+=R.range(2.2,4)) {
      const d=sign*R.range(2.3,4), kind=R.pick([flowers[0],flowers[0],flowers[1]]), tint=R.pick(petals), size=R.range(.85,1.2);
      if(turns.some(g=>abs(g.s-s)<10 && abs(d-g.x)<1.8)) continue; // the mat flies low through here
      for(let j=0;j<4;j++) near(kind,s+R.gauss()*.8,d+R.gauss()*.42,size*R.range(.85,1.15),{lean:.5,tint});
    }
    for(let s=-6;s<210;s+=.62) near(grass,s+R(),sign*R.range(1.5,6.4),R.range(.8,1.5),{lean:.8});
    for(let s=5;s<206;s+=R.range(13,22)) {
      const d=sign*R.range(3.1,4.6);
      if(elder(s,d)) continue;
      near(stool,s,d,R.range(.6,.95),{lean:.4});
      near(stool,s+.9,d+sign*.75,R.range(.32,.5),{lean:.4});
    }
    for(let s=0;s<210;s+=R.range(5,9)) near(stone,s,sign*R.range(2.6,5.4),R.range(.3,.75),{lean:.7,sink:.2});
    // The shore where the journey ends.
    for(let s=350;s<430;s+=R.range(1.6,3)) {
      const d=sign*R.range(2.4,9), tint=R.pick(petals);
      for(let j=0;j<4;j++) near(flowers[j%2 && abs(d)>5 ? 1 : 0],s+R.gauss(),d+R.gauss()*.6,R.range(.95,1.4),{lean:.5,tint});
      near(R.pick(bushes),s,sign*R.range(6,12),R.range(.9,1.5),{lean:.2});
      for(let j=0;j<4;j++) near(grass,s+R()*2,sign*R.range(1.8,9),R.range(.9,1.6),{lean:.8});
    }
  }
  await breathe();

  // Woods on every shore and hill in sight, a few trees at a time.
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9, n=0;
  for(const p of path) { x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); }
  for(let x=x0-190;x<x1+190;x+=11) {
    for(let z=z0-190;z<z1+190;z+=11) {
      const X=x+R.range(-5,5), Z=z+R.range(-5,5), away=clear(X,Z);
      if(away<(hypot(X-178,Z+321)<60 ? 38 : 21) || R()<.32) continue;
      const y=terrain.height(X,Z);
      if(y<LAKE+.7 || y>LAKE+90) continue;
      put(oaks[R.pick([0,0,1,2,2,2])],X,Z,R.range(.95,1.7),{sink:.12});
    }
    if(++n%4===0) await breathe();
  }

  await breathe();
  // Neighbours by the trail, ducks on the lake.
  const bunny=toy({fur:'#fff3e2',belly:'#ffffff',inner:'#ffb0c0',ear:'bunny',tail:'#ffffff',snout:'#ffffff',nose:'#ff7f9a'}), brown=toy({fur:'#d79a62',belly:'#ffe9cd',inner:'#ffc2b0',ear:'bunny',hat:'flowers',tail:'#fff3e2',snout:'#fff0dc',nose:'#b5563f'});
  const cub=toy({fur:'#c98548',belly:'#ffe2b8',inner:'#ffcf9e',ear:'bear',snout:'#ffe9c9',nose:'#5a2f26'}), fox=toy({fur:'#ff8b3a',belly:'#fff4e4',inner:'#ffd9b8',ear:'cat',snout:'#fff8ee',nose:'#4a2a2a',tail:'#fff4e4'});
  await breathe();
  const yellow=duck(), rosyDuck=duck('#ff9fc2'), red=crab(), wet=LAKE+.02;
  const folk=crowd(group,route,[
    [15,-4.3,bunny,{size:.9}],[26,4.6,cub,{size:1.1}],[44,-4.2,brown,{size:.9}],[54,4.4,fox,{size:1}],[64,-4.4,bunny,{size:.85}],[95,-4.3,cub,{size:1.05}],[103,4.4,brown,{size:.9}],
    [122,-3.4,fox,{size:.95}],[158,4.2,bunny,{size:.9}],[163,-4.4,cub,{size:1.1}],[176,4.3,fox,{size:1}],[187,-4,brown,{size:.9}],[204,3.9,red,{size:.95}],[215,-4.2,red,{size:.8}],
    ...[[282,-5,yellow],[285,-7.4,yellow],[288,-5.6,rosyDuck],[297,6.4,yellow],[326,-6,yellow],[330,-4.6,rosyDuck],[334,6.4,yellow],[362,6.2,yellow],[367,-5.8,rosyDuck],[length+9,-5.6,yellow],[length+12,5.4,rosyDuck],[length+13,-3,yellow]]
      .map(([s,d,who],i)=>[s,d,who,{size:1.5+.3*(i%3),y:wet}])
  ],terrain.height);
  for(const [make,s,d,size,yaw] of [[castle,199,-5.4,1.25,.5],[parasol,207,6,1.35,0],[ball,211,4.6,.62,0],[ball,196,5.2,.5,2]]) {
    const {x,z}=beside(route,s,d), m=make();
    m.position.set(x,terrain.height(x,z)-.03,z);
    m.scale.setScalar(size);
    m.rotation.y=heading(s)+yaw;
    group.add(m);
  }
  await breathe();
  const view=plot.finish();
  const wings=butterflies(group,[[5,-1.7,.5],[7,1.9,.9],[10,-2.4,1.3],[13,2.6,.4],[17,1.6,1.6],[22,-2.2,.7],[30,2.8,1.2],[41,-2.5,.8],[56,2.3,1.1],[63,-2.8,1.5],
    [84,-2.4,1],[98,2.4,.8],[121,-2.7,1.2],[142,2.5,1],[160,-2.3,.7],[178,2.6,1.3],[372,2.6,1.2],[377,-2.4,.9],[390,2.1,1.4],[393,-1.8,.8]].map(([s,d,h])=>{
    const p=beside(route,s,d); p.y=Math.max(p.y,terrain.height(p.x,p.z)+.4)+h; return p;
  }));
  const beams=sunbeams(group,[[8,2.5],[15,-3],[24,3.5],[33,-4],[48,2],[60,-3],[97,-3],[112,3],[160,3],[172,-3]].map(([s,d])=>({p:beside(route,s,d),yaw:heading(s)})));
  return {
    group,
    update(s,time,camera) { view(camera); wings(time); beams(time); folk(s,time); }
  };
}
