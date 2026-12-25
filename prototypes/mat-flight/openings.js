// The golden rings with their stars, and what the riders steer around in the valley.
import * as THREE from 'three';
import { Rand, TAU } from '../valley-01/util.js';
import { Clay, clay, crownPaint, rgb } from './clay.js';
import { bloom, egg, face } from './friends.js';
import { gloss, halo, ringShape, starShape, twinkles } from './shine.js';
import { ease } from './flight.js';

const { sin, cos, exp, min, max }=Math;
const RING=1.86, TUBE=.25, LINE=.05, STAR=.88, POP=.9; // the inner edge lies outside the 1.69 metres of the opening

// Two stout trees and the bough between them. The open side has the ring.
export function growTree(g,gate,{bark:tones=['#875030','#c98f58'],crowns=[['#2a8c42','#5fc23f','#bfe95a']],blooms=['#ff86b6','#ffffff','#ffd84a'],knot='#6d3f28',far=5}={}) {
  const R=Rand(gate.s), [dark,light]=tones.map(rgb), bark=t=>dark.map((v,i)=>v+(light[i]-v)*min(1,.2+t));
  const leafy=crownPaint(crowns[gate.s%crowns.length]);
  const crown=(x,y,z,r)=>{
    const list=[[x,y,z,r,.86]];
    for(let i=0;i<4;i++) { const a=i/4*TAU+R(); list.push([x+cos(a)*r*.86,y-R.range(0,.25)*r,z+sin(a)*r*.8,r*R.range(.6,.76),.88]); }
    g.puffs(list,{n:4,bump:.12,grain:.55,paint:leafy,seed:gate.s+x});
  };
  const tuft=(x,y,z,r)=>{
    g.puffs([[x,y,z,r,.8],[x-r*.8,y-r*.1,z+.08,r*.66,.8],[x+r*.8,y-r*.06,z+.05,r*.7,.8]],{n:3,bump:.12,grain:.8,paint:leafy,seed:x*3+gate.s});
    for(let i=0;i<4;i++) bloom(g,x+R.range(-1,1)*r*1.1,y+R.range(-.2,.6)*r,z+r*.84,.17,R.pick(blooms));
  };
  function trunk(x,z) {
    const bend=R.range(-.5,.5);
    g.limb([[x,-7,z,1.15],[x+.15,-2.2,z,.82],[x,.5,z,.66],[x+bend*.5,3.4,z,.56],[x+bend,6.6,z,.42]],bark,{sides:12,steps:14});
    crown(x+bend,7.8,z,1.9);
    for(const [u,h,k] of [[.22,1.1,.2],[-.26,2.5,.13],[.1,-.6,.16]]) g.ball(x+u,h,z+.56-.03*h,k,knot,{n:3,sy:1.25,sz:.4});
    return x+bend*.5;
  }
  if(gate.x) {
    const sign=Math.sign(gate.x), a=trunk(-.35*sign,0), b=trunk(5.9*sign,-1);
    g.limb([[a,3,0,.34],[1.4*sign,4.1,0,.3],[3.6*sign,4.35,-.3,.28],[b,3.5,-1,.36]],bark,{sides:9,steps:14});
    g.limb([[0,-.9,0,.5],[-1.4*sign,.25,0,.42],[-3.4*sign,.55,.1,.32],[-5.3*sign,1.9,0,.16]],bark,{sides:9,steps:14});
    tuft(1.7*sign,4.3,0,.62); tuft(4.1*sign,4.25,-.3,.7);
    tuft(-2.1*sign,.62,.1,.52); tuft(-4.3*sign,1.35,.1,.8);
  } else {
    const h=gate.dir==='Down' ? 1 : 0;
    trunk(-5,.6); trunk(far,-.4);
    g.limb([[-5,1.1+h,.6,.56],[-3,.42+h,.3,.44],[.4,.48+h,0,.36],[3,.87+h,0,.38],[far,.32+h,-.4,.5]],bark,{sides:10,steps:20});
    for(const side of [-1,1]) tuft(3.3*side,1.05+h,.1,.62);
    tuft(0,.62+h,.12,.36);
  }
}

