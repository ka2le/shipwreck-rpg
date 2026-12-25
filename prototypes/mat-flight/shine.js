// What glitters: glossy gold, soft glows and sparkles. None of it depends on the light of a course, so the
// ring and the star look the same under water, in the snow and in the autumn wood.
import * as THREE from 'three';
import { Rand, TAU } from '../valley-01/util.js';
import { Clay, rgb } from './clay.js';

export const beat={value:0}; // seconds, shared by everything that twinkles
const display='\n#include <colorspace_fragment>\n'; // an include needs a line of its own

// Lit from above in the camera's own frame. puff draws the back of a slightly larger copy as an outline.
export function gloss({puff=0,ink='#8f4308',shade='#e58a2e',shine=.75,side}={}) {
  return new THREE.ShaderMaterial({
    name:'gloss',vertexColors:true,toneMapped:false,fog:false,side:side ?? (puff ? THREE.BackSide : THREE.FrontSide),
    defines:puff ? {OUTLINE:''} : {},
    uniforms:{uTime:beat,uPuff:{value:puff},uInk:{value:new THREE.Color(ink)},uShade:{value:new THREE.Color(shade)},uShine:{value:shine}},
    vertexShader:`uniform float uPuff; varying vec3 vN,vE,vC; varying vec2 vP;
      void main(){
        vec3 p=position+normal*uPuff, n=normal; vP=position.xy; vC=color.rgb;
        #ifdef USE_INSTANCING
          p=(instanceMatrix*vec4(p,1.)).xyz; n=mat3(instanceMatrix)*n;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vC*=instanceColor.rgb;
        #endif
        vec4 mv=modelViewMatrix*vec4(p,1.);
        vN=normalMatrix*n; vE=-mv.xyz; gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`uniform vec3 uInk,uShade; uniform float uTime,uShine; varying vec3 vN,vE,vC; varying vec2 vP;
      void main(){
        #ifdef OUTLINE
          gl_FragColor=vec4(uInk,1.);
        #else
          vec3 n=normalize(vN), v=normalize(vE); float up=n.y*.5+.5, face=max(dot(n,v),0.);
          vec3 c=vC*mix(uShade,vec3(1.),smoothstep(.02,.62,up));
          c=mix(c,vec3(1.,.985,.86),smoothstep(.55,1.,up)*.3*uShine);
          float sweep=sin(vP.x*1.1+vP.y*1.7-uTime*2.6);
          c+=vec3(1.,.95,.75)*uShine*(pow(max(dot(n,vec3(-.34,.77,.54)),0.),26.)*.8+smoothstep(.93,1.,sweep)*.16);
          c=mix(c,vec3(1.,.93,.62),pow(1.-face,3.)*.42*uShine);
          gl_FragColor=vec4(c,1.);
        #endif
        ${display}
      }`
  });
}

// Half adds light, half covers what lies behind, so a glow shows on snow as well as in the shade.
const airy={transparent:true,depthWrite:false,toneMapped:false,fog:false,blending:THREE.CustomBlending,
  blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor};

// A soft ring of light. Inside it hangs a thin film of blue and violet, against which a golden star stands out
// in the snow as well as among yellow leaves.
export function halo({radius=1.86,color='#ffd666',film=['#59b8ff','#7d52e8']}={}) {
  const material=new THREE.ShaderMaterial({...airy,name:'halo',
    uniforms:{uTime:beat,uShow:{value:1},uR:{value:radius},uColor:{value:new THREE.Color(color)},uFilm:{value:film.map(c=>new THREE.Color(c))}},
    vertexShader:'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`uniform float uTime,uShow,uR; uniform vec3 uColor,uFilm[2]; varying vec2 vP;
      void main(){
        float r=length(vP), a=atan(vP.y,vP.x), d=(r-uR)/.62;
        float rim=exp(-d*d)*(.62+.1*sin(uTime*2.2)), rays=.5+.5*sin(a*10.+uTime*.6);
        float veil=smoothstep(uR+.05,uR-.12,r)*(.5+.1*rays+.05*sin(uTime*1.7+vP.y*3.))*mix(1.,.72,smoothstep(.3,1.,r/uR));
        float swirl=smoothstep(-1.1,1.2,vP.y+.35*sin(vP.x*1.6+uTime*.8));
        gl_FragColor=vec4(mix(uFilm[1],uFilm[0],swirl),1.);
        ${display}
        vec3 c=gl_FragColor.rgb;
        gl_FragColor=vec4(uColor,1.);
        ${display}
        rim*=uShow; veil*=min(uShow,1.);
        gl_FragColor=vec4(c*veil*(1.-rim*.5)+gl_FragColor.rgb*rim,min(1.,veil+rim*.5));
      }`
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(7.2,7.2),material);
}

// Four-pointed twinkles around a ring. uPop from 0 to 1 throws them outwards.
export function twinkles({radius=1.86,count=30,seed=5,size=.34}={}) {
  const R=Rand(seed), at=[], how=[];
  for(let i=0;i<count;i++) {
    const a=(i+R())/count*TAU, r=radius+R.range(-.34,.5);
    at.push(Math.cos(a)*r,Math.sin(a)*r,R.range(-.25,.35));
    how.push(R(),R.range(.55,1.2),R.range(1.1,2.6),R());
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(at,3));
  g.setAttribute('aHow',new THREE.Float32BufferAttribute(how,4));
  const points=new THREE.Points(g,new THREE.ShaderMaterial({...airy,name:'twinkles',
    uniforms:{uTime:beat,uPop:{value:0},uShow:{value:1},uPx:view,uSize:{value:size}},
    vertexShader:`attribute vec4 aHow; uniform float uTime,uPop,uShow,uPx,uSize; varying float vK; varying float vHue;
      void main(){
        float blink=pow(max(0.,sin(uTime*aHow.z*1.6+aHow.x*40.)),2.);
        vec3 p=position; float out1=1.-(1.-uPop)*(1.-uPop);
        p.xy*=1.+out1*(.35+1.5*aHow.x); p.z+=out1*(aHow.w-.3)*3.2; p.y-=uPop*uPop*1.3*aHow.y;
        vK=mix(.25+.75*blink,(1.-uPop)*1.3,step(.0001,uPop))*uShow; vHue=aHow.w;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=uPx*uSize*aHow.y*(.45+.55*blink+step(.0001,uPop)*.75)/max(.4,-mv.z);
      }`,
    fragmentShader:sparkle
  }));
  points.frustumCulled=false;
  return points;
}
export const sparkle=`varying float vK; varying float vHue;
  void main(){
    vec2 p=abs(gl_PointCoord-.5)*2.;
    float a=exp(-p.y*11.)*pow(max(0.,1.-p.x),2.)+exp(-p.x*11.)*pow(max(0.,1.-p.y),2.)+.7*exp(-dot(p,p)*16.);
    a=min(1.,a)*vK;
    if(a<.01) discard;
    vec3 c=vHue<.55 ? vec3(1.,.95,.66) : vHue<.78 ? vec3(1.,.72,.86) : vec3(.62,.93,1.);
    c=mix(c,vec3(1.),smoothstep(.45,1.,a)*.8);
    gl_FragColor=vec4(c,1.);
    ${display}
    gl_FragColor=vec4(gl_FragColor.rgb*a,a*.6);
  }`;
// Pixels that one metre covers at a distance of one metre. The stage keeps it up to date.
export const view={value:700};
export { airy };

// ---- the star ----
// A cushion with five round points. Its face is on both sides.
const DEPTH=.34;
const outline=(()=>{
  let p=[];
  for(let i=0;i<10;i++) { const a=TAU*i/10, r=i%2 ? .56 : 1.09; p.push([Math.sin(a)*r,Math.cos(a)*r]); }
  for(let k=0;k<3;k++) p=p.flatMap(([x,y],i)=>{ const [u,v]=p[(i+1)%p.length]; return [[x*.74+u*.26,y*.74+v*.26],[x*.26+u*.74,y*.26+v*.74]]; });
  return p;
})();
const swell=k=>DEPTH*Math.pow(Math.max(0,1-Math.pow(k,2.4)),.56);
const zAt=(x,y)=>{ // height of the cushion above a point of its face
  let k=9;
  const a=Math.atan2(x,y);
  outline.forEach(([u,v],i)=>{ const b=Math.atan2(u,v), d=Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b))); if(d<.09) k=Math.min(k,Math.hypot(x,y)/Math.hypot(u,v)); });
  return swell(k);
};
export function starShape({face=true,rings=7}={}) {
  const g=new Clay(), n=outline.length, low=rgb('#ff9d1e'), mid=rgb('#ffc727'), top=rgb('#ffe873');
  const P=[], rows=[];
  for(let i=0;i<=rings;i++) rows.push([Math.max(.001,i/rings),1]);
  for(let i=rings-1;i>=0;i--) rows.push([Math.max(.001,i/rings),-1]);
  for(const [k,s] of rows) for(const [x,y] of outline) P.push(x*k,y*k,swell(k)*s);
  g.surface(rows.length,n,P,true,()=>[0,0],(i,j)=>{
    const [,y]=outline[j%n], t=(y*rows[i][0]+1)/2, a=t<.5 ? low : mid, b=t<.5 ? mid : top, q=t<.5 ? t*2 : t*2-1;
    return [[...a.map((v,e)=>v+(b[e]-v)*q),0]];
  });
  if(face) for(const s of [1,-1]) {
    const on=(x,y,r,color,o={})=>g.ball(x,y,s*(zAt(x,y)+(o.lift ?? 0)),r,color,{n:o.n ?? 4,sx:o.sx ?? 1,sy:o.sy ?? 1,sz:.36});
    for(const e of [-1,1]) {
      on(e*.21,.13,.098,'#4a2130',{sx:.86,sy:1.22,lift:-.004});
      on(e*.21-.03,.18,.035,'#ffffff',{n:2,lift:.032});
      on(e*.21+.03,.085,.017,'#ffffff',{n:2,lift:.034});
      on(e*.38,-.035,.082,'#ff7f5c',{n:3,sy:.7,lift:-.012});
    }
    // An open, laughing mouth: the lower half of a ball, with a tongue.
    const mouth=[];
    for(let i=0;i<=8;i++) { const u=i/8*2-1, x=u*.135; mouth.push([x,-.045+.028*u*u,x,-.045+.028*u*u-.135*Math.sqrt(Math.max(0,1-u*u))]); }
    const c=[...rgb('#8a1f35'),0], t=[...rgb('#ff6f7d'),0], z=(x,y)=>s*(zAt(x,y)+.012);
    for(const [tint,scale,drop,lift] of [[c,1,0,0],[t,.56,-.055,.006]]) {
      const base=g.count;
      for(const [x,y,u,v] of mouth) for(const [X,Y] of [[x,y],[u,v]]) { const a=X*scale, b=-.045+(Y+.045)*scale+drop; g.v(a,b,z(a,b)+s*lift,0,.25,s,0,0,tint); }
      for(let i=0;i<8;i++) { const a=base+i*2; if(s>0) { g.tri(a,a+1,a+2); g.tri(a+1,a+3,a+2); } else { g.tri(a,a+2,a+1); g.tri(a+1,a+2,a+3); } }
    }
  }
  return g.build();
}

export function ringShape(radius=1.86,tube=.25) {
  const g=new THREE.TorusGeometry(radius,tube,16,84), n=g.attributes.position.count, c=[];
  const a=new THREE.Color('#ffcf33'), b=new THREE.Color('#fff0a0'), p=g.attributes.position, k=new THREE.Color();
  for(let i=0;i<n;i++) { const r=Math.hypot(p.getX(i),p.getY(i)); k.copy(a).lerp(b,Math.max(0,(radius-r)/tube)*.55); c.push(k.r,k.g,k.b); }
  g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  return g;
}
