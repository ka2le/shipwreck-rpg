import * as THREE from 'three';
import { TAU, Rand, Geo, clamp, lerp, place, smooth, wrapPi } from '../../../valley-01/util.js';
import { still, weathered } from './relics.js';
import { once, tier, furnish, settle, limb, sliver, snapped } from './deadwood.js';
import { dice } from './timber.js';

const V=THREE.Vector3, UP=new V(0,1,0), { abs, asin, atan2, cos, sin, exp, floor, hypot, max, min, round, sqrt, PI }=Math;
const heartwood=mats=>once(mats.bark,'heart',b=>weathered(b,{ dark:[.028,.019,.012], light:[.300,.205,.122], moss:.6 }));

// ======== the stump ========
// What stands is one wall in two halves that part for a way through and close again above it. Bark, heartwood,
// the two jambs and the broken crest share their edges point for point, so there is no gap to look into.
const APEX=4.25, DOOR=1.74, SOLE=-1.1; // top of both arches, half their width at the ground, how deep the wall goes

// Two halves meet above an arch. Give both sides of the seam the same normal.
function knit(geo, a, b, cols, from, rows) {
  const n=geo.n, share=(p,q)=>{ p*=3; q*=3; const x=n[p]+n[q], y=n[p+1]+n[q+1], z=n[p+2]+n[q+2], l=hypot(x,y,z)||1; n[p]=n[q]=x/l; n[p+1]=n[q+1]=y/l; n[p+2]=n[q+2]=z/l; };
  for (let i=from; i<rows; i++) { share(a+i*cols,b+i*cols+cols-1); share(a+i*cols+cols-1,b+i*cols); }
}

