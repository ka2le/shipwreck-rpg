import {v,dye,smooth,loft,TAU} from '../scavenger/surfaces.js';
import {leaf} from './litter.js';

const {sin,cos,abs,PI}=Math;
export const skull=v(0,.66,2.062);
const face=(x,y,z)=>v(x,y+skull.y,z+skull.z);

// Convex shields, buried at the edge, with the old growth rim darkening
// round the underside. Orient the small shields on the local skin normal.
function scale({horn,r,light,body},p,n,radius,length,bone,leg=false) {
  const x=v(n.z,0,-n.x).normalize(),y=n.clone().cross(x);
  const c=dye(0xad7844).lerp(dye(0xe9b86b),r());
  const phase=r()*TAU;
  horn.grid(light?6:9,light?3:4,(u,t)=>{
    const a=TAU*u, k=sin(t*PI*.58)*(1+.093*cos(a*5+phase));
    const q=p.clone().addScaledVector(x,radius*k*cos(a)).addScaledVector(y,-length*k*sin(a));
    q.addScaledVector(n,radius*(.29-.76*t**3));
    return [q,c.clone().multiplyScalar(1.05-.76*t*t),bone,body,leg?smooth(.288,.97,q.y):0];
  },false,.46,.184);
}

function leg(parts,{x,z,side,front,foot}) {
  const {body,hide,horn,light}=parts;
  // Stagger the elbows and wash thickness into the heel instead of
  // separating foot, shin and shoulder at the bending joint.
  const stations=loft([
    [.014,-.03,.024,.20,.205],[.055,0,.028,.296,.287],[.168,.012,.033,.325,.302],
    [.286,.038,-.014,.29,.263],[.394,.082,-.112,.276,.259],
    [.58,.053,-.126,.31,.293],[.815,-.073,-.117,.327,.321],
    [.99,-.249,-.166,.275,.298],[1.09,-.39,-.27,.1,.132]
  ]);
  const k=front?1:.91;
  function skin(u,t) {
    const a=u*TAU,[y,dx,dz,w,l]=stations(t);
    const fold=cos(t*82+2*cos(a*2)+sin(a));
    const wrinkle=1+.031*fold+.014*cos(14*a+t*31)+.03*cos(a*4);
    const p=v(x+dx*side+k*w*wrinkle*sin(a),y,z+dz*(front?1:-1)+k*l*wrinkle*cos(a));
    const c=dye(0xb88245).multiplyScalar((.52+.56*sin(t*PI)+.17*fold)*
      (.22+.78*smooth(.018,.157,y))*(1-.69*smooth(.48,.97,y)));
    return [p,c,foot,body,smooth(.288,.97,y)];
  }
  hide.grid(parts.distant?9:light?15:23,parts.distant?9:light?22:34,skin,false,1,.85);
  if(parts.distant) {
    hide.oval(v(x,.134,z+.188),.306,.127,.237,dye(0x8e613b),foot,9,4);
    return;
  }
  if(front) {
    for(let i=0;i<4;i++) for(let j=0;j<5;j++) {
      const u=side*(.023+j*.074+.032*(i%2));
      const [p]=skin(u,.371+.089*i);
      scale(parts,p,v(sin(u*TAU),.11,cos(u*TAU)).normalize(),.087,.097,foot,true);
    }
  }
  for(let toe=0;toe<4;toe++) {
    const a=side*(front?-.506+.538*toe:-.072+.556*toe);
    const s=sin(a),c=cos(a),len=k*(1-.106*abs(toe-1.42));
    const toeSize=loft([[.16,.128,.071,.091],[.258,.159,.119,.133],
      [.32,.154,.103,.119],[.389,.136,.092,.099],[.405,.098,.064,.067]]);
    const nail=loft([[.32,.132,.066,.06],[.403,.12,.068,.084],
      [.452,.084,.051,.056],[.488,.031,.023,.022],[.496,.019,0,0]]);
    for(const [batch,section,pigment] of [[hide,toeSize,0xb17e48],[horn,nail,0x826042]]) {
      batch.grid(light?7:10,light?5:9,(u,t)=>{
        const [l,h,w,b]=section(t),m=1+.049*sin(25*t);
        const dx=m*w*cos(u*TAU),dy=m*b*sin(u*TAU);
        const p=v(x+k*dx*c+len*l*s,h+dy,z+.027-k*dx*s+len*l*c);
        const colour=dye(pigment).multiplyScalar(.33+.69*smooth(.01,.17,p.y)+.08*cos(28*t));
        return [p,colour,foot];
      },false,.29,.22);
    }
  }
}

