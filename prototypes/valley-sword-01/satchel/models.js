// The treasures, turned on a lathe, bent from wire and cut from plate. The same models fall from the sky, lie
// in the bag and are turned over in the hand. Each is about as long as 1 and stands with its best side to +Z.
import * as T from 'three';
import { Geo, Rand, TAU, lerp, smooth, sweep } from '../../valley-01/util.js';
import { engravings, spot } from './engravings.js';

const {sin,cos,abs,exp,hypot,max,min,PI}=Math;
const V=(x,y,z)=>new T.Vector3(x,y,z);
// Colour, how much it is metal, how rough and how much light it keeps inside.
export const stuff=(hex,metal=0,rough=.5,glow=0)=>[new T.Color(hex).toArray(),[metal,rough,glow]];
const GOLD=stuff(0xffc856,1,.24), BRASS=stuff(0xe0aa52,1,.32), OLD_BRASS=stuff(0x9c6a2e,1,.47), BRONZE=stuff(0x7b5a34,1,.42);
const SILVER=stuff(0xf0f2ee,1,.2), OLD_SILVER=stuff(0x9aa09f,1,.38), IRON=stuff(0x6d6a66,.9,.46);
const PEARL=stuff(0xe3d6cd,.3,.16,.05), CHINA=stuff(0xf7f6ef,0,.1,.05), CARNELIAN=stuff(0xb5230f,0,.12,.12);
const SEA=stuff(0x3fd2b8,0,.2,.2), ROPE=stuff(0xc9a86f,0,.86), WOOD=stuff(0x7c4a24,0,.5), EBONY=stuff(0x2b1c15,0,.42);
const LEATHER=stuff(0x743c1e,0,.6), CORK=stuff(0xb8834f,0,.82), WAX=stuff(0x9c1f1a,0,.36), STONE=stuff(0x3c7a66,0,.3,.03);
const SAIL=stuff(0xf5ecd4,0,.8,.1), PAPER=stuff(0xffffff,0,.8), CORAL=stuff(0xd5402a,0,.42,.07), BONE=stuff(0xf1e2c0,0,.4);
export const blend=([a,s],[b,r],k)=>[a.map((v,i)=>lerp(v,b[i],k)),s.map((v,i)=>lerp(v,r[i],k))];

const plain=()=>spot('blank',.5,.5);
const seen=(name,rx,rz=rx,cx=0,cz=0)=>(x,y,z)=>spot(name,.5+(x-cx)/(2*rx),.5-(z-cz)/(2*rz)); // looked down on
const around=(name,low,high,times=1)=>(x,y,z,s)=>spot(name,(s*times)%1.0001,T.MathUtils.clamp((y-low)/(high-low),0,1));

// Work on a part where it is easy to make, then put it where it belongs.
export function part(g,matrix,make) {
  const from=g.count;
  make();
  const n=new T.Matrix3().getNormalMatrix(matrix), v=V(0,0,0);
  for(let i=from;i<g.count;i++) {
    v.fromArray(g.p,i*3).applyMatrix4(matrix).toArray(g.p,i*3);
    v.fromArray(g.n,i*3).applyMatrix3(n).normalize().toArray(g.n,i*3);
  }
}
export const move=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>
  new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),V(sx,sy,sz));

// profile runs [radius, height, stuff], up the outside and down the inside. Corners are eased by `sharp`,
// because no worked edge is perfectly keen and the eased one is what catches the light.
export function lathe(g,profile,skin,{seg=36,sharp=.01,uv=plain,wave}={}) {
  let rows=profile;
  if(sharp) {
    rows=[profile[0]];
    for(let i=1;i<profile.length-1;i++) {
      const [a,b,c]=profile.slice(i-1,i+2);
      for(const to of [a,c]) { const k=min(.33,sharp/(hypot(to[0]-b[0],to[1]-b[1])||1)); rows.push([lerp(b[0],to[0],k),lerp(b[1],to[1],k),b[2]]); }
    }
    rows.push(profile.at(-1));
  }
  const p=[];
  for(const [r,y] of rows) for(let j=0;j<seg;j++) {
    const a=TAU*j/seg, k=wave ? wave(a,y,r) : 1;
    p.push(r*k*cos(a),y,-r*k*sin(a));
  }
  g.surface(rows.length,seg,p,true,(i,j)=>{ const o=(i*seg+j%seg)*3; return uv(p[o],p[o+1],p[o+2],j/seg); },i=>rows[i][2] ?? skin);
}
function ball(g,x,y,z,r,skin,seg=16,rows=10) {
  const p=[];
  for(let i=0;i<=rows;i++) { const a=PI*(i/rows-.5); p.push([r*cos(a),r*sin(a)]); }
  part(g,move(x,y,z),()=>lathe(g,p,skin,{seg,sharp:0}));
}
export const wire=(g,pts,rad,skin,seg=8,uv=plain)=>
  sweep(g,pts,typeof rad==='function' ? rad : ()=>rad,seg,(t,s)=>uv(t,s),typeof skin==='function' ? skin : ()=>skin);
export const bend=(n,f)=>Array.from({length:n+1},(_,i)=>V(...f(i/n)));
// A ring lying flat. twist lays two strands around each other.
export function hoop(g,R,r,skin,{n=48,seg=8,twist=0,rz=R}={}) {
  wire(g,bend(n,t=>[R*cos(t*TAU),0,-rz*sin(t*TAU)]),twist ? (t,a)=>r*(1+.26*cos(2*a-t*TAU*twist)) : r,skin,seg);
}
// A flat shape cut from plate. outline is [x,z] counter-clockwise as seen from above.
export function plate(g,outline,low,high,skin,uv=plain) {
  const flat=outline.map(([x,z])=>new T.Vector2(x,-z));
  if(T.ShapeUtils.area(flat)<0) { outline=[...outline].reverse(); flat.reverse(); }
  for(const side of [1,-1]) {
    const from=outline.map(([x,z])=>g.v(x,side>0 ? high : low,z,0,side,0,...uv(x,high,z),...skin));
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(flat,[])) if(side>0) g.tri(from[a],from[b],from[c]); else g.tri(from[a],from[c],from[b]);
  }
  outline.forEach(([x,z],i)=>{
    const [u,w]=outline[(i+1)%outline.length], l=hypot(u-x,w-z)||1, nx=-(w-z)/l, nz=(u-x)/l;
    const q=[[x,low,z],[u,low,w],[x,high,z],[u,high,w]].map(([a,b,c])=>g.v(a,b,c,nx,0,nz,...uv(a,b,c),...skin));
    g.tri(q[0],q[1],q[2]); g.tri(q[1],q[3],q[2]);
  });
}

