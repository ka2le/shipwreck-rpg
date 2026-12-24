import * as T from 'three';
import { Geo, Rand, TAU, lerp, smooth, sweep } from '../valley-01/util.js';

const {sin,cos,abs}=Math;
const dye=(hex,k=1)=>[new T.Color(hex).multiplyScalar(k).toArray()];
const uv=(i,j)=>[i*.1,j*.09];

// A silver-sided fish resting on its flank. +X runs down the spine, -Z is
// the dark dorsal line. The tail and fin rays beat around that axis in air.
function silverfish() {
  const g=new Geo({color:3}),random=Rand(829);
  const rows=[
    [-.56,.012,.014],[-.54,.035,.042],[-.47,.067,.088],[-.38,.092,.13],
    [-.28,.116,.153],[-.16,.128,.177],[0,.113,.154],[.14,.085,.12],
    [.28,.053,.079],[.37,.029,.045],[.45,.018,.043],[.49,.004,.038]
  ];
  const p=[];
  for(const [x,w,h] of rows) for(let j=0;j<36;j++) {
    const a=TAU*j/36;
    p.push(x,w*cos(a),h*sin(a)-.02*x);
  }
  g.surface(rows.length,36,p,true,uv,(i,j)=>{
    const z=sin(TAU*j/36);
    const hex=z<-.76?0x194462:z<-.4?0x2d8587:z<-.21?0x95c1ae:z<-.08?0xe2bf67:
      z<.31?0x9cadbd:0xe9d7bd;
    return dye(i===0?0x733e42:hex,random.range(.75,1.14));
  });
  // Fan rays leave a split in the tail. A shorter second set grazes the belly.
  function fin(x,y,z,length,spread,sweepBack,count) {
    const strip=[];
    for(let i=0;i<4;i++) for(let j=0;j<=count;j++) {
      const u=i/3,t=j/count;
      const reach=u*(1+.042*(j%2));
      strip.push(x+length*t+reach*sweepBack*(1-.49*t),
        y+.006*sin(4*t+u*3)+.005*(j%2),z+spread*reach*(1-t**1.8));
    }
    g.surface(4,count+1,strip,false,uv,(i,j)=>dye(j%2?0xa35a34:0xcb8a4c,1-.16*i));
  }
  for(const side of [-1,1]) {
    fin(.39,0,0,.056,side*.206,.284,14);
    fin(-.26,.105*side,.019,.067,.071,.21,10);
    for(let i=0;i<3;i++) {
      const pts=[];
      for(let j=0;j<=8;j++) {
        const a=(j/8-.5)*1.59;
        pts.push(new T.Vector3(-.348+i*.022-.067*a*a,side*(.107+.009*i)*cos(a),.14*sin(a)));
      }
      sweep(g,pts,()=>.008,5,uv,()=>dye(i===1?0x8c3932:0xbba77e));
    }
    // Concentric rings give the eye a gold iris, dark pupil and wet catchlight.
    const eye=[];
    for(const [r,h] of [[.039,.061],[.033,.079],[.021,.087],[.017,.09],[.006,.095],[0,.096]]) {
      for(let j=0;j<16;j++) {
        const a=TAU*j/16;
        eye.push(-.447+r*cos(a),side*(h+.33*r*cos(a)),-.021+r*sin(a));
      }
    }
    g.surface(6,16,eye,true,uv,i=>dye([0x254655,0x56352a,0xe9a735,0x110e12,0x131e24,0xdafbfa][i]));
  }
  fin(-.18,0,-.139,.27,-.11,.106,20);
  fin(.155,0,.078,.115,.08,.137,10);
  return g.build();
}

