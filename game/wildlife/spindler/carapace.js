import {v, dye, loft, TAU, smooth} from '../scavenger/surfaces.js';

const {sin,cos,abs,PI}=Math;

// The long axis rises away from the narrow waist. Stretch the fibre
// direction with the gland, so the striations comb around its shoulder.
const gland=loft([
  [-2.006,1.244,.003,.003],[-1.942,1.227,.153,.146],[-1.788,1.216,.364,.326],
  [-1.578,1.196,.537,.501],[-1.31,1.122,.673,.638],[-1.035,1.039,.716,.696],
  [-.806,.981,.693,.665],[-.59,.932,.575,.57],[-.451,.863,.423,.389],
  [-.404,.761,.266,.214],[-.29,.71,.141,.122],[-.197,.693,.009,.009]
]);
const plate=loft([
  [-.47,.722,.047,.061],[-.37,.718,.255,.201],[-.298,.693,.361,.265],
  [-.134,.677,.434,.303],[.05,.675,.438,.305],[.238,.681,.398,.303],
  [.4,.688,.381,.309],[.51,.721,.37,.31],[.632,.734,.353,.289],
  [.756,.739,.306,.223],[.853,.719,.206,.151],[.88,.692,0,0]
]);

function abdomen({nacre,skin,fur,random,phone,density},joint) {
  function shell(u,t) {
    const [z,y,w,h]=gland(t);
    const a=TAU*(u-.5), top=cos(a), side=abs(a);
    // Paired scutes fold down around the pearly sac like the edges of a leaf.
    const vein=cos(30*t-3.63*side+.83*sin(3*side+5*t));
    const curl=side+.14*sin(23*t)+.104*vein+.036*cos(a*8+32*t);
    const welt=cos(43*curl+sin(t*16));
    const saddle=smooth(1.17,.98,curl)*smooth(.14,.37,t)*smooth(.94,.78,t);
    const rib=smooth(.1,.77,vein)*saddle;
    const seam=smooth(.08,.255,side);
    const spots=smooth(.27,.064,1-vein+abs(curl-.74)*1.8);
    const dots=smooth(.81,.985,cos(34*t-.58))*smooth(.231,.078,abs(side-1.42+.04*welt));
    const r=1+.009*welt+.024*vein+.074*rib*seam+.024*cos(5*a+2*t);
    const p=v(-sin(a)*w*r,y+top*h*r,z);
    const c=dye(0x8e849f).lerp(dye(0xefd2a1),.44+.31*vein+.21*sin(a*8-t*14))
      .lerp(dye(0x674039),smooth(.225,.053,abs(curl-1.08))*.9)
      .lerp(dye(0x261d2b),saddle).lerp(dye(0x9c4929),rib*.88)
      .lerp(dye(0xf2bc6f),saddle*(1-seam)*(.6+.31*vein))
      .lerp(dye(0xf9ead0),spots*saddle)
      .lerp(dye(0x382237),dots)
      .multiplyScalar((.22+.66*smooth(-.68,.54,top)+.082*welt)*(.25+.75*smooth(.99,.68,t)));
    return [p,c,joint];
  }
  nacre.grid(phone?48:92,phone?35:64,shell,false,3,2);
  fur.guard(shell,2130*density,random,()=>.125,-1,.38);

  // The spinnerets fold back into the narrow end of the gland.
  for(const s of [-1,1]) for(const outer of [0,1]) {
    skin.cord(8,10,t=>{
      const p=v(s*(.055+.078*outer+.048*sin(t*PI)),1.214-.14*t-.129*outer,
        -1.789-(.348-.084*outer)*t);
      const c=dye(0x3c2027).lerp(dye(0xc88749),smooth(.49,.86,t));
      return [p,(.091-.063*t)*(1+.12*cos(t*22)),c];
    },joint);
  }

  // Loose layers of spun filament, including some free tips along the rim.
  for(let i=0;i<182*density;i++) {
    const a=.5+random.pick([-1,1])*random.range(.18,.39), start=random.range(.094,.917);
    const run=Math.min(start-.01,random.range(.057,.232));
    const delta=random.range(-.061,.056), width=random.range(.0012,.0038);
    const c=dye(random.pick([0xfffaeb,0xe6e1ff,0xffddb4])).multiplyScalar(random.range(.67,1.48));
    fur.cord(3,8,t=>{
      const u=a+delta*t+.004*sin(i+t*7);
      const [p]=shell(u,start-t*run);
      const h=sin(PI*t)*.007+(i%6 ? -.009 : .05)*t*t;
      p.x+=sin(u*TAU)*h;
      p.y-=cos(u*TAU)*h;
      return [p,width*sin(t*PI)**.54,c];
    },joint);
  }
}