const make={
  coin(g) {
    lathe(g,[[0,-.042],[.395,-.042],[.42,-.056],[.468,-.056],[.5,-.03],[.5,.03],[.468,.056],[.42,.056],[.395,.042],[0,.042]],GOLD,
      {seg:60,sharp:.007,uv:seen('coin',.5)});
  },
  pearl(g) {
    lathe(g,[[0,-.05],[.36,-.05],[.42,-.02],[.4,.03],[.3,.065],[0,.075]],GOLD,{seg:80,uv:seen('filigree',.44),wave:(a,y,r)=>1+.07*smooth(.2,.4,r)*cos(10*a)});
    part(g,move(0,.075),()=>hoop(g,.225,.032,BRASS,{n:64,twist:9}));
    for(let i=0;i<10;i++) { const a=i*TAU/10; ball(g,.355*cos(a),.052,.355*sin(a),.047,PEARL,12,8); }
    part(g,move(0,.12,0,0,0,0,1,.86,1),()=>ball(g,0,0,0,.195,PEARL,30,18));
  },
  seaglass(g) {
    const drop=(t,k=1)=>{ const a=t*TAU, w=.27*sin(a)*(sin(a/2)**1.15); return [w*k,0,(.12-.36*cos(a))*k+.1*(1-k)]; };
    const rows=9,n=40,p=[];
    for(let i=0;i<=rows;i++) for(let j=0;j<n;j++) { const k=1-i/rows,[x,,z]=drop(1-j/n,.94*k+.001); p.push(x,.03+.15*(1-k**2.6),z); }
    g.surface(rows+1,n,p,true,plain,i=>blend(SEA,stuff(0xc9fff0,0,.1,.3),smooth(.35,1,i/rows)));
    plate(g,Array.from({length:n},(_,j)=>{ const [x,,z]=drop(j/n,1); return [x,z]; }),-.045,.02,OLD_SILVER);
    wire(g,bend(80,t=>{ const [x,,z]=drop(t,1.02); return [x,.03,z]; }),(t,a)=>.034*(1+.26*cos(2*a-t*TAU*13)),SILVER,8);
    for(const z of [-.04,.1,.24]) { const w=.245*sin(PI*smooth(-.24,.52,z)); wire(g,bend(14,t=>[lerp(-w,w,t),.05+.15*sin(PI*t)**.6,z-.05*sin(PI*t)]),.013,SILVER,6); }
    ball(g,0,.05,-.3,.055,PEARL); part(g,move(0,0,-.37,PI/2),()=>hoop(g,.05,.015,SILVER,{n:20,seg:6}));
  },
  key(g) {
    part(g,move(-.5,0,0,0,0,-PI/2),()=>lathe(g,[[0,.24],[.05,.24],[.062,.27],[.05,.3],[.036,.31],[.036,.42],[.05,.43],[.05,.46],[.036,.47],[.036,.92],[.048,.93],[.048,.97],[.026,1],[0,1]],BRASS,{seg:18}));
    for(const a of [0,2.15,-2.15]) part(g,move(-.335-.1*cos(a),0,.1*sin(a)),()=>hoop(g,.092,.027,BRASS,{n:26}));
    ball(g,-.335,0,0,.05,GOLD);
    plate(g,[[.27,.02],[.27,.2],[.31,.2],[.31,.13],[.335,.13],[.335,.2],[.375,.2],[.375,.09],[.4,.09],[.4,.17],[.43,.17],[.43,.02]],-.022,.022,BRASS);
  },
  ring(g) {
    // The band stands up. It widens under the stone.
    const p=[], n=44, m=10;
    for(let i=0;i<=n;i++) for(let j=0;j<m;j++) {
      const a=i/n*TAU, b=j/m*TAU, top=smooth(-.2,1,sin(a)), r=.33+.042*cos(b)*(1+.5*top);
      p.push(r*cos(a),r*sin(a)-.06,-(.06+.085*top)*sin(b));
    }
    g.surface(n+1,m,p,true,plain,()=>GOLD);
    part(g,move(0,.29,0,0,0,0,1,1,.8),()=>{
      lathe(g,[[0,-.04],[.12,-.03],[.2,.03],[.215,.055],[.2,.075],[.17,.075],[.165,.06]],GOLD,{seg:36});
      lathe(g,[[.17,.06],[.165,.09],[.14,.108],[0,.112]],CARNELIAN,{seg:36,sharp:.02,uv:seen('crest',.17)});
      part(g,move(0,.05),()=>hoop(g,.215,.017,BRASS,{n:52,twist:15,seg:6}));
    });
  },
  bell(g) {
    const green=stuff(0x5b7355,.55,.6);
    lathe(g,[[0,.2,BRONZE],[.13,.17,BRONZE],[.2,.08,BRONZE],[.235,-.08,BRONZE],[.3,-.28,BRONZE],[.36,-.395,BRONZE],[.385,-.41],[.4,-.395],[.385,-.35],[.335,-.27],[.325,-.24,green],[.29,-.1,green],[.262,.04],[.24,.13],[.2,.2],[.13,.245],[.06,.255],[0,.255]],BRASS,
      {seg:48,uv:around('band',-.24,-.02,2)});
    for(const [r,y,w] of [[.338,-.255,.014],[.276,-.02,.012],[.268,.01,.009],[.385,-.36,.012]]) part(g,move(0,y),()=>hoop(g,r,w,GOLD,{seg:6}));
    wire(g,bend(22,t=>[.105*cos(PI*t)*(1+.25*sin(PI*t)),.245+.2*sin(PI*t),0]),(t)=>.03+.012*abs(2*t-1),BRASS,10);
    ball(g,0,.45,0,.042,GOLD,12,8);
  },
  cup(g) {
    lathe(g,[[0,-.2],[.12,-.196],[.22,-.12],[.287,.05],[.314,.2],[.318,.222,GOLD],[.326,.228,GOLD],[.333,.222,GOLD],[.328,.196,GOLD],[.327,.192],[.303,.05],[.237,-.13],[.145,-.218],[.13,-.245],[.158,-.275],[.15,-.285,GOLD],[.12,-.285],[0,-.26]],CHINA,
      {seg:56,sharp:.004,uv:(x,y,z,s)=>hypot(x,z)>.14 && hypot(x,z)>.293-(.19-y)*.62 && y<.19 && y>-.24 ? spot('china',1-s,T.MathUtils.clamp((y+.2)/.39,0,1)) : plain()});
    wire(g,bend(30,t=>[.29+.21*sin(PI*t)**.8-.05*t,.14-.27*t+.055*sin(TAU*t),0]),(t,a)=>.024*(1+.35*abs(cos(a))),CHINA,10);
    wire(g,bend(24,t=>[.33+.2*sin(PI*lerp(.12,.86,t))**.8-.05*t,.15-.27*lerp(.12,.86,t)+.055*sin(TAU*lerp(.12,.86,t)),0]),.007,GOLD,5);
  },
  float(g,glass) {
    const ball0=[]; for(let i=0;i<=22;i++) { const a=PI*(i/22-.5); ball0.push([.4*cos(a),.4*sin(a)]); }
    lathe(glass,ball0,stuff(0x49c39a,0,.06),{seg:40,sharp:0});
    lathe(g,ball0.map(([r,y])=>[r*.3,y*.3-.05]),stuff(0x9fffe0,0,.2,.75),{seg:18,sharp:0});
    const net=(k,side)=>bend(26,t=>{ const lat=lerp(-1.38,1.38,t), a=k*TAU/8+side*t*TAU*3/8; return [.418*cos(lat)*cos(a),.418*sin(lat),.418*cos(lat)*sin(a)]; });
    for(let k=0;k<8;k++) for(const side of [-1,1]) wire(g,net(k,side),(t,a)=>.015*(1+.22*cos(2*a-t*70)),ROPE,5);
    for(let k=0;k<8;k++) for(let i=1;i<6;i++) { const t=i/6, lat=lerp(-1.38,1.38,t), a=k*TAU/8+t*TAU*3/8; ball(g,.422*cos(lat)*cos(a),.422*sin(lat),.422*cos(lat)*sin(a),.027,ROPE,6,5); }
    for(const y of [-.41,.41]) part(g,move(0,y),()=>hoop(g,.085,.026,ROPE,{n:26,twist:7,seg:6}));
    wire(g,bend(20,t=>[.07*cos(PI*t),.41+.14*sin(PI*t),0]),(t,a)=>.018*(1+.25*cos(2*a-t*36)),ROPE,6);
  },
  locket(g) {
    for(const side of [-1,1]) part(g,move(side*.235,.045,.06,0,0,side*.34,.82,1,1),()=>{
      lathe(g,[[0,-.06],[.2,-.05],[.262,-.012],[.272,.012],[.262,.03],[.236,.03],[.226,.012]],SILVER,{seg:40});
      lathe(g,[[.228,.012],[0,.012]],PAPER,{seg:40,sharp:0,uv:seen(side<0 ? 'sitter' : 'scratched',.226)});
      part(g,move(0,.028),()=>hoop(g,.25,.013,OLD_SILVER,{n:56,twist:21,seg:6}));
    });
    part(g,move(0,.0,.06,PI/2),()=>lathe(g,[[0,-.09],[.024,-.09],[.024,.09],[0,.09]],OLD_SILVER,{seg:12}));
    part(g,move(-.235,.05,-.22),()=>hoop(g,.034,.012,SILVER,{n:18,seg:6}));
    // A chain poured in a loop beside it.
    const path=new T.CatmullRomCurve3([V(-.235,.05,-.25),V(-.1,.03,-.36),V(.16,.0,-.4),V(.4,-.03,-.31),V(.47,-.04,-.12),V(.36,-.04,-.24),V(.12,-.02,-.31),V(-.06,.01,-.28)]);
    const n=46; for(let i=0;i<n;i++) { const p=path.getPointAt(i/(n-1)), q=path.getTangentAt(i/(n-1));
      const m=new T.Matrix4().makeBasis(q,V(0,1,0),V(0,0,1).crossVectors(q,V(0,1,0)).normalize()).setPosition(p);
      part(g,m.multiply(move(0,0,0,i%2 ? PI/2 : 0,0,0,1.5,1,1)),()=>hoop(g,.0125,.0047,SILVER,{n:8,seg:4})); }
  },
  compass(g,glass) {
    lathe(g,[[0,-.075],[.33,-.075],[.385,-.045],[.4,0],[.39,.035],[.365,.05],[.345,.04],[.338,.012]],BRASS,{seg:48});
    lathe(g,[[.34,.012],[0,.012]],PAPER,{seg:48,sharp:0,uv:seen('compass',.34)});
    for(const [side,skin] of [[1,WAX],[-1,stuff(0x23343c,.6,.3)]]) part(g,move(0,.045,0,0,-.42),()=>plate(g,[[-.032,0],[.032,0],[0,-side*.27]],-.004,.007,skin));
    ball(g,0,.05,0,.022,GOLD,10,6);
    lathe(glass,[[.352,.045],[.27,.075],[.15,.094],[0,.1]],stuff(0xd8f4ff,0,.03),{seg:40,sharp:0});
    // The lid stands open behind the dial. Hinged at its near edge, engraved on the inside.
    part(g,move(0,.04,-.4,1.22),()=>part(g,move(0,0,-.39),()=>{
      lathe(g,[[0,-.05],[.33,-.045],[.385,-.02],[.395,.005],[.385,.028],[.365,.03],[.352,.004]],BRASS,{seg:48});
      lathe(g,[[.354,.004],[0,.004]],GOLD,{seg:48,sharp:0,uv:seen('filigree',.36)});
    }));
    part(g,move(0,.02,-.4,0,0,PI/2),()=>lathe(g,[[0,-.09],[.028,-.09],[.028,.09],[0,.09]],OLD_BRASS,{seg:12}));
    part(g,move(0,0,.45),()=>hoop(g,.065,.017,BRASS,{n:26}));
  },
  spyglass(g,glass) {
    part(g,move(0,0,0,0,0,-PI/2),()=>{
      const hide=(x,y,z,s)=>spot('leather',s*.98,((y+.5)*2.2)%1);
      lathe(g,[[.1,-.46],[.112,-.5],[.13,-.5],[.136,-.48],[.136,-.4],[.122,-.39]],BRASS,{seg:32});
      lathe(g,[[.121,-.39],[.121,-.03]],LEATHER,{seg:32,sharp:0,uv:hide});
      lathe(g,[[.12,-.03],[.132,-.025],[.132,.03],[.096,.04],[.096,.27],[.107,.275],[.107,.315],[.075,.325],[.075,.45],[.092,.46],[.096,.49],[.085,.5],[.05,.5],[.044,.48],[0,.48]],BRASS,{seg:32});
      for(const y of [-.3,-.12]) part(g,move(0,y),()=>hoop(g,.123,.006,GOLD,{n:36,seg:5}));
      lathe(g,[[0,-.462],[.102,-.468]],stuff(0x16384a,.2,.04,.12),{seg:28,sharp:0});
    });
    part(glass,move(-.47,0,0,0,0,PI/2),()=>lathe(glass,[[.108,0],[.07,.022],[0,.032]],stuff(0xbfe8ff,0,.03),{seg:28,sharp:0}));
  },
  bottle(g,glass) {
    part(glass,move(0,.05,0,0,0,-PI/2),()=>lathe(glass,[[0,-.4],[.12,-.415],[.19,-.39],[.205,-.34],[.205,.08],[.19,.16],[.13,.235],[.076,.28],[.066,.33],[.066,.41],[.08,.415],[.08,.45],[.062,.455]],stuff(0xa6e0d2,0,.04),{seg:36,sharp:.02}));
    part(g,move(0,.05,0,0,0,-PI/2),()=>lathe(g,[[0,.35],[.056,.35],[.063,.45],[.07,.5],[0,.505]],CORK,{seg:20}));
    // A sea that fills the lower third, held in the shape of the glass.
    const n=30,m=14,p=[]; for(let i=0;i<=n;i++) for(let j=0;j<m;j++) {
      const x=lerp(-.385,.15,i/n), r=.192*min(1,smooth(-.41,-.33,x)*.35+.65)*(x>.06 ? 1-.35*smooth(.06,.2,x) : 1), z=lerp(-1,1,j/(m-1));
      p.push(x,.0+.012*sin(x*46+z*2)+.009*cos(z*9+x*21),z*hypot(r*.94,0)*.95);
    }
    g.surface(n+1,m,p,false,plain,(i,j)=>blend(stuff(0x14607f,0,.14,.05),stuff(0xd7f6f4,0,.4,.1),smooth(.86,1,abs(sin(i*1.9+j*.7)))));
    // Below its surface the water follows the glass round.
    const deep=[], b=9; for(let i=0;i<=n;i++) for(let j=0;j<b;j++) {
      const from=(i*m)*3, x=p[from], w=abs(p[from+2]), a=PI*j/(b-1); deep.push(x,.004-.135*sin(a)*w/.18,-w*cos(a));
    }
    g.surface(n+1,b,deep,false,plain,(i,j)=>blend(stuff(0x1c7793,0,.12,.1),stuff(0x0a3148,0,.14,.05),sin(PI*j/(b-1))));
    const hull=[], s=12, k=9; for(let i=0;i<=s;i++) for(let j=0;j<k;j++) {
      const t=i/s, a=PI*j/(k-1), w=.052*sin(PI*min(1,t*.86+.12))**.6*(1-.55*t**5);
      hull.push(-.25+.3*t+(t===1 ? .035*(1-sin(a)) : 0),.052+.022*(2*t-1)**2-.075*sin(a),w*cos(a));
    }
    g.surface(s+1,k,hull,false,plain,(i,j)=>j===0||j===k-1 ? GOLD : j%4===1 ? stuff(0xb3372a,0,.5) : WOOD);
    plate(g,[[-.25,-.026],[-.1,-.05],[.0,-.045],[.05,0],[.0,.045],[-.1,.05],[-.25,.026]],.035,.045,stuff(0xc7935a,0,.6));
    for(const [x,h,big] of [[-.185,.142,.86],[-.07,.165,1]]) {
      wire(g,[V(x,.03,0),V(x,h+.05,0)],.0055,EBONY,6);
      // Two sails to a mast, full of wind that comes over the quarter.
      for(const [y,w,tall] of [[.066,.062,.062],[.132,.046,.046]]) {
        const q=[], along=(u,v)=>[x+w*big*u*(1-.2*v)+.012*v,.0,.016+.028*sin(PI*v)*(1-.45*u*u)-.02*u];
        for(let i=0;i<=5;i++) for(let j=0;j<=6;j++) { const v=i/5, [px,,pz]=along(j/3-1,v); q.push(px,y+tall*v*big,pz); }
        g.surface(6,7,q,false,plain,()=>SAIL);
        for(const v of [0,1]) wire(g,[-1.08,1.08].map(u=>{ const [px,,pz]=along(u,v); return V(px,y+tall*v*big,pz-.002); }),.0034,EBONY,5);
      }
    }
    plate(g,[[-.06,0],[-.115,-.012],[-.115,.012]],.212,.216,WAX);
    wire(g,[V(.045,.06,0),V(.115,.095,0)],.004,EBONY,5);
    for(const x of [-.27,.03]) part(g,move(x,-.2,0,0,PI/2),()=>{
      part(g,move(0,0,0,PI/2),()=>plate(g,[[-.22,.035],[.22,.035],[.2,-.12],...Array.from({length:11},(_,i)=>{ const a=.42+(PI-.84)*i/10; return [.21*cos(a),-.25+.21*sin(a)]; }),[-.2,-.12]],-.022,.022,WOOD));
    });
    for(const z of [-.13,.13]) part(g,move(-.12,-.2,z,0,0,PI/2),()=>lathe(g,[[0,-.19],[.016,-.19],[.016,.19],[0,.19]],WOOD,{seg:10}));
  },
  nautilus(g) {
    // The shell grows by the same factor with every turn and swallows its own past.
    const turns=2.35, n=112, m=22, b=.176, p=[], end=turns*TAU, size=t=>.295*exp(b*(t-end));
    for(let i=0;i<=n;i++) { const t=end*i/n, r=size(t), c=r*.62, w=r*.56; for(let j=0;j<m;j++) {
      const a=-j/m*TAU, out=c+w*cos(a)*(cos(a)<0 ? .8 : 1.03);
      p.push(-out*cos(t-end-.35)+.03,out*sin(t-end-.35)+.13,w*.84*sin(a)*(1+.1*cos(a)));
    } }
    const cream=stuff(0xf8ead0,.05,.2,.05), rust=stuff(0xa9471d,.05,.24);
    g.surface(n+1,m,p,true,plain,(i,j)=>{ const t=i/n, a=j/m*TAU, k=smooth(.1,.55,sin(i*.66+1.1*cos(a)))*(1-smooth(.72,.93,t))*smooth(-.86,-.1,cos(a)); return blend(cream,rust,k); });
    // Its mouth shows mother-of-pearl, bound in gold.
    const lip=p.slice(-m*3), mid=V(0,0,0); for(let j=0;j<m;j++) mid.add(V(...lip.slice(j*3,j*3+3))); mid.divideScalar(m);
    const inside=[]; for(let i=0;i<=5;i++) for(let j=0;j<m;j++) { const q=V(...lip.slice(j*3,j*3+3)).lerp(mid,i/5*.999); const deep=.13*sin(PI/2*i/5); inside.push(q.x+deep*.36,q.y-deep*.94,q.z); }
    g.surface(6,m,inside,true,plain,i=>blend(PEARL,stuff(0x9a7f8c,.2,.2),i/5));
    wire(g,[...Array(m+1).keys()].map(j=>V(...lip.slice((j%m)*3,(j%m)*3+3))),(t,a)=>.017*(1+.24*cos(2*a-t*TAU*9)),GOLD,7);
    lathe(g,[[0,-.47],[.2,-.47],[.215,-.45],[.2,-.43],[.13,-.41],[.05,-.375],[.03,-.33],[.052,-.3],[.052,-.28],[.026,-.255],[.026,-.2],[.06,-.165],[.1,-.13],[.11,-.11],[0,-.1]],GOLD,{seg:40,sharp:.006,uv:around('band',-.47,-.4,2)});
    for(const side of [-1,1]) wire(g,bend(24,t=>[lerp(-.02,.06,t),lerp(-.13,.33,t),side*(.04+.155*sin(PI*lerp(.02,.86,t))**.7)]),(t)=>.013*(1-.35*t),GOLD,7);
  },
  idol(g) {
    const stone=(x,y,z,s)=>spot('stone',(s*2)%1.0001,((y+.5)*1.3)%1), gilt=GOLD;
    lathe(g,[[0,-.47],[.31,-.47],[.32,-.45],[.32,-.405],[.29,-.38],[0,-.38]],STONE,{seg:44,uv:stone});
    part(g,move(0,-.41),()=>hoop(g,.323,.011,gilt,{seg:6}));
    part(g,move(0,.12,-.035,-.2),()=>lathe(g,[[0,-.3],[.13,-.28],[.175,-.2],[.17,-.1],[.2,.0],[.235,.13],[.225,.25],[.165,.35],[.075,.4],[0,.41]],STONE,{seg:36,sharp:0,uv:stone,wave:(a,y)=>1+.025*smooth(-.05,.2,y)*cos(a*6)}));
    for(const side of [-1,1]) {
      ball(g,side*.098,-.012,.135,.055,STONE,18,12);
      wire(g,bend(12,t=>[side*(.098+.047*cos(PI*(1-t))),-.012-.016*sin(PI*t),.178+.008*sin(PI*t)]),.0085,gilt,6); // eyes shut in thought
      wire(g,bend(10,t=>[side*(.098+.056*cos(PI*(1-t))),.02+.03*sin(PI*t),.166]),.009,STONE,6);
    }
    wire(g,bend(18,t=>{ const x=lerp(-.085,.085,t); return [x,-.098-.032*sin(PI*t),.158-2.1*x*x]; }),t=>.0095*(1-.5*abs(2*t-1)),gilt,6);
    ball(g,0,.2,.178,.026,CARNELIAN,12,8);
    for(let k=0;k<8;k++) {
      const a=(k+.5)*TAU/8, c=cos(a), s=sin(a), curl=k%2 ? 1 : -1, tall=k%2 ? .035 : 0;
      const path=t=>{ const r=lerp(.09,.305,smooth(0,.75,t))-.09*smooth(.78,1,t), y=-.13-.235*smooth(0,.55,t)+(.17+tall)*smooth(.62,1,t)**1.4, o=curl*(.1*sin(PI*t*.9)+.085*smooth(.7,1,t)); return [r*c-o*s,y,r*s+o*c]; };
      wire(g,bend(26,path),t=>.068*(1-.8*t),STONE,10,(t,s2)=>spot('stone',s2,(t*2)%1));
      for(let i=2;i<9;i++) { const t=i/10, [x,y,z]=path(t); ball(g,x*(1+.052*(1-t)/max(.1,hypot(x,z))),y+.012,z*(1+.052*(1-t)/max(.1,hypot(x,z))),.0135*(1.25-t),gilt,6,4); }
    }
  },
  crown(g) {
    const random=Rand(77), tip=stuff(0xffb59a,0,.35,.14);
    const twig=(from,dir,length,r,depth)=>{
      const side=V(random.range(-1,1),random.range(-.2,.5),random.range(-1,1)).multiplyScalar(.3), n=7, pts=[];
      for(let i=0;i<=n;i++) { const t=i/n; pts.push(from.clone().addScaledVector(dir,length*t).addScaledVector(side,length*t*t)); }
      wire(g,pts,t=>r*(1-.62*t)*(t>.93 ? .5 : 1),t=>blend(CORAL,tip,depth ? smooth(.3,1,t) : smooth(.72,1,t)),7,(t,s)=>spot('coral',s,t));
      ball(g,...pts[n].toArray(),r*.42,tip,8,5);
      if(depth<2) for(let i=0;i<(depth ? 1 : 3);i++) {
        const t=random.range(.34,.82), at=pts[Math.round(t*n)];
        twig(at,dir.clone().add(V(random.range(-1,1),random.range(-.1,.5),random.range(-1,1)).multiplyScalar(.95)).normalize(),length*random.range(.34,.52),r*.62,depth+1);
      }
    };
    const count=11; for(let k=0;k<count;k++) {
      const a=k/count*TAU+.15, out=V(cos(a),0,sin(a)), front=.5+.5*sin(a);
      twig(out.clone().multiplyScalar(.36).setY(-.2),out.clone().multiplyScalar(.2).setY(1).normalize(),(k%2 ? .3 : .44)*(1+.22*front),.036,0);
    }
    lathe(g,[[.335,-.285],[.37,-.29],[.385,-.27],[.378,-.2],[.385,-.13],[.37,-.11],[.335,-.115],[.328,-.2],[.335,-.285]],GOLD,{seg:60,sharp:.006,uv:around('band',-.285,-.115,3)});
    for(let k=0;k<11;k++) { const a=(k+.5)/11*TAU+.15; ball(g,.392*cos(a),-.2,.392*sin(a),k%2 ? .024 : .036,k%2 ? CARNELIAN : PEARL,14,9); }
  },
  astrolabe(g) {
    lathe(g,[[0,-.035],[.4,-.035],[.425,-.02],[.425,.03],[.405,.042],[.35,.042],[.343,.012,OLD_BRASS],[0,.012,OLD_BRASS]],GOLD,{seg:64,sharp:.006,uv:(x,y,z)=>y<0 ? spot('filigree',.5+x/.86,.5-z/.86) : spot('stars',.5+x/.85,.5-z/.85)});
    part(g,move(0,.03),()=>{ // the open net of stars that turns above the plate
      const flat=(R,x,z,w=.02)=>part(g,move(x,0,z,0,0,0,1,.5,1),()=>hoop(g,R,w,BRASS,{n:44,seg:6}));
      flat(.318,0,0); flat(.2,0,.105); flat(.11,0,-.03,.014);
      for(const a of [.5,2.64]) wire(g,[V(.318*cos(a),0,-.318*sin(a)),V(.1*cos(a),.0,-.03-.1*sin(a))],.012,BRASS,6);
      for(let i=0;i<9;i++) { const a=i*2.4+.4, r=.12+.02*(i*7%9), c=cos(a), s=sin(a), l=.072+.02*(i%3);
        plate(g,[[r*c-.017*s,r*s+.017*c],[r*c+.017*s,r*s-.017*c],[(r+l)*c+.02*s,(r+l)*s-.02*c]],-.004,.009,GOLD); }
    });
    part(g,move(0,.052,0,0,-.62),()=>{ plate(g,[[-.37,.004],[-.33,.026],[.33,.026],[.37,.004],[.33,-.012],[-.33,-.012]],-.005,.006,SILVER);
      for(const x of [-.27,.27]) plate(g,[[x-.012,-.022],[x+.012,-.022],[x+.012,.03],[x-.012,.03]],.0,.045,SILVER); });
    lathe(g,[[.0,.04],[.03,.04],[.03,.075],[.02,.085],[0,.088]],GOLD,{seg:18});
    plate(g,[[-.15,-.4],[-.115,-.455],[-.06,-.45],[-.045,-.5],[.045,-.5],[.06,-.45],[.115,-.455],[.15,-.4]],-.026,.028,GOLD,seen('filigree',.18,.18,0,-.45));
    part(g,move(0,0,-.545,PI/2),()=>hoop(g,.05,.017,BRASS,{n:24}));
    part(g,move(0,.0,-.635,.25),()=>hoop(g,.068,.014,GOLD,{n:28}));
  },
  potion(g,glass) {
    const flask=[[0,-.41],[.15,-.405],[.25,-.36],[.315,-.25],[.33,-.12],[.3,.0],[.22,.1],[.12,.165],[.097,.2],[.097,.31]];
    lathe(glass,[...flask,[.125,.315],[.13,.345],[.115,.36],[.098,.355]],stuff(0x4a1512,0,.05),{seg:44,sharp:.014});
    lathe(g,[...flask.slice(0,5).map(([r,y])=>[r*.945,y*.97]),[.29,-.035],[.283,-.026],[0,-.024]],stuff(0x8a0309,0,.12,.2),{seg:40,sharp:.01});
    const random=Rand(5); for(let i=0;i<7;i++) { const a=random()*TAU, r=random.range(.08,.24); ball(g,r*cos(a),random.range(-.025,-.015),r*sin(a),random.range(.01,.02),stuff(0xd23a30,0,.1,.4),8,6); }
    // Four claws of old gold hold the glass, and a spired stopper closes it.
    for(let i=0;i<4;i++) { const a=(i+.5)*TAU/4; wire(g,bend(18,t=>{ const k=t*7, j=min(6,Math.floor(k)), r=lerp(flask[j][0],flask[j+1][0],k-j)+.012; return [r*cos(a),lerp(flask[j][1],flask[j+1][1],k-j),r*sin(a)]; }),t=>.011+.012*(1-t),GOLD,8); }
    hoop(g,.108,.02,GOLD,{n:40,seg:8});
    part(g,move(0,.205),()=>hoop(g,.108,.02,GOLD,{n:40,seg:8}));
    lathe(g,[[0,.29],[.1,.3],[.125,.325],[.125,.365],[.09,.385],[.06,.42],[.075,.445],[.05,.475],[0,.56]],OLD_BRASS,{seg:8,sharp:.008});
  }
};

