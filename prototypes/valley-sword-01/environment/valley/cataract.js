// The gorge drops 52 m. Work in metres and seconds, with X down the river
// and Z across it. Each tongue leaves a different part of the broken ledge.
import * as THREE from 'three';
import { Geo, Rand, TAU, clamp, smooth } from '../../../valley-01/util.js';
import { FALLS } from './gorge.js';
import { MELT, meltCourse } from './relief.js';
import { VALLEY_AIR } from './ground.js';
import { boulder, mineral } from './mineral.js';
import { crag, still } from './relics.js';

const { abs, sin, cos, max, min, hypot, sqrt }=Math;
const { x:X, z:Z, top, pool }=FALLS;
export const OUT='#include <tonemapping_fragment>\n#include <colorspace_fragment>';
export const WATER=`uniform float uTime, uDay; uniform sampler2D uNoise, uWater;
  const vec3 foot=vec3(${X.toFixed(1)},${pool.toFixed(1)},${Z.toFixed(1)}); ${VALLEY_AIR}`;

// A few of the wet blocks stand inside the channel. The upstream shoulders
// hold foam, with a slack pocket on the downstream side of each stone.
// [downstream, across, radius along, radius across, height radius]
const SHOAL=[
  [9.4,5.4,2.4,2.1,2.8], [11.1,3.8,1.3,1.1,1.3], [13.1,5.1,1.65,1.1,1.5],
  [13.4,-5.7,2.3,2.7,3.4], [15.2,-4.1,2,1.25,1.65], [16,-2.6,.92,.79,.84],
  [19.3,5.17,3.8,2.45,1.96], [21.8,3.69,1.77,1.05,1.2], [22.9,2.4,.85,.86,.81],
  [25.3,-5.27,3.6,1.87,1.75], [26.41,-3.57,1.05,.89,1.38], [30.61,-4.18,1.74,1.42,.74],
  [33.7,5.7,2.8,2.6,2.2], [36,3.2,1.56,1.35,1.02], [37.4,4.2,1.43,1.38,1.73],
  [44.3,-4.91,2.3,2.03,1.92], [45.7,-3.55,.93,1.3,1.2], [48.3,4.6,2.04,1.87,1.63],
];

export function wetStone({noise,seed,Q,land}) {
  const g=new Geo({aFault:4}), phone=Q.name==='phone', R=Rand(seed*71+11);
  const slab=(y,x,z,rx,rz,ry)=>boulder(g,noise,R()*1e6,phone ? 6 : 9,phone ? 11 : 17,{
    x:X+x, y:y-ry*.31, z:Z+z, rx, ry, rz, yaw:R.range(-.42,.42), damp:y===top ? .68 : .86,
  });
  for (const block of SHOAL) slab(pool,...block);
  // Smaller fragments collect in the lee of the larger wedges.
  for (const [x,z,r] of SHOAL) for (let i=0;i<3;i++) {
    const size=R.range(.16,.4)*r;
    slab(pool,x+r*R.range(.42,1.4),z+R.range(-.9,1),size,.79*size,size*R.range(.48,1.3));
  }
  slab(top,-3.49,8.77,3.03,3.24,2.25);
  // Under a river that leaps clear of the ledge these three would only stand in the way.
  const low=land.rising ? .37 : 1;
  slab(top,-2.37,4.22,1.78,1.13,1.63*low);
  slab(top,-1.96,.97,2.01,1.12,2.06*low);
  slab(top,-2.5,-4.6,1.78,1.23,1.41*low);
  slab(top,-3.4,-9.6,3.4,4.19,1.96);
  slab(top,-1.63,-7.4,1.63,1.57,1.29);
  return g.build();
}

