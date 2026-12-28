import * as T from 'three';
import { Geo, Rand, TAU, lerp, smooth, place, chunked } from '../valley-01/util.js';
import { AIR } from '../valley-01/materials.js';
import { mineral, stoneShape } from '../valley-sword-01/environment/valley/mineral.js';
import { lip } from './current.js';

export const stacks=[[-3.4,6.6,1.05,2.1],[4.3,-7.2,-1.45,2.45]];
const river=x=>.95*Math.sin(.28*x)+4.2*Math.sin(.057*x+.4);
const {abs,hypot,sin,cos,max,min}=Math;
export const path=(x,z)=>abs(x-2.3*sin(.27*(abs(z)-lip))*smooth(lip,28,abs(z)));

function axis(step) {
  const pos=[0];
  while(pos.at(-1)<230) {
    const d=pos.at(-1);
    pos.push(d+step+max(0,d-24)*.034+max(0,d-45)*.13);
  }
  return pos.slice(1).reverse().map(x=>-x).concat(pos);
}

function interval(xs,x) {
  let a=0,b=xs.length-1;
  while(b-a>1) {
    const m=(a+b)>>1;
    if(xs[m]<x) a=m;
    else b=m;
  }
  return a;
}

export function cliffs(root,mats,noise,Q) {
  const {fbm,n2}=noise;
  function edge(x,sign) {
    return lip+smooth(3.2,15,abs(x))*(4.2+3.1*n2(.19*x,sign)+1.2*sin(x*.42))+
      4.2*smooth(10,32,abs(x));
  }
  const room=(x,z)=>abs(z)-edge(x,Math.sign(z));

  function height(x,z) {
    const d=hypot(x,z), shoulder=room(x,z);
    const rough=smooth(.2,8,shoulder+abs(x)*.68);
    const slope=rough*(2.5*fbm(x*.067,z*.095)+.47*fbm(x*.5,z*.5)+.14*n2(.98*x,1.12*z));
    const rim=slope+smooth(3,19,shoulder)*(2+3*sin(.18*x)+1.8*fbm(.19*x,.21*z));
    const bank=abs(z-river(x));
    const gorge=-37.5+smooth(2.4,11,bank+n2(x*.36,z))*(9+14*fbm(.14*x,.14*z));
    const spur=lerp(rim,gorge,smooth(-.23,-4.4-.9*n2(x*.48,z*.24),shoulder));
    const hill=-24+52*fbm(x*.024,z*.015)+6*fbm(x*.21,z*.21)
      +smooth(10,50,bank)*(25+23*noise.ridge(x*.024,z*.034,4));
    const opening=smooth(47,11,abs(x))*smooth(41,67,-z);
    return lerp(spur,hill-32*opening,smooth(38,79,d));
  }

  const xs=axis(Q.step), n=xs.length, points=[], g=new Geo({aGround:4});
  for(const north of xs) for(const x of xs) points.push(x,height(x,-north),-north);
  g.surface(n,n,points,false,()=>[0,0],(i,j)=>{
    const x=xs[j],z=-xs[i], patch=fbm(x*.27,z*.42);
    const wear=smooth(2,.16,path(x,z)+.4*n2(x,z)+patch*.53);
    const green=.91-.63*wear+.68*patch+.21*n2(.84*x,z);
    return [[wear,.08,green,(1.08+patch*.65)*(.57+.43*smooth(-9,-.6,room(x,z)))]];
  });
  const floor=new T.Mesh(g.build(),mats.ground);
  floor.receiveShadow=true;
  floor.renderOrder=-2;
  root.add(floor);

  // The actual triangles, down to which side of a diagonal the boot is on.
  const positions=floor.geometry.attributes.position;
  function at(x,z) {
    const i=interval(xs,-z), j=interval(xs,x), k=i*n+j;
    const u=(x-xs[j])/(xs[j+1]-xs[j]), v=(-z-xs[i])/(xs[i+1]-xs[i]);
    return u+v<=1 ? (1-u-v)*positions.getY(k)+u*positions.getY(k+1)+v*positions.getY(k+n)
      : (u+v-1)*positions.getY(k+n+1)+(1-u)*positions.getY(k+n)+(1-v)*positions.getY(k+1);
  }
  function shade(x,z,radius) {
    const light=floor.geometry.attributes.aGround;
    for(let i=interval(xs,-z-radius);xs[i]<-z+radius;i++) {
      for(let j=interval(xs,x-radius);xs[j]<x+radius;j++) {
        const k=i*n+j,d=hypot(xs[j]-x,xs[i]+z)/radius;
        if(d<1) light.setW(k,min(light.getW(k),.2+smooth(.26,1,d)));
      }
    }
  }
  const normal=(x,z)=>new T.Vector3(at(x-.19,z)-at(x+.19,z),.38,at(x,z-.19)-at(x,z+.19)).normalize();
  return {height:at,normal,shade,room,edge,valleyX:()=>0};
}

