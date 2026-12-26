import * as T from 'three';
import { Rand, TAU } from '../valley-01/util.js';

export const REACH=150;  // metres from the eye to the ragged edge
export const THROAT=9;
// How far the ceiling hangs above or below the eye's own height, that many metres out.
export const brow=m=>-12+31*(1-Math.exp(-Math.max(0,m-THROAT)/38));

// The sea hangs upside down over the land. Cloud and brine wind around the eye, sink towards it and are drawn up
// a shaft that is still lit by a sun beyond the water. A spout hangs out of the rim.
export function whirlpool(shared,phone) {
  const age={value:0}, strength={value:0}, bolt={value:new T.Vector4()};
  const uniforms={age,strength,bolt,uNoise:shared.uNoise,uSunDir:shared.uSunDir};
  const turn=/* glsl */`
    vec2 turn(vec2 v,float angle){
      float s=sin(angle), c=cos(angle);
      return mat2(c,s,-s,c)*v;
    }`;
  // Where the rim of the shaft has wandered to. The spout hangs from it.
  const wander=/* glsl */`vec2 wander(float t){ return vec2(2.6*sin(t*.61)+1.1*sin(t*1.37), 2.4*cos(t*.53)-1.2*sin(t*1.13)); }`;

  // Rings crowd together towards the shaft, where the surface turns over.
  const segments=phone ? 60 : 96, rings=phone ? 30 : 46, place=[], index=[];
  for(let i=0;i<=rings;i++) for(let j=0;j<=segments;j++) {
    const r=.002+.998*(i/rings)**2.15, a=TAU*j/segments;
    place.push(r*Math.cos(a),r*Math.sin(a),r);
    if(i<rings && j<segments) { const k=i*(segments+1)+j; index.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1); }
  }
  const sheet=new T.BufferGeometry();
  sheet.setAttribute('position',new T.Float32BufferAttribute(place,3));
  sheet.setIndex(index);
  const cloud=new T.Mesh(sheet,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms,
    vertexShader:/* glsl */`
      uniform float age;
      varying vec2 p;
      varying float up;
      ${wander}
      void main(){
        float r=position.z, m=r*${REACH}.;
        p=position.xy;
        // Outward the ceiling climbs again, in long rollers that travel round with it.
        float a=atan(p.y,p.x+1e-5), out1=1.-exp(-max(0.,m-${THROAT}.)/38.);
        float y=-12.+31.*out1;
        y-=out1*(1.-smoothstep(.55,1.,r))*(3.4*sin(3.*a+7.*log(.05+r)-age*1.1)+1.5*sin(7.*a+11.*log(.05+r)-age*1.9));
        up=1.-smoothstep(.0,${THROAT}.,m);
        y+=82.*up*up;
        vec2 at=p*${REACH}.+wander(age)*(1.-smoothstep(10.,46.,m));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(at.x,y,at.y,1.);
      }`,
    fragmentShader:/* glsl */`
      uniform float age,strength;
      uniform vec4 bolt;
      uniform vec3 uSunDir;
      uniform sampler2D uNoise;
      varying vec2 p;
      varying float up;
      ${turn}
      vec3 grain(vec2 q){ return texture2D(uNoise,q).rgb-.5; }
      void main(){
        float r=length(p), l=log(.03+r);
        // Two depths of cloud, the inner one swifter. Wind them up instead of using polar
        // coordinates, which would show a seam.
        vec2 slow=turn(p,2.5*l-age*.33), quick=turn(p,3.1*l-age*.92);
        float near=1.-smoothstep(.07,.34,r);
        vec3 big=mix(grain(slow*1.25),grain(quick*2.3),near);
        vec3 mid=mix(grain(slow*3.7+.21*big.xy),grain(quick*7.1+.16*big.xy),near);
        vec3 fine=grain(turn(p,1.6*l-age*.5)*13.+.3*mid.xy);
        float angle=atan(slow.y,slow.x+1e-5);
        float arm=cos(4.*angle+3.1*big.x)*(1.-.5*near);
        float ridge=.47+.17*arm+.62*big.x+.40*mid.y+.16*fine.x;
        // Belly of the cloud, dark between the arms and grey green where it is thin.
        float lit=smoothstep(.2,.95,ridge);
        vec3 c=mix(vec3(.016,.040,.058),vec3(.30,.43,.49),lit*lit);
        // The sun still finds the ridges that face it.
        float sun=.5+.5*dot(normalize(p+vec2(1e-4)),uSunDir.xz);
        c+=vec3(1.05,.78,.46)*smoothstep(.62,1.02,ridge+.05*fine.y)*(.10+.62*sun*sun)*(1.-.6*near);
        // Foam runs in threads down to the rim.
        float thread=smoothstep(.62,.93,.5+mid.y*.8+fine.x*.9+.12*arm)*near;
        c=mix(c,vec3(.72,.90,.93),.62*thread);
        // Up the shaft it is the sea itself, brightest far away at its end.
        float inner=smoothstep(.0,.16,up);
        vec3 sea=mix(vec3(.012,.10,.135),vec3(.42,1.05,.98),up*up*up);
        sea+=vec3(.55,.8,.78)*smoothstep(.56,.95,.5+.7*mid.x+.8*fine.y)*(.25+.5*up);
        c=mix(c,sea,inner*.94);
        c+=vec3(.22,.62,.62)*exp(-pow((r*${REACH}.-${THROAT+1}.)/3.6,2.))*(.4+.8*thread);
        // Lightning inside the cloud, seen through its thinner places.
        float glow=bolt.w*exp(-14.*distance(p,bolt.xy)/bolt.z);
        c+=vec3(.75,.88,1.15)*glow*(.35+1.5*smoothstep(.25,.9,ridge));
        float cover=smoothstep(.16,.52,ridge+.45*(1.-smoothstep(.2,.75,r)));
        gl_FragColor=vec4(c,strength*max(inner,cover*(1.-smoothstep(.52,.99,r+.16*big.y+.05*mid.x))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  cloud.name='The falling tide';
  cloud.renderOrder=-2;
  cloud.frustumCulled=false;

  // The spout, a skin of falling water that narrows, sways and frays before it reaches the trees.
  const around=phone ? 20 : 30, down=phone ? 14 : 22, tube=[], faces=[];
  for(let i=0;i<=down;i++) for(let j=0;j<=around;j++) {
    tube.push(j/around,i/down,0);
    if(i<down && j<around) { const k=i*(around+1)+j; faces.push(k,k+1,k+around+1,k+1,k+around+2,k+around+1); }
  }
  const skin=new T.BufferGeometry();
  skin.setAttribute('position',new T.Float32BufferAttribute(tube,3));
  skin.setIndex(faces);
  const spout=new T.Mesh(skin,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms,
    vertexShader:/* glsl */`
      uniform float age;
      varying vec3 q;
      varying float rim;
      ${wander}
      void main(){
        float t=position.y, a=position.x*${TAU.toFixed(5)}+age*2.6;
        float radius=mix(1.5,${THROAT}.+1.,pow(1.-t,2.6))+.35*sin(3.*a-t*9.+age*3.)*(1.-t);
        vec2 mid=wander(age-t*1.5)+vec2(3.2*sin(age*.9-t*3.),2.7*cos(age*.74-t*2.6))*t*t;
        vec3 v=vec3(mid.x+radius*cos(a),-11.-31.*t,mid.y+radius*sin(a));
        q=vec3(position.x,t,radius);
        vec4 eye=modelViewMatrix*vec4(v,1.);
        vec3 n=normalize((modelViewMatrix*vec4(cos(a),.25,sin(a),0.)).xyz);
        rim=1.-abs(dot(n,normalize(eye.xyz)));
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:/* glsl */`
      uniform float age,strength;
      uniform vec4 bolt;
      uniform sampler2D uNoise;
      varying vec3 q;
      varying float rim;
      void main(){
        // Whole turns around the tube, so the strands meet at its seam.
        float s=texture2D(uNoise,vec2(q.x*2.+q.y*.9,q.y*.55-age*.62)).r;
        float f=texture2D(uNoise,vec2(q.x*5.+q.y*2.,q.y*.9-age*1.15)).g;
        float strand=smoothstep(.44,.86,.55*s+.6*f);
        vec3 c=mix(vec3(.03,.13,.16),vec3(.66,.88,.91),strand*(.55+.45*rim));
        c+=vec3(.6,.75,1.)*bolt.w*.25;
        float a=(.20+.62*strand)*(.35+.75*rim)*(1.-smoothstep(.35,1.,q.y+.3*(.5-f)))*smoothstep(0.,.10,q.y);
        gl_FragColor=vec4(c,a*strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  spout.frustumCulled=false;
  spout.renderOrder=-1;

  // Brine is pulled into the throat first. It fans out into fine slanted
  // strands on its way down and is gone before the forest floor.
  const random=Rand(613), data=[];
  for(let i=0;i<(phone?620:1700);i++) {
    const a=TAU*random(), r=random(), start=random();
    data.push(a,r,start,a,r,start);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(data,3));
  const spray=new T.LineSegments(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:/* glsl */`
      uniform float age,strength;
      varying float wet;
      ${wander}
      void main(){
        float speed=.36+.16*position.y;
        float f=fract(age*speed+position.z);
        float t=f+.011*float(gl_VertexID%2);
        float a=position.x+age*1.3+t*2.1;
        float r=(.3+position.y*position.y)*(7.+17.*t);
        vec2 c=wander(age-t);
        vec3 v=vec3(c.x+r*cos(a),-12.-41.*t*(.35+.65*t),c.y+r*sin(a));
        wet=strength*(1.-smoothstep(.8,1.,f))*smoothstep(0.,.08,f)*(.2+.3*position.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:/* glsl */`
      varying float wet;
      void main(){
        gl_FragColor=vec4(.71,.91,1.,wet);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  spray.frustumCulled=false;
  cloud.add(spout,spray);
  cloud.visible=false;
  return {
    cloud,bolt:bolt.value,
    update(t,force) {
      age.value=t;
      strength.value=force;
      cloud.visible=force>0;
    }
  };
}
