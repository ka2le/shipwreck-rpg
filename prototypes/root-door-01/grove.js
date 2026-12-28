import * as T from 'three';
import { Geo, Rand, TAU, chunked, place, smooth, sweep } from '../valley-01/util.js';
import { blade } from '../valley-01/foliage.js';
import { districtTrees } from '../valley-sword-01/environment/valley/crowns.js';

const {sin,cos,hypot,abs} = Math;
const trail = z => .148+.18*smooth(.28,1.35,z)+.65*smooth(1.3,5.1,z);

function oakRoots(scene,mats) {
  const g = new Geo({aBark:4});
  for (const side of [-1,1]) {
    // Two buttresses wrap the lintel and fork along the path.
    const root = (knots,r0,r1,tiles) => {
      const curve = new T.CatmullRomCurve3(knots.map(([x,y,z])=>new T.Vector3(side*x,y,z)));
      const points = curve.getPoints(44);
      sweep(g,points,(t,a)=>{
        const radius = r1 + (r0-r1)*(1-t)**1.4;
        return radius*(1+.085*sin(6*a+t*7)+.073*sin(11*a-t*9)+.09*sin(2*a+t*15));
      },32,(t,u,l)=>[u*tiles,l*.91],(t,a)=>[[.42,.8+.17*cos(a),.28+.17*cos(a)+.11*sin(t*14),.6]]);
    };
    root([[.08,1.86,-1.24],[.14+side*.17,.99,-.48],[.36,.62,-.18],[.46,.24,.13],
      [.63,.12,.53],[1.14,.055,.86+side*.22],[1.89,-.06,2.4+side*.54]],.54,.038,4);
    root([[.08,.77,-.32],[.041+side*.056,.47,-.066],[.195,.318,-.026],[.22,.108,.022],
      [.32,.034,.23],[.5,-.047,.79]],.153,.038,2);
    root([[.34,.62,-.51],[.92,.34,-.4],[1.26,.17,-.09],[2,.14,.32],
      [2.77,.044,.19+side*.16],[3.3,-.08,.83]],.46,.049,4);
  }
  // The outer edges of the root ribs run around the walls of the burrow.
  for(let i=0;i<g.p.length;i+=3) {
    const [x,y,z]=g.p.slice(i,i+3);
    if (z>0 || abs(x)>.25 || y>.337) continue;
    if (y>abs(x)+.09) g.p[i+1]=.337;
    else g.p[i]=Math.sign(x)*.25;
  }
  const wood=g.build();
  wood.computeVertexNormals();
  const roots = new T.Mesh(wood,mats.bark);
  roots.castShadow=roots.receiveShadow=true;
  scene.add(roots);
}

function groveTrees(scene,mats,tex,Q,seed,height) {
  const r = Rand(seed+5);
  const [willow,oak] = districtTrees({Q:{name:Q.name==='high'?'low':'phone'},seed,tex});
  for (const tree of [oak,willow]) {
    const trees=[];
    for (let i=0;i<16;i++) {
      const a=i/16*TAU+(tree===oak ? 0 : .21);
      const d=r.range(8,21);
      const x=cos(a)*d,z=sin(a)*d+3;
      trees.push({x,z,m:place(x,height(x,z)-.15,z,r()*TAU,r.range(.39,.99))});
    }
    for (const [part,material] of [[tree.wood,mats.bark],[tree.leaves,mats.canopy]]) {
      chunked(scene,part,material,trees,14,{cast:true});
    }
  }
  const matrix = place(0,-.074,-2.16,-.71,1.91);
  for (const [part,material] of [[oak.wood,mats.bark],[oak.leaves,mats.canopy]]) {
    const geometry = part.clone().applyMatrix4(matrix);
    if (part===oak.wood) {
      // Recess the oak's own feet behind the little room. Its two foreground
      // roots are grown separately to keep the passage open at every detail.
      const p=geometry.attributes.position;
      for (let i=0;i<p.count;i++) {
        const recess = .48*smooth(1.38,.33,p.getY(i))*smooth(1.79,.4,abs(p.getX(i)));
        const limit = -.11-recess+40*smooth(.48,2.1,p.getY(i));
        p.setZ(i,Math.min(p.getZ(i),limit));
      }
      geometry.computeVertexNormals();
    }
    const model = new T.Mesh(geometry,material);
    model.castShadow=model.receiveShadow=true;
    scene.add(model);
  }
  oakRoots(scene,mats);
}

