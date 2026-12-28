// The great fall upside down. The river slides in under its foot, stands up as smooth as glass and climbs. Higher up
// it runs faster, so the air tears it to threads, as falling water is torn near the ground. It leaps the brink and
// comes down in a pool behind the ledge. From there it goes on up, drop by drop.
import * as THREE from 'three';
import { Geo, Rand, TAU, smooth } from '../../../valley-01/util.js';
import { BROW, FALLS, browShore } from './gorge.js';
import { OUT, WATER, channel, riverFragment, riverVertex, waterUniforms, wetStone } from './cataract.js';
import { mineral } from './mineral.js';
import { crag, still } from './relics.js';
import { ARC, RISE, TOUCH, WAY, WHOLE, course, girth } from './rise.js';

const { abs, cos, hypot, sin }=Math;

// A closed stem in the middle, and bands of water that wind around it, each with a depth of its own.
function column({ Q,noise }) {
  const phone=Q.name==='phone', g=new Geo({ aFilm:4 }), times=[], c={};
  for (let t=0; t<.9; t+=phone ? .15 : .09) times.push(t);
  const rows=phone ? 26 : 46;
  for (let i=0; i<=rows; i++) times.push(.9+(WHOLE-.9)*i/rows);
  const around=(seed,middle,half,k,weight)=>{
    const whole=half>3, cols=whole ? (phone ? 16 : 30) : Math.max(4,Math.ceil(half*(phone ? 7 : 12)))+1, P=[];
    const angle=(j,t)=>middle+(whole ? -TAU*j/cols : half*(1-2*j/(cols-1)))+.24*Math.min(t,RISE);
    // Down where the stem is smooth the bands would only be drawn on top of it for nothing.
    const run=whole ? times : times.filter(t=>course(t,c).u>.13);
    for (const t of run) {
      course(t,c);
      // Level where it leaves the pool, and square to the stream from there on.
      const lean=c.vx*smooth(.01,.12,c.u), l=hypot(lean,c.vy), nx=c.vy/l, ny=-lean/l, { deep,wide }=girth(Math.min(c.u,1),c.u<1 ? c.y-FALLS.pool : 99);
      const over=wide+.8*smooth(1,2,c.u), loose=smooth(.1,1,c.u);
      for (let j=0; j<cols; j++) {
        const a=angle(j,t), swell=1+(k-1)*smooth(0,.12,c.u)+.09*noise.n2(a*1.7+seed*31,t*.7)*(1+loose);
        const d=deep*swell*cos(a), z=over*swell*sin(a);
        P.push(c.x+nx*d,c.y+ny*d,FALLS.z+z);
      }
    }
    g.surface(run.length,cols,P,whole,(i,j)=>[(whole ? j/cols*TAU : j/(cols-1)*2*half)*3.1,run[i]],
      (i,j)=>{ const {u}=course(run[i],c); return [[seed,whole ? 0 : j*2/(cols-1)-1,whole ? weight : weight-1.5*(1-smooth(.13,.36,u)),u]]; });
  };
  around(.11,Math.PI,4,1,.92); // its seam towards the rock
  for (const band of [[.71,.1,.85,1.1,.80],[.39,1.2,.55,1.15,.78],[.14,-1.25,.5,1.17,.75],[.89,.5,.33,1.27,.88],[.59,-.55,.4,1.24,.94],
    [.27,1.95,.4,1.2,.68],[.48,-1.95,.4,1.2,.68],[.85,-.05,.17,1.42,.74],[.33,2.9,.5,1.12,.7]]) around(...band);
  const geometry=g.build();
  geometry.boundingSphere.radius+=3;
  return geometry;
}

const columnVertex=/* glsl */`
  attribute vec4 aFilm; uniform sampler2D uNoise; uniform float uTime; ${WAY}
  varying vec2 vRun; varying vec4 vFilm; varying vec3 vP, vN;
  void main() {
    vec2 k=vec2(uv.x+aFilm.x*22.,uv.y-uTime);
    vec3 n=texture2D(uNoise,k*vec2(.13,.25)).rgb-.5;
    float u=aFilm.w, loose=smoothstep(.12,1.,u);
    vP=position;
    vP+=normal*n.r*(.16+1.1*loose);
    vP.xz+=n.xz*(.05+loose*(.9+.7*abs(aFilm.y)))*step(.001,u);
    vP.y+=n.y*.9*loose;
    // No two parcels leave the brink equally fast, so the arc is ragged against the sky and never the same.
    float s=max(0.,uv.y-RISE);
    vec3 gust=texture2D(uNoise,vec2(position.z*.041+aFilm.x*3.,k.y*.21)).rgb-.5;
    vP.y+=(1.1+9.5*gust.r+5.*n.b)*s*(1.-s/ARC);
    vP.x+=2.6*gust.g*s;
    vRun=k; vN=normal; vFilm=vec4(uv.y,aFilm.yz,u);
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`;

