// Toys that somebody left on the beach.
import * as THREE from 'three';
import { TAU } from '../valley-01/util.js';
import { Clay, clay, rgb } from './clay.js';

let material;
const mesh=g=>{ const m=new THREE.Mesh(g.build(),material??=clay()); m.castShadow=m.receiveShadow=true; return m; };
const stripes=(g,colors,profile,{y=0,slices=8,inside=false}={})=>{
  for(let i=0;i<slices;i++) {
    const c=[...rgb(colors[i%colors.length]),0], P=[];
    for(const [r,h] of profile) for(let j=0;j<4;j++) { const a=-(i+j/3)/slices*TAU; P.push(r*Math.cos(a),y+h,r*Math.sin(a)); }
    g.surface(profile.length,4,P,false,()=>[0,0],()=>[c]);
  }
};
export function castle() {
  const g=new Clay(), sand='#f3cd86', top='#ffe2a6';
  const tower=(x,z,r,h)=>{
    g.turned([[r*1.12,-.1],[r,.2],[r*.94,h],[r*1.16,h+.04],[r*1.16,h+.22],[0,h+.2]],sand,{sides:14,x,z});
    for(let i=0;i<6;i++) { const a=i/6*TAU; g.ball(x+Math.cos(a)*r,h+.27,z+Math.sin(a)*r,r*.24,top,{n:2}); }
  };
  g.turned([[1.5,-.1],[1.42,.12],[1.2,.3],[0,.36]],sand,{sides:20});
  tower(0,0,.5,1.25); tower(.82,.5,.32,.78); tower(-.82,.5,.32,.78); tower(.7,-.7,.3,.7); tower(-.7,-.7,.3,.7);
  g.ball(0,.46,.5,.2,'#c98f4d',{sy:1.4,sz:.3});
  g.limb([[0,1.4,0,.03],[0,2.15,0,.025]],'#ffffff',{sides:6,steps:2});
  for(const s of [1,-1]) { const b=g.count, c=[...rgb('#ff5a7d'),0]; for(const [x,y] of [[0,2.13],[.55,1.96],[0,1.78]]) g.v(x,y,s*.01,0,.2,s,0,0,c); if(s>0) g.tri(b,b+2,b+1); else g.tri(b,b+1,b+2); }
  return mesh(g);
}
export function parasol() {
  const g=new Clay(), dome=[[1.75,1.86],[1.5,2.2],[1.02,2.5],[.5,2.68],[0,2.74]];
  g.limb([[0,-.4,0,.05],[0,2.7,0,.045]],'#fff6e4',{sides:7,steps:2});
  stripes(g,['#ff5f7d','#ffffff'],dome,{slices:10});
  stripes(g,['#e0496a','#ead9d6'],dome.map(([r,h])=>[r,h-.03]).reverse(),{slices:10});
  g.ball(0,2.8,0,.1,'#ffd248',{n:3});
  g.ball(.2,.05,.9,.9,'#4fc6ea',{sx:.62,sy:.05,n:4}); // a towel
  return mesh(g);
}
export function ball() {
  const g=new Clay();
  stripes(g,['#ff5a6e','#ffffff','#38b6ff','#ffffff','#ffd23a','#ffffff'],Array.from({length:9},(_,i)=>{ const a=(i/8-.5)*Math.PI; return [Math.cos(a),1+Math.sin(a)]; }),{slices:6});
  g.ball(0,1.97,0,.16,'#ffffff',{sy:.4,n:3});
  return mesh(g);
}
