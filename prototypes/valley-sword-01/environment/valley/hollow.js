import * as THREE from 'three';
import { TAU, Rand, Geo, lerp, place, smooth, sweep } from '../../../valley-01/util.js';
import { leafBlade, twig } from '../../../valley-01/foliage.js';
import { still } from './relics.js';
import { once, tier, furnish, settle, limb, sliver, snapped } from './deadwood.js';
import { HOLLOW } from './gorge.js';
import { swap } from './ground.js';
import { husk } from './hollow-wall.js';

const V=THREE.Vector3, UP=new V(0,1,0), { abs, atan2, cos, sin, max, min, round }=Math;

// aBark holds loss of bark, open sky, moss and depth of rot. The softer
// parts have gone first, exposing streaks of amber wood beside dark checks.
function punkwood(base) {
  const m=base.clone(), key=base.customProgramCacheKey()+'-punkwood';
  m.customProgramCacheKey=()=>key;
  m.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile(shader,renderer);
    swap(shader,'fragmentShader','diffuseColor.rgb = mix(cB, cM, mw);',`
      vec4 grain = texture2D(uNoise,vUv0*vec2(1.6,.47));
      vec4 pits = texture2D(uNoise,vUv0*vec2(8.7,3.8));
      vec4 pores = texture2D(uBark,vUv0*vec2(7.14,3.15)+grain.gb*.026);
      float streak = (grain.g-.5)*.81 + (pits.r-.5)*.29;
      float stripped = smoothstep(.44,.77,vB.x + streak - (b1.a-.42)*.32);
      float stain = smoothstep(.21,.79,vB.w + streak*.71 + (bz.r-.5)*.48);
      float rot = smoothstep(.19,.62,grain.a*.61 + pits.g*.39 + (streak-.22)*.45);
      vec3 heart = mix(vec3(.073,.028,.012),vec3(.409,.216,.088),rot);
      heart = mix(heart,vec3(.245,.159,.098),.69*smoothstep(.27,.78,bz.b));
      heart *= .11 + .59*fiber.r + grain.r*.58 + .53*pits.b;
      heart *= .47 + .59*smoothstep(.08,.51,b2.r + (pits.b-.5)*.53);
      vec3 wood = mix(cB*vec3(1.36,1.1,.94),heart,stripped);
      wood *= .58 + .43*pores.a + .59*pores.r;
      float fissure = 1.-smoothstep(.085,.24,b1.a+.23*(pits.r-.5)+.28*(pores.a-.5));
      wood *= 1.-.69*fissure;
      wood = mix(wood,vec3(.183,.18,.112),.63*smoothstep(.69,.84,bz.b+.21*(grain.r-.5)+.18*(pores.a-.5)));
      wood *= mix(vec3(1.),vec3(.21,.16,.13),stain);
      mw = smoothstep(.39,.76,bWN.y*.31 + vB.z + (bz.g-.5)*1.12 + (bm.a-.48)*.74 + (pits.g-.5)*.27);
      diffuseColor.rgb = mix(wood,cM*vec3(1.18,1.24,1.07),mw) * mix(.43,1.,vB.y);
      bk.gb = mix(b1.gb+.33*(fiber.gb-.5),vec2(.5)+(fiber.gb-.5)*.48,stripped)+.19*(pores.gb-.5);
      bk.a = mix(b1.a,.34+.53*rot,stripped);`);
    swap(shader,'fragmentShader','#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.directDiffuse *= mix(.18,1.,vB.y);`);
  };
  return m;
}

