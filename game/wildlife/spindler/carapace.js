import {v, dye, loft, TAU, smooth} from '../scavenger/surfaces.js';

const {sin,cos,abs,PI}=Math;

// The long axis rises away from the narrow waist. Stretch the fibre
// direction with the gland, so the striations comb around its shoulder.
const gland=loft([
  [-1.89,1.31,.003,.003],[-1.85,1.26,.158,.18],[-1.77,1.219,.334,.322],
  [-1.578,1.141,.51,.504],[-1.31,1.066,.631,.615],[-1.035,.989,.692,.662],
  [-.806,.936,.682,.642],[-.59,.898,.586,.575],[-.417,.842,.444,.432],
  [-.313,.782,.279,.238],[-.239,.71,.132,.102],[-.197,.693,.009,.009]
]);
const plate=loft([
  [-.47,.722,.047,.061],[-.37,.718,.203,.196],[-.298,.693,.303,.235],
  [-.134,.677,.369,.27],[.05,.675,.379,.256],[.238,.681,.348,.237],
  [.4,.688,.302,.218],[.51,.7,.278,.232],[.632,.722,.261,.238],
  [.756,.717,.22,.187],[.827,.704,.158,.145],[.852,.687,.016,.017]
]);

function abdomen({nacre,fur,random,phone,density},joint) {
  function shell(u,t) {
    const [z,y,w,h]=gland(t);
    const a=TAU*(u-.5), top=cos(a);
    const curl=a+.24*sin(t*7+a)+.086*sin(t*11+3*a);
    const welt=cos(17*curl+4.6*sin(t*5)+.46*cos(9*a-16*t));
    const fold=cos(8*a+5*t);
    const swirl=sin(5*curl-11*t+sin(7*t+2*a)*2+.33*welt);
    const blue=smooth(-.62,.92,swirl);
    const peach=smooth(.3,1,sin(3*a+11*t+swirl*2));
    const r=1+.006*welt+.011*fold+.008*swirl;
    const p=v(-sin(a)*w*r,y+top*h*r,z);
    const c=dye(0xf8deb2).lerp(dye(0xa286c4),blue*.91)
      .lerp(dye(0xec986f),peach*.68).lerp(dye(0x80b6d2),smooth(.39,1,fold)*blue*.48)
      .lerp(dye(0xfff8ea),.213+.19*smooth(.28,.99,welt))
      .multiplyScalar((.46+.47*smooth(-.8,.61,top)+.06*welt)*(.42+.58*smooth(.99,.68,t)));
    return [p,c,joint];
  }
  nacre.grid(phone?40:76,phone?30:56,shell,false,3,2);
  fur.guard(shell,2130*density,random,()=>.113,-1,.37);

  // Loose layers of spun filament, including some free tips along the rim.
  for(let i=0;i<244*density;i++) {
    const a=random(), start=random.range(.08,.926);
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

function eyes({skin,lens,phone},head,s) {
  for(const [x,y,z,r] of [[.069,.827,.791,.052],[.061,.722,.841,.045],[.165,.774,.775,.028]]) {
    const p=v(x*s,y,z), n=v(x*s*3.1,(y-.676)*3.2,1).normalize();
    const right=v(0,1,0).cross(n).normalize(), up=n.clone().cross(right);
    skin.oval(p,r*1.41,r*1.36,r*1.17,dye(0x281a1c),head,11,7);
    skin.cord(5,phone?12:19,t=>{
      const q=p.clone().addScaledVector(n,.63*r)
        .addScaledVector(right,cos(t*TAU)*1.07*r).addScaledVector(up,sin(t*TAU)*1.07*r);
      return [q,r*.095,dye(0x956949)];
    },head);
    p.addScaledVector(n,.69*r);
    lens.grid(phone?12:20,phone?9:15,(u,t)=>{
      const h=t*PI,w=sin(h)*r;
      const q=p.clone().addScaledVector(right,w*cos(u*TAU))
        .addScaledVector(up,w*sin(u*TAU)).addScaledVector(n,-r*cos(h));
      const iris=smooth(.514,.661,t)*smooth(.854,.711,t);
      const c=dye(0x06121b).lerp(dye(0x10baa9),iris*(.54+.28*sin(u*TAU*7)+.096*sin(u*TAU*9)))
        .lerp(dye(0x519dc8),.32*smooth(.45,.94,sin(u*TAU))*smooth(.55,.77,t));
      return [q,c,head];
    });
    const spec=p.clone().addScaledVector(n,r*.851).addScaledVector(up,r*.407).addScaledVector(right,-r*.299);
    lens.oval(spec,r*.23,r*.158,r*.146,dye(0xe4ffff).multiplyScalar(5),head,7,5);
    spec.addScaledVector(right,r*.394).addScaledVector(up,r*.064);
    lens.oval(spec,r*.079,r*.079,r*.094,dye(0xd0ffff).multiplyScalar(3),head,5,4);
  }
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
    const band=cos(39*z+4*top+sin(a*5)*.24);
    const keel=smooth(.87,1,top)*cos(24*a);
    const seam=smooth(.36,.195,abs(top-.02));
    const k=1+.052*band*smooth(.56,.17,z)+.056*keel-.089*seam;
    const p=v(w*side*k,y+top*h*k,z);
    const fleck=sin(46*a+78*t)*cos(93*a-102*t);
    const c=dye(0x20161f).lerp(dye(0x593a46),.42+.32*band+.21*fleck)
      .lerp(dye(0xc38356),.27*seam+.23*smooth(.42,1,keel))
      .multiplyScalar(.48+.72*smooth(-.62,.8,top));
    return [p,c,breast.slot,head.slot,smooth(.308,.533,z)];
  }
  skin.grid(phone?26:44,phone?30:58,chitin,false,2,2);
  fur.guard(chitin,1710*density,random,p=>.093*smooth(.812,.674,p.z),-1,.64);
  const jaws=[];
  for(const s of [-1,1]) {
    eyes(rig,head.slot,s);
    const fang=joint('Chelicera',v(s*.108,.638,.762),head);
    const palp=joint('Pedipalp',v(s*.211,.635,.613),head);
    function brush(u,t) {
      const a=TAU*u, r=.083*sin(PI*t)**.54;
      const p=v(s*(.108+.028*sin(PI*t))+r*cos(a),.68-.19*t+.48*r*sin(a),
        .756+.131*t+.87*r*sin(a));
      const c=dye(0x251920).lerp(dye(0xa67250),.37+.24*cos(a*5)+.13*sin(t*14));
      return [p,c,fang.slot];
    }
    skin.grid(13,11,brush,false,1,1);
    fur.guard(brush,density*148,random,()=>.074,1,.48);
    const hook=loft([[.117,.566,.839,.047],[.127,.519,.893,.054],
      [.137,.476,.948,.044],[.132,.418,.986,.037],[.113,.359,1.008,.026],
      [.077,.317,1.022,.014],[.043,.288,1.029,0]]);
    const edge=t=>{const [x,y,z]=hook(t); return v(x*s,y,z)};
    lens.cord(phone?9:15,17,t=>[edge(t),hook(t)[3]*(.92+.035*sin(26*t)),
      dye(0x582620).lerp(dye(0xc2521c),smooth(.12,.34,t)).lerp(dye(0xef913c),t**3)],fang.slot);
    const finger=loft([[.207,.647,.598,.045],[.269,.621,.684,.052],[.31,.566,.762,.043],
      [.323,.494,.802,.041],[.318,.407,.848,.025],[.276,.345,.861,.014],[.235,.323,.882,0]]);
    function tuft(u,t) {
      const [x,y,z,r]=finger(t), a=u*TAU;
      const p=v(s*x+r*cos(a),y+.63*r*sin(a),z+.87*r*sin(a));
      return [p,dye(0x805448).lerp(dye(0x241720),t*t),palp.slot];
    }
    skin.grid(9,13,tuft,false,1,1);
    fur.guard(tuft,density*174,random,()=>.064,1,.42);
    // Keep the bite test on this very hook, including its animated opening.
    const probes=[.28,.72,1].map(t=>edge(t).sub(fang.rest));
    jaws.push({s,fang,palp,probes,points:probes.map(()=>v()),last:v()});
  }

  return {jaws,breast,pose(a) {
    const {time,side,impact,coil,flight,land,down,look,slope,breath,rise}=a;
    breast.position.y=.68+rise;
    breast.rotation.set(slope*.67+.095*coil-.124*flight+.118*land-.039*down,0,
      side*(.27*impact+.46*down)+.023*sin(time*3.1));
    tail.rotation.set(.044*breath+.091*coil-.089*flight+.14*down,
      .028*sin(time*1.48)-side*(.29*impact+.172*down),-.38*down*side);
    tail.scale.set(1+.016*breath+.036*coil,1+.012*breath+.038*coil,1-.041*coil);
    head.rotation.set(.036*sin(time*2.7)-.411*coil-.117*flight+.271*impact-.172*down,
      look+.031*sin(time*1.83)+side*.36*impact,.12*impact*side);
    for(const {s,fang,palp,points,last,probes} of jaws) {
      palp.rotation.set(.131*sin(time*6+s)-.95*coil+.224*land,
        s*(.138*sin(time*3.5)+.24*coil+.33*flight),s*.32*down);
      fang.rotation.set(-.04-.389*coil-.69*flight-.12*land,
        s*(.042+.27*coil-.094*flight),s*(.071*sin(time*3+s)+.37*coil+.26*down));
      last.copy(points[2]);
      fang.updateWorldMatrix(true,false);
      for(let i=0;i<points.length;i++) points[i].copy(probes[i]).applyMatrix4(fang.matrixWorld);
    }
  }};
}