// The flask in the walker's hand has lost its cork and has a neck to hold.
make.draught=(g,glass)=>{
  const flask=[[0,-.5],[.14,-.495],[.23,-.45],[.29,-.35],[.3,-.24],[.27,-.13],[.19,-.04],[.11,.03],[.085,.1]];
  lathe(glass,[...flask,[.083,.6],[.112,.62],[.115,.66],[.085,.67],[.074,.6],[.074,.2]],stuff(0x4a1512,0,.05),{seg:36,sharp:.012});
  lathe(g,[...flask.slice(0,6).map(([r,y])=>[r*.94,y*.98]),[0,-.125]],stuff(0x8a0309,0,.12,.2),{seg:32,sharp:.01});
};
// Creature parts share these meshes between the ground and the small pictures
// of the ingredients set into the guard. They never enter the treasure draw.
const SAGE=stuff(0x56c48c,0,.13,.22), MINT=stuff(0xd0ffc4,0,.08,.42);
make.rat=(g,glass)=>{
  const drop=[[0,-.39],[.21,-.35],[.3,-.24],[.31,-.09],[.25,.04],[.13,.19],[.04,.36],[0,.49]];
  lathe(g,drop,SAGE,{sharp:.055,wave:(a,y)=>1+.05*sin(3*a+4*y)});
  lathe(glass,drop.map(([r,y])=>[r*1.07,y*1.06]),stuff(0x499a79,0,.1),{sharp:.062});
  for(const [x,y,z,r] of [[-.11,-.04,.24,.062],[.04,.14,.15,.035],[.21,-.24,.15,.08],[.26,.21,0,.067]]) ball(g,x,y,z,r,MINT);
};
const keratin=(g,curve,radius,base,tip,n=24)=>{
  wire(g,bend(n,curve),(t,a)=>radius*(1-t)**.74*smooth(0,.1,t)*(1+.09*sin(t*34)*exp(-4*t)+.06*cos(5*a)),
    (t,a)=>blend(base,tip,min(1,.13+.74*smooth(.1,.94,t)+.1*cos(5*a))),14);
};
make.thornprowler=g=>{
  for(const i of [-1,1,0]) {
    const root=stuff(0x713221), tip=stuff(0xffbe6e,.15,.37,.11);
    keratin(g,t=>[i*t*.38,t*(1-.39*abs(i)),.08*sin(t*PI)+.085*(1-abs(i))],i?.09:.123,root,tip);
  }
};
make.barkjaw=g=>{
  keratin(g,t=>[-.41*t*t,-t,.08*sin(t*PI)],.295,stuff(0xa6723c),BONE);
  for(const i of [-1,1]) keratin(g,t=>[i*(.1+.08*t),-.22+t*.46,0],.115,BONE,stuff(0xad7844),12);
};
make.tappinghunter=g=>{
  keratin(g,t=>[.73*t*t,.89*sin(1.81*t),.09*t],.225,stuff(0x23415d),stuff(0xafe9ff,.12,.19,.23));
};
make.rimeantler=g=>{
  const root=stuff(0x4c468a), frost=stuff(0xd9f4ff,.26,.27,.25);
  keratin(g,t=>[.12*sin(2*PI*t),t,0],.124,root,frost);
  for(const [x,y,dx] of [[.102,.22,.38],[-.05,.57,-.3],[-.075,.64,.31]])
    keratin(g,t=>[x+dx*sin(1.67*t),y+.36*t*t,.04*sin(t*PI)],.073,blend(root,frost,y),frost,14);
};
make.singlewing=g=>{
  const veins=stuff(0xffc7aa,.1,.46,.12);
  plate(g,[[-.55,.27],[-.44,-.06],[-.14,-.38],[.55,-.42],[.43,-.29],[.3,-.15],[.29,.04],
    [.15,.015],[.01,.07],[-.04,.2],[-.15,.152],[-.33,.16]],-.025,.01,stuff(0xac487f,0,.59,.19));
  for(const [x,z,r] of [[-.55,.27,.049],[-.04,.2,.018],[.29,.04,.021],[.55,-.42,.037]])
    wire(g,bend(14,t=>[lerp(-.14,x,t)-.1*sin(PI*t),.01,lerp(-.38,z,t)]),t=>r*(1-.64*t),veins);
  ball(g,-.14,.015,-.38,.064,veins);
};
make.vent=g=>{
  const hot=stuff(0xff630d,.13,.46,.54);
  for(let i=0;i<3;i++) {
    const k=1-i*.235;
    part(g,move(0,i*.065,0,0,0,0,k,1,k),()=>{
      plate(g,[[0,-.53],[.44,-.28],[.39,.14],[.24,.42],[0,.59],[-.24,.42],[-.39,.14],[-.44,-.28]],
        -.043,.025,i===1 ? hot : stuff(i ? 0x7d3523 : 0x482226,.25,.5,.13));
    });
  }
  wire(g,bend(12,t=>[0,.15+.04*sin(t*PI),t*.53-.25]),t=>.046*sin(PI*t),hot);
};
export const kinds=Object.keys(make).filter(id=>id!=='draught');