// The root crowns start high in the flutes and divide as they reach the
// ground. A few have lifted clear of the soil. Others run under the path.
const ROOTS=[
  [.64,[[-2.2,3.54,1.99],[-2.56,2.52,2.22],[-2.55,1.68,2.65],[-2.92,.93,3.23],[-3.61,.46,3.72],[-4.23,.12,4.52],[-5.72,-.38,4.91]]],
  [.43,[[-2.42,2.1,2.03],[-2.1,1.46,2.72],[-2.08,.82,3.38],[-1.85,.45,4.13],[-2.22,.19,4.92],[-1.75,-.26,6.51]]],
  [.57,[[1.98,3.37,2.11],[2.43,2.01,2.37],[2.64,1.17,2.99],[2.41,.63,3.86],[2.67,.24,4.64],[3.77,-.32,5.63]]],
  [.64,[[2.91,2.95,.11],[3.38,1.71,.66],[3.94,.97,.99],[4.54,.48,.51],[5.18,.19,.4],[6.88,-.39,.88]]],
  [.47,[[-2.85,3.51,.60],[-3.36,2.22,.51],[-3.66,1.06,-.22],[-4.5,.49,-.56],[-5.1,.18,-1.47],[-6.43,-.31,-1.54]]],
  [.59,[[-1.92,2.73,-2.14],[-2.54,1.66,-2.39],[-2.72,1.19,-3.15],[-3.11,.48,-4.12],[-3.26,.09,-5.22],[-4.48,-.4,-5.88]]],
  [.61,[[2.37,3.13,-1.65],[2.36,2.21,-2.41],[2.14,1.4,-2.88],[2.41,.61,-3.66],[3.08,.27,-4.04],[3.27,-.35,-5.94]]],
];
// Lopped leaders and the last crooked bough. A few broken rests remain
// where the branch forked. All of these grow clear of the walker.
const LIMBS=[
  [.68,.27,[[-2.24,3.19,1.89],[-2.87,3.89,2.09],[-3.79,4.16,2.21],[-4.59,4.81,2.03],[-4.88,5.57,1.59],[-5.58,6.42,1.36]]],
  [.29,.093,[[-4.21,4.7,2.18],[-4.39,5.42,2.37],[-4.21,6.05,2.62],[-4.39,6.77,2.9]]],
  [.23,.052,[[-4.58,4.79,1.98],[-5.49,4.97,2.37],[-6.04,5.46,2.31],[-6.79,5.4,2.1]]],
  [.47,.33,[[2.32,3.81,1.88],[2.61,4.42,2.34],[2.85,4.72,2.82],[2.97,5.04,3.06]]],
  [.54,.21,[[2.11,4.51,-1.85],[2.78,5.31,-2.11],[3.03,6.02,-2.91],[3.64,6.79,-3.05],[3.77,7.88,-3.43]]],
  [.38,.16,[[-2.5,3.31,-1.64],[-2.84,3.69,-2.26],[-3.41,4.35,-2.63]]],
];
const line=(pts,n)=>new THREE.CatmullRomCurve3(pts.map(p=>new V(...p))).getPoints(n);
// Start the cross section buried in the sapwood. A flared cylinder
// extending all the way through would leave an open end inside the stump.
function flare(geo,path,base,end,seg,moss) {
  sweep(geo,path,(t,a)=>{
    const start=lerp(.08,1.08,smooth(0,.27,t))*(1+.11*sin(t*16)*sin(t*3.14));
    return lerp(base,end,t)*start*(1+.11*sin(3*a+5*t)+.079*sin(7*a-7*t));
  },seg,(t,u,l)=>[u*round(base*6)+.072*sin(t*7),l/2.1],(t,a)=>{
    const top=.5+.5*cos(a);
    return [[.14+.09*sin(a*4+t*8),(.61+.39*top)*lerp(.53,1,smooth(0,.39,t)),moss*(.57+.43*top),.09]];
  });
}
const sideOf=n=>new V(-n.z,0,n.x).normalize();

