import * as T from 'three';
import { Geo, Rand, TAU } from '../../../valley-01/util.js';
import { flow } from '../../../wind-walk-01/current.js';
import { paintLeaf } from '../../../wind-walk-02/botany.js';

// The folded, painted leaves of wind-walk-02. One strip of samples and
// one set of instances serve all three currents, regardless of bearing.
const field=/* glsl */`
  uniform sampler2D profile;
  uniform float t, travel, span, reach;
  uniform vec4 route;
  uniform vec3 foot, lastStep;
  vec4 wind(float d){
    float at=clamp(5.*d,0.,5.*span);
    vec4 a=texelFetch(profile,ivec2(int(at),0),0);
    vec4 b=texelFetch(profile,ivec2(int(at)+1,0),0);
    return mix(a,b,fract(at));
  }
  vec3 positionAt(float d,float side,float altitude){
    vec4 s=wind(d);
    vec2 p=route.xy+route.zw*d+vec2(-route.w,route.z)*(s.x+s.y*side);
    float weight=(1.-smoothstep(.15,.96,distance(p,foot.xy)))*foot.z;
    float ring=distance(p,lastStep.xy)-lastStep.z*2.7;
    float kick=max(0.,1.-lastStep.z)*(1.-smoothstep(.0,.52,abs(ring)));
    p+=(p-foot.xy)*.53*weight;
    return vec3(p.x,s.z+s.y*side*s.w+altitude-.29*weight+.37*kick,p.y);
  }
  float wrap(float f,float drift){return mod(f*(span+2.)+drift,span+2.)-1.;}
  float ends(float d){return smoothstep(-1.,1.,min(d,span-d));}
  float fade(vec3 p){return 1.-smoothstep(.64*reach,reach,length(cameraPosition-p));}
`;

// The rolling gust runs along the edges ahead of the lift underfoot.
const movingAir=field+/* glsl */`
  uniform float motion;
  float swell(float z,float side){
    float angle=.76*z-1.6*travel+side*2.7;
    return smoothstep(-.25,1.,sin(angle+.55*cos(z*.43+t*.71)));
  }
  vec2 curl(float z,float edge,float phase){
    float a=z*.94-1.53*travel+phase;
    return sin(vec2(a,a+1.57))*edge*motion*(.08+.54*swell(z,edge));
  }
`;

// Curved along the vein, folded across it. The painted edge supplies all
// the teeth and fine stalks without needing hundreds of faces per leaf.
function outline(id) {
  const shape=new Geo();
  const width=[.61,.91,.72][id], cup=[.25,.18,.54][id];
  for(let i=0;i<5;i++){
    const v=i/4,z=v-.5;
    for(const s of [-1,0,1]){
      const x=.5*width*s,y=cup*Math.abs(x)+.31*z*z+.27*x*z-.072;
      shape.v(x,y,z,-cup*s-.27*z,1,-.62*z-.27*x,.5+s*.5,v);
    }
    const a=3*i;
    if(i>0) for(const b of [a-3,a-2]) {
      shape.tri(b,b+3,b+1);
      shape.tri(b+1,b+3,b+4);
    }
  }
  return new T.InstancedBufferGeometry().copy(shape.build());
}