// How each is best seen. Flat things are tipped up towards the eye.
const STANCE={rat:[.04,-.23,-.16],thornprowler:[.12,.21,-.49],barkjaw:[.1,-.28,-.38],tappinghunter:[0,.13,-.32],
  singlewing:[1.4,-.23,.09],rimeantler:[.13,.2,-.4],vent:[1.24,-.25,-.32],
  coin:[1.12,0,-.16],pearl:[1.0,.2,0],seaglass:[1.08,0,.2],key:[1.0,.62,0],ring:[.62,-.5,.16],bell:[.12,.3,0],cup:[.34,-.52,0],
  float:[.1,.3,.12],locket:[.95,0,0],compass:[.5,-.42,0],spyglass:[.34,.62,.12],bottle:[.2,-.28,0],nautilus:[.08,-.42,0],idol:[.12,0,0],crown:[.3,.1,0],astrolabe:[1.22,0,.06],potion:[.16,-.1,0],draught:[0,0,0]};

let shapes;
function shape(id) {
  shapes ??= new Map();
  if(shapes.has(id)) return shapes.get(id);
  const body=new Geo({color:3,aSurf:3}), glass=new Geo({color:3,aSurf:3});
  make[id](body,glass);
  const made=[body,glass].map(g=>g.count ? g.build().applyMatrix4(move(0,0,0,...STANCE[id])) : null);
  // Centre it, and let its longest side be 1.
  const box=new T.Box3().setFromBufferAttribute(made[0].attributes.position), mid=box.getCenter(V(0,0,0)), size=box.getSize(V(0,0,0));
  if(made[1]) { box.union(new T.Box3().setFromBufferAttribute(made[1].attributes.position)); box.getCenter(mid); box.getSize(size); }
  if(id==='draught') mid.set(0,0,0);
  const k=1/max(size.x,size.y,size.z);
  for(const g of made) if(g) { g.translate(-mid.x,-mid.y,-mid.z).scale(k,k,k); g.computeBoundingSphere(); }
  const result={body:made[0],glass:made[1],low:-size.y*k/2};
  shapes.set(id,result);
  return result;
}

