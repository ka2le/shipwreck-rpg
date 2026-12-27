// Light for the places where something is waiting. No lamps: another lamp in the scene would change every shader in
// the valley. A shaft, a halo and a few motes add their light to the picture, and glow brightens what is already
// drawn behind it, which looks like light falling on bark, stone and moss.
import * as T from 'three';
import { glowMap } from '../loot/glow.js';

const COMMON=`
  float hash(float n) { return fract(sin(n*12.9898)*43758.5453); }
  float grain(float x) { float i=floor(x), f=fract(x); return mix(hash(i),hash(i+1.),f*f*(3.-2.*f)); }`;

// A beam between two points that always turns its broad side to the eye. narrow and wide are its widths at from and to.
export function shaft({from,to,narrow=.5,wide=1.6,colour=0xffe2b0,strength=.5}) {
  const g=new T.PlaneGeometry(1,1,1,1), uniforms={uA:{value:from.clone()},uB:{value:to.clone()},uWide:{value:new T.Vector2(narrow,wide)},uColour:{value:new T.Color(colour)},uK:{value:strength},uTime:{value:0}};
  const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`
      uniform vec3 uA, uB; uniform vec2 uWide; varying vec2 v; varying float vEdge;
      void main() {
        float t=uv.y; vec3 p=mix(uA,uB,t), along=normalize(uB-uA), eye=cameraPosition-p, side=cross(along,eye);
        float s=length(side); vEdge=smoothstep(.12,.6,s/max(.001,length(eye)));
        v=vec2(uv.x*2.-1.,t);
        gl_Position=projectionMatrix*viewMatrix*vec4(p+side/max(.001,s)*(uv.x-.5)*mix(uWide.x,uWide.y,t),1.);
      }`,
    fragmentShader:`
      uniform vec3 uColour; uniform float uK, uTime; varying vec2 v; varying float vEdge; ${COMMON}
      void main() {
        float x=v.x, soft=1.-x*x; soft*=soft;
        float rays=.45+.55*grain(x*5.+uTime*.07)*grain(x*11.-uTime*.05+7.)*1.9;
        float a=soft*rays*smoothstep(0.,.07,v.y)*pow(1.-v.y,1.15)*uK*vEdge;
        gl_FragColor=vec4(uColour*a,1.);
        #include <colorspace_fragment>
      }`}));
  mesh.frustumCulled=false; mesh.renderOrder=20; mesh.name='shaft';
  return {mesh,uniforms};
}

// Specks that rise or sink slowly in a round space and shine now and then.
export function motes({count=36,radius=1.2,height=3,rise=.12,size=.02,colour=0xffe6b8,swirl=.15}) {
  const seat=new Float32Array(count*3), way=new Float32Array(count*3);
  for(let i=0;i<count;i++) { seat.set([Math.random(),Math.random(),Math.random()],i*3); way.set([Math.random(),Math.random(),Math.random()],i*3); }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(seat,3));
  g.setAttribute('aWay',new T.BufferAttribute(way,3));
  g.boundingSphere=new T.Sphere(new T.Vector3(0,height/2,0),Math.max(radius,height));
  const uniforms={uTime:{value:0},uK:{value:1},uColour:{value:new T.Color(colour)},uBox:{value:new T.Vector4(radius,height,rise,swirl)},uSize:{value:size},uPx:{value:600}};
  const points=new T.Points(g,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 aWay; uniform float uTime, uSize, uPx; uniform vec4 uBox; varying float vA;
      void main() {
        float h=fract(position.y+uTime*uBox.z*(.5+aWay.x)/uBox.y), a=position.x*6.2832+uTime*uBox.w*(.4+aWay.y)*(aWay.z>.5 ? 1. : -1.), r=sqrt(position.z)*uBox.x;
        vec3 p=vec3(cos(a)*r+.08*sin(uTime*.7+aWay.x*20.),h*uBox.y,sin(a)*r+.08*cos(uTime*.6+aWay.y*20.));
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
        float d=max(.2,-mv.z);
        gl_PointSize=clamp(uSize*(.6+aWay.z)*uPx/d,1.,14.);
        vA=smoothstep(0.,.12,h)*(1.-smoothstep(.75,1.,h))*(.35+.65*pow(.5+.5*sin(uTime*(1.+aWay.x)+aWay.y*30.),3.))*smoothstep(.2,.7,d);
      }`,
    fragmentShader:`
      uniform vec3 uColour; uniform float uK; varying float vA;
      void main() { float r=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-r); gl_FragColor=vec4(uColour*a*a*vA*uK*1.6,1.);
        #include <colorspace_fragment>
      }`}));
  points.renderOrder=21; points.name='motes';
  return {points,uniforms};
}

// A soft round light in the air.
export function halo(colour,size,strength=.6) {
  const s=new T.Sprite(new T.SpriteMaterial({map:glowMap(),color:colour,depthWrite:false,transparent:true,blending:T.AdditiveBlending,opacity:strength}));
  s.scale.setScalar(size); s.renderOrder=22; s.name='halo';
  return s;
}

// Light on whatever is behind it: it multiplies the picture, so dark things stay dark and pale ones shine. A flat
// disc that lies on the ground or stands before a wall. fit(x,z) gives the height of the ground under a disc.
export function glow(colour,radius,{strength=1,fit,rings=5,spokes=20}={}) {
  const position=[0,fit ? fit(0,0) : 0,0], k=[1], index=[];
  for(let r=1;r<=rings;r++) for(let i=0;i<spokes;i++) {
    const a=i/spokes*2*Math.PI, q=radius*r/rings, x=Math.cos(a)*q, z=Math.sin(a)*q;
    position.push(x,fit ? fit(x,z) : 0,z); k.push(1-r/rings);
  }
  for(let i=0;i<spokes;i++) {
    const j=(i+1)%spokes;
    index.push(0,1+j,1+i);
    for(let r=0;r<rings-1;r++) { const a=1+r*spokes; index.push(a+i,a+j,a+i+spokes,a+j,a+j+spokes,a+i+spokes); }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));
  g.setAttribute('aK',new T.Float32BufferAttribute(k,1));
  g.setIndex(index);
  const uniforms={uColour:{value:new T.Color(colour)},uK:{value:strength}};
  const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.CustomBlending,blendSrc:T.DstColorFactor,blendDst:T.OneFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,
    vertexShader:'attribute float aK; varying float v; void main() { v=aK; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform vec3 uColour; uniform float uK; varying float v; void main() { float a=v*v*(3.-2.*v); gl_FragColor=vec4(uColour*a*uK,1.); }'}));
  mesh.renderOrder=18; mesh.name='glow';
  return {mesh,uniforms};
}