// A plank has a splintered end, streaks of old blue hull paint and two
// copper nail heads. Build it as a series of strips following the grain.
function plank(seed) {
  const g=new Geo({color:3}), random=Rand(seed);
  const n=25, tips=Array.from({length:n},()=>random.range(.54,.86));
  for(const side of [-1,1]) {
    const face=[];
    for(let i=0;i<=12;i++) for(let j=0;j<n;j++) {
      const t=j/(n-1),x=lerp(-.73,tips[j],i/12);
      face.push(x,side*(.049-.008*abs(2*t-1)**8+.003*sin(94*t)),.31*(t-.5));
    }
    g.surface(13,n,face,false,(i,j)=>[i*.038,j*.124],(i,j)=>{
      const paint=(j<4||j>20)&&i<10&&random()>.16;
      return dye(paint?0x39716e:i>10?0xe9bc7a:0xaa7244,
        (.77+.19*sin(9*j)+.12*sin(2.4*j+i*.57))*random.range(.8,1.22));
    });
    const rim=[],end=[];
    for(const y of [-.043,.043]) {
      for(let j=0;j<n;j++) {
        end.push(side<0?-.73:tips[j],y,.31*(j/(n-1)-.5));
        rim.push(lerp(-.73,tips[side<0?0:n-1],j/(n-1)),y,.155*side);
      }
    }
    g.surface(2,n,end,false,uv,()=>dye(0x986039,random.range(.57,1.35)));
    g.surface(2,n,rim,false,uv,()=>dye(0x704126,random.range(.74,1.04)));
    for(const z of [-.087,.087]) {
      const nail=[.043,.057,.061].map(y=>new T.Vector3(-.52,side*y,z));
      sweep(g,nail,t=>t===1 ? .001 : .025,9,uv,t=>dye(t===0?0x3f261c:0x986744));
    }
  }
  return g.build();
}

function contact() {
  const g=new Geo({color:4});
  for(let i=0;i<3;i++) for(let j=0;j<20;j++) {
    const a=TAU*j/20,r=[0,.61,1][i];
    const k=g.v(.91*r*cos(a),.013,.32*r*sin(a),0,1,0,0,0,[.013,.009,.006,[.89,.59,0][i]]);
    if(i) {
      const next=j===19?k-19:k+1;
      g.tri(k-20,next,k);
      if(i===2) g.tri(k-20,next-20,next);
    }
  }
  return g.build();
}

// Reuse boards, wet scales and contact patches across all storms. Each live
// fish needs its own moving spine, but only until it strikes the ground.
export function flotsam(root,shared,count) {
  const shadow=contact(),silver=silverfish(),boards=[plank(45),plank(97),plank(33)];
  const palette=[0xffffff,0xade5ee,0xffdba9,0xcacdd2,0xffffff,0xffd298].map((tint,i)=>{
    const fish=i<3;
    const material=new T.MeshStandardMaterial({
      vertexColors:true,color:tint,side:T.DoubleSide,roughness:fish ? .27 : .72,metalness:fish ? .18 : .02,
      bumpMap:shared.uNoise.value,bumpScale:fish ? .053 : .23
    });
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        diffuseColor.rgb*=.49+texture2D(bumpMap,vBumpMapUv).g;
      `).replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        // Even in the shade, wet scales and broken fibres catch the sky.
        float grazing=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.27,.34,.41);
        reflectedLight.indirectSpecular+=vec3(.04,.087,.13)*grazing;
      `);
    };
    return material;
  });
  return Array.from({length:count},(_,index)=>{
    const fish=index%5===0 || index%5===2;
    const geometry=fish ? (index?silver.clone():silver) : boards[index%3];
    const body=new T.Mesh(geometry,palette[(fish?0:3)+index%3]);
    const shade=new T.Mesh(shadow,new T.MeshBasicMaterial({
      vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
    }));
    body.receiveShadow=true;
    body.name=fish?'Silverfish':'Broken hull strake';
    root.add(body,shade);
    body.visible=shade.visible=false;
    const points=geometry.attributes.position;
    const rest=fish && points.array.slice(),speed=22+(index%8);
    function beat(t) {
      if(t===null) {
        points.array.set(rest);
        points.needsUpdate=true;
        return;
      }
      for(let j=0;j<points.count;j++) {
        const x=rest[j*3];
        const flex=sin(speed*t-5*x)*(.024+.14*smooth(-.11,.68,x));
        points.setY(j,rest[j*3+1]+flex);
      }
      points.needsUpdate=true;
    }
    return {fish,body,shade,beat};
  });
}