const columnFragment=/* glsl */`
  ${WATER} ${WAY}
  varying vec2 vRun; varying vec4 vFilm; varying vec3 vP, vN;
  void main() {
    float t=vFilm.x, side=abs(vFilm.y), weight=vFilm.z, u=vFilm.w;
    vec3 V=normalize(cameraPosition-vP), N=normalize(vN);
    // Low down the stem is too thick to see its far side through. Only the torn water shows it.
    float facing=dot(N,V), far=1.-(1.-smoothstep(.30,.50,u))*smoothstep(.02,-.10,facing);
    if(far<.004) discard;
    float torn=smoothstep(.16,.92,u), over=smoothstep(1.,1.55,u);
    vec2 q=vRun;
    vec3 swell=texture2D(uNoise,q*vec2(.135,.30)).rgb-.5;
    q.x+=swell.r*(.18+.60*torn);
    vec4 billow=texture2D(uNoise,q*vec2(.39,.89)+swell.gb*.12)-.5;
    q.x+=billow.g*(.07+.34*torn);
    float threads=texture2D(uNoise,q*vec2(2.12,.93)+billow.rb*.13).g-.5;
    vec3 w=texture2D(uWater,q*vec2(.88,1.84)+billow.gb*.09).rgb;
    float air=swell.g*.67+billow.r*.74+threads*.73+(w.r-.58)*.51;
    float edge=(1.-smoothstep(.76,1.,side))*(1.-smoothstep(.46,1.,side+.74*swell.r+.56*billow.g));
    // Hardly any air at the foot. It gets in along the edges first.
    float foam=smoothstep(.10,.68,air+.86*torn-.17+.13*side);
    float thickness=weight+.34*(1.-torn)-.40*torn-.42*over-.19*side*side+air*(.22+1.02*torn);
    float alpha=edge*smoothstep(.02,.72,thickness)*(.52+.48*weight);
    float high=vP.y-POOL.y;
    alpha*=smoothstep(.0,.2,high)*(1.-smoothstep(WHOLE-.22,WHOLE-.02,t));
    alpha*=smoothstep(.35,1.6,distance(vP,cameraPosition));
    // A band that is seen from its edge would be drawn as a white pipe.
    alpha*=far*mix(1.,smoothstep(.10,.55,abs(facing)),step(.001,side));
    if(alpha<.008) discard;
    N*=sign(facing+1e-4);
    // Long folds that run with the stream.
    N=normalize(N+vec3(.0,.10,.0)+(vec3(w.g-.5,(w.b-.5)*.5,threads)*.62+vec3(swell.r,swell.g*.4,billow.g)*.75)*(.42+.62*torn));
    vec3 R=reflect(-V,N);
    float graze=pow(1.-clamp(abs(dot(N,V)),0.,1.),3.);
    float glint=pow(max(dot(R,uSunDir),0.),36.);
    // Glass: the dark of the gorge in it, the slot of sky on it, and a green light where it is thin.
    float sky=smoothstep(-.10,.72,R.y+.16*R.x);
    vec3 body=mix(vec3(.010,.040,.043),vec3(.045,.185,.180),clamp(.30+1.1*swell.b+.9*(w.r-.5)+.35*u,0.,1.));
    body=mix(vec3(.013,.066,.070),body,smoothstep(.2,2.6,high));
    vec3 glass=mix(body,mix(vec3(.050,.085,.085),vec3(.66,.78,.86),sky),.10+.76*graze)+vec3(.95,.98,.92)*glint;
    float lit=clamp(.60+air*.88+swell.b*.68+N.x*.16,.22,1.27);
    vec3 white=mix(vec3(.27,.44,.53),vec3(.93,1.,1.04),lit)*lit;
    vec3 c=mix(glass,white,foam)*(.40+.60*uDay)*(1.+.12*over);
    gl_FragColor=vec4(valleyAir(c,vP),alpha*mix(.96,1.,foam));
    ${OUT}
  }`;