// In the middle of the floor the roots have risen around the point of a sword and closed into a knot. It is low and
// nothing solid, so nobody stumbles on the way through. finds/heartwood.js knows what stands in it.
export const SEAT={ height:.34, reach:.62 };
function seat(R,ground,seg,steps) {
  const knot=new Geo({aBark:4}), turns=max(18,seg*4), rows=[[.86,-.17],[.7,-.03],[.58,.07],[.5,.15],[.43,.22],[.34,.285],[.23,.325],[.13,.335],[.055,.3],[.012,.2]], P=[];
  // Old burls bulge where the bark has closed over a wound, with folds running up to the blade.
  const lump=(a,k)=>1+.15*sin(a*3+k*1.1)+.1*sin(a*5-k*1.7+1)+.055*sin(a*11+k*3), fold=(a,k)=>.03*sin(a*7+k*2.3)+.018*sin(a*13-k*4);
  rows.forEach(([r,h],k)=>{ const t=k/(rows.length-1); for(let j=0;j<turns;j++) {
    const a=-j/turns*TAU, q=r*(1+(lump(a,t)-1)*(1-t*.7));
    P.push(cos(a)*q,h+ground(cos(a)*q,sin(a)*q)*max(0,1-k/4)+fold(a,t)*(k>0 && k<8 ? 1 : .3),sin(a)*q);
  } });
  knot.surface(rows.length,turns,P,true,(i,j)=>[j/turns*4,rows[i][1]*1.3+i*.07],(i,j)=>[[i>5 ? .95 : .3+.24*sin(j*1.7+i),i>7 ? .3 : .7+.04*i,i>5 ? .05 : .46-.05*i+.2*sin(j*.9),i>7 ? .8 : .24]]);
  // Stout roots reach in from all sides. Some fork before they go under the floor.
  const root=(a,out,turn,w,from=.24)=>{
    const pts=[];
    for(const t of [0,.16,.36,.62,1]) {
      const q=a+turn*(1-t)*(1-t)*1.2-turn*.5*t, r=lerp(from,out,t), x=cos(q)*r, z=sin(q)*r;
      pts.push(new V(x,ground(x,z)+lerp(.2,-w*.9,t**.7)+.03*sin(t*9+a*3),z));
    }
    const line=new THREE.CatmullRomCurve3(pts).getPoints(steps);
    limb(knot,line,w,w*.3,seg,{moss:.42,flare:.5});
    return line;
  };
  for(const [a,out,turn,w] of [[.35,1.75,.5,.15],[1.35,1.2,-.6,.11],[2.2,1.62,.35,.16],[3.25,1.3,-.4,.12],[4.05,1.85,.55,.14],[5.15,1.25,-.35,.13],[5.8,1.5,.6,.1]]) {
    root(a+R.range(-.1,.1),out,turn,w);
    if(w>.12) root(a+turn*.3,out*.72,-turn*1.3,w*.62,.4);
  }
  return knot;
}