function tongues({Q,noise}) {
  const phone=Q.name==='phone', rows=phone ? 29 : 48, g=new Geo({aFilm:3});
  const T=sqrt((top+2.6-pool)/4.905);
  const pour=(seed,centre,half,speed,drift,weight)=>{
    const cols=max(5,Math.ceil(half*(phone ? 6 : 9))+1);
    const times=[-1.6,-1,-.54,-.22], P=[];
    for (let i=0;i<=rows;i++) times.push(i*T/rows);
    const side=j=>j*2/(cols-1)-1;
    for (const t of times) for (let j=0;j<cols;j++) {
      const s=side(j), d=s*half, z=centre+d, free=max(t,0), f=free/T;
      const ridge=noise.n2(z*.84,seed*33), notch=noise.n2(z*.31,seed*18);
      const launch=-2.18+.9*notch+.26*ridge;
      const run=speed*(1-.18*s*s)+.29*ridge+.36*notch;
      const x=launch+run*free+min(0,t)*speed;
      const y=top+.98+.16*ridge+.21*notch-.17*s*s-.29*t-4.905*free*free;
      // Surface tension draws in the edges before air tears them apart.
      const fan=1-.22*smooth(.0,.45,f)+.70*f*f;
      P.push(X+x,y,Z+centre+d*fan+free*drift+.31*f*notch);
    }
    g.surface(times.length,cols,P,false,(i,j)=>[side(j)*half,times[i]],
      (i,j)=>[[seed,side(j),weight]]);
  };
  // Back to front from the crossing. An undercurrent runs close to the wall.
  pour(.11,-.2,5.68,3.15,-.13,.43);
  pour(.71,5.8,1.02,3.18,-.4,.74);
  pour(.39,-5.67,1.04,3.72,-.33,.68);
  pour(.14,4.95,.67,3.89,.7,.74);
  pour(.89,-3.52,1.46,3.99,-.03,.86);
  pour(.59,2.62,1.78,4.38,.27,.99);
  pour(.27,-1.42,2.55,4.95,.14,1.01);
  pour(.48,2.18,.88,5.29,-.42,.68);
  pour(.85,-2.37,.96,5.62,-.83,.67);
  const geometry=g.build();
  geometry.boundingSphere.radius+=2;
  return geometry;
}

const fallVertex=/* glsl */`
  attribute vec3 aFilm; uniform sampler2D uNoise; uniform float uTime;
  varying vec2 vRun; varying vec3 vFilm, vP, vN;
  void main(){
    // Follow the same parcel all the way down. Variation in launch velocity
    // displaces the mesh as well as the streaks, especially at the fringes.
    vec2 k=vec2(uv.x+aFilm.x*22.,uv.y-uTime);
    vec3 n=texture2D(uNoise,k*vec2(.13,.25)).rgb-.5;
    float f=clamp(uv.y,0.,3.5);
    vP=position;
    vP.xz+=n.xz*(.09+f*(.57+.53*abs(aFilm.y)));
    vP.y+=n.y*.38;
    vRun=k; vN=normal; vFilm=vec3(f,aFilm.yz);
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`;

const fallFragment=/* glsl */`
  ${WATER}
  uniform vec3 uImpact; uniform vec2 uAcross;
  varying vec2 vRun; varying vec3 vFilm, vP, vN;
  void main(){
    float t=vFilm.x, broken=smoothstep(.35,2.86,t), weight=vFilm.z;
    vec2 q=vRun;
    vec3 swell=texture2D(uNoise,q*vec2(.135,.30)).rgb-.5;
    q.x+=swell.r*(.29+.49*broken);
    vec4 billow=texture2D(uNoise,q*vec2(.39,.89)+swell.gb*.12)-.5;
    q.x+=billow.g*(.13+.28*broken);
    float threads=texture2D(uNoise,q*vec2(2.12,.93)+billow.rb*.13).g-.5;
    vec3 w=texture2D(uWater,q*vec2(.88,1.84)+billow.gb*.09).rgb;
    float air=swell.g*.67+billow.r*.74+threads*.73+(w.r-.58)*.51;
    float side=abs(vFilm.y);
    float edge=(1.-smoothstep(.76,1.,side))*(1.-smoothstep(.46,1.,side+.74*swell.r+.56*billow.g));
    float foam=smoothstep(-.05,.60,air+.43*smoothstep(.07,1.62,t)+.12*side);
    float thickness=weight-.39*broken-.19*side*side+air*(.61+.62*broken);
    float alpha=edge*smoothstep(.02,.77,thickness)*(.43+.56*weight);
    alpha*=smoothstep(.04,3.15,vP.y-uImpact.y);
    // Air catches the outermost streams and scatters them into spindrift.
    alpha*=1.-.72*broken*smoothstep(4.5,8.7,abs(dot(vP.xz-uImpact.xz,uAcross)));
    vec3 V=normalize(cameraPosition-vP);
    vec3 N=normalize(vN+vec3((w.g-.5)*.84,(w.b-.5)*.68,threads*.97));
    float glint=pow(max(dot(reflect(-V,N),uSunDir),0.),32.);
    vec3 glass=vec3(.047,.122,.143)*(.70+1.42*w.r)+vec3(.88,.96,.96)*glint;
    // The foaming face catches the sky. The thinner water in the hollows
    // sees shaded rock, with a little light passing through from above.
    float lit=clamp(.60+air*.88+swell.b*.68+N.z*.15,.22,1.27);
    vec3 white=mix(vec3(.27,.44,.53),vec3(.93,1.,1.04),lit)*lit;
    vec3 c=mix(glass,white,foam)*(.40+.60*uDay)*(1.-.16*broken);
    gl_FragColor=vec4(valleyAir(c,vP),alpha);
    ${OUT}
  }`;