const SURFACE=`#include <common>
  attribute vec3 aSurf; varying vec3 vSurf;`;
function furnish(material,extra) {
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>',SURFACE)
      .replace('#include <begin_vertex>','#include <begin_vertex>\n  vSurf = aSurf;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vSurf;')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor = vSurf.y;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor = vSurf.x;')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance = diffuseColor.rgb*vSurf.z;');
    extra?.(shader);
  };
  return material;
}

// What the metal mirrors: bright water above, dark ground below, and a few tall windows between.
function chamber() {
  const canvas=document.createElement('canvas'); canvas.width=256; canvas.height=128;
  const c=canvas.getContext('2d'), sky=c.createLinearGradient(0,0,0,128);
  for(const [at,colour] of [[0,'#cfe6ee'],[.32,'#f6f3e4'],[.47,'#86977f'],[.54,'#43503d'],[.7,'#4d422c'],[1,'#241b10']]) sky.addColorStop(at,colour);
  c.fillStyle=sky; c.fillRect(0,0,256,128);
  for(let i=0;i<13;i++) { c.fillStyle=i%2 ? '#0c2119d0' : '#1d3626b8'; c.fillRect(i*20,12+9*sin(i*4),4+i%6,52); }
  c.fillStyle='#fffbe9'; c.fillRect(20,12,54,30); c.fillRect(150,18,22,38);
  const t=new T.CanvasTexture(canvas,T.EquirectangularReflectionMapping);
  t.colorSpace=T.SRGBColorSpace;
  return t;
}