const tints=['#ff5c7a','#ffc93c','#6fdc7f','#38d3e6','#9b83ff','#ff86d0'];
function bunting(g,ends,count=11) {
  const line=new THREE.CatmullRomCurve3(ends.map(([x,y])=>new THREE.Vector3(x,y,0)));
  g.limb(ends.map(([x,y])=>[x,y,0,.045]),'#fff3c9',{sides:6,steps:18});
  for(let i=0;i<count;i++) {
    const p=line.getPointAt((i+.5)/count), d=line.getTangentAt((i+.5)/count), c=[...rgb(tints[i%tints.length]),0], w=line.getLength()/count*.42, h=w*2.1;
    const spot=(u,v)=>[p.x+d.x*u*w+d.y*v*h,p.y+d.y*u*w-d.x*v*h];
    for(const s of [1,-1]) {
      const base=g.count;
      // Rounded at the tip like everything else here.
      for(const [u,v] of [[-1,0],[1,0],[-.62,.5],[.62,.5],[-.24,.93],[.24,.93],[0,1]]) { const [x,y]=spot(u,v); g.v(x,y,s*.012,0,.25,s,0,0,c); }
      for(const [a,b,e] of [[0,2,1],[1,2,3],[2,4,3],[3,4,5],[4,6,5]]) s>0 ? g.tri(base+a,base+b,base+e) : g.tri(base+a,base+e,base+b);
    }
  }
}

// Smiling balloons over the lake. The gap is between the strings on a bank, above the pennants for the climb.
function balloon(g,x,y,color,r=1.5) {
  g.limb([[x,-6,0,.045],[x+.08,-2,0,.045],[x,y-.3,0,.045]],'#fff6d8',{sides:6,steps:8});
  const top=rgb(color), low=top.map((v,i)=>v*[.8,.66,.78][i]);
  const profile=[[0,-1.2],[.2,-1.16],[.55,-.93],[.84,-.58],[.99,-.12],[1,.2],[.88,.6],[.62,.88],[.32,1.02],[0,1.07]];
  g.turned(profile.map(([q,h])=>[q*r,h*r]),t=>low.map((v,i)=>v+(top[i]-v)*min(1,t*1.5)),{sides:26,x,y:y+1.35*r});
  g.turned([[0,-.02],[.2,0],[.1,.24],[0,.26]],color,{sides:12,x,y:y+.02});
  face(g,egg(x,y+1.4*r,0,r*1.01,r*1.08,r*1.01),{size:.15,spread:.3,up:.12,low:-.12,wide:.26,mouth:'laugh'});
}
function balloons(g,side) {
  balloon(g,-5,4,'#a07bff'); balloon(g,side ? 5.75 : 5,4,'#2fd0c8');
  if(side) balloon(g,-.25,1,'#ff5f7d');
  bunting(g,side ? [[-5,1.5],[-3,.6],[-.25,1.2]] : [[-5,1.55],[0,.85],[5,1.55]],side ? 7 : 13);
}

// One ring with its star. Two of these take turns along a course.
let shapes;
function treasure() {
  shapes??={ring:ringShape(RING,TUBE),star:starShape(),back:starShape({face:false,rings:4})};
  const root=new THREE.Group(), rim=new THREE.Group(), star=new THREE.Group();
  const gold=gloss(), edge=gloss({puff:LINE}), shine=gloss({shine:.55,shade:'#f39a35'}), outline=gloss({puff:.055});
  rim.add(new THREE.Mesh(shapes.ring,edge),new THREE.Mesh(shapes.ring,gold));
  star.add(new THREE.Mesh(shapes.back,outline),new THREE.Mesh(shapes.star,shine));
  const glow=halo({radius:RING}), twinkle=twinkles({radius:RING});
  glow.position.z=-.3;
  glow.renderOrder=14; twinkle.renderOrder=16;
  root.add(glow,rim,star,twinkle);
  root.visible=false;
  return {root,rim,star,glow,twinkle,gold,edge,outline};
}
const bounce=k=>{ k=min(1,max(0,k))-1; return 1+2.4*k*k*k+1.4*k*k; };

