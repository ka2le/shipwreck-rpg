// Round lumps, limbs and turned shapes with painted corners, for the mat, the stars and the balloons. A corner
// colour's alpha says how much of the tint of its instance it takes: 0 none, .5 all of it.
import * as THREE from 'three';
import { Geo, Noise, TAU, clamp, smooth, sweep } from '../valley-01/util.js';

const V=THREE.Vector3, noise=Noise(77);
const { abs, cos, hypot, max, min, sin }=Math;
export const rgb=color=>new THREE.Color(color).toArray();

// Three's Lambert model with light that creeps around the edge of the shade and a rim of sky.
export function clay({rim='#cfeaff',rimK=.34,fog=true}={}) {
  const m=new THREE.MeshLambertMaterial({vertexColors:true,fog}), uRim={value:new THREE.Color(rim).multiplyScalar(rimK)};
  m.customProgramCacheKey=()=>'clay';
  m.onBeforeCompile=shader=>{
    shader.uniforms.uRim=uRim;
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      vColor=color;
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb*=mix(vec3(1.),instanceColor.rgb,min(1.,color.a*2.));
      #endif`);
    shader.fragmentShader='uniform vec3 uRim;\n'+shader.fragmentShader
      .replace('#include <color_fragment>','diffuseColor.rgb*=vColor.rgb;')
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float nl=dot(normal,directionalLights[0].direction);
        reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*RECIPROCAL_PI*max(0.,nl*.6+.4-max(nl,0.))*.55; }
      #endif
      reflectedLight.indirectDiffuse+=uRim*(diffuseColor.rgb*.7+.3)*pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);`);
  };
  return m;
}

export class Clay extends Geo {
  constructor() { super({color:4}); }

  // Lumps that lean into one another, each a cube blown up to a ball. Creases between lumps are shaded, and what lies inside a neighbour is left out.
  // list: [x,y,z,radius,(squash y),(squash z)]. paint(t,ao,x,y,z) gets the height 0..1 and returns rgba.
  puffs(list,{n=5,bump=.1,rough=1.7,grain=.62,paint,seed=0,crease=.5}={}) {
    let low=1e9,high=-1e9;
    for(const [,y,,r,sy=1] of list) { low=min(low,y-r*sy); high=max(high,y+r*sy); }
    const at=new V(), a=new V(), b=new V(), t1=new V(), t2=new V(), d=new V(), up=new V();
    const surface=(out,dir,i)=>{
      const [x,y,z,r,sy=1,sz=1]=list[i];
      const k=r*(1+(bump ? bump*noise.n3(dir.x*rough+i*7.3+seed,dir.y*rough+seed*1.7,dir.z*rough) : 0));
      return out.set(x+dir.x*k,y+dir.y*k*sy,z+dir.z*k*sz);
    };
    const depth=(p,i)=>{ // in radii outside the nearest neighbour, negative within it
      let out=9;
      list.forEach(([x,y,z,r,sy=1,sz=1],j)=>{ if(j!==i) out=min(out,hypot(p.x-x,(p.y-y)/sy,(p.z-z)/sz)/r-1); });
      return out;
    };
    for(let i=0;i<list.length;i++) for(let axis=0;axis<3;axis++) for(const sign of [1,-1]) {
      const base=this.count, u=(axis+1)%3, v=(axis+2)%3, hidden=[];
      for(let q=0;q<=n;q++) for(let p=0;p<=n;p++) {
        const e=[0,0,0];
        e[axis]=sign; e[u]=Math.tan((p/n*2-1)*Math.PI/4); e[v]=Math.tan((q/n*2-1)*Math.PI/4);
        d.set(...e).normalize();
        surface(at,d,i);
        up.set(abs(d.y)>.9 ? 1 : 0,abs(d.y)>.9 ? 0 : 1,0);
        t1.crossVectors(up,d).normalize(); t2.crossVectors(d,t1);
        surface(a,a.copy(d).addScaledVector(t1,.05).normalize().clone(),i).sub(at);
        surface(b,b.copy(d).addScaledVector(t2,.05).normalize().clone(),i).sub(at);
        a.cross(b).normalize();
        const out=list.length>1 ? depth(at,i) : 9, ao=1-crease*(1-smooth(-.04,.42,out));
        hidden.push(out<-.1);
        const color=paint(clamp((at.y-low)/(high-low),0,1),ao,at.x,at.y,at.z,a);
        const [s,w]=axis===1 ? [at.x,at.z] : [axis===0 ? at.z : at.x,at.y];
        this.v(at.x,at.y,at.z,a.x,a.y,a.z,s*grain,w*grain,color);
      }
      for(let q=0;q<n;q++) for(let p=0;p<n;p++) {
        const k=q*(n+1)+p, l=k+1, m=k+n+1, o=m+1;
        if(hidden[k] && hidden[l] && hidden[m] && hidden[o]) continue;
        if(sign>0) { this.tri(base+k,base+l,base+m); this.tri(base+l,base+o,base+m); }
        else { this.tri(base+k,base+m,base+l); this.tri(base+l,base+m,base+o); }
      }
    }
    return this;
  }

  ball(x,y,z,r,color,{sy=1,sz=1,n=4,alpha=0,sx=1}={}) {
    const c=[...rgb(color),alpha], first=this.p.length/3;
    this.puffs([[0,0,0,r,sy,sz]],{n,bump:0,paint:()=>c});
    for(let i=first;i<this.p.length/3;i++) { this.p[i*3]=x+this.p[i*3]*sx; this.p[i*3+1]+=y; this.p[i*3+2]+=z; }
    return this;
  }

  // A rounded limb along points [x,y,z,radius]. color may be a function of the way along, 0 to 1.
  limb(points,color,{sides=8,steps=10,alpha=0,flare=0}={}) {
    const line=new THREE.CatmullRomCurve3(points.map(([x,y,z=0])=>new V(x,y,z)));
    const row=line.getPoints(steps), last=points.length-1;
    const radius=t=>{ const k=min(t*last,last-1e-6), i=Math.floor(k); return points[i][3]+(points[i+1][3]-points[i][3])*(k-i); };
    const paint=typeof color==='function' ? color : (c=>()=>c)(rgb(color));
    sweep(this,row,(t,a)=>radius(t)*(1+flare*Math.exp(-t*9)*(1+.3*cos(a*5)))*(t>.999 ? .02 : 1),sides,
      (t,u,l)=>[u,l],t=>[[...paint(t),alpha]]);
    return this;
  }

  // A shape turned on its axis, from [radius, height] pairs.
  turned(profile,color,{sides=14,x=0,y=0,z=0,alpha=0}={}) {
    const P=[], paint=typeof color==='function' ? color : (c=>()=>c)(rgb(color));
    for(const [r,h] of profile) for(let i=0;i<sides;i++) { const a=-i/sides*TAU; P.push(x+r*cos(a),y+h,z+r*sin(a)); }
    this.surface(profile.length,sides,P,true,(i,j)=>[j/sides,i],i=>[[...paint(i/(profile.length-1),profile[i][1]),alpha]]);
    return this;
  }
}