function eye(parts,side) {
  const {hide,eyes,head,blink,light}=parts;
  const centre=face(.272*side,.143,.197);
  const axis=v(side*.795,.22,.587).normalize(),right=v(.587,0,-side*.795).normalize();
  const up=axis.clone().cross(right);
  function polar(a,w,h,d) {
    return centre.clone().addScaledVector(right,cos(a)*w)
      .addScaledVector(up,sin(a)*h).addScaledVector(axis,d);
  }
  // Orbital fold, hood, narrow wet eyelid and the golden iris.
  const lid=loft([[.142,.111,-.037],[.115,.092,-.008],[.101,.075,.014],
    [.09,.062,.012],[.079,.049,.043],[.065,.038,.045],[.051,.032,.028]]);
  hide.grid(light?14:22,9,(u,t)=>{
    const [w,h,d]=lid(t),a=TAU*u;
    const c=dye(0xcd9662).multiplyScalar((.83+.18*sin(t*22))*(1-.92*smooth(.74,1,t)));
    return [polar(a,w,h,d+.009*sin(a)),c,head,blink,smooth(.48,1,t)];
  },false,.42,.12);
  eyes.grid(light?14:24,8,(u,t)=>{
    const radius=.057*(1-t),a=TAU*u;
    const c=dye(t<.27?0x261306:t<.425?0xae5912:t<.682?0xf9a128:0x100b06);
    c.multiplyScalar(.94-.28*sin(a)+.11*sin(13*a));
    return [polar(a,radius,radius*.81,.017+.024*sin(t*PI*.53)),c,blink];
  });
  eyes.oval(polar(2,.015,.013,.041),.006,.006,.005,dye(0xfffcde),blink,7,5);
}