function eyes({skin,lens,fur,random,density,phone},head,s) {
  for(const [x,y,z,r] of [[.104,.778,.847,.078],[.224,.834,.753,.046],[.303,.721,.69,.038]]) {
    const p=v(x*s,y,z), n=v(x*s*2.7,(y-.695)*3.1,1).normalize();
    const right=v(0,1,0).cross(n).normalize(), up=n.clone().cross(right);
    skin.oval(p,r*1.42,r*1.41,r*1.17,dye(0x170e16),head,14,9);
    skin.cord(6,phone?15:25,t=>{
      const a=t*TAU,h=sin(a);
      const q=p.clone().addScaledVector(n,.621*r)
        .addScaledVector(right,cos(a)*1.102*r).addScaledVector(up,h*1.107*r);
      const c=dye(0x321720).lerp(dye(0xbf7133),.25+.18*h+.18*sin(12*a));
      return [q,r*(.149+.06*h+.018*cos(7*a)),c];
    },head);
    p.addScaledVector(n,.59*r);
    lens.grid(phone?14:28,phone?12:23,(u,t)=>{
      const h=t*PI,w=sin(h)*r;
      const q=p.clone().addScaledVector(right,w*cos(u*TAU))
        .addScaledVector(up,w*sin(u*TAU)).addScaledVector(n,-r*cos(h));
      const iris=smooth(.545,.679,t)*smooth(.769,.71,t);
      const c=dye(0x030611).lerp(dye(0x139985),iris*(.38+.19*cos(u*TAU*13)-.19*sin(u*TAU)))
        .lerp(dye(0x548bae),.22*smooth(.55,1,sin(u*TAU))*smooth(.6,.81,t));
      return [q,c,head];
    });
    const spec=p.clone().addScaledVector(n,r*.851).addScaledVector(up,r*.407).addScaledVector(right,-r*.299);
    lens.oval(spec,r*.165,r*.121,r*.119,dye(0xe4ffff).multiplyScalar(4),head,7,5);
    spec.addScaledVector(right,r*.394).addScaledVector(up,r*.064);
    lens.oval(spec,r*.079,r*.079,r*.094,dye(0xd0ffff).multiplyScalar(3),head,5,4);
  }

  // A pair of swept crests shelters the lens cluster. Long bristles stream
  // back from the high point, away from the little lateral eyes.
  function brow(u,t) {
    const a=TAU*u, k=sin(t*PI)**.65;
    const p=v(s*(.005+.298*t)+.079*k*cos(a),.839+.167*t+.091*k*sin(a),
      .854-.309*t+.073*k*(s*cos(a)+sin(a)));
    const edge=smooth(.45,.95,sin(a)*.67+s*cos(a)*.52);
    const c=dye(0x291822).lerp(dye(0xbe5d29),(.34+.22*cos(a*7))*(1-t))
      .lerp(dye(0xe4b877),edge*(.47+.249*sin(t*16))).multiplyScalar(.62+.19*cos(18*t));
    return [p,c,head];
  }
  skin.grid(13,16,brow,true,1,1);
  fur.guard((u,t)=>brow(1-u,t),348*density,random,()=>.107,1);
}