function leaves(root,uniforms,count,id,r) {
  const petal=id===2;
  const colors=petal?[0xfffaeb,0xffcfb3,0xff95a2,0xfff3d9]:id?
    [0xe8390c,0xba160e,0xff590b,0xf28c12]:[0xf5ae06,0xd57b09,0xffd82c,0xb6b52c,0xffbd18];
  const geo=outline(id), seeds=[],tones=[],drift=[];
  for(let i=0;i<count;i++) {
    const edge=r()<.53, high=r()<(petal?.16:.09);
    const z=r(),side=edge?r.sign()*r.range(.78,.97):r.range(-.89,.89);
    const length=petal?r.range(.05,.121):r.range(.132,.285);
    const y=high?r.range(.22,1.31):r.gauss()*.106+(edge?.11:.0);
    seeds.push(z,side,length,r()*TAU);
    drift.push(y,r()<.52?r.range(.22,.74):r.range(1.11,4.14),r.range(.55,1.61),r.sign());
    const c=new T.Color(r.pick(colors)).multiplyScalar(r.range(.76,1.38));
    tones.push(c.r,c.g,c.b);
  }
  geo.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4));
  geo.setAttribute('drift',new T.InstancedBufferAttribute(new Float32Array(drift),4));
  geo.setAttribute('tone',new T.InstancedBufferAttribute(new Float32Array(tones),3));
  geo.instanceCount=count;
  const mat=new T.ShaderMaterial({
    uniforms:{...uniforms,leafMap:{value:paintLeaf(id)}},side:T.DoubleSide,
    vertexShader:movingAir+/* glsl */`
      attribute vec4 seed,drift;
      attribute vec3 tone;
      uniform vec3 uSunDir;
      varying vec3 hue;
      varying vec2 vein;
      varying float glint;
      mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      void main(){
        float phase=seed.w+t*drift.z, eddy=sin(phase*1.65);
        float z=wrap(seed.x,travel*drift.y+.135*eddy);
        float strength=swell(z,seed.y);
        vec2 loop=curl(z,seed.y,seed.w*.5);
        float side=seed.y+.031*cos(phase)+loop.x*.24;
        float loft=drift.x+.079*eddy+.041*sin(phase*3.1)
          +loop.y*(.72+drift.x)+.23*strength*abs(seed.y);
        vec3 p=positionAt(z,side,loft);
        vec3 q=position, n=normal;
        float spiral=(.39+.72*strength)*motion;
        mat2 roll=rotate(.72*sin(phase*1.7)+.21*cos(phase*5.)+.21+loop.x*1.25);
        mat2 turn=rotate(seed.w+drift.w*phase*.62+spiral*eddy);
        mat2 tumble=rotate(.58*eddy+drift.x*phase+loop.y*1.51);
        q.xy=roll*q.xy; n.xy=roll*n.xy;
        q.yz=tumble*q.yz; n.yz=tumble*n.yz;
        q.xz=turn*q.xz; n.xz=turn*n.xz;
        float d=length(cameraPosition-p);
        p+=q*seed.z*ends(z)*fade(p)*smoothstep(.26,.64,d);
        vec3 eye=normalize(cameraPosition-p);
        n=normalize(n);
        float through=pow(max(0.,dot(-eye,uSunDir)),3.);
        float sparkle=pow(abs(dot(normalize(eye+uSunDir),n)),27.);
        float light=.25+1.5*abs(dot(n,uSunDir))+.95*through+.38*strength;
        hue=tone*light;
        glint=.071*through+.61*sparkle;
        vein=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D leafMap;
      varying vec3 hue;
      varying vec2 vein;
      varying float glint;
      void main(){
        vec4 paint=texture2D(leafMap,vein);
        if(paint.a<.32) discard;
        vec3 color=hue*paint.r*mix(vec3(1.,.96,.89),vec3(.69,.26,.23),paint.b);
        color+=vec3(1.,.67,.24)*(glint+.48*paint.g*paint.g);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;
  root.add(mesh);
  return fraction=>{geo.instanceCount=Math.floor(count*fraction);};
}

// Travelling skeins. A few nearly weightless threads turn up over the
// crest. Below them, a broader wake fades quickly into the blue valley.
function eddies(root,uniforms,r,count) {
  const geo=new Geo({arc:4});
  for(let i=0;i<count;i++) {
    const z=r(), side=r.sign()*(r()<.75?r.range(.85,.98):r.range(.06,.89));
    const a=r()*TAU, len=r.range(2.4,9.3), y=r.gauss()*.087;
    const wide=i%4===0, width=wide?.24:.018+.006*Math.cos(a);
    for(let j=0;j<=16;j++) {
      const f=j/16;
      const b=geo.count;
      for(const sign of [-1,1]) geo.v(z,side,y,len,0,0,f,sign,
        [a,.96+a*.61,width,wide?.071:.42]);
      if(j>0) {geo.tri(b-2,b-1,b);geo.tri(b,b-1,b+1);}
    }
  }
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,uniforms,
    vertexShader:movingAir+/* glsl */`
      attribute vec4 arc;
      varying vec2 v;
      varying float strength;
      void main(){
        float z=wrap(position.x,travel*arc.y)+normal.x*(uv.x-.5);
        vec2 loop=curl(z,position.y,arc.x*.5);
        float side=position.y+.22*loop.x;
        float height=position.z+.72*loop.y+.19*abs(position.y);
        vec3 p=positionAt(z,side,height);
        vec3 axis=normalize(cross(positionAt(z+.17,side,height)-p,cameraPosition-p));
        strength=ends(z)*fade(p)*arc.w*(.53+.22*sin(arc.x+t*1.4)+.47*swell(z,side));
        p+=axis*uv.y*arc.z*sin(uv.x*3.1416);
        v=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:/* glsl */`
      varying vec2 v;
      varying float strength;
      void main(){
        gl_FragColor=vec4(1.,.89,.61,strength*sin(v.x*3.1416)*(1.-abs(v.y)));
      }
    `
  });
  const mesh=new T.Mesh(geo.build(),mat);
  mesh.frustumCulled=false;
  mesh.renderOrder=21;
  root.add(mesh);
  return fraction=>mesh.geometry.setDrawRange(0,Math.floor(count*fraction)*16*6);
}