// ---- the pool on the brink ----
function brim({ Q,land,noise }) {
  const g=new Geo({ aRim:2 }), n=Q.name==='phone' ? 40 : 72, rings=[0,.22,.42,.6,.75,.87,.95,1.01,1.08,1.16];
  let last=0;
  rings.forEach((q,i)=>{
    const first=g.count;
    for (let k=0; k<(i ? n : 1); k++) {
      const a=k/n*TAU, u=cos(a), v=sin(a);
      let r=q; for (let e=0; e<3; e++) r+=q-browShore(BROW.x+u*r*BROW.rx,BROW.z+v*r*BROW.rz,noise.n2)*(q ? 1 : 0);
      const x=BROW.x+u*r*BROW.rx, z=BROW.z+v*r*BROW.rz;
      g.v(x,BROW.level,z,0,1,0,x-TOUCH.x,z-TOUCH.z,[BROW.level-land.height(x,z),q]);
    }
    if (i) for (let k=0; k<n; k++) {
      const b=(k+1)%n;
      if (i===1) g.tri(last,first+b,first+k);
      else { g.tri(last+k,last+b,first+k); g.tri(last+b,first+b,first+k); }
    }
    last=first;
  });
  return g.build();
}
const brimVertex=/* glsl */`
  uniform float uTime; attribute vec2 aRim; varying vec2 vAt, vRim; varying vec3 vP;
  void main() {
    vAt=uv; vRim=aRim; vP=position;
    float r=length(uv*vec2(1.,.55)), wild=exp(-r*.55);
    vP.y+=(sin(r*2.6-uTime*5.1)*.13+sin(uv.y*2.1+uTime*3.7)*.09)*wild*smoothstep(0.,.5,aRim.x);
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }`;
const brimFragment=/* glsl */`
  ${WATER}
  varying vec2 vAt, vRim; varying vec3 vP;
  float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  // Rain that goes the other way: a ring draws together, and where it closes a drop lets go.
  vec3 rings(vec2 p) {
    vec3 sum=vec3(0.);
    for(int i=0;i<2;i++) {
      vec2 q=p*(i==0 ? .83 : 1.27)+float(i)*17.3, cell=floor(q), at=fract(q)-.5;
      float h=hash(cell), f=fract(uTime*(.33+.21*h)+h*9.);
      vec2 away=at-(vec2(hash(cell+3.1),hash(cell+7.7))-.5)*.42;
      float r=length(away), ring=(1.-f)*.30;
      float line=exp(-pow((r-ring)*34.,2.))*smoothstep(0.,.3,f)*step(.25,hash(cell+1.7));
      sum+=vec3(away/max(r,.01)*line,line);
    }
    return sum;
  }
  void main() {
    float r=length(vAt*vec2(1.,.62)), depth=max(vRim.x,0.);
    vec3 warp=texture2D(uNoise,vAt*.071).rgb-.5;
    // Outwards from where the river comes down, in two passes that take turns.
    float k=fract(uTime*.42+warp.g*.5);
    vec2 push=normalize(vAt+vec2(.001))*(.25+1.9*exp(-r*.28)), q=vAt*.23+warp.rb*.3;
    vec3 a=mix(texture2D(uWater,q-k*push*.5).rgb,texture2D(uWater,q+.47-fract(k+.5)*push*.5).rgb,abs(2.*k-1.));
    vec3 b=texture2D(uWater,vAt*.47-uTime*push*.05+a.gb*.16).rgb;
    float churn=smoothstep(5.8,.4,r+3.*warp.r+1.8*(a.r-.5));
    vec3 ring=rings(vP.xz)*(1.-churn);
    vec3 V=normalize(cameraPosition-vP);
    vec2 ripple=(a.gb-.5+.6*(b.gb-.5))*(.34+.9*churn)+ring.xy*.55;
    vec3 N=normalize(vec3(ripple.x,1.,ripple.y)), R=reflect(-V,N);
    float open=smoothstep(.10,.62,R.y+.22*(a.r-.5));
    vec3 sky=mix(vec3(.052,.080,.062),vec3(.60,.72,.80),open);
    vec3 deep=mix(vec3(.060,.072,.046),vec3(.012,.062,.064),smoothstep(.1,1.5,depth));
    float glint=pow(max(dot(R,uSunDir),0.),90.);
    vec3 c=mix(deep,sky,.05+.85*pow(1.-clamp(dot(N,V),0.,1.),4.))+vec3(1.,.95,.82)*glint*.8+vec3(.42,.50,.52)*ring.z*.34;
    float edge=smoothstep(.34,.0,depth);
    float foam=smoothstep(.72,1.10,a.r*.84+b.r*.38+.44*churn+.20*edge+.36*warp.b);
    c=mix(mix(c,vec3(.085,.255,.255)*(.7+.8*a.g),.75*churn),vec3(.62,.78,.83)*(.30+b.r*.55+a.r*.40+warp.g*.5),foam);
    float alpha=mix(.30,.97,smoothstep(.0,.85,depth))*smoothstep(-.02,.05,vRim.x);
    gl_FragColor=vec4(valleyAir(c*(.37+.63*uDay),vP),max(foam*.95*smoothstep(-.02,.05,vRim.x),alpha));
    ${OUT}
  }`;

