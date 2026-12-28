// The rock above the den has shed slabs the pack has to step round, chips that
// have worked into the soil and a bed of grit under the drip line.
import * as THREE from 'three';
import { TAU, Geo, Rand, lerp, smooth, sweep } from '../../../valley-01/util.js';
import { Sculpt } from '../../sword/sculpt.js';
import { boulder } from './mineral.js';
import { still } from './relics.js';
import { tier } from './deadwood.js';
import { firelight, silt, warm } from './hearth.js';

const V=THREE.Vector3, { abs, sin, cos, max, min, round, PI }=Math;

// x, z, width, height, depth and turn. Whole slabs are still wedged in the
// corners. Out toward the centre of the passage they break down to gravel.
const SLABS=[
  [-3.84,5.1,.94,1.05,1.12,-.2],[-3.13,5.7,.53,.44,.55,.42],[-3.05,7.15,.85,.67,.95,-.47],
  [-2.49,7.69,.55,.24,.47,.35],[-4.67,7.49,.72,.74,.98,-.25],[-5.29,6.69,.89,.67,.93,.49],
  [3.76,5.51,1.12,1.21,.93,.32],[3.3,6.52,.68,.96,.72,.66],[2.99,7.23,.61,.41,.42,.76],
  [3.76,7.64,.8,.42,.91,.26],[5.01,6.7,1.2,.7,.98,-.59],
  [-3.86,2.38,.78,.85,1.22,-.15],[-3.8,.85,.64,.44,.97,.56],[-3.62,-.52,.55,.58,.67,.29],
  [3.79,1.83,.76,1.02,1.72,.24],[3.61,.3,.67,.47,.96,.49],[3.72,-2.61,.84,.83,1.53,.1],
  [-3.49,-3.08,.7,.79,1.22,-.24],[-3.18,-4.76,.81,1.18,.92,-.45],[-2.15,-4.86,.97,.72,.77,-.27],
  [-.73,-5.27,1.24,.42,.87,.17],[.87,-5.28,1.26,.94,.71,-.32],[2.56,-4.99,1.33,.68,.86,.54],
];

export function litter({seed,Q,noise,tex},group,material,ground,probe,shade) {
  const R=Rand(seed*71+21), {n2}=noise, bed=new Geo({aRock:4});
  const chips=new Geo({aRock:4}), count=tier(Q,64,48,32), P=[], values=[];
  // Keep the walking line level. At the edges the powder collects in small fans.
  const surface=(x,z)=>ground(x,z)+silt(noise,x,z);
  for (let i=0;i<=count;i++) for (let j=0;j<=count;j++) {
    const x=lerp(-4.46,4.46,j/count), z=lerp(8.15,-6.18,i/count);
    const edge=min(4.41-abs(x),6.1+z,7.35-.18*x+1.12*n2(.76*x,z*.56)-z);
    const y=surface(x,z)-.39*smooth(.55,-.35,edge);
    const sun=smooth(4.41,7.45,z), open=smooth(.03,1.6,probe(x,y+.13,z));
    P.push(x,y,z);
    values.push([.26*sun*open+.045,-1-min(2.2,max(0,edge)),.67+.55*open+.29*n2(x*.51,z*.3),open*(.16+.65*smooth(-5,5,z))]);
  }
  bed.surface(count+1,count+1,P,false,()=>[0,0],(i,j)=>[values[i*(count+1)+j]]);

  function flake(x,z,rx,ry,rz,yaw,rows) {
    const y=surface(x,z)-ry*.18, start=chips.count, info=chips.x[0].a;
    shade(x,z,1.57*rx+.021,1.57*rz+.021);
    boulder(chips,noise,round(R()*1e6),rows,rows*2,{x,y,z,rx,ry,rz,yaw});
    const tone=R.range(.61,1.26);
    for (let k=start;k<chips.count;k++) {
      const gap=info[k*4+1], top=info[k*4+3], depth=smooth(-6,7,chips.p[3*k+2]);
      info[k*4]=top*(.04+.63*smooth(4.1,8.4,z));
      info[k*4+1]=.17;
      info[k*4+2]=tone*(1-.63*gap)*(.23+.77*smooth(.16,.68,(chips.p[3*k+1]-y)/ry));
      info[k*4+3]=top*(.12+depth)*(.34+.31*chips.n[3*k+2]);
    }
  }
  for (const slab of SLABS) flake(...slab,tier(Q,12,9,7));
  for (let k=0;k<tier(Q,530,320,165);k++) {
    const [sx,sz]=R.pick(SLABS), x=sx*.87+R.gauss()*.82, z=sz*.88+R.gauss()*.98;
    const r=R.range(.026,.265)*R.range(.38,1)*smooth(.12,2.2,abs(x));
    if (r<.018 || z>8.3 || probe(x,.23,z)<0) continue;
    flake(x,z,r,R.range(.37,.84)*r,r*R.range(.6,1.4),R()*TAU,r>.123?5:3);
  }
  shade(-1.54,6.08,.38,.52);
  shade(-2.01,5.84,.89,.53);
  shade(2.31,-3.39,.86,.54);
  const meal=still(group,remains(R,Q,surface),remainsMaterial(tex),'den-bones');
  warm([meal],ground);
  return [
    still(group,bed.build(),material,'den-silt',{cast:false}),
    still(group,chips.build(),material,'den-scree'),
    meal,
  ];
}

