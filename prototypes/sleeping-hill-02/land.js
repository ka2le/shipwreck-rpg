// A high meadow on a fold of rising ground. The two tarns have level beds
// beneath their banks. Outside the fold the surrounding slopes remain still.
import * as T from 'three';
import { Geo, curve, lerp, smooth } from '../valley-01/util.js';

const spine = curve([
  [-50,-1],[-29,2],[-19,6],[-13,8.35],[-8,8.6],[-2,8.75],[3,10.96],
  [7,12.76],[10,12.9],[14,11.86],[22,7.48],[30,3.8],[36,2.4],[46,2],[60,0]
]);
const track = curve([[-4,-2.6],[5,-.83],[12,.87],[18,-.32],[26,-.77],[33,.38],[41,-.5]]);
export const path = (x,z) => Math.abs(x-track(z))+4*smooth(7,-1,z)+5*smooth(36,47,z);

export const pools = [
  { x:-6.6, z:-6.9, rx:4.7, rz:3.25, twist:.21 },
  { x: 6.2, z:-6.0, rx:4.1, rz:3.41, twist:-.13 }
];
export const poolRise = 1.45, poolLevel=7.86;

export function lift(x,z) {
  const edge = smooth(33,14,z) * smooth(-27,-14,z);
  const reach = 25.5 + 2.3*Math.sin(z*.15);
  return edge * smooth(reach,13,Math.abs(x)) * (poolRise + 2.45*smooth(-1,11,z));
}

export function breathing(time) {
  const phase=time%9.7;
  return smooth(0,3.8,phase)-smooth(4.05,9.3,phase);
}

// Grid cells stay small around the waterline and grow into the distance.
function axis(step) {
  const range=[0];
  let x=0;
  while(x<240) {
    x+=step+Math.max(0,x-14)*.025+Math.max(0,x-48)*.14;
    range.push(x);
  }
  return range.slice(1).reverse().map(v=>-v).concat(range);
}

function interval(values,x) {
  let a=0,b=values.length-1;
  while(b-a>1) {
    const m=(a+b)>>1;
    if(x<values[m]) b=m;
    else a=m;
  }
  return a;
}