// All treasures share two materials, so the first one to fall brings no new program with it.
export function goods({size=1024,shine=1}={}) {
  const {map,bump}=engravings(size), envMap=chamber();
  const body=furnish(new T.MeshStandardMaterial({vertexColors:true,map,bumpMap:bump,bumpScale:5,envMap,envMapIntensity:shine,side:T.DoubleSide}));
  body.customProgramCacheKey=()=>'treasure';
  const glass=furnish(new T.MeshStandardMaterial({vertexColors:true,envMap,envMapIntensity:1.5*shine,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}),shader=>{
    // Clear in the middle, bright where the wall turns away.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.2);
      diffuseColor.a = clamp(.13 + .62*edge + .6*max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b)*(.25 + edge), 0., .95);
      #include <opaque_fragment>`);
  });
  glass.customProgramCacheKey=()=>'treasure-glass';
  return {
    body,glass,envMap,
    // A mesh that can become any of them.
    piece(id) {
      const mesh=new T.Mesh(undefined,body), pane=new T.Mesh(undefined,glass);
      mesh.add(pane); pane.renderOrder=6;
      mesh.become=next=>{
        const s=shape(next);
        mesh.geometry=s.body;
        pane.visible=!!s.glass;
        pane.geometry=s.glass ?? s.body;
        mesh.name='Treasure • '+next;
        mesh.low=s.low;
      };
      if(id) mesh.become(id);
      return mesh;
    },
    dispose() {
      for(const thing of [body,glass,map,bump,envMap]) thing.dispose();
      for(const s of shapes?.values() ?? []) { s.body.dispose(); s.glass?.dispose(); }
      shapes=null;
    }
  };
}