// Exposed faces follow one tilted bed. Narrow, deeply cut flutes run the
// length of the towers while shorter seams break off in ledges.
function tower(geo,noise,r,x,z,y,w) {
  const rows=24,cols=18,p=[],fault=[],turn=r()*TAU;
  for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) {
    const angle=-j*TAU/cols,u=cos(angle),v=sin(angle);
    const t=i/(rows-1),h=lerp(-38,y,t),k=turn+angle;
    const rock=noise.n3(3*u+x,h*.11,3*v+z), seam=noise.n2(h*.56,u+v*.45);
    const split=smooth(.50,.97,sin(k*6+.08*h+sin(k*4))+.5*rock);
    const radius=(w+3.7*(1-t))*(1+.12*rock+.09*seam-.25*split+.07*cos(9*k))
      *(1-smooth(.91,1,t));
    const px=x+u*radius+.39*sin(h*.31),pz=z+v*radius;
    const py=h+radius*(.21*rock+.14*v)+.25*seam;
    p.push(px,py,pz);
    fault.push([py*.8+.28*pz+.18*px,split,.19+.27*rock,.57+.43*t]);
  }
  geo.surface(rows,cols,p,true,()=>[0,0],(i,j)=>[fault[i*cols+j%cols]]);
}

export function stone(env,obstacles) {
  const {root,terrain,noise,mats,Q}=env;
  const r=Rand(5165), mat=mineral(mats.rock), chambers=new Geo({aFault:4});
  const shapes=[0,1,2].map(i=>({geo:stoneShape(noise,53+i,8,13),blocks:[]}));
  const gravel={geo:stoneShape(noise,508,4,7),blocks:[]};
  function block(x,y,z,w,h,d) {
    const list=w<.28?gravel:r.pick(shapes);
    const m=place(x,y,z,r()*TAU,w,null,0,h,d);
    if(w<.11 && Q.name!=='high') return;
    list.blocks.push({x,z,m});
  }
  for(const sign of [-1,1]) {
    for(let x=-42;x<42;x+=r.range(1.34,2.9)) {
      const z=terrain.edge(x,sign)*sign;
      const h=terrain.height(x,z+sign*.36),w=r.range(1.6,3.8);
      tower(chambers,noise,r,x,z-sign*w*.44,h-.81-w*.39,w);
      for(let j=0;j<5;j++) {
        const a=x+r.gauss()*1.8,b=sign*terrain.edge(a,sign),k=r.range(.36,1.55);
        block(a,h-.51-k*.86,b-sign*.58,k,k*.88,k*1.35);
      }
    }
  }
  for(const [x,z,y,w] of stacks) {
    tower(chambers,noise,r,x,z,y,w);
    block(x,y-.97,z,w,1.05,w);
    for(let j=0;j<12;j++) {
      const a=j*TAU/12;
      block(x+cos(a)*w*.73,y-r.range(.6,2.9),z+w*.72*sin(a),.92,1.25,1.25);
    }
  }
  const walls=new T.Mesh(chambers.build(),mat);
  walls.castShadow=walls.receiveShadow=true;
  walls.renderOrder=-3;
  root.add(walls);

  for(let i=0;i<1950;i++) {
    const x=r.range(-27,27),z=r.sign()*(terrain.edge(x,1)+r.range(.18,20));
    if(terrain.room(x,z)<.16) continue;
    const w=i<142 && abs(x)>6?r.range(.45,1.63):.039+.29*r()**3;
    const h=w*r.range(.62,1.25);
    if(path(x,z)<.97 && w>.1) continue;
    block(x,terrain.height(x,z)-h*.4,z,w,h,w*1.17);
    if(w>.23) terrain.shade(x,z,w*1.67);
    if(w>.54) obstacles.push({x,z,radius:w+.13});
  }
  for(const {geo,blocks} of [...shapes,gravel]) {
    chunked(root,geo,mat,blocks,18,{cast:geo!==gravel.geo,order:-2});
  }
}

// Water and bare stone interrupt the dark drop between the trees. The
// nearest flanks frame it when looking over either edge of the current.
export function rapids({shared,root}) {
  const g=new Geo();
  for(let i=0;i<=200;i++) {
    const x=i-100;
    for(const sign of [-1,1]) {
      g.v(x,-33.5,river(x)+sign*6.8,0,1,0,x,sign);
    }
    const k=2*i;
    if(i>0) {g.tri(k-2,k-1,k);g.tri(k,k-1,k+1);}
  }
  const water=new T.ShaderMaterial({
    uniforms:shared,
    vertexShader:`
      varying vec3 p;
      varying vec2 along;
      void main(){
        p=position;
        along=uv*vec2(.13,2.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${AIR}
      varying vec3 p;
      varying vec2 along;
      uniform float uTime;
      uniform sampler2D uNoise;
      void main(){
        vec2 st=along-vec2(uTime*.17,0.);
        vec2 flow=texture2D(uNoise,st*.35).rg-.5;
        float white=texture2D(uNoise,.75*st+.19*flow).b;
        float foam=smoothstep(.61,.81,white+.032*abs(st.y));
        vec3 pool=mix(vec3(.017,.106,.1),vec3(.105,.326,.3),flow.x+.5);
        gl_FragColor=vec4(groveAir(mix(pool,vec3(.38,.57,.53),foam),p),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  root.add(new T.Mesh(g.build(),water));
}