function grass(seed,rows) {
  const g = new Geo({aFx:4,aCol:3}), r=Rand(seed);
  // Fold each blade along a pale midrib. Twist the tip as it curls so
  // the green roof still catches the sun when seen from below.
  for (let k=0;k<11;k++) {
    const a=k*2.4+r()*.4, base=g.count, h=r.range(.27,.61), w=r.range(.012,.026);
    const lean=r.range(.13,.74), curl=r.range(.05,.35), twist=r.range(-1.6,1.6);
    const tone=r.pick([[.137,.278,.043],[.21,.34,.049],[.129,.25,.063],[.37,.4,.065]]);
    for (let j=0;j<=rows;j++) {
      const t=j/rows, b=a+t*twist, out=.026+h*lean*(t*t+.14*t);
      const width=w*(.7+.44*sin(t*3.48))*(1-t**4);
      const c=cos(b),s=sin(b);
      for (const i of [-1,0,1]) {
        const fold = i===0 ? width*.29 : 0;
        const x=cos(a)*out-s*width*i+c*fold;
        const z=sin(a)*out+c*width*i+s*fold;
        const y=h*(t-curl*t**4);
        const n=new T.Vector3(-c-i*s*.41,.24+lean*t*2,-s+i*c*.41).normalize();
        const light=(.15+.93*t)*(i===0?1.12:i<0?.85:.71);
        g.v(x,y,z,n.x,n.y,n.z,0,t,[t*t*.6,k/11,.52+.48*t,0],tone.map(v=>v*light));
      }
      if (!j) continue;
      for (let col=0;col<2;col++) {
        const n=base+(j-1)*3+col;
        g.tri(n,n+1,n+3); g.tri(n+1,n+4,n+3);
      }
    }
  }
  return g.build();
}

function plants(scene,mats,Q,r,height) {
  const frond = new Geo({aFx:4});
  for(let i=0;i<9;i++) {
    blade(frond,i%2?'frondA':'frondB',{yaw:i*2.4,L:r.range(.55,.94),W:.34,p0:r.range(1.09,1.58),
      curl:r.range(1.1,2.36),fold:-.09,rows:6,rnd:r(),twist:r.range(-.45,.45)});
  }
  const tufts=[],ferns=[],distant=[];
  const add=(list,x,z,s)=>list.push({x,z,m:place(x,height(x,z)-s*.019,z,r()*TAU,s)});
  for(let i=0;i<Q.plantsAround;i++) {
    const x=r.range(-10,10), z=r.range(-5,15);
    const fern = i%4===0;
    if(abs(x)<trail(z)+(fern?.7:.32)) continue;
    add(fern?ferns:distant,x,z,r.range(.46,1.59));
  }
  for(const sign of [-1,1]) {
    for(let i=0;i<187;i++) {
      const z=r.range(.1,7.36), s=r.range(.49,1.28);
      add(tufts,sign*(trail(z)+s*r.range(.115,.87)),z,s);
      if (i<33) add(ferns,sign*(trail(z)+r.range(.73,1.8)),z,r.range(.5,1.43));
    }
    for(let i=0;i<64;i++) {
      const z=r.range(.09,3.8);
      add(tufts,sign*(trail(z)+r.range(-.055,.084)),z,r.range(.055,.21));
    }
  }
  chunked(scene,frond.build(),mats.fern,ferns,6,{cast:true});
  chunked(scene,grass(93,3),mats.grass,distant,5,{cast:true});
  chunked(scene,grass(93,6),mats.grass,tufts,2,{cast:true});
}

function floor(scene,mats,r,noise,height) {
  const g=new Geo({aGround:4});
  const axis = Array.from({length:115},(_,i)=> {
    const t=(i-57)/57;
    return t*(1.9+10*t*t+175*t**10);
  });
  const points=[];
  for(const z of axis) for(const x of axis) points.push(x,height(x,-z),-z);
  g.surface(axis.length,axis.length,points,false,()=>[0,0],(i,j)=>{
    const x=axis[j],z=-axis[i];
    const edge=abs(x)/trail(z)+noise.fbm(x*4,z*3)*.65;
    const path=smooth(1.37,.69,edge);
    return [[path,.11,1-path,.88+.14*sin(x*17+z*13)]];
  });
  const ground=new T.Mesh(g.build(),mats.ground);
  ground.receiveShadow=true;
  scene.add(ground);

  const stone = new T.IcosahedronGeometry(1,0), chips=[];
  for (let i=0;i<1840;i++) {
    const z=r.range(.006,5.9),edge=i%5!==0;
    const x=trail(z)*(edge ? r.range(.78,1.55)*r.sign() : r.range(-.8,.8));
    const s=r.range(.0026,edge?.043:.011)*(.42+smooth(.6,3,z));
    chips.push({x,z,m:place(x,-s*.09,z,r()*TAU,s,null,0,s*r.range(.23,.66),s*.77)});
  }
  chunked(scene,stone,mats.rock,chips,3,{cast:true});
}

export function woodland(scene,mats,tex,Q,seed,noise) {
  const r=Rand(53);
  const height = (x,z) => {
    const edge = smooth(1.16,4.76,abs(x)) + smooth(8.7,21,abs(z));
    const far = smooth(10,65,hypot(x,z));
    return edge*(.34+.67*noise.fbm(x*.46,z*.41)) + far*16*noise.fbm(x*.044,z*.044);
  };
  floor(scene,mats,r,noise,height);
  groveTrees(scene,mats,tex,Q,seed,height);
  plants(scene,mats,Q,r,height);
  return {height,valleyX:()=>0};
}