// Behind the pack the ribs and the bed of bracken catch the same flicker as
// the cave floor. Keep the cooler light from the cave mouth on the old skull.
function remainsMaterial(tex) {
  const m=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  m.customProgramCacheKey=()=>'den-remains';
  m.onBeforeCompile=shader=>{
    shader.uniforms.uHearth=firelight;
    shader.uniforms.uEarth={value:tex.earth};
    shader.vertexShader='attribute float aHearth; varying vec4 vSite;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vSite=vec4(position,aHearth);');
    shader.fragmentShader='uniform float uHearth; uniform sampler2D uEarth; varying vec4 vSite;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float stain = texture2D(uEarth,vSite.xz*1.73+vSite.y*vec2(.61,-1.23)).r;
        diffuseColor.rgb *= mix(vec3(.24,.17,.1),vec3(.98,.94,.83),stain);
        diffuseColor.rgb *= .48+.52*smoothstep(.02,.31,vSite.y);`)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        reflectedLight.indirectDiffuse += diffuseColor.rgb*vec3(1.,.26,.066)*vSite.w*uHearth;`);
  };
  return m;
}

// A fallen rack with the muzzle half sunk into the leaves. Empty sockets,
// a broken beam and the scallops where tines once grew are visible on the way in.
function skull(g,Q,surface,shaft) {
  const bone=new Sculpt(), ivory='#bcac89', cavity='#23170e';
  bone.ball([0,.21,-.05],[.175,.161,.204],ivory,.027);
  bone.limb([0,.24,.046],[0,.057,.345],.127,.074,ivory,.043);
  for(const s of [-1,1]) {
    bone.limb([s*.125,.15,-.03],[s*.077,.057,.24],.058,.026,ivory,.02);
    bone.ball([s*.132,.221,.067],[.084,.081,.099],cavity,.012,null,true);
    bone.ball([s*.041,.091,.338],[.027,.058,.081],cavity,.012,null,true);
  }
  const shape=bone.mesh({cell:tier(Q,.013,.017,.024)}), {position,normal,color}=shape.attributes;
  const x=-1.52, z=6.01, y=surface(x,z)-.024, start=g.count, p=new V(), n=new V();
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i); n.fromBufferAttribute(normal,i);
    const k=.48+.51*smooth(.018,.19,p.y);
    g.v(p.x+x,p.y+y,p.z+z,n.x,n.y,n.z,0,0,[k*color.getX(i),k*color.getY(i),k*color.getZ(i)]);
  }
  for(const j of shape.index.array) g.i.push(start+j);
  shape.dispose();
  for(const s of [-1,1]) {
    const at=(u,v,w)=>new V(x+s*u,y+v,z+w);
    const crown=[at(.11,.29,-.09),at(.16,.38,-.11),at(.23,.41,-.14),
      at(.34,.48,-.19),at(.44,.55,-.26),at(.52,.61,-.3),at(.61,.74,-.31)];
    if(s<0) crown.length=4;
    shaft(crown,t=>lerp(.056,s<0?.032:.005,t),.79);
    shaft([crown[2],at(.27,.48,-.13),at(.29,.62,-.09)],t=>.033*(1.-t)+.002,.86);
    if(s>0) shaft([crown[4],at(.451,.62,-.231),at(.45,.7,-.19)],t=>.028*(1.-t)+.002,.86);
  }
}