// The shallow edge and eddies need only a small survey at load time.
// The current emerging from the plunge slows and turns around each stone.
// Where the fall rises, everything runs the other way: up the gorge and in
// under the foot of the column, which draws harder the closer it comes.
export function channel({Q,land,noise}) {
  const g=new Geo({aRun:4}), spacing=Q.name==='phone' ? .61 : .43;
  const cols=Math.ceil(20/spacing)+1, rows=Math.ceil(77/spacing)+1;
  for (let i=0;i<rows;i++) for (let j=0;j<cols;j++) {
    const x=2+i*spacing, z=-10+j*spacing, depth=pool-land.probe(X+x,Z+z).y;
    const r=hypot(x-(land.rising ? 11.2 : 13),z*.64), surge=land.rising ? .46*smooth(9,3,r) : smooth(14,1,r);
    let atBank=smooth(.68,0,depth), eddy=0;
    for (const [cx,cz,a,b] of SHOAL) {
      const dx=(x-cx)/a, dz=(z-cz)/b;
      if (dx<-2 || dx>3 || abs(dz)>2.1) continue;
      const stone=hypot(dx,dz);
      atBank=max(atBank,smooth(1.59,.77,stone));
      eddy+=smooth(2.62,.75,stone)*dz*(.5-dx);
    }
    const turn=(noise.n2(x*.24,z*.3)+clamp(eddy,-1,1))*.35;
    const speed=(.71+.74*surge)*(1-.32*atBank);
    const vx=(speed+1.6*surge*(x-13)/max(1,r)), vz=turn+surge*z/max(1,r);
    const pull=(1.5*smooth(56,40,x)+.2+1.7*smooth(19,3,r))*(1-.4*atBank)/max(1,r);
    const p=land.rising ? g.v(X+x,pool,Z+z,0,1,0,pull*(11.2-x)+turn*.4,turn-pull*z,[depth,atBank,surge,-r])
      : g.v(X+x,pool,Z+z,0,1,0,vx,vz,[depth,atBank,surge,r]);
    if (i && j) { g.tri(p-cols-1,p-cols,p-1); g.tri(p-1,p-cols,p); }
  }
  return g.build();
}

export const riverVertex=/* glsl */`
  uniform float uTime; attribute vec4 aRun; varying vec4 vRun; varying vec2 vFlow; varying vec3 vP;
  void main(){
    vP=position; vRun=aRun; vFlow=uv;
    float wave=sin(aRun.w*3.1-uTime*5.2)+cos(position.z*2.7-position.x*1.6+uTime*4.5);
    vP.y+=wave*(.032+.21*aRun.z*aRun.z)*smoothstep(.0,.56,aRun.x);
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`;

export const riverFragment=/* glsl */`
  ${WATER}
  varying vec4 vRun; varying vec2 vFlow; varying vec3 vP;
  void main(){
    vec2 p=vP.xz-foot.xz;
    float edge=vRun.y, churn=vRun.z, depth=max(vRun.x,0.);
    // Crossfade two passes through the velocity field to renew the eddies.
    vec3 warp=texture2D(uNoise,p*.069).rgb-.5;
    float k=fract(uTime*.45+warp.g*.51);
    vec2 q=p*.205+warp.rb*.28, push=vFlow*.54;
    vec3 a=mix(texture2D(uWater,q-k*push).rgb,
               texture2D(uWater,q+.47-fract(k+.5)*push).rgb,abs(2.*k-1.));
    vec3 b=texture2D(uWater,p*.41-uTime*vec2(.43,.025)+a.gb*.18).rgb;
    vec3 V=normalize(cameraPosition-vP);
    vec2 ripple=(a.gb-.5+.58*(b.gb-.5))*(.5+.72*churn+.31*edge);
    vec3 N=normalize(vec3(ripple.x,1.,ripple.y)), R=reflect(-V,N);
    // The slot of sky above the pool narrows between the two cliffs.
    float lit=smoothstep(.04,.65,R.y-2.7*abs(R.z));
    float face=(1.-smoothstep(.08,.32,abs(R.z+p.y/max(p.x,1.))))*max(-R.x,0.);
    vec3 reflected=mix(vec3(.054,.084,.085),vec3(.69,.78,.85),max(lit,face));
    vec3 deep=mix(vec3(.019,.052,.044),vec3(.011,.061,.071),smoothstep(.2,1.5,depth));
    vec3 c=mix(deep,reflected,.07+.75*pow(1.-clamp(dot(N,V),0.,1.),4.));
    c+=vec3(.021,.08,.105)*churn*churn;
    float shoal=.51*edge+.28*churn+.28*churn*churn+.15*warp.r+.1*warp.g;
    float seam=sin(1.35*vRun.w-uTime*2.7+warp.g*4.)*.06*churn;
    float foam=smoothstep(.86,1.21,a.r*.78+b.r*.24+shoal+.41*warp.b+seam);
    c=mix(c,vec3(.27,.42,.49)*(.42+b.r*.9+warp.g*.72),foam);
    float alpha=mix(.46,.98,smoothstep(.01,.78,depth));
    gl_FragColor=vec4(valleyAir(c*(.37+.63*uDay),vP),max(foam,alpha));
    ${OUT}
  }`;