// Fade the wind in before the first turn. This also keeps its distant
// glints out of the picture when looking through a gate across the valley.
export function fallingLeaves({scene,player,quality,shared},air) {
  const root=new T.Group();
  scene.add(root);
  root.name='Wind crossings';
  root.visible=false;
  const density={high:1,low:.81,phone:.63}[quality];
  const reach={high:104,low:84,phone:68}[quality];
  const span=Math.max(...air.paths.map(p=>p.span)), samples=Math.ceil(span*5)+2;
  const data=new Float32Array(samples*4), r=Rand(715);
  const texture=new T.DataTexture(data,samples,1,T.RGBAFormat,T.FloatType);
  const uniforms={profile:{value:texture},uSunDir:shared.uSunDir,motion:{value:air.amount},
    t:{value:0},travel:{value:0},route:{value:new T.Vector4()},span:{value:0},reach:{value:reach},
    foot:{value:new T.Vector3()},lastStep:{value:new T.Vector3(0,0,2)}};
  const counts=[32,21,34].map((n,id)=>leaves(root,uniforms,Math.ceil(n*span*density),id,r));
  counts.push(eddies(root,uniforms,r,Math.ceil(span*4.5*density)));
  let previous;
  function nearby(path) {
    const d=path.along(player);
    return d>-reach && d<path.span+reach && Math.abs(path.across(player))<reach+15;
  }
  function view() {
    const path=air.paths.find(nearby);
    root.visible=!!path;
    if(!path) return;
    if(previous!==path) {
      previous=path;
      uniforms.route.value.set(path.x,path.z,path.fx,path.fz);
      uniforms.span.value=path.span;
      for(const set of counts) set(path.span/span);
    }
    const t=air.time;
    for(let i=0;i<5*path.span+2;i++) {
      const {center,width,y,bank}=path.section(i*.2,t);
      data[4*i]=center;data[4*i+1]=width;data[4*i+2]=y;data[4*i+3]=bank;
    }
    texture.needsUpdate=true;
    uniforms.t.value=t;
    uniforms.travel.value=flow(t)*2.18;
    uniforms.foot.value.set(player.x,player.z,air.weight);
    const step=air.ripple;
    uniforms.lastStep.value.set(step?.x??0,step?.z??0,step?t-step.time:2);
  }
  function dispose() {
    root.removeFromParent();
    texture.dispose();
    for(const mesh of root.children) {
      mesh.geometry.dispose();
      mesh.material.uniforms.leafMap?.value.dispose();
      mesh.material.dispose();
    }
  }
  return {view,dispose};
}