// ---- drops and spray ----
// Four things they can do: let go of the river around the foot, go up beside the stream, fly off the arc, and leap
// where it lands. The last of them hang as mist.
function spray({ seed,Q }) {
  const R=Rand(seed*71+5), a=[], b=[], phone=Q.name==='phone', n=phone ? .4 : 1;
  const add=(kind,size,x,y,z)=>{ a.push(x,y,z); b.push(kind,size,R(),R()); };
  for (let i=0; i<360*n; i++) add(0,R.range(.03,.10),R()*TAU,R.range(3.4,9.5),R.range(.5,1));
  for (let i=0; i<1150*n; i++) add(1,R.range(.03,.12),R()*TAU,R(),R());
  for (let i=0; i<70*n; i++) add(1,R.range(1.3,4.2),R()*TAU,.35+.5*R(),R());
  for (let i=0; i<900*n; i++) add(2,R.range(.03,.13),R.gauss(),R.gauss(),R.gauss());
  for (let i=0; i<96*n; i++) add(2,R.range(1.6,5.2),R.gauss()*.6,R.gauss()*.6,R.gauss());
  for (let i=0; i<520*n; i++) add(3,R.range(.03,.12),R.gauss(),R(),R.gauss());
  for (let i=0; i<64*n; i++) add(3,R.range(2.2,6.4),R.gauss(),R()*.35,R.gauss());
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));
  g.setAttribute('aLook',new THREE.Float32BufferAttribute(b,4));
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(FALLS.x-2,(FALLS.top+FALLS.pool)/2,FALLS.z),46);
  return g;
}
const sprayVertex=/* glsl */`
  uniform float uTime, uPx; attribute vec4 aLook; varying vec4 vMist; ${WAY}
  void main() {
    float kind=aLook.x, cloud=step(.6,aLook.y), pace, life, fade; vec3 a=position, p;
    if(kind<.5) {
      // Off the river, in towards the stem and up, faster and faster.
      life=fract(uTime*.21*(.7+.6*aLook.w)+aLook.z);
      float t=life*(2.6+1.2*a.z), r=mix(a.y,1.6,smoothstep(0.,.85,life)), w=a.x+life*1.5;
      vec3 at=way(t*.92*life);
      p=vec3(mix(${(FALLS.x+11.2).toFixed(1)},at.x,life)+r*cos(w),at.y+.15*sin(life*3.),POOL.z+1.25*r*sin(w));
      fade=smoothstep(0.,.10,life)*(1.-smoothstep(.72,1.,life))*.85;
    } else if(kind<1.5) {
      life=fract(uTime/WHOLE*(1.+.35*aLook.w)+aLook.z);
      float t=(.05+.95*life)*RISE*1.02, u=t/RISE, far=.86+(.10+.75*u*u)*a.y+cloud*.1; vec2 g=girth(t);
      float w=a.x+.24*t;
      p=way(t)+vec3(g.x*far*cos(w)*(1.+u),0.,g.y*far*sin(w));
      p.xz+=vec2(sin(t*2.1+a.z*30.),cos(t*1.7+a.z*21.))*.5*u;
      fade=smoothstep(.12,.34,life)*(1.-smoothstep(.93,1.,life))*mix(.35+.65*u,.55*u,cloud);
    } else if(kind<2.5) {
      // From the brink on they are only thrown.
      float t=ARC*1.25*(life=fract(uTime/(ARC*1.25)*(.9+.2*aLook.w)+aLook.z));
      vec3 from=way(RISE*.97), v=(way(RISE+.05)-way(RISE))*20.;
      p=from+vec3(.7*a.x,0.,(4.6+cloud)*a.z*.72)+(v+vec3(2.6*a.x+.9,1.0+2.5*a.y,1.9*a.z))*t; p.y-=6.5*t*t;
      p=mix(p,p+vec3(2.6,.9,.4)*t*t*.35,cloud);
      fade=smoothstep(0.,.10,life)*(1.-smoothstep(.70,1.,life))*(1.-cloud*.45);
    } else {
      float s=(1.6+3.6*a.y+1.1*abs(a.x))*(1.-.45*cloud), all=mix(2.*s/9.81,4.2,cloud);
      float t=all*(life=fract(uTime/all+aLook.z));
      p=LAND+vec3(1.15*a.x,0.,2.9*a.z)+vec3(a.x*.9-.55,s,a.z*.8)*t*mix(1.,.24,cloud); p.y-=4.905*t*t*(1.-cloud);
      p.y+=cloud*1.1*t; p.xz+=cloud*vec2(.5,.33)*t;
      fade=smoothstep(0.,.12,life)*(1.-smoothstep(.45,1.,life))*mix(1.,.62,cloud);
    }
    vec4 eye=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*eye;
    float d=max(.1,-eye.z), size=aLook.y*uPx/d*(1.+cloud*life*.7);
    gl_PointSize=clamp(size,1.62,150.);
    vMist=vec4(cloud,fade*min(1.,size)*mix(.9,.42,cloud)*smoothstep(.5,2.+2.*cloud,d),aLook.w,life);
  }`;
