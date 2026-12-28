import * as T from 'three';
import { Geo, Rand, TAU } from '../valley-01/util.js';
import { lip, section, flow } from './current.js';

// A row every ten centimetres. Evaluate the moving air once for both the
// long eddies and the many thousands of leaves turning through them.
const samples=2*lip*10+1;
const field=/* glsl */`
  uniform sampler2D profile;
  uniform float t, travel;
  uniform vec3 foot;
  uniform vec3 lastStep;
  vec4 wind(float z){
    float at=clamp(10.*(z+${lip}.),0.,${samples-2}.9999);
    vec4 a=texelFetch(profile,ivec2(int(at),0),0);
    vec4 b=texelFetch(profile,ivec2(int(at)+1,0),0);
    return mix(a,b,fract(at));
  }
  vec3 positionAt(float z,float side,float altitude){
    vec4 s=wind(z);
    vec2 p=vec2(s.x+s.y*side,z);
    float d=distance(p,foot.xy);
    float weight=(1.-smoothstep(.15,.96,d))*foot.z;
    // The lee of a foot dips. An expanding ring lifts the leaves behind it.
    float ring=distance(p,lastStep.xy)-lastStep.z*2.7;
    float kick=max(0.,1.-lastStep.z)*(1.-smoothstep(.0,.52,abs(ring)));
    p+=(p-foot.xy)*.53*weight;
    return vec3(p.x,s.z+s.y*side*s.w+altitude-.29*weight+.37*kick,p.y);
  }
  float wrap(float z){return mod(z+${lip+1}.,${2*lip+2}.)-${lip+1}.;}
  float ends(float z){return 1.-smoothstep(${lip-1}.,${lip+1}.,abs(z));}
`;

// One pointed birch blade, one deeply lobed autumn leaf, one curled petal.
// The centre fold catches light independently of the spurs on either side.
function outline(id) {
  const shape=[
    [.015,.018,.23,.31,.29,.238,.16,.09,.0],
    [.014,.014,.235,.17,.48,.28,.36,.15,.13,.0],
    [.025,.12,.213,.28,.315,.30,.23,.087,.0]
  ][id];
  const g=new Geo();
  for(let i=0;i<shape.length;i++) {
    const v=i/(shape.length-1);
    for(const side of [-1,0,1]) {
      const w=shape[i]*side;
      const tip=id===1&&i===4?-.12:id===1&&i===6?.10:0;
      const y=Math.abs(w)*(id===2?.52:.18)+.21*v*v-.22*v+.12*w*v;
      g.v(w,y,v+tip*Math.abs(side)-.5,0,1,0,w,v);
    }
    const a=3*i;
    if(i>0) for(const b of [a-3,a-2]) {
      g.tri(b,b+3,b+1);
      g.tri(b+1,b+3,b+4);
    }
  }
  const geo=new T.InstancedBufferGeometry().copy(g.build());
  geo.computeVertexNormals();
  return geo;
}