// A low rim of folded fronds around each sleeping hollow. Loose leaves
// blow through the entrance and collect in the lee of the ribs.
function bedding(g,R,Q,surface) {
  const dry=[[.19,.079,.023],[.26,.136,.04],[.083,.062,.015],[.115,.101,.034],[.31,.2,.08]];
  for(const [x,z,r,turn] of [[-1.74,-2.36,.98,.18],[1.92,-2.15,.84,-.24],[-1.88,5.87,.85,.53],[1.97,5.96,.68,-.54]]) {
    const inside=z<0, count=tier(Q,179,128,73);
    for(let i=0;i<count;i++){
      const a=R()*TAU,d=r*(inside ? R.range(.51,1.19) : R.range(.13,1.43));
      const px=x+d*cos(a), pz=z+d*.71*sin(a);
      const curl=R.range(.013,.085), L=R.range(.16,.49), w=R.range(.011,.055);
      const yaw=a+turn+1.57+R.gauss()*.54, c=cos(yaw), s=sin(yaw), leaf=R.pick(dry);
      const P=[];
      for(const [t,h] of [[0,.09],[.39,.95],[.81,.59],[1,.018]]){
        const u=(t-.5)*L,v=.052*sin(t*PI), X=px+c*u-s*v,Z=pz+s*u+c*v;
        const y=surface(X,Z)+.013+curl*sin(t*PI);
        for(const side of [-1,0,1]) P.push(X-side*s*w*h,y+.41*h*w*abs(side),Z+side*c*w*h);
      }
      g.surface(4,3,P,false,()=>[0,0],(i,j)=>[leaf.map(k=>k*(i===0 ? .19 : j===0 ? 1 : .53))]);
    }
  }
}

// Sun-bleached ribs at the threshold. Another, older meal lies in the back.
function remains(R,Q,surface) {
  const bone=new Geo({color:3}), seg=tier(Q,8,6,5);
  const shaft=(points,radius,light)=>sweep(bone,points,(t,a)=>radius(t)*(1+.12*cos(2*a)),seg,
    (t,u,l)=>[u*.64,l*.94],(t,a)=>[[.58,.48,.32].map(k=>k*(.71+.28*cos(a))*light)]);
  for(const [x,z,turn,scale,light] of [[-2.02,5.75,-.53,1.19,.9],[2.25,-3.45,.78,1.26,.43]]) {
    const h=surface(x,z), c=cos(turn), s=sin(turn);
    const at=(u,v,w)=>new V(x+(u*c-w*s)*scale,h+v*scale,z+(u*s+w*c)*scale);
    const spine=u=>at(u,.019+.034*cos(u*3.1),-.12+.08*sin(u*4));
    for (let i=0;i<8;i++) {
      const x0=i*.132-.45;
      shaft([0,.12,.43,.84,1].map(t=>spine(x0+.127*t)),t=>.054*(t>.9 || t<.08 ? .61 : 1),light);
      if(i===7) continue;
      const r=.31+.076*sin(i*.88);
      const start=spine(x0+.05), length=R.range(2.92,3.86)*(i===2 ? .51 : 1);
      const points=Array.from({length:11},(_,j)=>{
        const a=j/10*length;
        const p=at((.14-x0*.32)*sin(a),r*(sin(a)+.11*(cos(a)-1)),r*(1-cos(a))*.74);
        return p.add(start).sub(at(0,0,0));
      });
      shaft(points,t=>lerp(.025,.013,t),light);
    }
  }
  for (const [x,z,angle,l] of [[-1.24,6.77,1.15,.53],[-1.42,6.52,-.22,.39],[1.8,5.71,.66,.63],[2.1,4.02,-.26,.35],[2.29,-3.86,.37,.52],[-2.36,-2.91,2.5,.58]]) {
    const points=[0,.03,.13,.31,.72,.88,.96,1].map(t=>{
      const u=x+l*cos(angle)*t,w=z+l*sin(angle)*t;
      return new V(u,surface(u,w)+.034+.016*sin(t*PI),w);
    });
    const joint=[.39,1,.86,.49,.5,.75,1,.45];
    shaft(points,t=>.047*joint[round(t*7)],z>0 ? .89 : .49);
  }
  skull(bone,Q,surface,shaft);
  bedding(bone,R,Q,surface);
  return bone.build();
}
