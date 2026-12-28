import * as T from 'three';
import { Geo, lerp, smooth } from '../../../valley-01/util.js';
import { lift, path, poolLevel, poolRise } from '../../../sleeping-hill-02/land.js';
import { shoreline } from '../../../sleeping-hill-03/spring.js';
import { hill, overlap } from './place.js';

// Keep the full resolution along the waterline. The shoulders need fewer
// triangles, and run out under the static floor on every side of the hill.
function axis(step) {
  const a=[0];
  for(let x=0;x<36;) {
    x+=step+Math.max(0,x-13)*.033;
    a.push(x);
  }
  return a.slice(1).reverse().map(x=>-x).concat(a);
}

export function hillside(root,land,material,quality) {
  const {noise}=land, shore=(x,z)=>shoreline(x,z,noise);
  const xs=axis({phone:.28,low:.22,high:.16}[quality]), n=xs.length;
  const g=new Geo({aGround:4}), rise=new Float32Array(n*n), points=new Float32Array(3*n*n);
  for(let i=0,k=0;i<n;i++) for(let j=0;j<n;j++,k++) {
    const x=xs[j], z=-xs[i], r=Math.hypot(x,z);
    const y=land.probe(hill.x+x,hill.z+z).y-hill.y;
    points[k*3]=x;
    points[k*3+1]=y+overlap(r)-.45*smooth(29,33,r);
    points[k*3+2]=z;
    rise[k]=lift(x,z)*smooth(30,18,r);
  }
  g.surface(n,n,points,false,()=>[0,0],(i,j)=>{
    const x=xs[j], z=-xs[i], patch=noise.fbm(x*.37,z*.28);
    const worn=smooth(1.7,.22,path(x,z)+.45*noise.n2(x,z)+patch*.64);
    const damp=smooth(1.17,.98,shore(x,z));
    const moss=.83-.6*worn+.71*patch+.15*noise.n2(x*.98,z*.81)-damp;
    const edge=smooth(19,31,Math.hypot(x,z));
    return [[Math.max(worn*.94,damp),.08+damp*.44,lerp(moss,.5+.45*noise.n2((x+hill.x)*.14+2,(z+hill.z)*.13-6),edge),
      lerp(1.08+patch*.65,.81,edge)]];
  });
  const geometry=g.build(), normals=geometry.attributes.normal;
  const displacement=new Float32Array(3*n*n), slope=new Float32Array(3*n*n);
  for(let i=0,k=0;i<n;i++) for(let j=0;j<n;j++,k++) {
    const l=Math.max(0,j-1), r=Math.min(n-1,j+1), a=Math.max(0,i-1), b=Math.min(n-1,i+1);
    displacement[k*3+1]=rise[k];
    slope[k*3]=-normals.getY(k)*(rise[i*n+r]-rise[i*n+l])/(xs[r]-xs[l]);
    slope[k*3+2]=-normals.getY(k)*(rise[a*n+j]-rise[b*n+j])/(xs[b]-xs[a]);
  }
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=[new T.BufferAttribute(displacement,3)];
  geometry.morphAttributes.normal=[new T.BufferAttribute(slope,3)];
  geometry.computeBoundingSphere();
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Breathing meadow';
  mesh.renderOrder=-3;
  mesh.receiveShadow=true;
  root.add(mesh);

  // Sample the same diagonal used by Geo.surface. Ground cover, shadows,
  // the soles of the walker and the water all read these two fields.
  function interval(x) {
    let a=0, b=n-1;
    while(b-a>1) {
      const m=(a+b)>>1;
      if(x<xs[m]) b=m;
      else a=m;
    }
    return a;
  }
  function sample(field,stride,offset,x,z) {
    const i=interval(-z), j=interval(x), k=(i*n+j)*stride+offset;
    const u=(x-xs[j])/(xs[j+1]-xs[j]), v=(-z-xs[i])/(xs[i+1]-xs[i]);
    const b=field[k+stride], c=field[k+n*stride];
    return u+v<=1 ? (1-u-v)*field[k]+u*b+v*c : (u+v-1)*field[k+(n+1)*stride]+(1-u)*c+(1-v)*b;
  }
  const height=(x,z)=>sample(points,3,1,x,z), swell=(x,z)=>sample(rise,1,0,x,z);
  const normal=(x,z)=>new T.Vector3(height(x-.22,z)-height(x+.22,z),.44,height(x,z-.22)-height(x,z+.22)).normalize();
  function shade(x,z,radius) {
    const light=geometry.attributes.aGround;
    for(let i=interval(-z-radius);xs[i]<-z+radius;i++) for(let j=interval(x-radius);xs[j]<x+radius;j++) {
      const k=i*n+j, d=Math.hypot(xs[j]-x,xs[i]+z)/radius;
      if(d<1) light.setW(k,Math.min(light.getW(k),.16+1.12*smooth(.28,1,d)));
    }
  }

  let breath=0;
  const here={};
  function surface(x,z) {
    const u=x-hill.x, v=z-hill.z, d2=u*u+v*v;
    if(d2>=31*31) return;
    here.y=hill.y+height(u,v)+breath*swell(u,v);
    if(d2>28*28) here.y=lerp(here.y,land.probe(x,z).y,smooth(28,31,Math.sqrt(d2)));
    here.level=shore(u,v)<1.22 ? hill.y+poolLevel+breath*poolRise : -Infinity;
    return here;
  }
  return {height,swell,normal,shore,shade,surface,move(t){mesh.morphTargetInfluences[0]=breath=t;}};
}
