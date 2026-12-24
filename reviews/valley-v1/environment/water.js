// The spring: a channel, a free fall, the pool that takes it and the spray between them. Every pattern is
// carried by the water itself. On the fall it rides on flight time, so gravity does the stretching; on
// the pool it follows the current that leaves the plunge.
import * as THREE from 'three';
import { TAU, Rand, Geo, clamp, lerp, smooth } from '../../../prototypes/valley-01/util.js';
import { AIR } from '../../../prototypes/valley-01/materials.js';
import { waterY } from './terrain.js';
import { G, courseFloor, courseHalf, courseX, plunge, spring } from './course.js';

const V=THREE.Vector3;
const OUT='#include <tonemapping_fragment>\n#include <colorspace_fragment>';
const place=()=>`const vec2 PLUNGE=vec2(${plunge.x.toFixed(2)},${plunge.z.toFixed(2)});\n#define WATER (${waterY.toFixed(2)})\n`;

// One tile holds all that moves. R is foam, G and B are the slopes of the ripples, A is the light those
// same ripples gather on the bed. The light is traced through them, which draws the thin nets of real
// water. Its mean is a fifth.
export function waterTile(seed, n) {
  const R=Rand(seed*137+41), m=n-1, q=n/4, size=n*n, wave=Float32Array.from({length:n},(_,i)=>Math.sin(i/n*TAU));
  const H=new Float32Array(size), X=new Float32Array(size), Z=new Float32Array(size), K=[];
  for (let i=0; i<34; i++) {
    const k=R.range(1.6,R()<.3?15:8), a=R()*TAU, kx=Math.round(k*Math.cos(a)), kz=Math.round(k*Math.sin(a)), p=Math.floor(R()*n);
    if (kx||kz) K.push(kx,kz,p,Math.pow(Math.hypot(kx,kz),-1.7));
  }
  let e=0, f=0;
  for (let z=0,i=0; z<n; z++) for (let x=0; x<n; x++,i++) {
    let h=0, sx=0, sz=0;
    for (let k=0; k<K.length; k+=4) {
      const t=K[k]*x+K[k+1]*z+K[k+2], c=wave[(t+q)&m]*K[k+3];
      h+=wave[t&m]*K[k+3]; sx+=c*K[k]; sz+=c*K[k+1];
    }
    H[i]=h; X[i]=sx; Z[i]=sz; e+=sx*sx+sz*sz; f+=h*h;
  }
  const slope=1/Math.sqrt(e/(2*size)), tall=1/Math.sqrt(f/size), light=new Float32Array(size), bend=n*.026*slope;
  for (let z=0; z<2*n; z++) for (let x=0; x<2*n; x++) { // four rays to a texel
    const i=(z>>1)*n+(x>>1), j=(((z+1)>>1)&m)*n+(((x+1)>>1)&m);
    const u=x/2+(X[i]+X[j])*.5*bend, v=z/2+(Z[i]+Z[j])*.5*bend, a=Math.floor(u), b=Math.floor(v), s=u-a, t=v-b;
    const r0=(b&m)*n, r1=((b+1)&m)*n, c0=a&m, c1=(a+1)&m;
    light[r0+c0]+=(1-s)*(1-t); light[r0+c1]+=s*(1-t); light[r1+c0]+=(1-s)*t; light[r1+c1]+=s*t;
  }
  // Foam gathers along the walls between bubbles.
  const cells=g=>{
    const P=Array.from({length:g*g*2},()=>R.range(.08,.92));
    return (x,z)=>{
      const u=x/n*g, v=z/n*g, a=Math.floor(u), b=Math.floor(v); let near=9, next=9;
      for (let j=-1; j<2; j++) for (let i=-1; i<2; i++) {
        const k=(((b+j+g)%g)*g+(a+i+g)%g)*2, p=a+i+P[k]-u, q=b+j+P[k+1]-v, d=p*p+q*q;
        if (d<near) { next=near; near=d; } else if (d<next) next=d;
      }
      return smooth(.34,.02,Math.sqrt(next)-Math.sqrt(near));
    };
  };
  const big=cells(8), small=cells(19), D=new Uint8Array(size*4);
  for (let z=0,i=0; z<n; z++) for (let x=0; x<n; x++,i++) {
    const net=(4*light[i]+light[z*n+((x+1)&m)]+light[z*n+((x-1)&m)]+light[((z+1)&m)*n+x]+light[((z-1)&m)*n+x])/32;
    D[i*4]=clamp(.34+.40*big(x,z)+.24*small(x,z)+.17*H[i]*tall,0,1)*255;
    D[i*4+1]=clamp(.5+X[i]*slope*.17,0,1)*255; D[i*4+2]=clamp(.5+Z[i]*slope*.17,0,1)*255;
    D[i*4+3]=Math.min(1,net/5)*255;
  }
  const t=new THREE.DataTexture(D,n,n,THREE.RGBAFormat,THREE.UnsignedByteType);
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true; t.anisotropy=4; t.needsUpdate=true;
  return t;
}

