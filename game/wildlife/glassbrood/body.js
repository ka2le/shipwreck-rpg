import {v,dye,loft,smooth,lerp,TAU} from '../scavenger/surfaces.js';

const {sin,cos,abs,PI,max}=Math;
export const shoulder=v(0,.52,1);
export const mouth=v(0,.412,1.52);

// From the fin of the tail to the upper lip. Keeping the shoulder and
// hip girdles on one sweep lets the throat stretch as the chin comes up.
// z, centre, half width, crown, belly, lateral displacement.
const section=loft([
  [-2.46,.079,.001,.001,.001,.46],[-2.418,.085,.029,.052,.044,.467],
  [-2.31,.097,.046,.09,.078,.431],[-2.12,.116,.085,.126,.102,.337],
  [-1.89,.129,.114,.163,.119,.162],[-1.64,.148,.154,.181,.137,.01],
  [-1.4,.202,.176,.224,.183,-.052],[-1.18,.304,.23,.26,.226,-.036],
  [-1.02,.413,.303,.294,.287,-.008],[-.884,.459,.37,.31,.31,0],
  [-.73,.491,.44,.327,.321,0],[-.52,.514,.523,.366,.359,0],
  [-.25,.515,.566,.414,.389,0],[-.01,.51,.575,.429,.397,0],
  [.24,.507,.55,.416,.39,0],[.462,.513,.49,.371,.352,0],
  [.63,.518,.417,.312,.307,0],[.742,.522,.341,.26,.243,0],
  [.821,.513,.324,.24,.209,0],[.934,.51,.319,.238,.197,0],
  [1.035,.492,.341,.248,.17,0],[1.128,.48,.345,.248,.093,0],
  [1.24,.473,.305,.217,.067,0],[1.32,.462,.254,.185,.049,0],
  [1.414,.45,.191,.132,.039,0],[1.482,.443,.128,.088,.035,0],
  [1.52,.445,.069,.046,.032,0],[1.535,.444,0,0,0,0]
]);

// Raised green tubercles, each tilted along the grain of the skin.
// Retain the joint weights of the skin below it.
function wart(parts,skin,u,t,radius,stretch,pigment) {
  const [p,,b,d,w]=skin(u,t);
  const x=skin(u+.001,t)[0].sub(p).normalize();
  const along=skin(u,t+.001)[0].sub(p).normalize();
  const n=x.clone().cross(along).normalize(),y=n.clone().cross(x);
  const phase=parts.r()*TAU;
  const fine=radius<.031;
  parts.hide.grid(parts.phone||fine?6:9,parts.phone||fine?3:5,(u,t)=>{
    const a=TAU*u,h=sin(t*PI*.57);
    const s=cos(t*PI*.5)*(1+.075*cos(4*a+phase));
    const q=p.clone().addScaledVector(x,s*radius*cos(a))
      .addScaledVector(y,s*radius*stretch*sin(a))
      .addScaledVector(n,radius*(.94*h-.31));
    const c=dye(0x1c201c).lerp(dye(pigment),h*h).multiplyScalar(.69+.44*h+.124*sin(3*a+phase));
    return [q,c,b,d,w];
  },false,.21,.115);
}

