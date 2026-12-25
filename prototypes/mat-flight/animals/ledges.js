import * as T from 'three';
import { Geo, Rand, TAU, clamp, smooth, sweep } from '../../valley-01/util.js';

const { sin, cos, abs, hypot, max, sqrt, atan2 }=Math;

// The slate and wind-packed snow of the peaks, with the finer grain that shows a few metres from the mat.
// The tint of each vertex lets a snowkeel darken the trough it leaves behind.
function weathered(texture,{bed=false,iced=0,...look}) {
  const m=new T.MeshStandardMaterial({roughness:.93,side:T.DoubleSide,vertexColors:bed,...look});
  m.customProgramCacheKey=()=>bed ? 'shelf-snow' : 'shelf-rock';
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{rime:{value:texture},iced:{value:iced}});
    shader.vertexShader='varying vec3 peak, slope;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      peak=(modelMatrix*vec4(position,1.)).xyz;
      slope=mat3(modelMatrix)*normal;`);
    shader.fragmentShader='uniform sampler2D rime; uniform float iced; varying vec3 peak,slope;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
      vec2 p=peak.xz + peak.y*vec2(.58,-.41);
      float rock=texture2D(rime,p*.024).r;
      float grain=texture2D(rime,p*.084).b;
      float seam=texture2D(rime,vec2(p.x*.041,(peak.y+p.y*.23)*.056)).g;
      float cover=${bed ? '1.' : `smoothstep(.34,.64,normalize(slope).y+.76*(rock-.5)+.31*(grain-.5)+.44*(seam-.5)
        +.29*smoothstep(105.,148.,peak.y))`};
      vec3 stone=mix(vec3(.039,.071,.15),vec3(.24,.38,.53),rock*seam*1.9);
      vec3 ice=mix(vec3(.016,.14,.26),vec3(.23,.74,.9),rock*.6+seam*.4);
      vec3 snow=vec3(.62,.81,1.)*(.75+.23*grain+.17*rock);
      ${bed ? `float fine=texture2D(rime,p*.31).g;
      snow=mix(vec3(.60,.78,1.),vec3(.93,.97,1.),smoothstep(.3,.75,fine*.6+grain*.5))*(.86+.2*fine);
      // Single crystals catch the sun close by.
      vec2 cell=floor((peak.xz+peak.y*vec2(.8,.6))*30.);
      float spark=fract(sin(dot(cell,vec2(12.99,78.23)))*43758.5);
      snow+=step(.985,spark)*.5*(1.-smoothstep(5.,14.,length(vViewPosition)));` : ''}
      diffuseColor.rgb=mix(mix(stone,ice,iced),snow,cover);`)
      .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      ${bed ? `// Low ripples from the wind.
      vec2 q=peak.xz*vec2(.24,.11);
      float at0=texture2D(rime,q).g;
      vec3 lean=vec3(at0-texture2D(rime,q+vec2(.012,0.)).g,0.,at0-texture2D(rime,q+vec2(0.,.012)).g);
      normal=normalize(normal+mat3(viewMatrix)*lean*1.7);` : ''}`);
  };
  return m;
}

export function slopes(texture) {
  return {snow:weathered(texture,{bed:true}),rock:weathered(texture,{}),ice:weathered(texture,{iced:1,roughness:.38})};
}

// A shelf of snow on its own pillar of rock, beside the trail and a little below it. It climbs with the
// trail, so the animals on it always stay at the same height for the riders.
//   s, side    its middle, in metres along the trail and to the pilot's right
//   long,wide  half its size along and across the trail
//   drop       how far the snow lies below the trail
export function shelf({at,heading,length},noise,skins,{s,side,long,wide,drop,seed=s,needles=5}) {
  const R=Rand(1771+Math.round(seed*7)), yaw=heading(s), c=cos(yaw), k=sin(yaw), out=Math.sign(side);
  const here=(t)=>{ // the trail goes on straight beyond the finish
    const p=at(t), over=max(0,t-length);
    return p.set(p.x-k*over,p.y,p.z-c*over);
  };
  const middle=here(s), incline=clamp((here(s+4).y-here(s-4).y)/8,-.2,.2);
  const ox=middle.x+c*side, oz=middle.z-k*side, oy=middle.y-drop;
  const world=(x,z)=>[ox+c*x+k*z,oz-k*x+c*z];
  const local=(x,z)=>{ x-=ox; z-=oz; return [c*x-k*z,k*x+c*z]; };
  const rim=(x,z)=>{ const a=atan2(z/long,x/wide); return 1+.09*sin(3*a+seed)+.055*sin(7*a+seed*2.1)+.03*sin(13*a+seed*.7); };
  // x to the pilot's right, z back along the trail. The far side is banked up like a drift.
  function top(x,z) {
    const r=hypot(x/wide,z/long)/rim(x,z);
    return -z*incline+.7*smooth(-.35,1,out*x/wide)+.24*noise.n2(x*.31+seed,z*.31)+.05*noise.n2(x*1.1,z*1.1+seed)
      -.34*smooth(.74,1.02,r)-.8*smooth(.93,1.01,r); // and it hangs over the rock
  }
  const nx=Math.round(wide*2/.3), nz=Math.round(long*2/.3), points=[], index=[], edge=[];
  for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++) {
    const u=2*i/nx-1, v=2*j/nz-1;
    let x=wide*u*sqrt(1-v*v/2), z=long*v*sqrt(1-u*u/2);
    const f=1+(rim(x,z)-1)*hypot(x/wide,z/long)**2;
    x*=f; z*=f;
    const [X,Z]=world(x,z);
    points.push(X,oy+top(x,z),Z);
    if(i && j) { const a=points.length/3-1, b=a-1, d=a-nx-1, e=d-1; index.push(e,b,d,d,b,a); }
  }
  const crust=new T.BufferGeometry();
  crust.setAttribute('position',new T.Float32BufferAttribute(points,3));
  crust.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(points.length).fill(1),3));
  crust.setIndex(index);
  crust.computeVertexNormals();
  crust.computeBoundingSphere();
  crust.boundingSphere.radius+=1;
  const bed=new T.Mesh(crust,skins.snow), root=new T.Group();
  // The rock below starts under the snow and widens on its way down into the clouds.
  const columns=30, rings=[], teeth=Array.from({length:columns},()=>R.range(-.3,.42));
  const steps=[[-1.3,.2],[-.6,.45],[-.12,.98],[.5,1.3],[.62,2.3],[.95,3.8],[1.9,8],[2.9,15],[4.8,27],[7,42],[11,95]];
  for(const [reach,fall] of steps) for(let i=0;i<columns;i++) {
    const a=TAU*i/columns, x=wide*cos(a), z=long*sin(a), f=rim(x,z), n=hypot(cos(a)/wide,sin(a)/long);
    const off=reach+(reach>0 ? teeth[i]*(1+.16*fall)+R.range(-.14,.14)*(1+.2*fall) : 0);
    const [X,Z]=world(x*f+off*cos(a)/wide/n,z*f+off*sin(a)/long/n);
    rings.push(X,oy+top(x*.9,z*.9)-fall+(fall>1 ? R.gauss()*.22 : 0),Z);
  }
  const cliff=new Geo(), glass=new Geo();
  cliff.surface(steps.length,columns,rings,true,()=>[0,0],()=>[]);
  root.add(bed,new T.Mesh(cliff.build(),skins.rock));
  // Needles of ice behind the animals, never between them and the riders.
  for(let i=0;i<needles;i++) {
    const v=R.range(-.72,.72), x=out*wide*R.range(.8,.95)*sqrt(1-v*v), z=long*v, [X,Z]=world(x,z);
    const h=R.range(.7,2.7), r=R.range(.16,.4), lean=R.range(-.3,.3), y=oy+top(x,z)-.4;
    const row=[0,.57,.79,1].map(t=>new T.Vector3(X+t*lean,y+t*h,Z+t*lean*.6));
    sweep(glass,row,t=>r*(t<.77 ? 1-t*.37 : .002),6,(t,u)=>[u,t],()=>[]);
  }
  if(needles) root.add(new T.Mesh(glass.build(),skins.ice));
  const height=(X,Z)=>oy+top(...local(X,Z));
  return {root,bed,yaw,out,s,side,long,wide,world,height};
}