// ---- the pool ----
function buildPool({terrain,noise,Q}, rock) {
  const c=Q.name==='high'?.2:Q.name==='phone'?.38:.27, x0=6.8, z0=-49.95, nx=Math.ceil(17.8/c), nz=Math.ceil(13.8/c), w=nx+1;
  const at=new Int32Array(w*(nz+1)).fill(-1), shown=[], pos=[], info=[], flow=[], index=[];
  // Slow eddies fill the pool. The stream function falls to nothing at the shore, so water runs along it.
  const eddy=(x,z)=>.32*noise.n2(x*.21+3,z*.23)*smooth(.98,.5,terrain.pond(x,z));
  for (let j=0; j<=nz; j++) for (let i=0; i<=nx; i++) {
    const x=x0+i*c, z=z0+j*c;
    if (terrain.pond(x,z)>1.2) continue;
    const depth=waterY-terrain.height(x,z), stone=rock.probe(x,waterY,z);
    if (depth<-.24 || stone<-.7) continue;
    const dx=x-plunge.x, dz=z-plunge.z, r=Math.max(.05,Math.hypot(dx,dz)), away=(.7*Math.exp(-r/1.6)+.035)*smooth(-.02,.14,depth);
    at[j*w+i]=pos.length/3; shown.push(depth>-.05 && stone>-.4);
    pos.push(x,waterY,z);
    flow.push(dx/r*away+(eddy(x,z+.3)-eddy(x,z-.3))/.6, dz/r*away-(eddy(x+.3,z)-eddy(x-.3,z))/.6);
    info.push(depth,stone,rock.sunlit(x,waterY+.05,z),1.15*Math.exp(-r*r)+.5*Math.exp(-r/1.5));
  }
  for (let j=0; j<nz; j++) for (let i=0; i<nx; i++) {
    const a=at[j*w+i], b=at[j*w+i+1], d=at[(j+1)*w+i], e=at[(j+1)*w+i+1];
    if (a<0 || b<0 || d<0 || e<0 || !(shown[a] || shown[b] || shown[d] || shown[e])) continue;
    index.push(a,d,b,b,d,e);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('aPool',new THREE.Float32BufferAttribute(info,4)); // depth, distance to rock, sun, foam
  g.setAttribute('aFlow',new THREE.Float32BufferAttribute(flow,2));
  g.setIndex(index); g.computeBoundingSphere();
  return g;
}

const poolVertex=()=>/* glsl */`
  ${place()}
  attribute vec4 aPool; attribute vec2 aFlow; uniform float uTime;
  varying vec4 vPool; varying vec2 vFlow; varying vec3 vP;
  void main(){
    vPool=aPool; vFlow=aFlow; vec3 p=position; float r=distance(p.xz,PLUNGE);
    p.y+=.024*exp(-r*.55)*sin(r*7.5-uTime*8.5)*smoothstep(.03,.2,aPool.x);
    vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`;

const poolFragment=()=>/* glsl */`
  ${place()}
  uniform float uTime; uniform sampler2D uNoise, uWater; ${AIR}
  varying vec4 vPool; varying vec2 vFlow; varying vec3 vP;
  // What a ripple sees: the wall and its fall to the north, the stepped shelf to the east, and leaves
  // with sky between them above both.
  vec3 surround(vec3 p, vec3 r){
    float a=r.z<-.01 ? max((-48.8-p.z)/r.z,0.) : 99., b=r.x>.01 ? max((20.4-p.x)/r.x,0.) : 99.;
    vec3 h=p+r*min(a,b); float up=h.y-WATER, x=h.x-16.04;
    float crest=a<b ? 6.4-1.1*exp(-x*x*.8) : mix(5.6,1.9,smoothstep(-46.5,-39.5,h.z));
    vec2 m=texture2D(uNoise,vec2(h.x-h.z,up*.55)*.09).rg;
    float leaf=texture2D(uNoise,r.xz/(r.y+.32)*.21+.13).a, open=smoothstep(.42,.60,leaf*.5+m.g*.2+r.y*.36);
    vec3 wood=mix(vec3(.013,.024,.011),vec3(.055,.082,.030),leaf), sky=mix(vec3(.62,.71,.72),vec3(.33,.47,.63),r.y);
    vec3 wall=mix(vec3(.012,.016,.012),vec3(.080,.092,.058),m.r)*(.55+.1*up);
    vec3 c=mix(wall,mix(wood,sky,open),smoothstep(crest-.4,crest+.6,up+(m.g-.5)*2.4));
    x/=.66; x*=x;
    return mix(c,vec3(.33,.40,.42),a<b ? exp(-x*x)*(1.-smoothstep(4.9,5.6,up))*.85 : 0.);
  }
  void main(){
    vec2 q=vP.xz, e=q-PLUNGE; float r=length(e), stir=exp(-r*.5);
    float d=max(vPool.x+.005*sin(uTime*1.25+q.x*1.9+q.y*1.3),0.); // the edge breathes a little
    if (d<=0.) discard;
    vec2 away=e/max(r,.05);
    // One set of ripples carried down the current twice, half a cycle apart, so none of it ever smears.
    float ph=uTime*.4+texture2D(uNoise,q*.07).g*2., k=fract(ph);
    vec4 w=mix(texture2D(uWater,q*.36-vFlow*k),texture2D(uWater,q*.36+.43-vFlow*fract(ph+.5)),abs(k*2.-1.));
    vec4 fine=texture2D(uWater,q*.83+uTime*vec2(.021,-.027)+(w.gb-.5)*.12);
    vec2 n=(w.gb-.5)*(.17+.95*stir)+(fine.gb-.5)*(.10+.55*stir);
    // Rings run out from the plunge. Long ones travel faster than short ones.
    float bent=(w.r-.5)*1.5;
    n+=away*exp(-r*.3)*smoothstep(.3,1.3,r)*(.085*cos(r*7.5-uTime*8.5+bent)+.055*cos(r*12.7-uTime*11.2+bent*2.1+1.7));
    #ifdef FINE
    { // now and then a drop falls from the leaves
      vec2 c=q*.72, id=floor(c), f=fract(c)-.5; float h=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);
      float beat=uTime*(.5+.14*h)+h*9., s=fract(beat), z=fract(sin(floor(beat)*17.3+h*91.)*4375.5);
      vec2 o=f-(vec2(z,fract(z*7.3))-.5)*.3; float l=length(o), x=(l-s*.3)*70.;
      n+=o/max(l,.01)*cos(x)*exp(-x*x*.06)*(1.-s)*(1.-s)*step(.66,z)*.24;
    }
    #endif
    vec3 N=normalize(vec3(-n.x,1.,-n.y)), V=normalize(cameraPosition-vP), R=reflect(-V,N); R.y=abs(R.y);
    float NV=clamp(dot(N,V),.03,1.), F=.02+.98*pow(1.-NV,5.);
    float dapple=smoothstep(.40,.62,texture2D(uNoise,q*.085+vec2(uTime*.004,0.)).r)*vPool.z;
    // Light lost on the way down and back. The bed takes care of its own colour and caustics.
    float gone=1.-exp(-d*(1.5+1.7*(1.-NV)));
    vec3 deep=vec3(.012,.026,.019)+vec3(.030,.052,.034)*dapple+vec3(.085,.120,.112)*stir;
    vec3 c=surround(vP,R)*F+deep*gone*(1.-F);
    float alpha=1.-(1.-F)*(1.-gone); c/=max(alpha,.02);
    // Foam is thick where the fall drives air under, then draws out into lace and catches on the stones.
    float against=1.-smoothstep(.02,.17,vPool.y), want=vPool.w+against*(.06+.62*exp(-r*.36));
    float lace=mix(w.r,fine.r,.38), foam=smoothstep(1.02-want,1.36-want,lace)*.93;
    vec3 froth=vec3(.34,.41,.43)*(.62+.72*fine.r)+vec3(.80,.68,.50)*dapple*.55;
    c=mix(c,froth,foam); alpha=mix(alpha,1.,foam);
    float glint=pow(max(dot(N,normalize(uSunDir+V)),0.),420.)*dapple;
    c+=vec3(1.,.86,.66)*glint*7.; alpha=min(1.,alpha+glint);
    gl_FragColor=vec4(groveAir(c,vP),alpha*smoothstep(0.,.03,d));
    ${OUT}
  }`;

// ---- white water: the sheet, its veil, what breaks on the boulders and what seeps down the wall ----
// uv is [metres across, seconds along]. aW holds a seed, how much air is mixed in, how much of the sheet
// is left and the sun. aM holds how far a strand strays and how high the froth heaves.
const whiteVertex=/* glsl */`
  attribute vec4 aW; attribute vec2 aM; uniform float uTime; uniform sampler2D uNoise;
  varying vec2 vRun; varying vec4 vW; varying vec3 vP, vN;
  void main(){
    vec3 p=position; float born=uv.y-uTime; // when this water left the lip; it keeps the push it left with
    p.xz+=(texture2D(uNoise,vec2(born*.17+aW.x,uv.x*.06+aW.x*3.)).rg-.5)*aM.x;
    p.y+=(texture2D(uNoise,p.xz*.7+vec2(uTime*.36,-uTime*.42)).r-.3)*1.8*aM.y;
    vRun=uv; vW=aW; vP=p; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`;
const whiteFragment=/* glsl */`
  uniform float uTime; uniform sampler2D uNoise, uWater; ${AIR}
  varying vec2 vRun; varying vec4 vW; varying vec3 vP, vN;
  void main(){
    vec2 s=vec2(vRun.x+vW.x*9.7,vRun.y-uTime);
    // Narrow streams keep their course down the sheet, breaking into faster
    // moving flecks where the flow starts to entrain air.
    float age=vW.y;
    vec2 eddy=texture2D(uNoise,s*vec2(.48,.53)+.41).rg-.5;
    s.x+=eddy.x*(.05+.19*age);
    float strand=texture2D(uNoise,s*vec2(1.3,.24)).a;
    vec3 rip=texture2D(uWater,s*vec2(1.85,1.38)).rgb;
    float body=smoothstep(.22,.80,strand*.55+(.5+eddy.y)*.25+rip.r*.20);
    // A whole sheet at the lip. The air tears it into strands on the way down.
    float hold=vW.z*1.5-.5+(body-.5)*mix(.72,1.32,age);
    float a=smoothstep(-.12,.54,hold);
    if (a<.01) discard;
    vec3 toEye=cameraPosition-vP; float far=length(toEye); vec3 V=toEye/max(far,.001);
    vec3 N=normalize(normalize(vN)+vec3(rip.g-.5,(rip.b-.5)*.35,0.)*1.2); if (dot(N,V)<0.) N=-N;
    float F=.02+.98*pow(1.-clamp(dot(N,V),.02,1.),5.), back=max(dot(-V,uSunDir),0.);
    vec3 sun=vec3(2.1,1.78,1.34)*vW.w;
    vec3 around=mix(vec3(.03,.042,.028),vec3(.56,.66,.68),smoothstep(.05,.85,reflect(-V,N).y));
    float sheer=min(.9,.10+F+.34*smoothstep(.50,.72,strand));
    vec3 glass=(around*F+vec3(.055,.072,.073)*(sheer-F)+sun*pow(max(dot(N,normalize(uSunDir+V)),0.),90.)*.5)/max(sheer,.05);
    vec3 white=vec3(.38,.47,.51)*(.18+1.6*body*body)+sun*(.11+.42*back*back*back)*(.6+.8*body);
    float froth=smoothstep(.03,.93,age*.63+(body-.5)*1.61+.19);
    gl_FragColor=vec4(groveAir(mix(glass,white,froth),vP),a*mix(sheer*.65,.84,froth)*smoothstep(.12,.7,far));
    ${OUT}
  }`;

function buildWhite({Q}, rock) {
  const g=new Geo({aW:4,aM:2}), high=Q.name==='high', phone=Q.name==='phone', T=Math.sqrt(2*(spring.y+.12-waterY)/G);
  // Water at the banks of the channel is slowed by them, so the sheet leaves the lip as a bow: its middle
  // lands furthest out and its edges fall almost straight down.
  const sheet=(id,{half,speed,back,rows,cols,air=0,keep=1})=>{
    const P=[], times=[];
    for (let i=0; i<back; i++) times.push(lerp(-1.86,0,i/back));
    for (let i=0; i<=rows; i++) times.push(T*i/rows);
    const side=j=>1-2*j/(cols-1);
    for (const t of times) for (let j=0; j<cols; j++) {
      const e=side(j), f=Math.max(0,t), z=spring.lip+(t<0 ? 2.08*t : speed*(1-.42*Math.pow(Math.abs(e),2.4))*t);
      const wide=t<0 ? lerp(half,courseHalf(z)+.05,smooth(0,-.24,t)) : half*(1+.10*f*f);
      const floor=t<0 ? courseFloor(z) : spring.y-.5*G*t*t;
      P.push((t<0 ? courseX(z) : spring.x)+e*wide, floor+.13*(1-.75*e*e*(t<0?.2:1)), z);
    }
    g.surface(times.length,cols,P,false,(i,j)=>[side(j)*half,times[i]],(i,j)=>{
      const t=times[i], e=Math.abs(side(j)), a=clamp(t/T,0,1), o=(i*cols+j)*3;
      const edge=t<0 ? 1 : smooth(1,.66,e);
      return [[id,clamp(air+.03+.92*smooth(.06,.95,a)+.25*a*e*e,0,1),edge*keep*lerp(1,.67,smooth(.2,1,a)),rock.sunlit(P[o],P[o+1]+.1,P[o+2]+.05)],[.5*Math.max(0,t),0]];
    });
  };
  // Froth lies over whatever it lands on and runs off towards the pool.
  // The foam stays near the waterline. Climbing to the top of a rock
  // would stretch a single triangle into a tall white spike.
  const drape=(x,z)=>clamp(rock.land(x,z)+.035,waterY+.025,waterY+.19);
  const splash=(id,x,z,rx,rz,heave,keep)=>{
    const rings=phone?4:7, cols=phone?12:22, P=[];
    for (let i=0; i<rings; i++) for (let j=0; j<cols; j++) {
      const a=-Math.PI/2+j/cols*TAU, q=lerp(.06,1,i/(rings-1)), w=q*(1+.16*Math.sin(a*3+id*9)+.09*Math.sin(a*5+id*4));
      const px=x+Math.cos(a)*w*rx, pz=z+Math.sin(a)*w*rz;
      P.push(px,drape(px,pz)+heave*.3*(1-q*q),pz);
    }
    g.surface(rings,cols,P,true,(i,j)=>[j/cols*TAU*rx*.7,i/(rings-1)*rx/.85],i=>{
      const q=i/(rings-1); return [[id,.96-.12*q,keep*(1-Math.pow(q,1.5)),0],[0,heave*(1-q*q)]];
    });
  };
  // A trickle feels its way down the stone and lets go where the stone turns under.
  const n=new V(), d=new V(), s=new V(), {probe}=rock;
  const trickle=(id,x,z,width)=>{
    const p=new V(x,rock.land(x,z),z), pts=[], step=.13;
    if (!Number.isFinite(p.y)) return;
    for (let t=0; pts.length<64 && p.y>waterY; ) {
      n.set(probe(p.x+.1,p.y,p.z)-probe(p.x-.1,p.y,p.z),probe(p.x,p.y+.1,p.z)-probe(p.x,p.y-.1,p.z),probe(p.x,p.y,p.z+.1)-probe(p.x,p.y,p.z-.1)).normalize();
      const gap=probe(p.x,p.y,p.z), free=gap>.2 || n.y<-.2;
      if (!free) p.addScaledVector(n,clamp(.035-gap,-.2,.2));
      d.set(0,-1,free?0:.16); if (!free) d.addScaledVector(n,-d.dot(n));
      if (d.lengthSq()<.004) d.set(0,-.2,1);
      d.normalize(); s.crossVectors(d,free?s.set(0,0,1):n).normalize();
      pts.push([p.clone(),s.clone(),n.clone(),t,free]);
      t+=step/(free?2.6:1.25); p.addScaledVector(d,step);
    }
    if (pts.length<4) return;
    const P=[], cols=3;
    pts.forEach(([c,a],i)=>{ for (let j=0; j<cols; j++) {
      const w=(j-1)*width*(1+.35*Math.sin(i*.8+id*7)); P.push(c.x+a.x*w,c.y+a.y*w,c.z+a.z*w);
    } });
    g.surface(pts.length,cols,P,false,(i,j)=>[(j-1)*width*2,pts[i][3]],(i,j)=>{
      const f=i/(pts.length-1), wet=(j===1 ? .67 : .06)*smooth(0,.08,f)*smooth(1.04,.9,f);
      return [[id,pts[i][4] ? .41 : .21,wet,0],[0,0]];
    });
  };
  for (const [i,x,z,w] of [[0,13.95,-49.35,.055],[1,14.75,-49.55,.08],[2,17.32,-49.5,.07],[3,18.05,-48.6,.05],[4,19.7,-46.2,.06],[5,12.75,-49.2,.045]].slice(0,phone?2:6)) trickle(.13+i*.17,x,z,w);
  if (!phone) sheet(.31,{half:.81,speed:1.72,back:0,rows:high?20:15,cols:high?13:9,air:.18,keep:.77});
  sheet(.77,{half:.94,speed:spring.speed,back:phone?4:7,rows:high?26:phone?12:20,cols:high?19:phone?8:13});
  splash(.2,15.93,-47.0,.98,.86,.24,1);
  splash(.55,16.62,-47.16,.62,.58,.13,.94);
  if (!phone) splash(.88,15.34,-47.86,.46,.5,.11,.86);
  return g.build();
}

// ---- drops and vapour ----
function buildDrops({Q,seed}, rock) {
  const R=Rand(seed*61+23), count=Q.name==='high'?170:Q.name==='phone'?36:104, pos=[], go=[], look=[];
  const top=(x,z)=>Math.max(waterY+.04,rock.land(x,z)+.04);
  const foot=[[15.93,-47.0,.42,.46],[16.62,-47.18,.3,.82],[15.34,-47.86,.24,1]]; // x, z, spread, running share
  for (let i=0; i<count; i++) {
    const u=R(), [cx,cz,w]=foot.find(f=>u<=f[3]), x=cx+R.gauss()*w, z=cz+R.gauss()*w*.7, y=top(x,z);
    const a=R()*TAU, side=R.range(.35,1.92), up=R.range(1.3,2.65)+R()**3*1.85;
    pos.push(x,y,z); go.push(Math.cos(a)*side,up,Math.sin(a)*side*.8+.42,(up+Math.sqrt(up*up+2*G*(y-waterY)))/G);
    look.push(R(),R.range(.011,.03));
  }
  // Single drops let go of the overhangs.
  const lips=rock.brows.filter(b=>b.p.y>waterY+1.1 && b.wet>.12 && b.p.z>-50.4), drips=Q.name==='phone'?0:Math.min(lips.length,Q.name==='high'?18:11);
  for (let i=0; i<drips; i++) {
    const {p,n}=R.pick(lips), x=p.x+n.x*.12, z=p.z+n.z*.12; let y=p.y-.1;
    while (y>waterY && rock.probe(x,y,z)>.03) y-=.08;
    const fall=Math.sqrt(2*Math.max(.3,p.y-y)/G), pause=R.range(1.2,3.4);
    pos.push(x,p.y,z); go.push(0,0,-pause,fall); look.push(R(),R.range(.014,.022)); // a negative z waits
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('aGo',new THREE.Float32BufferAttribute(go,4)); g.setAttribute('aLook',new THREE.Float32BufferAttribute(look,2));
  g.computeBoundingSphere(); g.boundingSphere.radius+=2;
  return g;
}
const dropVertex=/* glsl */`
  attribute vec4 aGo; attribute vec2 aLook; uniform float uTime, uPx; varying vec3 vD;
  void main(){
    float still=max(-aGo.z-1.1,0.), whole=aGo.w+still+(still>0. ? 1.1 : 0.), t=fract(uTime/whole+aLook.x)*whole;
    vec3 v=still>0. ? vec3(0.) : aGo.xyz, p=position+v*t; p.y-=4.905*t*t;
    vec4 at=viewMatrix*vec4(p,1.), next=viewMatrix*vec4(p+(v-vec3(0.,9.81*t,0.))*.01,1.);
    gl_Position=projectionMatrix*at; float d=max(-at.z,.05), size=uPx*aLook.y/d;
    vec2 path=next.xy/max(-next.z,.05)-at.xy/d; vD.xy=path/max(length(path),1e-5);
    vD.z=step(t,aGo.w)*smoothstep(0.,.05,t)*(1.-.6*t/aGo.w)*min(1.,size*.75)*smoothstep(.25,.9,d)*(1.-smoothstep(17.,27.,d));
    gl_PointSize=clamp(size*1.7,1.5,13.);
  }`;
const dropFragment=/* glsl */`
  varying vec3 vD;
  void main(){
    vec2 q=vec2(gl_PointCoord.x-.5,.5-gl_PointCoord.y)*2.; float a=dot(q,vD.xy), b=dot(q,vec2(-vD.y,vD.x));
    float s=1.-a*a-b*b*5.; if (s<=0. || vD.z<.01) discard;
    gl_FragColor=vec4(vec3(.42,.50,.52)*(.8+.7*s),s*vD.z*.85);
    ${OUT}
  }`;

function buildVapour({Q,seed}) {
  const R=Rand(seed*67+31), count=Q.name==='high'?14:Q.name==='phone'?4:8, pos=[], quad=[], look=[], index=[];
  for (let i=0; i<count; i++) {
    const x=plunge.x+R.gauss()*.8, z=plunge.z+R.range(-.7,1.5), y=waterY-.12+R.range(0,.35), w=R.range(1.1,2.5), h=w*R.range(.6,1.05), s=R();
    const k=R.range(.26,.46)*(Q.name==='phone'?1.4:1);
    for (const [a,b] of [[-1,0],[1,0],[-1,1],[1,1]]) { pos.push(x,y,z); quad.push(a,b,w,s); look.push(h,k); }
    index.push(i*4,i*4+1,i*4+2,i*4+1,i*4+3,i*4+2);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('aS',new THREE.Float32BufferAttribute(quad,4)); g.setAttribute('aL',new THREE.Float32BufferAttribute(look,2));
  g.setIndex(index); g.computeBoundingSphere(); g.boundingSphere.radius+=2.6;
  return g;
}
const vapourVertex=/* glsl */`
  attribute vec4 aS; attribute vec2 aL; uniform float uTime; varying vec4 vS; varying vec3 vP; varying float vK;
  void main(){
    vec3 f=cameraPosition-position; f.y=0.; f=normalize(f+vec3(1e-4,0.,1e-4));
    vec3 p=position+vec3(f.z,0.,-f.x)*aS.x*aS.z*.5+vec3(sin(uTime*.23+aS.w*9.)*.22*aS.y,aS.y*aL.x,cos(uTime*.19+aS.w*7.)*.16*aS.y);
    vS=aS; vP=p; vK=aL.y; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`;
const vapourFragment=/* glsl */`
  uniform float uTime; uniform sampler2D uNoise; ${AIR}
  varying vec4 vS; varying vec3 vP; varying float vK;
  void main(){
    float side=1.-vS.x*vS.x, d=distance(vP,cameraPosition);
    float n=texture2D(uNoise,vec2(vS.x*.2+vS.w,vS.y*.24-uTime*.052+vS.w*3.)).r, m=texture2D(uNoise,vec2(vS.x*.46-vS.w,vS.y*.5-uTime*.085)).g;
    float a=side*side*smoothstep(0.,.2,vS.y)*pow(max(1.-vS.y,0.),1.3)*smoothstep(.28,.74,n*.62+m*.42)*vK*smoothstep(1.2,4.5,d);
    gl_FragColor=vec4(groveAir(vec3(.36,.43,.45),vP),a);
    ${OUT}
  }`;

export function fallingWater(env, rock) {
  const {root,shared,tex,Q,air}=env, fine=Q.name!=='phone';
  const pick=(...k)=>Object.fromEntries(k.map(n=>[n,shared[n]])), lit=()=>pick('uTime','uSunDir','uNoise','uFogCool','uFogWarm','uFogP');
  const clear={transparent:true,depthWrite:false};
  const add=(mesh,name,order)=>{ mesh.name=name; mesh.renderOrder=order; mesh.matrixAutoUpdate=false; root.add(mesh); };
  add(new THREE.Mesh(buildPool(env,rock),new THREE.ShaderMaterial({...clear,defines:fine?{FINE:1}:{},
    uniforms:{...lit(),uWater:{value:tex.water}},vertexShader:poolVertex(),fragmentShader:poolFragment()})),'spring-pool',8);
  const white=buildWhite(env,rock); white.boundingSphere.radius+=.7;
  add(new THREE.Mesh(white,new THREE.ShaderMaterial({...clear,side:THREE.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-6,
    uniforms:{...lit(),uWater:{value:tex.water}},vertexShader:whiteVertex,fragmentShader:whiteFragment})),'white-water',9);
  add(new THREE.Mesh(buildVapour(env),new THREE.ShaderMaterial({...clear,side:THREE.DoubleSide,forceSinglePass:true,
    uniforms:lit(),vertexShader:vapourVertex,fragmentShader:vapourFragment})),'fall-vapour',10);
  add(new THREE.Points(buildDrops(env,rock),new THREE.ShaderMaterial({...clear,
    uniforms:{...pick('uTime'),uPx:air.moteMat.uniforms.uPx},vertexShader:dropVertex,fragmentShader:dropFragment})),'fall-spray',11);
}