export function hollow(env) {
  const {Q,seed,mats,land,solids}=env, group=new THREE.Group(), R=Rand(seed*109+31);
  group.name='hollow-stump';
  const bark=new Geo({aBark:4}), wood=new Geo({aBark:4}), ivy=new Geo({aFx:4});
  const wall=husk(env,bark,wood,R), seg=tier(Q,11,8,6), steps=tier(Q,17,13,9);
  const hanging=[], ferns=[], shelves=[], cushions=[], litter=[];
  const hang=(p,length)=>hanging.push(place(p.x,p.y,p.z,R()*TAU,R.range(1.05,1.74),null,0,length));
  const fern=(p,size)=>ferns.push(place(p.x,p.y-.03,p.z,R()*TAU,size));
  const moss=(p,n,size)=>cushions.push(place(p.x,p.y,p.z,R()*TAU,size,n,1,size*.83));
  // Local +z runs up the trail, toward the approach.
  const ground=(x,z)=>land.height(HOLLOW.x+z,HOLLOW.z-x)-HOLLOW.y;

  for (const [w,pts] of ROOTS) {
    const path=line(pts.map(([x,h,z])=>[x,h+ground(x,z)*smooth(1.06,0,h),z]),steps);
    flare(bark,path,w,.07,seg,.69);
    // Only the high projecting knees extend the solid arcs in landmarks.js.
    // Use fixed control points for collision, independent of tessellation.
    for (const [x,h,z] of pts) {
      if (h>.35 && h<1.6) solids.add(HOLLOW.x+z,HOLLOW.z-x,min(w*.85,h*.72)).hold=true;
    }
    // Low enough to step or climb over from there on.
    const low=path.map((p,i)=>[HOLLOW.x+p.z,HOLLOW.y+p.y,HOLLOW.z-p.x,lerp(w,.07,i/steps)]).filter(([x,y,z])=>y-land.height(x,z)<1.6);
    if (low.length>1) land.holds?.limb(low);
    for (const sign of [-1,1]) {
      const t=sign<0?.59:.71, p=path[round(steps*t)], a=atan2(p.z,p.x)+sign*R.range(.54,1.02);
      const points=[p];
      for (const u of [.22,.48,.73,1]) {
        const x=p.x+u*cos(a)*2.21+.19*sin(u*6.28), z=p.z+u*sin(a)*1.98-.14*sin(u*7.6);
        points.push(new V(Math.sign(p.x)*max(1.39,abs(x)),lerp(p.y,ground(x,z)-.23,u**.76)+.09*sin(8*u),z));
      }
      limb(bark,points,w*.35,.026,seg-2,{moss:.51});
    }
    for (let k=0;k<tier(Q,6,4,3);k++) {
      const i=round(steps*R.range(.41,.83)), p=path[i].clone(), r=lerp(w,.07,i/steps);
      p.y+=r*.83;
      if (k<2) fern(p,R.range(1.14,1.93));
      moss(p,UP,R.range(1.71,2.62));
    }
  }

  for (const [base,end,pts] of LIMBS) {
    const path=line(pts,steps), tip=path.at(-1), d=tip.clone().sub(path.at(-2)).normalize();
    if (base>.3) flare(bark,path,base,end,seg,.51);
    else limb(bark,path,base,end,seg,{moss:.47});
    snapped(wood,R,tip,d,end,tier(Q,11,8,5),end*2.7);
    for(let i=0;i<tier(Q,7,5,3);i++) {
      const j=round(steps*R.range(.25,.89)), p=path[j].clone(), r=lerp(base,end,j/steps);
      hang(p,R.range(.76,2.45));
      if (base<.3) continue;
      p.y+=r*.9;
      if(i<2) fern(p,R.range(.84,1.73));
      moss(p,UP,R.range(1.55,2.52));
    }
  }

  // Delaminating heartwood. The split runs down the grain and curves
  // free of the wall at its lower end, leaving a short fan of splinters.
  for (const [inside,side,t,h,len,w] of [
    [false,-1,.082,4.81,2.52,.23],[false,1,.083,5.24,2.46,.27],
    [false,1,.18,4.1,1.52,.21],[false,-1,.93,3.98,1.46,.16],
    [true,-1,.32,4.79,2.84,.22],[true,-1,.51,4.2,1.7,.14],
    [true,1,.43,4.57,2.11,.27],[true,1,.91,4.36,1.77,.16],
  ]) {
    const {p,n}=wall(inside,side,h,t), q=wall(inside,side,h-len,t), across=sideOf(n);
    p.addScaledVector(n,-.17);
    for(let i=0;i<tier(Q,8,6,4);i++) {
      const along=R.range(-1,1)*w, a=p.clone().addScaledVector(across,along);
      const b=q.p.clone().addScaledVector(sideOf(q.n),along).addScaledVector(q.n,R.range(.08,.27));
      b.y=max(inside?2.27:1.55,b.y+R.range(-.36,.5));
      sliver(i%3?wood:bark,a,b,across,w*R.range(.33,.86),.062,{light:inside?.72:.87,bow:R.range(-.1,.17)});
    }
  }

  // Tufts grow in the same cracks as old bracket fungi. Use the mesh
  // normals for placement so even the phone mesh supports every shelf.
  for(const [inside,s,t,h,size] of [
    [false,-1,.065,1.64,.35],[false,1,.12,2.18,.27],[false,-1,.82,1.29,.29],
    [true,-1,.77,1.26,.33],[true,1,.21,1.81,.27],[true,1,.61,.53,.29],
  ]) {
    for(let i=0;i<tier(Q,7,5,3);i++) {
      const {p,n}=wall(inside,s,h+i*.156,t+.028*sin(i*1.58));
      const yaw=atan2(n.x,n.z)+R.range(-.17,.17), r=size*R.range(.62,1.14);
      shelves.push(place(p.x,p.y,p.z,yaw,r,null,0,r*.75));
      if(i===2 && !inside) fern(p,1.14);
      moss(p,n,2.14);
    }
  }

  // Ivy trails off the upper lip in loose, overlapping colonies. A few
  // tufts catch on the splintered inner face, out of the walking line.
  for(const [inside,s,t,h,len] of [
    [false,-1,.035,3.96,2.08],[false,-1,.097,5.24,2.63],[false,1,.07,4.03,1.24],
    [false,1,.166,4.22,1.87],[true,-1,.92,3.51,.94],[true,1,.91,4.12,1.47],
    [false,-1,.9,4.85,1.38],[false,1,.97,4.48,1.18],[true,-1,.24,4.73,2.41],
    [true,1,.73,5.21,2.25],[true,-1,.64,4.24,1.63],
  ]) {
    const {p,n}=wall(inside,s,h,t), cross=sideOf(n);
    if (!inside || h>3.7) fern(p,R.range(.86,1.77));
    if(!inside && s<0) fern(p,R.range(.65,1.46));
    for(let k=0;k<tier(Q,5,4,3);k++) {
      const root=p.clone().addScaledVector(cross,R.gauss()*.14);
      hang(root,min(p.y-2.27,len*R.range(.46,1.13)));
      moss(root,n,R.range(1.4,2.74));
      if (k>=tier(Q,4,3,2)) continue;
      const vine=[], length=min(p.y-2.42,len*R.range(.71,1.12)), count=max(5,round(length*7)), drift=R.gauss()*.41;
      for(let j=0;j<=count;j++) {
        const u=j/count, q=p.clone().lerp(root,min(1,u*7));
        q.addScaledVector(cross,u*drift+.063*sin(u*7+k)).addScaledVector(n,.22*smooth(0,.3,u));
        q.y-=length*u; vine.push(q);
        if (!j) continue;
        const dir=cross.clone().multiplyScalar((j%2?1:-1)*R.range(.23,.94)).addScaledVector(n,.47);
        dir.y=R.range(-1.1,-.28);
        const size=R.range(.121,.22)*(1-.32*u), tone=R();
        leafBlade(ivy,R.pick(['ivyA','ivyB']),q,dir,size,size,1,{face:n,droop:.12,roll:R.gauss()*.42},v=>[[(u+v)*.19,tone,.71+.29*v,0]]);
      }
      twig(ivy,vine,.012,.004,3,u=>[[u*.19,.28,.66,0]]);
    }
  }

  // Inside, piles of leaves and shed wood collect against the roots.
  for (const s of [-1,1]) {
    const path=line(s<0
      ? [[-1.42,-.33,-3.61],[-1.85,.034,-1.86],[-2.09,.29,-.77],[-2.65,.17,.1],[-2.05,.11,1.16],[-1.53,-.25,2.68]]
      : [[1.87,-.31,-3.2],[1.92,.17,-1.26],[2.24,-.11,-.33],[2.14,.28,.8],[1.95,.1,1.43],[1.61,-.27,3.08]],steps);
    limb(bark,path,.31,.14,seg,{moss:.64});
    for(let k=0;k<tier(Q,40,25,14);k++) {
      const t=R.range(.16,.84), p=path[round(t*steps)].clone();
      p.x-=s*R.range(.18,.92);
      p.y=ground(p.x,p.z)+.018;
      litter.push(place(p.x,p.y,p.z,R()*TAU,R.range(.89,1.24)));
      if(k%3===0) {
        const q=p.clone().add(new V(s*R.range(.13,.46),R.range(-.025,.11),R.range(-.42,.58)));
        sliver(wood,p,q,new V(.37,0,.91),R.range(.048,.16),.055,{light:.56,moss:.22});
      }
      if(k%6===0) {
        p.x+=s*.31;
        fern(p,R.range(.79,1.75)); moss(p,UP,2.33);
      }
    }
  }

  // Moonbells have led the walker here and stand round the knot.
  const bells=[];
  for (let i=0;i<tier(Q,17,13,8);i++) {
    const a=R()*TAU, r=R.range(.5,1.45), x=cos(a)*r, z=sin(a)*r;
    bells.push(place(x,ground(x,z)-.02,z,R()*TAU,R.range(.5,.95)));
  }

  const material=once(mats.bark,'punkwood',punkwood);
  still(group,seat(R,ground,seg,steps).build(),material,'stump-seat');
  still(group,bark.build(),material,'stump-bark');
  still(group,wood.build(),material,'stump-heartwood');
  const small=furnish(env,group,{ hanging, 'limb-ferns':ferns, fungus:shelves, 'moss-cushions':cushions, 'fallen-leaves':litter, moonbell:bells });
  small.push(still(group,ivy.build(),mats.ivy,'stump-ivy',{cast:false,order:1}));
  return settle(group,1100,small);
}