// Both the cloud of atomized water and the drops thrown ahead of it ride
// ballistic arcs. Reset a particle only when back beneath the splash line.
function spray({seed,Q}) {
  const R=Rand(seed*71+5), pos=[], go=[], look=[], phone=Q.name==='phone';
  const plumes=phone ? 65 : 97, count=phone ? 660 : 1750;
  for (let i=0;i<count;i++) {
    const mist=i<plumes, a=R()*TAU, spread=R.range(.85,4.76);
    const x=13+R.gauss()*3, z=R.gauss()*6;
    const up=R.range(2.6,7.71)+R()**3*5;
    pos.push(X+x,pool,Z+z);
    go.push(spread*cos(a)+1.2,up,spread*sin(a),R());
    look.push(mist ? R.range(1.31,6.93) : R.range(.038,.17),R());
  }
  // A finer spray detaches from the edges of the sheet during the fall.
  // Negative vertical speed marks a drop from the crest, with the same
  // lifetime in the shader as a jet of this speed arcing up from the pool.
  const drop=-sqrt((top+.95-pool)*4.905);
  for (let i=0;i<(phone ? 475 : 1040);i++) {
    const z=R.range(-6.3,6.1), u=z/6;
    pos.push(X-2,top+.95,Z+z);
    go.push(R.range(4.5,6.2)-1.2*u*u,drop,R.gauss()*1.04+.48*u,R());
    look.push(i%4===0 ? R.range(1.7,4.9) : R.range(.034,.12),R());
  }
  // Jets off the upstream shoulder, aimed out into the main current.
  for (const [x,z,r,b] of SHOAL) for (let i=0;i<(phone ? 10 : 24);i++) {
    const side=Math.sign(z);
    pos.push(X+x-.68*r,pool,Z+z-side*b*.75);
    go.push(R.range(-.7,1.68),R.range(.85,3.17),-side*R.range(.2,1.46),R());
    look.push(R.range(.032,.086),R());
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('aGo',new THREE.Float32BufferAttribute(go,4));
  g.setAttribute('aLook',new THREE.Float32BufferAttribute(look,2));
  g.computeBoundingSphere(); g.boundingSphere.radius+=15;
  return g;
}

const sprayVertex=/* glsl */`
  uniform float uTime,uPx; attribute vec4 aGo; attribute vec2 aLook;
  varying vec4 vMist;
  void main(){
    bool falling=aGo.y<0.;
    float f=fract(uTime*4.905/abs(aGo.y)+aGo.w), t=f*abs(aGo.y)/4.905;
    vec3 p=position+vec3(aGo.x,max(0.,aGo.y),aGo.z)*t;
    p.y-=4.905*t*t;
    vec4 eye=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*eye;
    float d=max(.1,-eye.z), cloud=step(.4,aLook.x);
    float size=aLook.x*uPx/d*(1.+cloud*f*.7);
    gl_PointSize=clamp(size,1.62,128.);
    float fade=smoothstep(.0,.11,f)*(1.-smoothstep(.42,.99,f));
    if(falling) fade*=smoothstep(.17,.79,f)*.72;
    vMist=vec4(cloud,fade*min(1.,size)*mix(.9,.48,cloud),aLook.y,f);
  }`;

const sprayFragment=/* glsl */`
  uniform sampler2D uNoise; uniform float uDay; varying vec4 vMist;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float a=max(0.,1.-dot(p,p)), lit=.84;
    if(vMist.x>.5){
      vec4 puff=texture2D(uNoise,p*.32+vMist.z+vec2(.0,vMist.w*.17));
      a*=a*smoothstep(.29,.70,puff.r*.88+puff.a*.21);
      lit=.37+.79*puff.g;
    }
    gl_FragColor=vec4(vec3(.69,.85,.96)*lit*(.35+.65*uDay),vMist.y*a);
    ${OUT}
  }`;

export function waterUniforms({shared,tex,px},uDay,impact,across) {
  return {uDay,uTime:shared.uTime,uNoise:shared.uNoise,uWater:{value:tex.water},uPx:px,
    uImpact:{value:impact},uAcross:{value:across},
    uSunDir:shared.uSunDir,uFogCool:shared.uFogCool,uFogWarm:shared.uFogWarm,uFogP:shared.uFogP};
}

// Upstream the drop is a staircase. Survey the bed under each filament,
// carrying its vertical velocity through gaps until the next impact.
export function meltWater(env,uDay) {
  const {land,noise,Q}=env, {source,impact,pool}=MELT, phone=Q.name==='phone';
  const g=new Geo({aFilm:3}), rows=phone ? 78 : 134, dz=(impact-source)/(rows-1);
  const foot=new THREE.Vector3(MELT.x,pool,impact);
  const course=Array.from({length:rows},(_,i)=>meltCourse(source+dz*i,noise.n2));
  function pour(seed,offset,radius,speed,weight) {
    const cols=Math.ceil(radius*(phone ? 9 : 15))+4, dt=dz/speed, pos=[];
    const side=j=>1-j*2/(cols-1), time=i=>i*dt-11/speed;
    const y=[], vy=[];
    for (let i=0;i<rows;i++) for (let j=0;j<cols;j++) {
      const {x:centre,width}=course[i], s=side(j), d=offset+radius*s;
      const x=centre+d*width, z=source+dz*i;
      const depth=(.37+.31*weight)*(1-.69*d*d)*smooth(0,6,i*dz);
      const bed=land.height(x,z)+depth;
      const free=i ? y[j]-vy[j]*dt-4.905*dt*dt : bed;
      const h=max(bed,free);
      vy[j]=i ? max(0,(y[j]-h)/dt+4.905*dt) : 0;
      y[j]=h;
      pos.push(x,h,z);
    }
    g.surface(rows,cols,pos,false,(i,j)=>[side(j)*radius*4.6,time(i)],
      (i,j)=>[[seed,side(j),weight*smooth(0,6,i*dz)]]);
  }
  pour(.72,0,1.08,4.7,.77);
  pour(.48,-.62,.35,5.3,.81);
  pour(.25,.55,.49,5.8,.89);
  pour(.86,-.24,.52,6.2,1.04);
  pour(.39,.20,.27,6.8,.91);
  const material=new THREE.ShaderMaterial({name:'valley-fall',
    uniforms:waterUniforms(env,uDay,foot,new THREE.Vector2(1,0)),vertexShader:fallVertex,fragmentShader:fallFragment,
    transparent:true,depthWrite:false,forceSinglePass:true,side:THREE.DoubleSide});
  const fall=new THREE.Mesh(g.build(),material);
  fall.geometry.boundingSphere.radius+=2;
  fall.name='far-fall'; fall.renderOrder=7; fall.matrixAutoUpdate=false;
  return {fall,foot,lip:{x:course[0].x,z:source}};
}

export function gorgeWater(env,uDay) {
  const {mats,seasons}=env, group=new THREE.Group();
  const uniforms=waterUniforms(env,uDay,new THREE.Vector3(X,pool,Z),new THREE.Vector2(0,1));
  function add(name,order,geometry,vertexShader,fragmentShader,Kind=THREE.Mesh) {
    const material=new THREE.ShaderMaterial({name,uniforms,vertexShader,fragmentShader,
      transparent:true,depthWrite:false,forceSinglePass:true,side:THREE.DoubleSide});
    const mesh=new Kind(geometry,material);
    mesh.name=name; mesh.renderOrder=order; mesh.matrixAutoUpdate=false;
    group.add(mesh);
  }
  still(group,wetStone(env),crag(mineral(mats.rock),seasons),'wet-shoal',{cast:false});
  add('gorge-pool',6,channel(env),riverVertex,riverFragment);
  add('gorge-falls',7,tongues(env),fallVertex,fallFragment);
  add('gorge-spray',8,spray(env),sprayVertex,sprayFragment,THREE.Points);
  return group;
}