const sprayFragment=/* glsl */`
  uniform sampler2D uNoise; uniform float uDay; varying vec4 vMist;
  void main() {
    vec2 p=gl_PointCoord*2.-1.;
    float a=max(0.,1.-dot(p,p)), lit=.88;
    if(vMist.x>.5) {
      vec4 puff=texture2D(uNoise,p*.32+vMist.z+vec2(0.,vMist.w*.17));
      a*=a*smoothstep(.29,.70,puff.r*.88+puff.a*.21);
      lit=.45+.79*puff.g;
    }
    gl_FragColor=vec4(vec3(.72,.86,.95)*lit*(.35+.65*uDay),vMist.y*a);
    ${OUT}
  }`;

// ---- the rain that leaves the upper pool ----
// Slow to let go, then faster, in short bright strokes, until the sky has it. Seen from far off it is a pale thread
// over the trees.
export const UPTAKE=58;
function uptake({ seed,Q,noise }) {
  const R=Rand(seed*53+9), pos=[], quad=[], index=[], n=Q.name==='phone' ? 260 : Q.name==='high' ? 820 : 620;
  for (let i=0; i<n; i++) {
    let x, z; do { x=R.range(-1,1); z=R.range(-1,1); } while (hypot(x,z)>.93);
    const w=R(), b=i*4;
    x=BROW.x+x*BROW.rx; z=BROW.z+z*BROW.rz;
    if (browShore(x,z,noise.n2)>.97) x=BROW.x;
    for (const [u,v] of [[-1,0],[1,0],[-1,1],[1,1]]) { pos.push(x,BROW.level,z); quad.push(u,v,w); }
    index.push(b,b+1,b+2,b+1,b+3,b+2);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('aQ',new THREE.Float32BufferAttribute(quad,3));
  g.setIndex(index);
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(BROW.x,BROW.level+UPTAKE/2,BROW.z),UPTAKE/2+9);
  return g;
}
const uptakeVertex=/* glsl */`
  attribute vec3 aQ; uniform float uTime, uPx; varying vec3 vD;
  void main() {
    float w=aQ.z, whole=8.2+2.*w, t=whole*fract(uTime/whole+w*37.), h=.18*t+.52*t*t, v=.18+1.04*t;
    float tall=.05+.085*v*(.6+.8*w), up=h/${UPTAKE.toFixed(1)};
    vec3 p=position;
    // It draws together a little and leans with the wind.
    p.xz=mix(p.xz,vec2(${BROW.x.toFixed(2)},${BROW.z.toFixed(2)}),.42*smoothstep(0.,1.,up))+vec2(.83,.55)*up*up*4.;
    p.y+=h+aQ.y*tall;
    vec4 eye=viewMatrix*vec4(p,1.); float d=max(.2,-eye.z);
    float own=.013+.012*w*w, wide=max(own,.75*d/uPx);
    eye.x+=aQ.x*wide;
    gl_Position=projectionMatrix*eye;
    float thin=min(1.,own*uPx/(.75*d));
    vD=vec3(aQ.x,aQ.y,smoothstep(0.,.25,t)*(1.-smoothstep(.55,1.,up))*mix(.42,1.,thin)*smoothstep(.3,1.2,d));
  }`;