export function landscape(root,noise,ground,step,shoreline) {
  function shore(x,z) {
    if(shoreline) return shoreline(x,z,noise);
    const p=pools[x<0?0:1];
    const u=(x-p.x)/p.rx, v=(z-p.z)/p.rz+u*p.twist;
    const d=Math.hypot(u,v);
    return d>2.2?d:d+.23*noise.n2(x*.32,z*.38)+.083*noise.n2(x*.62,z*.8)+.06*noise.n2(x*1.72,z*1.6);
  }

  function altitude(x,z) {
    const width=Math.abs(x), range=Math.hypot(x,z);
    const dale=-5+17*noise.fbm(x*.019,z*.023)+2.5*noise.fbm(x*.085,z*.095);
    if(range>79) return dale+smooth(79,132,range)*(14+21*noise.n2(x*.025,z*.016));
    const skirt=smooth(9,29,width+1.5*Math.sin(z*.23)+1.4*noise.n2(x*.12,z*.13));
    const meadow=spine(z)+(.26+smooth(.6,6,path(x,z))*1.65)*noise.fbm(x*.116,z*.105);
    const banks=1.35+6*noise.fbm(x*.05,z*.036)
      +smooth(23,43,width)*smooth(65,46,width)*(17+4*Math.cos(z*.13))
      +smooth(-26,-42,z)*smooth(-57,-44,z)*11;
    const slope=lerp(meadow,banks,Math.max(skirt,smooth(-15,-34,z)))
      +2*noise.fbm(x*.16,z*.26)*smooth(11,15,width)*smooth(31,21,width)
      +(.14+.24*smooth(.6,4,path(x,z)))*noise.fbm(x*.42,z*.4);
    if(width>16 || z<-14 || z>1) return lerp(slope,dale,smooth(50,79,range));
    const d=shore(x,z);
    // Enough rim remains for the water to stay contained even where a
    // peninsula almost reaches into the shallows.
    const bottom=poolLevel+Math.tanh((d-1)*2.1)*.92;
    return lerp(slope,bottom,smooth(1.66,1.13,d)*smooth(.12,.95,width));
  }

  const xs=axis(step), n=xs.length;
  const g=new Geo({aGround:4}), points=[], lifts=[];
  for(const north of xs) for(const x of xs) {
    const z=-north;
    points.push(x,altitude(x,z),z);
    lifts.push(lift(x,z));
  }
  g.surface(n,n,points,false,()=>[0,0],(i,j)=>{
    const x=xs[j], z=-xs[i], patch=noise.fbm(x*.37,z*.28);
    const worn=smooth(1.72,.23,path(x,z)+.45*noise.n2(x,z)+patch*.64);
    const damp=smooth(1.17,.98,shore(x,z));
    const moss=.83-.6*worn+.74*patch+.15*noise.n2(x*.98,z*.81)-damp
      +.47*noise.n2(x*.13,z*.16)*smooth(8,19,Math.abs(x));
    return [[Math.max(worn*.94,damp),.08+damp*.44,moss,1.13+patch*.65]];
  });

  // One relative shape key drives the slope, lighting normals and shadow.
  const geometry=g.build(), normals=geometry.attributes.normal;
  const positionDelta=[], normalDelta=[];
  for(let i=0,k=0;i<n;i++) for(let j=0;j<n;j++,k++) {
    const l=Math.max(0,j-1), r=Math.min(n-1,j+1);
    const a=Math.max(0,i-1), b=Math.min(n-1,i+1);
    const dx=(lifts[i*n+r]-lifts[i*n+l])/(xs[r]-xs[l]);
    const dz=(lifts[a*n+j]-lifts[b*n+j])/(xs[b]-xs[a]);
    positionDelta.push(0,lifts[k],0);
    normalDelta.push(-dx*normals.getY(k),0,-dz*normals.getY(k));
  }
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=[new T.Float32BufferAttribute(positionDelta,3)];
  geometry.morphAttributes.normal=[new T.Float32BufferAttribute(normalDelta,3)];
  geometry.computeBoundingSphere();
  const floor=new T.Mesh(geometry,ground);
  floor.name='Hillside';
  floor.renderOrder=-3;
  floor.receiveShadow=true;
  root.add(floor);

  // Sample the rendered triangles (including their diagonal) for the feet,
  // vegetation, stone and water. No second approximation on steep banks.
  const base=Float32Array.from(points.filter((v,i)=>i%3===1)), rise=Float32Array.from(lifts);
  function sample(field,x,z) {
    const i=interval(xs,-z), j=interval(xs,x), k=i*n+j;
    const u=(x-xs[j])/(xs[j+1]-xs[j]), v=(-z-xs[i])/(xs[i+1]-xs[i]);
    return u+v<=1 ? (1-u-v)*field[k]+u*field[k+1]+v*field[k+n]
      : (u+v-1)*field[k+n+1]+(1-u)*field[k+n]+(1-v)*field[k+1];
  }
  const height=(x,z)=>sample(base,x,z), swell=(x,z)=>sample(rise,x,z);
  const normal=(x,z)=>new T.Vector3(height(x-.22,z)-height(x+.22,z),.44,height(x,z-.22)-height(x,z+.22)).normalize();
  // The permanent shade right at each contact belongs to the soil and
  // travels with it even where the directional shadow ends.
  function shade(x,z,radius) {
    const light=geometry.attributes.aGround;
    for(let i=interval(xs,-z-radius);xs[i]<-z+radius;i++) {
      for(let j=interval(xs,x-radius);xs[j]<x+radius;j++) {
        const k=i*n+j, d=Math.hypot(xs[j]-x,xs[i]+z)/radius;
        if(d<1) light.setW(k,Math.min(light.getW(k),.16+1.12*smooth(.28,1,d)));
      }
    }
  }
  return {height,swell,normal,shore,shade,valleyX:()=>0,move:t=>{floor.morphTargetInfluences[0]=t;}};
}