function torso(parts){
  const {hide,back,head,tail,tip,gullet,r,phone,far}=parts;
  function skin(u,t) {
    const a=u*TAU,[z,h,w,top,base,dx]=section(t);
    const up=sin(a),side=cos(a);
    const throat=smooth(.56,.94,z)*(1-smooth(1.02,1.19,z));
    const flank=smooth(-1.6,-.49,z)*smooth(.9,.53,z);
    const furrow=sin(12*a+sin(8*z))*.5+sin(17*a+sin(4*z))*.5;
    const rolls=sin(41*z+2.3*side*side+.39*sin(8*a))*throat;
    const ridge=1+.016*sin(8*a+sin(11*z))+.026*flank*furrow+.047*rolls;
    const p=v(dx+w*side*ridge,h+(up>0?top:base)*up*ridge,z);
    // Sink the floor of each chamber below the emerging collar.
    p.y-=.162*smooth(.28,.11,abs(p.x))*smooth(.67,.89,up)*smooth(-.9,-.66,z)*smooth(.754,.52,z);
    const c=dye(0x413731).lerp(dye(0x2d3747),smooth(-.98,.2,up));
    c.lerp(dye(0x2d3136),smooth(.59,1.46,z)*.78);
    c.lerp(dye(0x968057),throat*smooth(-.3,-1,up));
    c.multiplyScalar((.53+.66*smooth(.06,.68,p.y)+.14*rolls+.12*furrow)*(.6+.4*smooth(-.1,.12,p.y)));
    if(z< -1.67) return [p,c,tail,tip,smooth(-1.67,-2.16,z)];
    if(z<-.78) return [p,c,back,tail,smooth(-.78,-1.47,z)];
    if(z>.52) return [p,c,back,head,smooth(.52,1.018,z)];
    return [p,c,back];
  }
  hide.grid(far?10:phone?26:44,far?23:phone?47:79,skin,false,4,5.5);
  // Pleated gular sac. The collapsed folds lie under the throat. Their
  // pale stretched faces become visible as the mouth fills with water.
  hide.grid(far?8:phone?16:27,far?6:phone?11:16,(u,t)=>{
    const a=TAU*u,h=t*PI,b=sin(h);
    const fold=cos(17*a+sin(7*t));
    const p=v(.221*b*sin(a),.432-.133*cos(h)-.01*fold*b,
      .985+.168*b*cos(a)*(1+.051*fold));
    const c=dye(0xb78a41).lerp(dye(0x494836),smooth(.19,.616,t));
    return [p,c.multiplyScalar(.905+.162*fold),gullet];
  },false,1.51,.94);
  if(far) return;
  for(const s of [-1,1]) {
    // Two staggered rows along each flank. Smaller olive ocelli continue
    // down the tail and recur on the crown and above the jaw.
    for(const [a,count,t0,t1,size] of [[.135,13,.325,.69,.059],[.235,10,.342,.62,.042],
        [.13,8,.112,.311,.031],[.082,5,.712,.83,.03]]) {
      for(let j=0;j<count;j++){
        const t=lerp(t0,t1,(j+r()*.46)/count);
        const u=.25+s*(a+.022*r.gauss());
        const bright=r()>.32 && a<.22;
        wart(parts,skin,u,t,size*r.range(.48,1.27),r.range(1,1.57),
          bright?r.pick([0x57772f,0x45723b,0x49722f,0x657635]):0x344245);
      }
    }
    if(!phone) for(let j=0;j<(parts.high?53:21);j++) {
      const u=.25+s*r.range(.09,.31);
      wart(parts,skin,u,r.range(.31,.73),r.range(.015,.033),1.24,r.pick([0x303335,0x36434f,0x3f5541]));
    }
  }
}

function legs(parts) {
  const {hide,back,feet,phone,far}=parts;
  for(const {x,z,side:s,front,foot,elbow} of feet) {
    // The upper arms trail backwards. Knees turn forward above a longer
    // heel. Vary the radial frame down the bend into a broad low palm.
    const line=loft([[.269,.487,front?.427:-.62,.135,.147],
      [.457,.456,front?.404:-.603,.184,.198],[.6,.395,front?.311:-.492,.176,.193],
      [.687,.359,front?.273:-.413,.181,.18],[.73,.321,front?.318:-.412,.157,.167],
      [.767,.245,front?.416:-.513,.151,.164],[.792,.148,front?.553:-.632,.138,.15],
      [abs(x),.113,z-.026,.145,.16],[abs(x)+.022,.079,z+.033,.183,.192],
      [abs(x)+.035,.035,z+.045,.181,.184],[abs(x)+.044,.009,z+.038,.129,.128],
      [abs(x)+.051,-.002,z+.04,.001,.001]]);
    function limb(u,t) {
      const a=u*TAU,[xx,y,zz,w,h]=line(t);
      const p=v(s*xx,y,zz);
      const crease=sin(t*103+1.5*cos(2*a))*(.5+.5*cos(t*TAU*3));
      const k=1+.058*crease+.028*sin(6*a+7*t);
      // Rotate the section from upper arm through the extensor crease,
      // then spread a hand palm-down, metacarpals level with the bank.
      const f=smooth(.072,.326,t);
      p.x+=s*k*sin(f*PI*.5)*w*cos(a);
      p.y+=k*cos(f*PI*.5)*w*cos(a);
      p.z+=s*k*h*sin(a);
      const pigment=dye(0x283541).multiplyScalar((.83+.18*sin(5*t)+.21*crease)*(.24+.78*smooth(0,.12,p.y)));
      return t<.41?[p,pigment,back,elbow,smooth(.084,.41,t)]
        :[p,pigment,elbow,foot,smooth(.41,.669,t)];
    }
    hide.grid(far?7:phone?12:19,far?9:phone?18:28,limb,false,.99,1.69);
    if(far) continue;
    for(const [u,t] of [[.05,.302],[-.058,.371],[.027,.426],[.094,.522],[-.021,.61]]) {
      wart(parts,limb,u,t,parts.r.range(.022,.048),1.36,0x557034);
    }
    const toes=[];
    for(let i=0;i<4;i++) {
      const a=s*((i-1.5)*.49+(front?.2:.58)),len=(i===1||i===2?.335:.275)*(front?1:1.04);
      const shape=loft([[0,.054,.047],[.21,.06,.055],[.41,.054,.046],[.6,.046,.042],
        [.79,.042,.037],[.917,.033,.031],[1,.029,0]]);
      function toe(t,offset=0) {
        const [l,h]=shape(t);
        const sweep=s*.018*sin(t*PI);
        return v(x+s*(i-1.5)*.062+len*l*sin(a)+offset*cos(a)+s*.045+sweep,
          h,z+.105+len*l*cos(a)-offset*sin(a));
      }
      toes.push(toe);
      hide.grid(phone?6:9,phone?7:12,(u,t)=>{
        const w=shape(t)[2]*(1+.045*cos(t*31)),b=u*TAU;
        const p=toe(t,w*cos(b));
        p.y+=w*sin(b);
        return [p,dye(0x293342).multiplyScalar(.38+.55*smooth(.008,.075,p.y)+.14*cos(t*31)),foot];
      },false,.31,.47);
    }
    for(let i=0;i<3;i++) {
      hide.grid(5,4,(u,t)=>{
        const bow=sin(u*PI),h=t*(.69-.12*bow);
        const p=toes[i](h).lerp(toes[i+1](h),u);
        p.y-=.019*bow+.007*t;
        return [p,dye(0x485455).multiplyScalar(.46+.44*bow*t),foot];
      },s>0,.18,.28,false);
    }
  }
}