export function carapace(rig) {
  const {joint,skin,fur,lens,phone,density,random}=rig;
  const breast=joint('Sternum',v(0,.68,0));
  const tail=joint('Silk gland',v(0,.704,-.314),breast);
  const head=joint('Clypeus',v(0,.69,.404),breast);
  abdomen(rig,tail.slot);

  function chitin(u,t) {
    const [z,y,w,h]=plate(t);
    const a=TAU*(u-.5), top=cos(a), side=-sin(a);
    const band=cos(39*z+4*top+cos(a*5)*.24);
    const keel=smooth(.87,1,top)*cos(18*a);
    const seam=smooth(.36,.195,abs(top-.02));
    const ridge=smooth(.223,.047,abs(abs(a)-.78+.21*cos(z*12)));
    const k=1+.067*band*smooth(.56,.17,z)+.073*keel-.089*seam+.051*ridge;
    const p=v(w*side*k,y+top*h*k,z);
    const fleck=sin(46*a+78*t)*cos(93*a-102*t);
    const c=dye(0x21131f).lerp(dye(0x66323a),.44+.32*band+.21*fleck)
      .lerp(dye(0xc25727),.25*seam+.37*smooth(.42,1,keel))
      .lerp(dye(0xf2bc68),ridge*(.54+.26*band+.19*fleck))
      .multiplyScalar(.31+.72*smooth(-.62,.8,top));
    return [p,c,breast.slot,head.slot,smooth(.308,.533,z)];
  }
  skin.grid(phone?32:60,phone?33:61,chitin,false,2,2);
  fur.guard(chitin,2710*density,random,p=>.132*smooth(.812,.634,p.z),-1,.64);
  // The lip remains in shadow until the fangs part.
  skin.grid(14,12,(u,t)=>{
    const a=TAU*u, k=sin(PI*t)**.54;
    const p=v(.117*k*cos(a),.512+.186*t,.814-.066*k*sin(a));
    const c=dye(0x190f1c).lerp(dye(0x8e3923),(.32+.26*cos(a*7))*t);
    return [p,c,head.slot];
  },false,1,1);
  const jaws=[];
  for(const s of [-1,1]) {
    eyes(rig,head.slot,s);
    const fang=joint('Chelicera',v(s*.115,.638,.782),head);
    const palp=joint('Pedipalp',v(s*.266,.635,.613),head);
    function brush(u,t) {
      const a=TAU*u, ridge=cos(a*7+t*4*s), r=.118*sin(PI*t)**.54*(1+.072*ridge);
      const p=v(s*(.102+.046*sin(PI*t))+r*cos(a),.696-.227*t+.52*r*sin(a),
        .743+.177*t+.82*r*sin(a));
      const c=dye(0x231422).lerp(dye(0xad4f29),.39+.29*ridge+.19*sin(t*14))
        .lerp(dye(0xe4b374),smooth(.59,1,ridge)*smooth(.03,.94,t)*.54);
      return [p,c,fang.slot];
    }
    skin.grid(18,15,brush,false,1,1);
    fur.guard(brush,density*291,random,()=>.099,1,.43);
    const hook=loft([[.129,.56,.854,.056],[.16,.517,.934,.067],
      [.17,.466,.987,.057],[.166,.386,1.036,.046],[.139,.317,1.073,.032],
      [.093,.268,1.084,.017],[.038,.246,1.079,0]]);
    const edge=t=>{const [x,y,z]=hook(t); return v(x*s,y,z)};
    lens.grid(phone?11:20,19,(u,t)=>{
      const a=TAU*u, flute=sin(a*5+2*s*t);
      const r=hook(t)[3]*(1+.076*flute+.061*sin(t*41)*(1-t));
      const p=edge(t).add(v(r*cos(a),r*(.72-.93*t)*sin(a),r*.88*sin(a)));
      const c=dye(0x271323).lerp(dye(0xac3210),smooth(.21,.56,t+.084*flute))
        .lerp(dye(0xffbc53),smooth(.48,.97,t+.135*sin(a))).lerp(dye(0xffefbb),t**6)
        .multiplyScalar(.81+.19*flute);
      return [p,c,fang.slot];
    });
    for(let i=0;i<4;i++) {
      const t=.278+i*.093;
      lens.cord(5,3,k=>{
        const p=edge(t).add(v(-s*(.035+k*.048),-.013*k,.026*k*k));
        return [p,.016*(1-k),dye(0x962d10).lerp(dye(0xe39961),k)];
      },fang.slot);
    }
    const finger=loft([[.238,.647,.598,.057],[.343,.632,.684,.067],[.411,.592,.792,.054],
      [.423,.511,.883,.063],[.393,.401,.948,.033],[.316,.337,.956,.022],[.241,.369,.97,0]]);
    function tuft(u,t) {
      const [x,y,z,r]=finger(t), a=u*TAU;
      const p=v(s*x+r*cos(a),y+.63*r*sin(a),z+.87*r*sin(a));
      const c=dye(0x322033).lerp(dye(0xcb632b),.33+.18*sin(5*a))
        .lerp(dye(0xf6c987),smooth(.138,.024,abs(t-.37))*.72)
        .lerp(dye(0x171420),smooth(.52,.85,t));
      return [p,c,palp.slot];
    }
    skin.grid(11,17,tuft,false,1,1);
    fur.guard(tuft,density*249,random,(_,t)=>.094*smooth(.85,.58,t),1,.42);
    // Keep the bite test on this very hook, including its animated opening.
    const probes=[.28,.72,1].map(t=>edge(t).sub(fang.rest));
    jaws.push({s,fang,palp,probes,points:probes.map(()=>v()),last:v()});
  }

  return {jaws,breast,pose(a) {
    const {time,side,impact,coil,flight,land,down,look,slope,breath,rise,alert,raise,roll}=a;
    const twitch=a.state==='listen'?smooth(.54,1,sin(time*2.6))*sin(time*17):0;
    breast.position.y=.68+rise;
    breast.position.x=.061*roll;
    breast.rotation.set(slope*.67-.094*alert-.288*raise-.088*flight+.125*land-.039*down,0,
      side*(.27*impact+.46*down)+.023*sin(time*3.1)-.113*roll);
    tail.rotation.set(.041*breath+.207*coil-.177*flight+.117*land+.14*down,
      .048*sin(time*1.48)-side*(.29*impact+.172*down)-.138*roll,-.38*down*side);
    tail.scale.set(1+.022*breath+.064*coil,1+.017*breath+.047*coil,1-.077*coil);
    head.rotation.set(.042*sin(time*2.7)-.113*alert+.122*raise-.078*flight+.271*impact-.172*down,
      look+.031*sin(time*1.83)+side*.36*impact,.12*impact*side-.14*look+.042*roll+.049*twitch);
    for(const {s,fang,palp,points,last,probes} of jaws) {
      const feel=sin(13*time+s)*smooth(.18,.96,sin(time*3.71+s));
      palp.rotation.set(.15*sin(time*6+s)+.32*feel-.69*raise+.224*land,
        s*(.154*sin(time*3.5)+.35*raise+.41*flight),s*(.21*alert+.32*down));
      fang.rotation.set(-.031-.278*raise-.624*flight-.12*land,
        s*(.025+.26*raise-.118*flight),s*(.068*sin(time*3+s)+.33*raise+.21*down));
      last.copy(points[2]);
      fang.updateWorldMatrix(true,false);
      for(let i=0;i<points.length;i++) points[i].copy(probes[i]).applyMatrix4(fang.matrixWorld);
    }
  }};
}