function leaves(root,uniforms,count,id,r) {
  const petal=id===2;
  const colors=petal?[0xfff8d7,0xffd0bb,0xff9991,0xffebcc]:id?
    [0xfa5931,0xd63116,0xff7722,0xf5b722]:[0xffb20a,0xe68811,0xf8d738,0xc0ad27,0xd1991e];
  const geo=outline(id), seeds=[],tones=[],drift=[];
  for(let i=0;i<count;i++) {
    const edge=r()<.5, high=r()<.083;
    const z=r.range(-lip-1,lip+1),side=edge?r.sign()*r.range(.79,.99):r.range(-.88,.88);
    const length=petal?r.range(.047,.119):r.range(.092,.235);
    const y=high?r.range(.29,1.21):r.gauss()*.084+(edge?.125:.013);
    seeds.push(z,side,length,r()*TAU);
    drift.push(y,r()<.57?r.range(.13,.5):r.range(1.35,4.27),r.range(.53,1.37),r.sign());
    const c=new T.Color(r.pick(colors)).multiplyScalar(r.range(.8,1.31));
    tones.push(c.r,c.g,c.b);
  }
  geo.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4));
  geo.setAttribute('drift',new T.InstancedBufferAttribute(new Float32Array(drift),4));
  geo.setAttribute('tone',new T.InstancedBufferAttribute(new Float32Array(tones),3));
  geo.instanceCount=count;
  const mat=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:field+/* glsl */`
      attribute vec4 seed,drift;
      attribute vec3 tone;
      uniform vec3 uSunDir;
      varying vec3 hue;
      varying vec2 vein;
      mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      void main(){
        float phase=seed.w+t*drift.z, eddy=sin(phase*1.65);
        float z=wrap(seed.x-travel*drift.y+.135*eddy);
        float side=seed.y+.03*sin(z*.94-t+seed.w)+.042*cos(phase);
        float loft=drift.x+.061*eddy+.032*sin(phase*3.1)
          +.14*abs(seed.y)*cos(z*1.6+phase*.44);
        vec3 p=positionAt(z,side,loft);
        vec3 q=position, n=normal;
        mat2 roll=rotate(.72*sin(phase*1.7)+.21*cos(phase*5.)+.21);
        mat2 turn=rotate(seed.w+drift.w*phase*.62);
        mat2 tumble=rotate(.58*eddy+drift.x*phase);
        q.xy=roll*q.xy; n.xy=roll*n.xy;
        q.yz=tumble*q.yz; n.yz=tumble*n.yz;
        q.xz=turn*q.xz; n.xz=turn*n.xz;
        float d=length(cameraPosition-p);
        p+=q*seed.z*ends(z)*smoothstep(.26,.63,d);
        vec3 eye=normalize(cameraPosition-p);
        float through=pow(max(0.,dot(-eye,uSunDir)),3.);
        float sparkle=pow(abs(dot(normalize(eye+uSunDir),normalize(n))),18.);
        float light=.36+1.26*abs(dot(n,uSunDir))+.69*through;
        hue=tone*light+vec3(1.,.68,.37)*(.089*through+.44*sparkle);
        vein=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      varying vec3 hue;
      varying vec2 vein;
      void main(){
        float x=abs(vein.x);
        float stalk=1.-smoothstep(.004,.012,x);
        vec3 grain=texture2D(uNoise,vein*.69).rgb;
        float branch=abs(fract((vein.y-x*(.34+.85*x)+.023*grain.x)*6.5)-.5);
        float rib=1.-smoothstep(.0,.056,branch);
        vec3 color=hue*(.37+.39*vein.y+.17*vein.x+.6*grain.y);
        color*=mix(vec3(1.),vec3(.37,.2,.11),smoothstep(.58,.8,grain.z));
        color+=vec3(.62,.42,.086)*(.48*stalk+.19*rib)*(1.-smoothstep(.25,.68,fwidth(x)*8.));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;
  root.add(mesh);
}

// Short, tapered filaments squint into view where the air curls. Their
// leading tips stream past the suspended debris and reverse with the gust.
function eddies(root,uniforms,r) {
  const geo=new Geo({arc:4});
  for(let i=0;i<253;i++) {
    const z=r.range(-lip-3,lip+3), side=r.sign()*(i<182?r.range(.83,.98):r.range(.06,.91));
    const a=r()*TAU, len=r.range(1.7,7.9), y=r.gauss()*.104;
    const wide=i%4===0;
    for(let j=0;j<=24;j++) {
      const f=j/24;
      const b=geo.count;
      for(const sign of [-1,1]) geo.v(z,side,y,len,0,0,f,sign,
        [a,.96+a*.61,wide?.202:.018,wide?.102:.65]);
      if(j>0) {geo.tri(b-2,b-1,b);geo.tri(b,b-1,b+1);}
    }
  }
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,uniforms,
    vertexShader:field+/* glsl */`
      attribute vec4 arc;
      varying vec2 v;
      varying float strength;
      void main(){
        float z=mod(position.x-travel*arc.y+22.,44.)-22.+normal.x*(uv.x-.5);
        float a=z*.96+arc.x+t*.72;
        float side=position.y+.043*cos(a*.77);
        float height=position.z+.145*sin(a)+.16*abs(position.y);
        vec3 p=positionAt(z,side,height);
        vec3 axis=normalize(cross(vec3(wind(z+.17).x-wind(z-.17).x,.01,.34),cameraPosition-p));
        strength=ends(z)*arc.w*(.68+.29*sin(arc.x+t*1.4));
        p+=axis*uv.y*arc.z*sin(uv.x*3.1416);
        v=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:/* glsl */`
      varying vec2 v;
      varying float strength;
      void main(){
        gl_FragColor=vec4(1.,.94,.76,strength*sin(v.x*3.1416)*(1.-abs(v.y)));
      }
    `
  });
  const mesh=new T.Mesh(geo.build(),mat);
  mesh.frustumCulled=false;
  mesh.renderOrder=21;
  root.add(mesh);
}

export function fallingLeaves({root,Q,shared},amount) {
  const data=new Float32Array(samples*4), r=Rand(715);
  const texture=new T.DataTexture(data,samples,1,T.RGBAFormat,T.FloatType);
  const uniforms={profile:{value:texture},uSunDir:shared.uSunDir,uNoise:shared.uNoise,t:{value:0},travel:{value:0},
    foot:{value:new T.Vector3()},lastStep:{value:new T.Vector3(0,0,2)}};
  [1350,880,1560].forEach((n,id)=>leaves(root,uniforms,Math.floor(n*Q.density),id,r));
  eddies(root,uniforms,r);
  let previous,mark=0;
  return (pose,t,dt)=>{
    for(let i=0;i<samples;i++) {
      const {x,width,y,bank}=section(i*.1-lip,t,amount);
      data[4*i]=x;data[4*i+1]=width;data[4*i+2]=y;data[4*i+3]=bank;
    }
    texture.needsUpdate=true;
    uniforms.t.value=t;
    uniforms.travel.value=flow(t)*2.18;
    uniforms.foot.value.set(pose.x,pose.z,pose.fall?0:(pose.wind||0));
    const ripple=uniforms.lastStep.value;
    if(previous!==pose) {previous=pose;mark=0;ripple.z=2;}
    ripple.z+=dt;
    if(pose.walked>=mark+.88) {
      mark=pose.walked;
      if(pose.wind && !pose.fall) ripple.set(pose.x,pose.z,0);
    }
  };
}