export async function createOpenings(scene,env,{at,heading},turns,obstacle) {
  const material=clay(), rigs=[treasure(),treasure()], gates=[];
  for(const rig of rigs) scene.add(rig.root);
  for(const gate of turns) {
    const group=new THREE.Group(), g=new Clay();
    group.position.copy(at(gate.s));
    group.rotation.y=heading(gate.s);
    scene.add(group);
    if(obstacle) obstacle(group,gate);
    // The falls show above the low bough on the climb.
    if(gate.kind==='tree') growTree(g,gate,{far:gate.dir==='Up' ? 9 : 5});
    if(gate.kind==='mast') bunting(g,[[-.55,3.1],[1.2,1.7],[4.4,2.45]],9);
    if(gate.kind==='kites') {
      balloons(g,!!gate.x);
      if(gate.x<0) group.scale.x=-1;
    }
    let toys=null;
    if(g.count) {
      toys=new THREE.Mesh(g.build(),material);
      toys.castShadow=gate.kind==='tree';
      toys.receiveShadow=true;
      group.add(toys);
    }
    group.updateMatrixWorld();
    gates.push({gate,group,toys,caught:-1e9});
    await env.breathe();
  }
  let last=0, clock=0;
  // Returns the star the riders are heading for, or null between openings.
  return function update({distance,hidden,index},t) {
    const reveal=hidden ? 28 : 35;
    if(index===last+1 && t-clock<.5) gates[last].caught=t;
    else if(index<last) for(const g of gates) g.caught=-1e9;
    last=index; clock=t;
    let next=null;
    for(const [k,{gate,group,toys}] of gates.entries()) {
      const gap=gate.s-distance;
      group.visible=gap>-10 && (gate.kind==='ice' || gap<120);
      // Raise the flags like a curtain once the riders are through, or they would hang in front of them.
      if(gate.kind==='mast' && toys) toys.position.y=3.4*ease((1.2-gap)/3);
      group.updateMatrix();
    }
    rigs.forEach((rig,r)=>{
      // The next opening of this rig, unless the one before is still bursting into sparkles.
      let k=index%2===r ? index : index+1;
      if(k===index+1 && index && t-gates[index-1].caught<POP) k=index-1;
      const opening=gates[k], gap=opening ? opening.gate.s-distance : -1, age=opening ? t-opening.caught : 9, gone=k<index;
      rig.root.visible=!!opening && (gone ? age<POP : gap>-1 && gap<reveal);
      if(!rig.root.visible) return;
      const {gate,group}=opening, {root,rim,star,glow,twinkle,gold,edge,outline}=rig;
      root.position.set(gate.x,gate.y+.57,.4).applyMatrix4(group.matrixWorld);
      if(gate.kind==='kites' && gate.x<0) root.position.copy(group.position).add(new THREE.Vector3(gate.x,gate.y+.57,.4).applyEuler(group.rotation));
      root.rotation.y=heading(gate.s);
      if(gone) {
        const p=age/POP, q=min(1,age/.34), out=1-(1-p)**3;
        root.scale.setScalar(1);
        rim.scale.setScalar(1+.5*out);
        gold.uniforms.uPuff.value=-TUBE*ease(p*1.35);
        edge.uniforms.uPuff.value=LINE-(TUBE+LINE)*ease(p*1.35);
        rim.visible=p<.74;
        star.scale.setScalar(STAR*(1+.5*sin(q*Math.PI))*(1-q*q*q));
        star.visible=q<1;
        star.rotation.set(0,star.rotation.y+.4,0);
        star.position.y+=.05*(1-q);
        glow.scale.setScalar(1+.8*out);
        glow.material.uniforms.uShow.value=(1+1.5*exp(-(((age-.1)/.09)**2)))*(1-ease(p*1.1));
        twinkle.material.uniforms.uPop.value=max(.001,p);
        return;
      }
      if(!next || k===index) next=star;
      // From afar everything is drawn a little larger, so that the shape reads on a small screen.
      root.scale.setScalar(bounce((reveal-gap)/6)*(1+.32*ease((gap-12)/16)));
      rim.visible=star.visible=true;
      rim.scale.setScalar(1+.012*sin(t*3));
      const far=ease((gap-10)/22);
      gold.uniforms.uPuff.value=0; edge.uniforms.uPuff.value=LINE*(1+1.3*far); outline.uniforms.uPuff.value=.055*(1+1.3*far);
      glow.scale.setScalar(1); glow.material.uniforms.uShow.value=1;
      twinkle.material.uniforms.uPop.value=0;
      // The star looks at the children, turns once around now and then, and rises above the riders' heads.
      const u=(t/5.2+k*.37)%1, twirl=ease((u-.86)/.14);
      star.position.set(0,.1*sin(2.2*t)+.55*ease((11-gap)/7),.1);
      star.rotation.set(.08*sin(1.7*t),TAU*twirl+.3*sin(1.4*t),.12*sin(2*t));
      star.scale.setScalar(STAR*(1+.05*sin(4.4*t)));
    });
    return next;
  };
}
