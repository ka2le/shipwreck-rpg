import * as THREE from 'three';
import { TAU, Rand, Geo, clamp, lerp, place, smooth, sweep } from '../../../valley-01/util.js';
import { leafBlade, twig } from '../../../valley-01/foliage.js';
import { outcrop, smax } from '../bedrock.js';
import { swap } from './ground.js';
import { crag, still } from './relics.js';
import { furnish, settle, tier, limb, snapped, oldTimber } from './deadwood.js';
import { CAVE } from './gorge.js';
import { litter } from './den-floor.js';
import { HEARTH, ashBed, firelight, warm } from './hearth.js';
import { flint, shale } from './shale.js';

const V=THREE.Vector3, UP=new V(0,1,0), { abs, cos, sin, floor, max, min, round }=Math;

// The long fault in the roof dips toward the gorge. On the exposed faces algae catch in
// the breaks, inside there is only seepage and cold reflected light from the opening.
// aRock: visible sky, damp, local mineral colour, light from the entrance.
function limestone(stone,tex,ash) {
  const m=stone.clone(), key=stone.customProgramCacheKey()+'-den';
  m.addEventListener('dispose',()=>ash.dispose());
  m.customProgramCacheKey=()=>key;
  m.onBeforeCompile=(shader,renderer)=>{
    stone.onBeforeCompile(shader,renderer);
    shader.vertexShader='attribute vec4 aRock; varying vec4 vRock; attribute float aGlow, aHearth; varying vec2 vGlow;\n'+shader.vertexShader;
    shader.fragmentShader='uniform sampler2D uEarth, uAsh; uniform float uHearth; varying vec4 vRock; varying vec2 vGlow;\n'+shader.fragmentShader;
    shader.uniforms.uEarth={value:tex.earth};
    shader.uniforms.uAsh={value:ash};
    shader.uniforms.uHearth=firelight;
    shader.uniforms.uRock={value:shale(tex.rock)};
    swap(shader,'fragmentShader','uniform sampler2D uRock, uMoss;',`uniform sampler2D uRock, uMoss;
      ${flint(tex.rock)}`);
    swap(shader,'vertexShader','#include <begin_vertex>','#include <begin_vertex>\n vRock=aRock; vGlow=vec2(aGlow,aHearth);');
    swap(shader,'fragmentShader','rp = vWP*1.04','rp = vec3(vWP.x,vWP.y+.31*vWP.x-.08*vWP.z,vWP.z)*.51');
    swap(shader,'fragmentShader','bump*2.1','bump*1.72 + grainStone.xyz*.8');
    // On the steep lip the valley's ground-facing moss would stretch into stripes.
    swap(shader,'fragmentShader','texture2D(uMoss, vWP.xz*1.1 + vWP.y*vec2(.9,.7))',`
      texture2D(uMoss,rp.zy*2.)*rw.x+texture2D(uMoss,rp.xz*2.)*rw.y+texture2D(uMoss,rp.xy*2.)*rw.z;
      vec4 grainStone=flint(vWP,rw,vViewPosition.z);
      vec3 den=vWP-vec3(${CAVE.x}.,${CAVE.y}.,${CAVE.z}.);
      vec3 toFire=vec3(${HEARTH.x},${HEARTH.light},${HEARTH.z})-den;
      rk.r=clamp(rk.r+.57*grainStone.w,0.,1.)`);
    swap(shader,'fragmentShader','diffuseColor.rgb = mix(mix(cR, cH, heat), cM, mw);',`
      vec2 along = vec2(dot(vWP,vec3(.69,0.,.53)), vWP.y + dot(vWP.xz,vec2(.36,-.09)));
      float drip = texture2D(uNoise, vec2(along.x*.49,vWP.y*.031)+.014*bz.gb).g;
      vec4 grain = texture2D(uNoise, along*vec2(.078,.32) + .023*(rk.gb-.5));
      vec4 grit = texture2D(uNoise, vWP.zy*1.37)*rw.x+texture2D(uNoise,vWP.xz*1.37)*rw.y+texture2D(uNoise, vWP.xy*1.37)*rw.z;
      float seam = abs(grain.g-.5+(rk.r-.5)*.11);
      float damp = clamp(vRock.y*(1. + (drip - .5)*2.8) + .24*(grain.r-.5),0.,1.);
      vec3 worn = mix(vec3(.026,.036,.048),vec3(.252,.242,.201),rk.r);
      worn *= vRock.z*mix(.75,1.26,bz.r)*mix(.68,1.41,grain.a)*mix(.56,1.49,grit.a);
      worn *= mix(vec3(.62,.67,.73),vec3(1.56,1.39,1.18),grain.b);
      worn *= 1. - .73*smoothstep(.28,.65,bz.g)*(1.-smoothstep(.0,.037,seam));
      worn += vec3(.12,.115,.098)*smoothstep(.69,.78,grain.r+(grit.r-.5)*.28)*vRock.z;
      worn *= mix(vec3(1.),vec3(.43,.58,.67),damp);
      float calcite=abs(fract(along.y*.85+.19*(grain.g-.5)+.07*(rk.r-.5))-.5);
      worn += vec3(.19,.168,.132)*(1.-smoothstep(.0,.021,calcite))*smoothstep(.26,.64,bz.b);
      mw = max(mw, smoothstep(.40,.64,rWN.y*.59+bz.g*.41+grain.b*.23-.10));
      mw *= smoothstep(.18,.55,vRock.x);
      diffuseColor.rgb = mix(mix(worn,cH,heat),cM*1.25,mw);
      if(vRock.y<0.) {
        vec4 earth = texture2D(uEarth, vWP.xz*.65+.045*(bz.gb-.5));
        vec2 silt = texture2D(uAsh,(den.xz+vec2(5.,6.5))/vec2(10.,15.)).rg;
        float bank = -1.-vRock.y;
        if (bank < .91*grit.b+.6*bz.g-.23) discard;
        vec3 clay = mix(vec3(.012,.009,.007),vec3(.17,.105,.063),earth.r);
        clay *= vRock.z*mix(.45,1.34,grit.a)*mix(.50,1.46,bz.g);
        float track = 1.-smoothstep(.31,1.56,abs(den.x+.28*sin(den.z*.91)+.39*(grit.b-.5)));
        float ash = 1.-smoothstep(.96,1.85,length(toFire.xz)+.69*(grain.r-.5)+.43*(rk.r-.5));
        float dust = .39*earth.r+.61*rk.r+.28*(grit.a-.5);
        clay = mix(clay,mix(vec3(.095,.083,.073),vec3(.21,.19,.16),dust),ash*.71);
        clay *= (1.+track*.26)*mix(.73,1.27,rk.r);
        // The rough edges collect more chips than the track. Tiny exposed
        // flakes face the light and leave a dark notch in the powder.
        clay *= max(.39,1.+(silt.g-.5)*(3.2-.81*track-.68*ash));
        clay *= 1.+.44*smoothstep(.55,.72,earth.a+.41*(grit.b-.5));
        clay *= .046+.954*smoothstep(.56,.94,length(toFire.xz));
        // A trail of large, staggered prints from the sentry to the drip line.
        float stepAt = den.z*1.72-.11*sin(den.z*2.7), stride=floor(stepAt);
        vec2 paw = vec2(den.x+.21*sin(1.3*stride)+.14*cos(3.14*stride), (fract(stepAt)-.5)*.58);
        paw += .014*(grit.gb-.5);
        paw.x=abs(paw.x+.19*paw.y*sin(stride*2.42));
        float pad=length((paw-vec2(.016,-.039))*vec2(.89,1.16))-.056;
        float toes=min(length(paw-vec2(.062,.011)),length(paw-vec2(.023,.055)))-.023;
        float mark=min(pad,toes);
        float fresh=smoothstep(.7,1.91,den.z)*(1.-smoothstep(6.2,6.95,den.z))*smoothstep(.13,.5,grit.r);
        clay*=1.+fresh*(.81*(1.-smoothstep(.0,.017,abs(mark)))-.91*(1.-smoothstep(-.012,.003,mark)));
        diffuseColor.rgb = mix(clay,worn,.12*rk.r)*(.62+.38*smoothstep(.25,1.58,bank));
        diffuseColor.rgb *= silt.r;
        rY.gb = earth.gb;
        damp=track*(.13+.39*grit.b)*(1.-ash)*silt.r;
        mw=0.;
      }`);
    swap(shader,'fragmentShader','float lie = smoothstep(.34, .72, land.r)','float lie = smoothstep(.38, .72, vRock.x)*smoothstep(.34, .72, land.r)');
    swap(shader,'fragmentShader','#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.indirectDiffuse *= .041 + 1.03*vRock.x;
      reflectedLight.directDiffuse *= smoothstep(.045,.6,vRock.x);
      {
        vec3 eye = normalize(vViewPosition), wn = normal*mat3(viewMatrix);
        float graze = pow(1. - clamp(dot(normal,eye),0.,1.),4.);
        // The soft light at the mouth falls away on the inward-facing rock.
        float opening = max(0.,dot(wn,normalize(vec3(-2.,2.8,7.)-den)));
        vec3 sky = vec3(.38,.68,1.)*vRock.w*(.52+1.39*opening);
        if(vRock.y<0.) sky *= vec3(.92,.56,.39)*(.42+.58*smoothstep(.09,1.74,-1.-vRock.y));
        vec3 hot = vec3(1.,.228,.038)*vGlow.y*uHearth;
        float lit = max(0.,dot(wn,normalize(toFire)));
        float sheen = pow(max(0.,dot(normal,normalize(eye+mat3(viewMatrix)*normalize(toFire)))),24.);
        vec3 clay = sky+vec3(1.,.43,.094)*vGlow.x + hot*(.41+1.22*lit);
        reflectedLight.indirectDiffuse += diffuseColor.rgb*clay;
        reflectedLight.indirectDiffuse += damp*(1.-mw)*(hot*sheen*.108 + sky*graze*.57);
      }`);
  };
  return m;
}

// The hillside has split into lenses of different lengths. Each starts as a tilted
// ellipsoid. Tangent cuts polished by water leave a few broad faces on every stone.
// Centre, radii, roll, yaw and pitch. The room opens in the +Z direction.
const LO=[-9.6,-1.25,-10], HI=[9.4,10.6,9.85];
const LENSES=[
  [-2.4,4.1,-.4, 3.8,5.25,5.6,-.32,-.12,.18],
  [2.4,3.8,-1.6, 3.9,3.35,5.1,-.53,.22,-.13],
  [-.5,2.1,-5.7, 5.3,4.35,2.3,-.25,-.11,.29],
  [-4.6,1.3,-4.8, 2.45,3.9,2.84,.39,-.4,-.17],
  [4.5,1.6,-4.8, 2.2,3.2,3.1,-.32,.14,-.38],
  [-4.6,2.4,2.6, 2.6,4.55,3.9,-.3,-.11,.21],
  [4.5,1.25,3, 2.7,4.1,3.4,.51,-.14,.10],
  // The cantilever over the entrance and the part that came down beside it.
  [-.62,4.27,4.35, 4.77,2.35,2.32,-.38,.22,.12],
  [-3.1,4.7,5.94, 2.09,2.27,1.46,-.56,-.44,-.17],
  [-4.26,1.14,5.75, 1.75,3.46,1.76,-.22,.31,-.23],
  [3.36,1.56,5.32, 1.87,2.85,1.75,.69,-.32,.2],
  [5.06,.47,5.13, 1.4,1.75,2.48,-.41,.2,-.54],
  [3.9,.45,6.6, 1.3,1.27,1.41,.45,.52,.33],
  [-4.12,.37,7.36, 1.11,1.12,1.14,-.30,.42,.12],
  [-5.98,.9,4.65, 1.53,2.25,2.19,-.66,-.42,-.22],
  [-6.25,1.34,.1, 1.73,3.34,2.98,-.28,-.35,.61],
  [6.4,1.08,-1.46, 1.6,2.64,2.7,.52,.27,-.53],
  [-1.57,.1,-7.12, 2.8,2.13,1.76,-.06,.06,-.31],
  [1.32,.74,-6.02, 2.36,2.92,1.85,-.37,.17,-.37],
];
function lens(R,[x,y,z,rx,ry,rz,roll,yaw,pitch]) {
  const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,yaw,roll)), planes=[];
  const cut=(a,b,c)=>{
    const v=new V(a/rx,b/ry,c/rz), r=R.range(.84,1.02)/v.length();
    v.normalize().applyQuaternion(q);
    planes.push(v.x,v.y,v.z,r);
  };
  for (let k=0;k<8;k++) {
    const a=TAU*k/8+R.range(-.17,.17);
    cut(cos(a),R.gauss()*.21,sin(a));
    const b=a+.37;
    for (const sign of [-1,1]) cut(.68*cos(b),sign*.73,.68*sin(b));
  }
  cut(.06,1,-.09); cut(-.13,-1,.1);
  return {x,y,z,planes,wear:min(rx,ry,rz)*.12,grain:1,rad:max(rx,ry,rz)*1.3};
}

// Keep these footprints independent of rendering detail. The core side and back
// collisions are shared with the survey in landmarks.js.
const TALUS=[
  [-4.4,5.5,1.6],[-4.15,7.15,1.22],[-6.06,5.36,1.81],[-6.06,3.2,1.66],
  [-6.27,1.03,2.04],[-6.31,-.85,2],[-5.63,-2.36,1.8],[-5.33,-4.92,2.09],
  [-5.11,-5.75,2.09],[-4.33,-6.19,1.82],[-2,-6.83,1.98],[-.65,-7.11,1.63],[.28,-6.63,1.69],
  [2.63,-6.11,1.95],[4.46,-6.49,1.8],[5.19,-4.59,1.91],[5.48,-3.53,1.76],
  [6.68,-1.4,1.7],[6.52,.04,1.8],[5.84,1,1.77],[5.89,2.78,1.68],[5.43,3.66,1.77],
  [5.22,5.21,1.62],[5.05,6.44,1.32],[4.05,6.39,1.26],[4.03,4.78,1.25],
];

// Keep the continuous, walkable undercut separate from the broken outer silhouette.
// Water has eaten sideways along the inclined partings and hollowed a high pocket
// behind the mouth. The lower limit keeps a raised sword clear of the innermost lip.
function formation({noise:{n3},Q,seed},ground) {
  const R=Rand(seed*107+23);
  const blocks=LENSES.map(spec=>lens(R,spec));
  // Deep, wandering fractures run along the bedding. The cross joints die
  // into them at different depths so they don't leave a grid on the face.
  function fault(x,y,z,wave) {
    const bed=y+.38*x-z*.09+.18*wave;
    const across=x-.42*y+.27*z+.18*wave;
    const layer=min(abs(bed-3.39),abs(bed-1.11),abs(bed-5.31));
    const split=min(abs(across+2.68),abs(across-1.08)+max(bed-3.62,0),abs(z-.34*x-.18*y+.4*wave));
    return max(0,1-layer/.27,1-split/.26);
  }
  const stone={
    tone:(x,y,z)=>1.02+.27*n3(x*.54,1.4*(y+x*.36-z*.09),z*.49)-.77*fault(x,y,z,n3(x*.54+.2,y*.39,z*.44)),
    recess:(x,y,z)=>.058*n3(x*.9,y*.92,z*.8)+.045*n3(x*1.96,y*1.7,z*2.15),
  };
  function carve(d,x,y,z) {
    // The undivided rock well behind the flaking faces seals the chamber and roof.
    const u=x+.19*y, up=max(0,y-1.6);
    const flank=abs(x)+.084*up*up;
    const spine=smax(smax(flank-5.51,abs(z+.39)+.021*x*x-6.49,1.6),y-6.6+.17*x,.84);
    d=min(d,spine);
    if (d>1.1) return d;
    const front=smooth(2,5.43,z);
    const wave=n3(x*.54+.2,y*.39,z*.44);
    const crack=fault(x,y,z,wave);
    const erosion=.53*wave+.18*n3(x*.77,(y+.38*x)*1.43,z*.8)+.43*crack;
    const side=abs(x+.16*sin(.77*z)+.045*y)-3.79+.41*front;
    const ridge=max(.51*u,-.81*u);
    const vault=max(y-5.02+.78*front+.24*sin(z*1.43),y+ridge-5.36+.87*front);
    const end=-z-5.72+.065*x*x+.11*y;
    const hollow=smax(smax(side,end,1.2),vault,.89)-erosion;
    const clear=max(abs(x)-3.14+.15*front,y-2.42,-z-4.78);
    return smax(d+.52*crack-.13*wave,-min(clear,hollow),.17);
  }
  return outcrop({blocks,rock:stone,carve,lo:LO,hi:HI,cell:tier(Q,.16,.218,.31),ground,
    water:(x,y,z)=>[.16+.42*smooth(5,-3,z)*smooth(5,3.2,abs(x)),0]});
}

const RAYS=[UP.clone()];
for (let k=0; k<8; k++) RAYS.push(new V(cos(k/8*TAU),.10,sin(k/8*TAU)).normalize());
for (let k=0; k<4; k++) RAYS.push(new V(cos((k+.5)/4*TAU),.9,sin((k+.5)/4*TAU)).normalize());
// The share of the sky that a point on the rock can see, 0 to 1.
function skylight(probe, p, n) {
  let got=0, all=0;
  for (const d of RAYS) {
    const w=max(0,n.dot(d))+.12; let open=1;
    for (let k=0, t=.3; k<14 && open>.03; k++) {
      const x=p.x+n.x*.12+d.x*t, y=p.y+n.y*.12+d.y*t, z=p.z+n.z*.12+d.z*t;
      if (x<LO[0] || x>HI[0] || y>HI[1] || z<LO[2] || z>HI[2]) break;
      const s=probe(x,y,z); open=min(open,max(0,s)*3.2/t); t+=max(.28,s*.8);
    }
    got+=w*open; all+=w;
  }
  return got/all;
}

// A root that feels its way outward and down and never leaves the stone.
function cling(probe, R, start, away, length, r, step) {
  const p=start.clone(), n=new V(), d=new V(), pts=[], e=.12;
  for (let s=0; s<length; s+=step) {
    n.set(probe(p.x+e,p.y,p.z)-probe(p.x-e,p.y,p.z),probe(p.x,p.y+e,p.z)-probe(p.x,p.y-e,p.z),probe(p.x,p.y,p.z+e)-probe(p.x,p.y,p.z-e)).normalize();
    p.addScaledVector(n,clamp(r*.45*(1-s/length)-probe(p.x,p.y,p.z),-.3,.3));
    if (p.y<-.4 || abs(p.x)<3.15 && p.y<3.36) break;
    pts.push(p.clone());
    d.copy(away).multiplyScalar(.3+1.3*smooth(.4,.9,n.y)); d.x+=R.gauss()*.4; d.z+=R.gauss()*.4; d.y-=1;
    d.addScaledVector(n,-d.dot(n)); if (d.lengthSq()<.01) break;
    p.addScaledVector(d.normalize(),step);
  }
  return pts;
}

// Up to count of the spots, no two of them closer than gap.
function spread(R, spots, count, gap) {
  const taken=[]; for (let i=0; i<count*6 && taken.length<count && spots.length; i++) { const s=R.pick(spots); if (!taken.some(q=>q.p.distanceToSquared(s.p)<gap*gap)) taken.push(s); }
  return taken;
}

// Ivy trails off the front-most ledge. Find the stone again for every shoot,
// so that even a coarse version can support its leaves.
function curtain({Q,mats,seed},group,probe,bark,ferns) {
  const R=Rand(seed*239+991), leaves=new Geo({aFx:4});
  const face=(x,y)=>{
    for(let z=8.92;z>4.5;z-=.063) if(probe(x,y,z)<.06) return z;
    return -Infinity;
  };
  for (const [cx,cy,length] of [[-4.1,4.55,1.2],[-2.51,5.04,2.44],[-1.28,5.22,1.29],[1.22,4.31,1.77],[3.62,3.8,1.86]]) {
    for(let j=0;j<tier(Q,7,5,4);j++) {
      const x0=cx+.29*R.gauss(), y0=cy+.27*R.gauss(), z0=face(x0,y0);
      if(!Number.isFinite(z0)) continue;
      const n=round(length*R.range(.54,1.04)/.106), a=R()*TAU, lean=R.range(-.24,.24);
      const line=[new V(x0,y0,z0-.14)];
      if (j<2) ferns.push(place(x0,y0,z0-.07,a,R.range(1.3,1.9)));
      for (let k=0;k<=n;k++) {
        const t=k/n, x=x0+lean*t+.078*sin(t*4+a)+R.gauss()*.02, y=y0-.103*k;
        const z=max(line.at(-1).z-.04,face(x,y)+.036,z0+.05*sin(6*t+a));
        const p=new V(x,y,z);
        line.push(p);
        if (j===0 || R()<.12) continue;
        const l=R.range(.127,.219)*(1-.41*t), tone=R();
        const dir=new V((k%2?1:-1)*R.range(.32,1.26),-.86,R.range(-.28,.72));
        leafBlade(leaves,R()<.64?'ivyA':'ivyB',p,dir,l,l,1,
          {face:new V(R.gauss()*.45,.09,1).normalize(),droop:.08,fold:.12},
          u=>[[.45*u,tone,.37+.51*u,0]]);
      }
      if(j===0) {
        limb(bark,line,.071,.008,5,{moss:.17});
        for(let k=4;k<n-2;k+=5) {
          const v=line[k], a=R.sign();
          const branch=[0,.24,.63,1].map(t=>new V(v.x+t*a*.19,v.y-.45*t*t,v.z+.13*sin(t*2.7)));
          limb(bark,branch,.022,.005,4);
        }
      } else twig(leaves,line,.011,.003,3,()=>[[0,.15,.65,0]]);
    }
  }
  return still(group,leaves.build(),mats.ivy,'den-ivy',{cast:false,order:1});
}

// The lip of the chamber is scalloped where rain finds its way down.
// Trace upward into the actual ceiling. Leave a sword's clearance below.
function dripstone({Q,seed},group,probe,stone) {
  const R=Rand(seed*71+22), g=new Geo({aRock:4}), count=tier(Q,11,8,5);
  for(const [x0,z0,L] of [[-2.37,4.78,1.32],[1.84,4.36,.71],[-1.42,1.55,1.1],
    [2.26,.32,1.45],[1.14,-3.96,1.41],[-1.49,-3.75,.97],[-2.85,-1.62,1.02]]) {
    for(let i=0;i<count;i++) {
      const x=x0+(i ? .66*R.gauss() : 0), z=z0+(x0-x)*.48+R.gauss()*.28;
      let y=2.57;
      for(;y<6.4 && probe(x,y,z)>.004;y+=.052);
      const l=min(y-2.65,L*(i ? R.range(.17,.79) : 1));
      if(l<.13 || y>=6.4) continue;
      const r=R.range(.12,.27)*l, phase=R()*TAU;
      const pts=[-.33,0,.19,.38,.42,.71,.88,1].map(t=>new V(x+r*.16*sin(phase+t*4),y-t*l,z+r*.24*cos(t*4)));
      const widths=[1.68,1.3,.77,.58,.47,.32,.13,.01];
      sweep(g,pts,(t,a)=>r*widths[round(7*t)]*(.96+.13*sin(3*a+phase+t)+.11*cos(5*a+3*t)),tier(Q,10,7,5),
        ()=>[0,0],(t,a)=>[[.045,.44+.16*cos(a),.83+t*.59,.15+.39*t*smooth(-4,5,z)]]);
    }
  }
  return still(group,g.build(),stone,'den-dripstone',{cast:false});
}

// Fans growing from wet seams, with the brightest amber on the exposed gills.
// Bake the little pools of light into nearby rock, without adding scene lights.
function brackets({Q,seed},group,probe,stone) {
  const R=Rand(seed*71+131), g=new Geo({color:3}), cols=tier(Q,39,29,17), lights=[];
  const profile=[[0,.22],[.36,.27],[.77,.16],[1,.018],[.97,-.07],[.53,-.14],[0,-.17]];
  const pigment=[[.065,.024,.012],[.16,.045,.009],[.27,.085,.011],[.82,.43,.089],[.66,.25,.033],[.37,.112,.009],[.08,.031,.011]];
  for (const [ox,oz,dx,dz,y0,r,n] of [[-2.27,0,0,-1,1.56,.34,11],[0,2.38,-1,0,1.14,.26,8],[0,-2.16,1,0,.91,.25,7],[0,3.8,1,0,1.92,.22,6]]) {
    for(let i=0;i<n;i++) {
      const shift=R.gauss()*.45, y=y0+R.gauss()*.51, size=R.range(.33,1)*r;
      let x=ox-dz*shift, z=oz+dx*shift, d=0;
      for(;d<6;d+=.038) if(probe(x+dx*d,y,z+dz*d)<.013) break;
      if(d>=6) continue;
      x+=dx*d; z+=dz*d;
      lights.push(new V(x,y,z));
      const P=[], phase=R()*TAU;
      for (const [w,h] of profile) for(let j=0;j<cols;j++) {
        const a=lerp(-1.88,1.88,j/(cols-1)), depth=w*size*(1+.11*sin(5*a+phase)+.043*cos(11*a));
        P.push(x-depth*(cos(a)*dx+sin(a)*dz),y+size*(h+w*.075*sin(3*a+phase)),z-depth*(cos(a)*dz-sin(a)*dx));
      }
      g.surface(profile.length,cols,P,false,()=>[0,0],(k,j)=>[pigment[k].map(c=>c*((k>=4 && j%2 ? .36 : .85)+.17*sin(j*4+phase)))]);
    }
  }
  for (const m of group.children) if (m.material===stone) {
    const p=m.geometry.attributes.position, warm=new Float32Array(p.count), v=new V();
    for(let i=0;i<p.count;i++) {
      v.fromBufferAttribute(p,i);
      if(v.y>4 || v.z>5.6) continue;
      for(const source of lights) {
        const d=v.distanceToSquared(source);
        if(d<1.6) warm[i]+=.036*(1-d/1.6)/(.12+d);
      }
    }
    m.geometry.setAttribute('aGlow',new THREE.BufferAttribute(warm,1));
  }
  const glow=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  glow.color.setRGB(.51,.43,.38);
  return still(group,g.build(),glow,'den-brackets',{cast:false});
}

export function cave(env) {
  const {Q,seed,mats,seasons,land,solids}=env, R=Rand(seed*107+27), group=new THREE.Group();
  group.name='boulder-shelter';
  for (const [x,z,r] of TALUS) solids.add(CAVE.x+x,CAVE.z+z,r);
  solids.add(CAVE.x+HEARTH.x,CAVE.z+HEARTH.z,HEARTH.r);
  const ground=(x,z)=>land.height(CAVE.x+x,CAVE.z+z)-CAVE.y;
  const rock=formation(env,ground), {probe}=rock;
  const {position:P,normal:N,aRock:K}=rock.geometry.attributes, p=new V(), n=new V();
  for(let i=0;i<P.count;i++) {
    p.fromBufferAttribute(P,i); n.fromBufferAttribute(N,i);
    const open=K.getX(i), sky=skylight(probe,p,n);
    const depth=smooth(-7,7,p.z), facing=max(0,n.z*.84-n.y*.27);
    K.setX(i,open*sky);
    K.setW(i,open*(.19+1.06*depth)*(.23+facing));
  }
  const ash=ashBed(Q.name==='phone');
  const stone=limestone(crag(mats.rock,seasons),env.tex,ash.map);
  still(group,rock.geometry,stone,'shelter-stone');
  const remains=litter(env,group,stone,ground,probe,ash.shade);
  remains.push(dripstone(env,group,probe,stone));
  remains.push(brackets(env,group,probe,stone));
  warm(group.children.filter(m=>m.material===stone),ground);
  // ---- a dead tree that held on to the topmost stone, and the roots that still do ----
  const bark=new Geo({aBark:4}), wood=new Geo({aBark:4}), seg=tier(Q,10,7,5), strands=[], ferns=[], cushions=[], shelves=[], x0=-2.94, z0=3.48, y0=rock.land(x0,z0);
  remains.push(curtain(env,group,probe,bark,ferns));
  if (Number.isFinite(y0)) {
    const n=tier(Q,10,7,5), stem=[]; for (let i=0; i<=n; i++) { const t=i/n; stem.push(new V(x0-.55*t*t+.06*sin(t*7),y0-.35+2.9*t,z0+.30*t+.05*cos(t*6))); }
    limb(bark,stem,.36,.24,seg,{ moss:.4, flare:.9 }); snapped(wood,R,stem[n],stem[n].clone().sub(stem[n-1]).normalize(),.24,tier(Q,12,8,5),.75);
    for (const [k,a,L] of [[.55,.4,1.3],[.72,2.7,.95],[.85,4.6,.6]]) {
      const p=stem[round(k*n)], end=[0,.35,.7,1].map(t=>new V(p.x+cos(a)*L*t,p.y+L*(.5*t-.28*t*t),p.z+sin(a)*L*t)); limb(bark,end,.085,.035,max(4,seg-4),{ moss:.3 });
      snapped(wood,R,end[3],end[3].clone().sub(end[2]).normalize(),.035,4,.16); strands.push(place(end[2].x,end[2].y-.02,end[2].z,R()*TAU,.9,null,0,R.range(.5,.9)));
    }
    const step=tier(Q,.15,.20,.30), roots=tier(Q,10,8,5);
    for (let k=0; k<roots; k++) {
      const a=k/roots*TAU+R.range(-.22,.22), away=new V(cos(a),0,sin(a)), r=R.range(.12,.21), x=x0+away.x*.22, z=z0+away.z*.22, y=rock.land(x,z); if (!Number.isFinite(y)) continue;
      const line=cling(probe,R,new V(x,y,z),away,R.range(4.5,7.5),r,step); if (line.length<5) continue;
      limb(bark,line,r,.014,seg-2,{ moss:.5 });
      for (let i=3; i<line.length-2; i+=4) if (R()<.6) cushions.push(place(line[i].x,line[i].y+r*.35,line[i].z,R()*TAU,R.range(.8,1.5)));
    }
    for (let k=0; k<tier(Q,7,5,2); k++) { const p=stem[2+floor(k/2)%max(1,n-3)], a=R.range(.2,1.6); shelves.push(place(p.x+sin(a)*.29,p.y+R.range(-.1,.1),p.z+cos(a)*.29,a,R.range(.07,.17))); }
    still(group,bark.build(),mats.bark,'shelter-roots'); still(group,wood.build(),oldTimber(mats),'shelter-snag');
  }

  // ---- what has moved in ---- soil lies on the shelves, and only the lit ones are green
  const lit=(list,least)=>list.filter(s=>s.p.y>.25 && skylight(probe,s.p,s.n)>least), shelvesOut=lit(rock.ledges,.45);
  for (const { p, n } of spread(R,shelvesOut,tier(Q,64,30,8),.35)) for (let j=0; j<3; j++) cushions.push(place(p.x+R.gauss()*.06,p.y-.014,p.z+R.gauss()*.06,R()*TAU,R.range(1.1,2.4),n,1));
  for (const { p, n } of spread(R,shelvesOut,tier(Q,38,20,7),.7)) ferns.push(place(p.x,p.y-.03,p.z,R()*TAU,R.range(1.3,2.4),n,.35));
  for (const { p, n } of spread(R,lit(rock.joints,.32),tier(Q,30,14,4),.5)) ferns.push(place(p.x,p.y-.02,p.z,R()*TAU,R.range(.6,1.1),n,.6));
  // A fringe over the way in, always over head height, and longer ones down the outer walls.
  const brows=lit(rock.brows,.30), hang=({ p })=>{ const l=min(R.range(.5,1.9),abs(p.x)<3.6 && p.z>-5 ? p.y-2.84 : p.y-.15); if (l>.25) strands.push(place(p.x,p.y+.03,p.z,R()*TAU,R.range(.9,1.6),null,0,l)); };
  spread(R,brows.filter(s=>s.p.z<4.4),tier(Q,20,13,4),.55).forEach(hang);
  const small=furnish(env,group,{ hanging:strands, 'limb-ferns':ferns, 'moss-cushions':cushions, fungus:shelves });
  return settle(group,900,[...remains,...small]);
}