function muzzle(parts) {
  const {head,blink,jaw,filter,hide,eyes,stems,carry,r,light}=parts;
  // A broad upper lip with a deep median cleft. Lower the thin, muscular
  // floor of the mouth independently to sieve the decomposed leaves.
  const profile=loft([
    [-.344,.223,.201,-.1],[-.194,.367,.343,-.12],[.023,.398,.387,-.108],
    [.157,.357,.351,-.071],[.268,.33,.287,-.061],[.381,.343,.215,-.097],
    [.463,.322,.161,-.121],[.512,.264,.098,-.14],[.53,.183,.034,-.151]
  ]);
  function skullSurface(u,t) {
    const a=(u-.5)*PI,[z,w,h,b]=profile(t);
    const arch=sin(a),top=cos(a),end=smooth(.46,.96,t);
    const fluting=sin(38*a+1.23*sin(7*t));
    const x=w*arch*(1+.017*fluting*end);
    const y=b+h*top+.025*end*cos(5*a)+.006*end*fluting;
    const p=face(x,y,z-.038*end*arch**2+.005*fluting*end);
    const c=dye(0xbb8648).lerp(dye(0xb5794d),smooth(.64,.99,t));
    return [p,c.multiplyScalar((.62+.49*top+.092*fluting*end)*(.61+.45*smooth(.24,.56,t))),head];
  }
  hide.grid(parts.distant?9:light?24:40,parts.distant?8:light?16:27,skullSurface,true,.89,.67,false);
  const lower=loft([
    [-.294,.211,.116,-.081],[-.118,.37,.218,-.084],[.104,.34,.177,-.078],
    [.248,.314,.144,-.088],[.393,.302,.111,-.133],[.467,.242,.062,-.148],[.49,.088,.017,-.158]
  ]);
  hide.grid(parts.distant?8:light?18:26,parts.distant?6:14,(u,t)=>{
    const a=(u-.5)*PI,[z,w,h,b]=lower(t);
    const p=face(w*sin(a),b-h*cos(a),z);
    const c=dye(0xc58959).multiplyScalar((.76-.25*cos(a))*(.45+.53*t));
    return [p,c,head,jaw,smooth(.13,.74,t)];
  },false,.84,.53,false);
  if(parts.distant) {
    hide.oval(face(0,-.106,.215),.313,.113,.254,dye(0x441e17),head,9,5);
    for(const side of [-1,1]) hide.oval(face(.291*side,.143,.206),.047,.042,.044,dye(0x2d1a0e),head,7,5);
    return;
  }
  for(const [id,y,z] of [[head,-.103,.258],[jaw,-.136,.249]]) {
    hide.oval(face(0,y,z),.32,.075,.244,dye(0x441e17),id,19,10);
  }
  // Thick, scalloped lip and amber filter comb, set back from the muzzle.
  for(const id of [head,jaw]) {
    const upper=id===head;
    hide.grid(light?8:12,light?33:51,(u,t)=>{
      const a=(t-.5)*PI;
      const p=face((upper?.321:.287)*sin(a),(upper?-.123:-.15)+.018*cos(6*a),
        .29+(upper?.203:.174)*cos(a));
      const radius=(upper?.052:.044)*(1-.59*abs(sin(a))**4+.092*sin(103*t));
      const s=sin(TAU*u),c=cos(TAU*u);
      p.addScaledVector(v(c*sin(a),s,c*cos(a)),radius);
      return [p,dye(upper?0xba8156:0x935835).multiplyScalar(.85+.16*sin(112*t)),id];
    },true,.24,1.05);
  }
  for(let i=-9;i<=9;i++) {
    const x=i*.027;
    stems.cord(4,3,t=>[face(x,-.116-.101*t,.45-.1*(x/.25)**2-.014*t*t),
      .011*(1-.78*t),dye(0xba7e4c)],head);
  }
  for(let i=0;i<9;i++) {
    const x=(i-4)*.048;
    leaf(carry,r,face(x,-.14,.466-x*x),r.range(.251,.403),r.range(-.89,.89),filter,r.range(.68,.95),.39);
  }
  for(const side of [-1,1]) {
    eye(parts,side);
    const centre=face(.158*side,.004,.444);
    hide.cord(6,14,t=>[centre.clone().add(v(.033*cos(TAU*t),.017*sin(TAU*t),-.011*sin(TAU*t))),
      .008,dye(0xb7784a)],head);
    eyes.oval(centre,.032,.016,.009,dye(0x251407),head,9,5);
    for(const [u,t,w,l] of [[.33,.24,.093,.091],[.21,.25,.085,.089],[.11,.29,.082,.084],
      [.41,.37,.067,.081],[.29,.37,.086,.093],[.135,.433,.076,.057],[.25,.464,.065,.066],
      [.393,.51,.066,.074],[.347,.611,.053,.056]]) {
      const a=(u-.5)*PI;
      const [p]=skullSurface(.5+(u-.5)*side,t);
      scale(parts,p,v(side*sin(a),cos(a),t-.14).normalize(),w,l,head);
    }
  }
}

export function anatomy(parts) {
  const {hide,light,head,body,legs}=parts;
  hide.grid(parts.distant?16:light?26:37,parts.distant?8:18,(u,t)=>{
    const a=TAU*u,k=sin(t*PI);
    const p=v(1.321*k*sin(a),.944-.591*cos(t*PI),1.461*k*cos(a)-.064);
    const c=dye(0x916337).multiplyScalar(.31+.37*sin(t*PI)+.087*sin(t*67));
    return [p,c,body];
  },false,4,1.3);
  hide.cord(10,9,t=>[v(.07*sin(t*5),.69-.39*t,-1.185-.63*t),
    .174*(1-t**1.5),dye(0x845d32)],body);
  for(const l of legs) leg(parts,l);

  const throat=loft([[.51,.827,.498,.456],[.896,.816,.391,.378],[1.16,.815,.358,.348],
    [1.46,.699,.38,.352],[1.713,.642,.34,.347],[1.933,.66,.322,.293],[2.12,.64,.294,.256]]);
  hide.grid(parts.distant?11:light?23:33,parts.distant?12:light?37:56,(u,t)=>{
    const a=u*TAU,[z,h,w,b]=throat(t);
    const line=cos(t*73+1.58*sin(a*2+t*9)+.79*cos(a*6));
    const fold=.028*line-.057*(1-line)**3/8+.025*cos(a*13+t*6);
    const p=v(w*cos(a)*(1+fold),h+b*sin(a)*(1+fold),z);
    const c=dye(0xb47c42).multiplyScalar((.74+.17*sin(a)+.26*line)*(.33+.69*smooth(.11,.64,t)));
    return [p,c,body,head,smooth(.07,.88,t)];
  },false,1.34,.99);
  muzzle(parts);
}