function face(parts) {
  const {hide,enamel,blink,head,jaw,phone,far}=parts;
  const chin=loft([[.937,.393,.181,.057],[1.051,.408,.289,.099],
    [1.173,.413,.31,.123],[1.29,.407,.257,.116],[1.401,.397,.189,.089],
    [1.481,.393,.114,.055],[1.511,.395,.018,.009]]);
  hide.grid(far?9:phone?18:28,far?6:phone?14:23,(u,t)=>{
    const a=u*TAU,[z,h,w,b]=chin(t),q=sin(a);
    const p=v(cos(a)*w,h+q*(q>0?.015:b),z);
    const c=dye(0x493a31).multiplyScalar(.79+.13*cos(66*t+2*q));
    c.lerp(dye(0x361718),smooth(-.08,.38,q));
    return [p,c,head,jaw,smooth(0,.282,t)];
  },false,1.14,.86);
  if(far) return;
  for(const id of [head,jaw]) {
    enamel.oval(v(0,.405,1.233),.281,.023,.278,dye(0x320e12),id,19,7);
  }
  enamel.oval(v(0,.416,1.305),.154,.031,.192,dye(0x953c37),jaw,16,6);
  for(const [i,id] of parts.drips.entries()) {
    const origin=parts.bind[id];
    enamel.grid(7,7,(u,t)=>{
      const a=TAU*u,k=.013*sin(t*PI)**.54*(1+.65*cos(t*TAU));
      const p=origin.clone().add(v(k*sin(a),-.074*(1-t),k*cos(a)));
      const c=dye(0x615e46).lerp(dye(0xd0e5e0),.5+.47*sin(11*t+i));
      return [p,c,id];
    });
  }
  for(const side of [-1,1]) {
    const n=v(side*.803,.221,.58).normalize();
    const right=v(.58,0,-side*.803).normalize(),up=n.clone().cross(right);
    const centre=v(side*.262,.567,1.266);
    function polar(a,w,h,d){
      return centre.clone().addScaledVector(right,cos(a)*w)
        .addScaledVector(up,sin(a)*h).addScaledVector(n,d);
    }
    const brow=loft([[.161,.135,-.058],[.138,.108,-.011],[.119,.09,.011],
      [.099,.078,.032],[.089,.066,.029],[.077,.059,.044],[.069,.053,.041]]);
    hide.grid(phone?18:26,11,(u,t)=>{
      const a=u*TAU,[w,h,d]=brow(t);
      const p=polar(a,w,h,d+.022*sin(a)*sin(t*PI)+.004*sin(3*a));
      const c=dye(0x2e3332).lerp(dye(0x637039),max(0,sin(a))*sin(PI*t));
      return [p,c.multiplyScalar(.94-.65*smooth(.73,.97,t)+.25*sin(18*t)),head,blink,smooth(.57,.98,t)];
    },false,.68,.26);
    enamel.grid(phone?16:30,13,(u,t)=>{
      const a=u*TAU,r=.079*(1-t);
      const p=polar(a,r,r*.936,.025+.042*sin(t*PI*.537));
      const c=dye(t<.224?0x190f07:t<.316?0x824517:t<.57?0xf9aa2c:0x090708);
      c.multiplyScalar(1-.437*sin(a)+.21*cos(16*a)+.14*sin(a*11));
      return [p,c,blink];
    });
    enamel.oval(polar(2,.021,.022,.064),.008,.009,.007,dye(0xfffff1),blink,7,5);
    const pore=v(.122*side,.486,1.476);
    hide.cord(6,14,t=>[pore.clone().add(v(.024*cos(t*TAU),.022*sin(t*TAU),
      -.018*side*cos(t*TAU)-.014*sin(t*TAU))),.008,dye(0x453e33)],head);
    enamel.oval(pore,.017,.017,.012,dye(0x120e0c),head,9,5);
  }
}

export function sculpt(parts) {
  torso(parts);
  legs(parts);
  face(parts);
}