export function hollow(env) {
  const { noise:{ n3 }, Q, seed, mats }=env, R=Rand(seed*109+31), die=dice(seed*109+37), group=new THREE.Group(); group.name='hollow-stump';
  const bark=new Geo({aBark:4}), wood=new Geo({aBark:4}), lower=tier(Q,27,18,11), rows=lower+tier(Q,27,18,11), cols=tier(Q,84,54,30), seg=tier(Q,11,7,5);
  const FINS=[-.66,-.08,.56,PI-.62,PI+.06,PI+.70], BURLS=[[.55,3.1,.50,.26],[2.75,1.5,.42,.22],[3.50,4.7,.60,.30],[-.50,5.8,.45,.22]]; // angle, height, size, swell

  // The ways through look along z. x = cos, z = sin.
  const arch=h=>sqrt(1-clamp(h/APEX,0,1)**4.5), gape=(h,jamb)=>(DOOR+.05+.05*sin(h*2.3+jamb*1.9))*arch(h);
  const callus=(a,h)=>{ const x=abs(cos(a))*3.4, d=h<APEX ? max(0,x-DOOR*arch(h)) : hypot(x,h-APEX); return exp(-((d/.34)**2)); };
  const outer=(a,h)=>{
    const c=cos(a), s=sin(a), up=max(0,h); let fin=0, burl=0;
    for (const q of FINS) fin=max(fin,exp(-((wrapPi(a-q-.05*h)/.20)**2)));
    for (const [q,y,w,p] of BURLS) { const d=hypot(wrapPi(a-q)*3.4,h-y)/w; if (d<2.4) burl+=p*exp(-d*d); }
    return 3.42-.018*up+.11*n3(c*1.8+3,h*.24,s*1.8)+.055*sin(a*13+h*.16+2*n3(c*2,h*.2,s*2))+.05*n3(c*6,h*1.1,s*6)
      +exp(-up/1.25)*(.10+.85*fin)+.16*fin*exp(-up/4.5)+burl+.18*callus(a,h);
  };
  const inner=(a,h)=>{ const c=cos(a), s=sin(a); return 2.5+.025*max(0,h-4)+.075*sin(a*11+h*.35)+.10*n3(c*2.2,h*.3+9,s*2.2); };
  // It broke over slowly. One side kept its long fibres, the other tore off short, and two splits run down.
  const LANES=34, crest=a=>{
    const t=((a%TAU)+TAU)%TAU, u=t/TAU*LANES, k=floor(u); let h=5.9+2.7*(.5+.5*cos(t-.35))**1.5+.5*n3(cos(t)*1.7,3,sin(t)*1.7)+.95*die(k,5)*(1-u+k);
    for (const [q,w,d] of [[2.50,.10,2.2],[-.92,.07,2.1],[4.02,.15,1.5]]) h-=d*exp(-((wrapPi(t-q)/w)**2));
    return clamp(h,5.2,9.7);
  };
  const crestIn=a=>crest(a)-.24-.16*(1+n3(cos(a)*5,2,sin(a)*5));
  const at=(a,h,r)=>new V(cos(a)*r,h,sin(a)*r);

  // ---- both faces of the wall ----
  // Rows are level up to the arch and fan out to the crest above it. Each half turns about 0 or about PI.
  function face(geo, radius, top, within, uv, ex) {
    const halves=[0,1].map(k=>{
      const mid=k*PI, P=[], A=[];
      for (let i=0; i<rows; i++) {
        const h0=SOLE+(APEX-SOLE)*(1-(1-min(1,i/lower))**1.3), ends=[1,-1].map(s=>{
          let e=0; if (i<lower) for (let q=0; q<4; q++) e=asin(min(.95,gape(h0,k*2+(s>0 ? 0 : 1))/radius(mid+s*(PI/2-e),h0)));
          return mid+s*(PI/2-e);
        });
        if (within) ends.reverse();
        for (let j=0; j<cols; j++) { const a=lerp(...ends,j/(cols-1)), h=i<=lower ? h0 : lerp(APEX,top(a),(i-lower)/(rows-1-lower)), r=radius(a,h); P.push(cos(a)*r,h,sin(a)*r); A.push(a); }
      }
      const base=geo.count, of=(i,j)=>[A[i*cols+j],P[(i*cols+j)*3+1]];
      geo.surface(rows,cols,P,false,(i,j)=>uv(...of(i,j)),(i,j)=>[ex(...of(i,j))]);
      return { base, A, point:(i,j)=>new V().fromArray(P,(i*cols+j)*3) };
    });
    knit(geo,halves[0].base,halves[1].base,cols,lower,rows);
    return halves;
  }
  const shell=face(bark,outer,crest,false,(a,h)=>[a/TAU*17,h/2.3],(a,h)=>[.15+.45*smooth(2.4,0,h),lerp(.46,1,smooth(-.1,1.9,h)),.42*smooth(6.5,0,h)+.12*cos(a-2.4)+.04,.42]);
  const heart=face(wood,inner,crestIn,true,(a,h)=>[a/TAU*13,h/2.6],(a,h)=>{ // light comes down from the top and in at both ways
    const door=h<APEX ? exp(-max(0,abs(cos(a))*2.5-DOOR*arch(h))/.7) : 0;
    return [.60,min(1,lerp(.30,.96,smooth(2.2,8,h))*(.88+.12*sin(a*11))+.34*door),.30*smooth(2.4,-.2,h)+.18*door-.12,.45];
  });

  // ---- jambs ---- up one side, over and down the other; the wound has closed a little
  // Which end of which half stands at the right and at the left of each way.
  for (const [front,right,left] of [[true,[0,1],[1,-1]],[false,[0,-1],[1,1]]]) {
    const path=[]; for (let i=0; i<=lower; i++) path.push([...right,i]); for (let i=lower-1; i>=0; i--) path.push([...left,i]);
    const O=path.map(([k,s,i])=>shell[k].point(i,s>0 ? 0 : cols-1)), I=path.map(([k,s,i])=>heart[k].point(i,s>0 ? cols-1 : 0)), n=tier(Q,7,5,4), last=path.length-1, P=[], run=[0];
    const depth=d=>front ? 1-d/(n-1) : d/(n-1);
    O.forEach((p,q)=>{
      const a=O[max(0,q-1)], b=O[min(last,q+1)], l=hypot(b.x-a.x,b.y-a.y)||1; if (q) run.push(run[q-1]+p.distanceTo(a));
      for (let d=0; d<n; d++) { const t=depth(d), c=p.clone().lerp(I[q],t), swell=sin(PI*t)*(.045+.03*n3(run[q]*1.4,t*3,front ? 2 : 7)); P.push(c.x-(b.y-a.y)/l*swell,c.y+(b.x-a.x)/l*swell,c.z); }
    });
    wood.surface(path.length,n,P,false,(i,j)=>[depth(j)*1.05,run[i]/2.6],(i,j)=>[[.75,lerp(.96,.58,depth(j))*lerp(.6,1,smooth(-.1,.8,O[i].y)),lerp(.30,-.05,depth(j))+.16*smooth(1.2,0,O[i].y),.5]]);
  }

  // ---- the broken crest ----
  { const deep=[0,.32,.68,1], bases=[0,1].map(k=>{
      const P=[], A=shell[k].A, last=(rows-1)*cols;
      for (const t of deep) for (let j=0; j<cols; j++) { const a=A[last+j], p=shell[k].point(rows-1,j).lerp(heart[k].point(rows-1,cols-1-j),t); P.push(p.x,p.y+sin(PI*t)*(.06+.30*n3(cos(a)*9,t*4,sin(a)*9)),p.z); }
      const base=wood.count; wood.surface(4,cols,P,false,(i,j)=>[A[last+j]/TAU*20,deep[i]*.5],i=>[[1,[.95,1,.9,.8][i],.06,.6]]); return base;
    });
    knit(wood,bases[0],bases[1],cols,0,4);
  }

  // ---- torn fibre ----
  const tangent=a=>new V(-sin(a),0,cos(a));
  for (let i=0; i<tier(Q,110,60,24); i++) { // along the crest
    const a=R()*TAU, h=crest(a), r=lerp(inner(a,h),outer(a,h),R.range(.22,.85));
    sliver(wood,at(a,h-.55,r),at(a+R.range(-.05,.05),min(10.1,h+.12+1.3*R()**2.4),r+R.range(-.10,.20)),tangent(a),R.range(.035,.13),R.range(.015,.045));
  }
  const wall=()=>(R()<.5 ? 0 : PI)+R.range(-.58,.58); // clear of both ways
  for (let i=0; i<tier(Q,56,28,8); i++) { // lifting off the inner wall, where a hand would find them
    const a=wall(), h=R.range(.2,4.6), L=R.range(.4,1.5); sliver(wood,at(a,h,inner(a,h)+.03),at(a+R.range(-.03,.03),h+L,inner(a,h+L)-R.range(.03,.12)),tangent(a),R.range(.020,.065),.012,{ light:lerp(.5,.8,h/5), moss:-.1 });
  }
  for (let i=0; i<tier(Q,26,15,6); i++) { // strips of bark that let go at the lower end
    const a=wall()*1, h=R.range(2.4,5.0), L=R.range(.7,1.9), r=outer(a,h); sliver(bark,at(a,h,r-.02),at(a,h-L,outer(a,h-L)+R.range(.02,.10)),tangent(a),R.range(.07,.17),.020,{ light:.9, moss:.12, bow:.08 });
  }
  for (const z of [1,-1]) for (let i=0; i<tier(Q,9,6,3); i++) { // a few still hang in each arch, over head height
    const x=R.range(-.75,.75), a=z*(PI/2-asin(x/3.2)), y=APEX*(1-abs(x/DOOR)**2)**.222; if (y>3.55) sliver(wood,at(a,y+.12,3.0+R.range(-.35,.35)),at(a,max(3.14,y-R.range(.15,.7)),3.0+R.range(-.35,.35)),tangent(a),R.range(.02,.05),.012,{ light:.7 });
  }

  // ---- roots, and limbs that went before the crown did ----
  const strands=[], ferns=[], shelves=[], cushions=[];
  for (const q of FINS) {
    const n=tier(Q,10,7,5), L=R.range(1.7,2.4), w=R.range(.34,.48), ph=R()*TAU, line=[];
    for (let i=0; i<=n; i++) { const t=i/n; line.push(at(q+.16*sin(t*4+ph)*t,lerp(.55,-.80,t**.85)+.10*sin(t*8+ph)*t*(1-t),3.15+L*t)); }
    limb(bark,line,w,.10,seg,{ moss:.6 });
    const p=line[round(n*.45)], b=q+R.sign()*R.range(.5,.8), kid=[0,.35,.7,1].map(t=>new V(p.x+cos(b)*1.3*t,p.y-.62*t-.1*t*t,p.z+sin(b)*1.3*t)); limb(bark,kid,w*.5,.04,max(4,seg-3),{ moss:.5 });
    for (let k=0; k<tier(Q,5,3,1); k++) { const i=1+floor(R()*(n*.45)), e=line[i], r=lerp(w,.10,i/n); ferns.push(place(e.x+R.gauss()*.08,e.y+r*.82,e.z+R.gauss()*.08,R()*TAU,R.range(.8,1.7))); cushions.push(place(e.x,e.y+r*.95,e.z,R()*TAU,R.range(1.3,2.4),UP,1)); }
  }
  for (const [a,h,L,r] of [[-.35,6.2,1.5,.30],[2.95,4.6,1.1,.24],[.90,6.9,.8,.18]]) {
    const n=tier(Q,7,5,4), line=[]; for (let i=0; i<=n; i++) { const t=i/n; line.push(at(a+.10*t*t,h+L*(.42*t-.12*t*t),2.95+(L+.45)*t)); }
    limb(bark,line,r,r*.68,seg,{ moss:.45, flare:.6 }); snapped(wood,R,line[n],line[n].clone().sub(line[n-1]).normalize(),r*.68,tier(Q,10,7,5),.5);
    strands.push(place(line[n-1].x,line[n-1].y-r*.5,line[n-1].z,R()*TAU,1.3,null,0,R.range(.9,1.9)));
  }

  // ---- what has moved in ----
  for (let i=0; i<tier(Q,30,16,6); i++) { // over both ways, never lower than a raised arm
    const a=(i&1 ? 1 : -1)*PI/2+R.range(-.42,.42), h=R.range(4.45,5.1), l=min(R.range(.4,1.6),h-3.15), p=at(a,h,outer(a,h)-.02); strands.push(place(p.x,p.y,p.z,R()*TAU,R.range(.9,1.5),null,0,l));
  }
  for (let i=0; i<tier(Q,20,10,4); i++) { const a=R()*TAU, h=R.range(4.5,crestIn(a)-.3), p=at(a,h,inner(a,h)-.05); if (h>4.3) strands.push(place(p.x,p.y,p.z,R()*TAU,R.range(.9,1.7),null,0,min(R.range(.7,2.6),h-3.15))); }
  for (let i=0; i<tier(Q,12,7,3); i++) { // flights of fungus at hand and eye height, inside and out
    const within=i%3>0, a=wall(), h=R.range(.5,1.9);
    for (let k=0; k<3+floor(R()*3); k++) { const b=a+R.range(-.07,.07), y=h+k*R.range(.18,.30), p=at(b,y,within ? inner(b,y)+.03 : outer(b,y)-.05), s=within ? -1 : 1; shelves.push(place(p.x,p.y,p.z,atan2(cos(b)*s,sin(b)*s)+R.range(-.2,.2),R.range(.10,.32))); }
  }
  for (let i=0; i<tier(Q,70,32,8); i++) { // moss thickens on the fins
    const a=R.pick(FINS)+R.gauss()*.12, h=R.range(.15,1.5), p=at(a,h,outer(a,h)-.01), n=at(a+.02,h,outer(a+.02,h)).sub(at(a-.02,h,outer(a-.02,h))).cross(at(a,h-.05,outer(a,h-.05)).sub(at(a,h+.05,outer(a,h+.05)))).normalize();
    if (n.dot(at(a,0,1))<0) n.negate(); cushions.push(place(p.x,p.y,p.z,R()*TAU,R.range(1,2.2),n,1));
  }

  still(group,bark.build(),mats.bark,'stump-bark'); still(group,wood.build(),heartwood(mats),'stump-heartwood');
  return settle(group,1100,furnish(env,group,{ hanging:strands, 'limb-ferns':ferns, fungus:shelves, 'moss-cushions':cushions }));
}