const uptakeFragment=/* glsl */`
  uniform float uDay; varying vec3 vD;
  void main() {
    // Bright inside and dark along its sides, so it shows before the woods as well as before the sky.
    float side=abs(vD.x), a=(1.-smoothstep(.78,1.,side))*smoothstep(0.,.35,vD.y)*(1.-smoothstep(.72,1.,vD.y));
    vec3 c=mix(vec3(1.25,1.32,1.36),vec3(.20,.33,.38),smoothstep(.30,.62,side));
    gl_FragColor=vec4(c*(.36+.64*uDay),vD.z*a*.92);
    ${OUT}
  }`;

// Autumn leaves show from a distance which way it goes. They come down the gorge on the water, turn once around the
// foot and are gone over the edge.
function leaves({ geometry,material }) {
  return new THREE.Mesh(geometry,new THREE.ShaderMaterial({ name:'swept-leaves',uniforms:material.uniforms,side:THREE.DoubleSide,
    vertexShader:/* glsl */`
      uniform float uTime; attribute vec3 aQ; varying vec2 vU; varying vec3 vP; varying float vW; ${WAY}
      void main() {
        float w=aQ.z, life=fract(position.x+uTime*(.058+.021*w)), t=(life-.38)/.62*WHOLE, turn=uTime*(2.+w)+w*70.;
        vec3 p; float lie=0.;
        if(t<.35) {
          // Afloat: out of the shadow of the bridge and in to the foot.
          float k=clamp(life/.40,0.,1.), r=mix(44.*(.45+.55*position.y),3.4,k*k*(1.6-.6*k)), a=(position.z-.5)*mix(.24,2.6,k*k)+2.4*k*k*k*k;
          p=POOL+vec3(11.2+r*cos(a),.04,r*sin(a)*1.1);
          lie=1.-smoothstep(.0,.35,t);
          p=mix(p,way(max(t,.02))+vec3(1.6,0.,(position.y-.5)*4.),1.-lie);
        } else {
          vec2 g=girth(t); float s=(position.y-.5)*2.;
          p=way(t)+vec3(g.x*1.25*sqrt(1.-s*s*.8)+.4*sin(t*2.+w*9.),.3*sin(t*3.1+w*20.),s*g.y*1.12+.5*sin(t*1.7+w*12.));
        }
        float a=turn*.82, b=mix(sin(turn)*1.3+.23,1.5708,lie);
        vec3 u=vec3(cos(a),0.,sin(a)), v=vec3(-sin(a)*sin(b),cos(b),cos(a)*sin(b));
        float size=(.13+.13*w)*smoothstep(0.,.06,life)*(1.-smoothstep(.97,1.,life))*smoothstep(.5,2.,distance(p,cameraPosition));
        p+=(u*aQ.x+v*aQ.y)*size;
        vU=uv; vP=p; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:material.fragmentShader }));
}

export function risingWater(env,uDay) {
  const { mats,seasons }=env, group=new THREE.Group(); group.name='rising-falls';
  const uniforms=waterUniforms(env,uDay,new THREE.Vector3(FALLS.x,FALLS.pool,FALLS.z),new THREE.Vector2(0,1));
  function add(name,order,geometry,vertexShader,fragmentShader,Kind=THREE.Mesh) {
    const mesh=new Kind(geometry,new THREE.ShaderMaterial({ name,uniforms,vertexShader,fragmentShader,
      transparent:true,depthWrite:false,forceSinglePass:true,side:THREE.DoubleSide }));
    mesh.name=name; mesh.renderOrder=order; mesh.matrixAutoUpdate=false;
    group.add(mesh);
    return mesh;
  }
  still(group,wetStone(env),crag(mineral(mats.rock),seasons),'wet-shoal',{ cast:false });
  add('gorge-pool',6,channel(env),riverVertex,riverFragment);
  add('brim-pool',6,brim(env),brimVertex,brimFragment);
  // Its far side first and then the near one, or the threads would cut each other along the edges of the mesh.
  add('rising-column',7,column(env),columnVertex,columnFragment).material.forceSinglePass=false;
  add('rising-spray',8,spray(env),sprayVertex,sprayFragment,THREE.Points);
  add('uptake',9,uptake(env),uptakeVertex,uptakeFragment);
  return group;
}
// The leaves borrow their pictures from the air of the valley, which is made after the water.
export function sweptLeaves(falling) {
  const mesh=leaves(falling);
  mesh.name='swept-leaves'; mesh.frustumCulled=false; mesh.renderOrder=1; mesh.matrixAutoUpdate=false;
  return mesh;
}
