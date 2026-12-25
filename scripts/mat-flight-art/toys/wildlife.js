// Two of the game's own animals as toys. The barkjaw is a shaggy ox that carries
// bark-covered tusks around its mouth, the snowkeel swims through deep snow with
// a shark's fin on its back. Their faces look along +z, the ground is y=0.
import {egg,ball,limb,blend,carve,overlap,half,bump,dye,twin,pose,strew,tint,ease,lerp,rgb,noise,Rand} from '../clay.js';
import {all,solid,glass,stick,trail,eye,cheeks,laugh} from './face.js';

const {hypot,min,max,abs,cos,sin}=Math;
const set=(o,c)=>{ o[0]=c[0]; o[1]=c[1]; o[2]=c[2]; };
const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const slope=(n,[x,y,z])=>{ const e=.004, g=[n.d(x+e,y,z)-n.d(x-e,y,z),n.d(x,y+e,z)-n.d(x,y-e,z),n.d(x,y,z+e)-n.d(x,y,z-e)], s=hypot(...g)||1; return g.map(v=>v/s); };
const onto=(n,p)=>{ for(let i=0;i<8;i++) { const g=slope(n,p), d=n.d(...p); p=p.map((v,j)=>v-g[j]*d*.9); } return p; };

// One thick lock of hair. It grows out of a body, lies the way it is combed and
// hangs free where the body curves in below it, unless it clings.
const girth=[.50,.94,1.05,.92,.56,.08];
function lock(n,root,comb,len,r,paint,cling=false) {
  const points=[], last=girth.length-1; let p=root;
  girth.forEach((w,i)=>{
    const out=slope(n,p), way=comb(...p), away=way[0]*out[0]+way[1]*out[1]+way[2]*out[2], lies=cling || away<0;
    points.push([...p.map((v,j)=>v+out[j]*r*(.05+.17*i)),r*w]);
    const go=way.map((v,j)=>v-(lies ? out[j]*away : 0)), l=hypot(...go)||1;
    p=p.map((v,j)=>v+go[j]/l*len/last);
    if(lies) { const d=n.d(...p); p=p.map((v,j)=>v-out[j]*d); }
  });
  return limb(points,paint,2);
}
// Dark at the root and sunny at the tip, so that every lock shows.
const strand=(root,main,tip)=>(x,y,z,o,t)=>{ set(o,main); tint(o,root,ease(.45,.05,t)*.75); tint(o,tip,ease(.45,.95,t)*.7); };

export function barkjaw() {
  const deep=rgb(0x5a2113), coat=rgb(0x96401f), glow=rgb(0xcf6a2c), tan=rgb(0xcd7a3e), pale=rgb(0xfad2a2);
  const gold=rgb(0xe88b32), straw=rgb(0xffbe62), horn=rgb(0x46302c), r=Rand(12);

  // High shoulders, lower hips and hair that falls to both sides of the back.
  const core=blend(.2,egg([0,.93,.02],[.47,.42,.43],deep),egg([0,.79,-.40],[.44,.37,.46],deep));
  const seen=[-.46,.26,.85], roots=strew(core,{seed:3,gap:.135,size:.078,keep:(...p)=>{ const o=slope(core,p); return p[1]>.52 && o[0]*seen[0]+o[1]*seen[1]+o[2]*seen[2]>-.35; }});
  const hair=roots.map(([x,y,z,w])=>{
    const main=mix(coat,r()<.5 ? glow : deep,r()*.42);
    return lock(core,[x,y,z],(a,b,c)=>[a*1.2,-1,-.22],y<.7 ? .28 : .36,w,strand(deep,main,mix(main,glow,.7)));
  });
  const leg=(x,z)=>limb([[x,.62,z,.18],[x,.32,z+.01,.150],[x,.17,z+.02,.150]],(a,b,c,o)=>{ set(o,coat); tint(o,tan,ease(.42,.22,b)); });
  const hoof=(x,z)=>blend(.006,...[-1,1].map(s=>overlap(.03,egg([x+s*.076,.085,z+.060],[.085,.125,.155],horn),half([0,-1,0],0))));
  const stand=[[-.27,.38],[.27,.38],[-.25,-.58],[.25,-.58]], yaw=[0,.42,0];
  const body=[solid(blend({k:.02,soft:.006},core,...hair),{cell:.014,rough:.46}),
    solid(blend(.02,...stand.map(p=>leg(...p))),{cell:.015}),solid(blend(.002,...stand.map(p=>hoof(...p))),{cell:.011,rough:.24})];

  // The face: broad and soft, with a big ox nose.
  const skull=blend(.15,egg([0,.06,0],[.46,.43,.42],tan),egg([0,-.17,.22],[.32,.235,.28],tan));
  const mask=dye(skull,(x,y,z,o)=>{ tint(o,pale,(1-ease(.26,.38,hypot(x*.88,(y+.22)*1.25)))*ease(0,.2,z)); cheeks(.37,-.07,.10,.85)(x,y,z,o); });
  const face=laugh(mask,0,-.255,.175,.150,{deep:.15,curl:.8,soft:.45});
  const comb=(x,y,z)=>[x*1.7,-1+max(0,y)*1.2,-.15];
  const mane=strew(skull,{seed:9,gap:.125,size:.074,keep:(x,y,z)=>z>-.26 && (hypot(x*.94,y<0 ? y*.86 : y)>.385 || z<.02) && !(abs(x)<.30 && y>.2 && z>.02)}).map(([x,y,z,w])=>{
    const main=mix(coat,r()<.6 ? glow : deep,r()*.45);
    return lock(skull,[x,y,z],comb,y<-.2 ? .19 : .32,w,strand(deep,main,mix(main,glow,.8)));
  });
  // A golden forelock, parted above the eyes.
  const front=[[-.01,-.02,.55],[.08,-.03,.47],[-.13,-.02,.45],[.16,-.01,.49],[-.25,.0,.38],[.26,.01,.38],[.01,.10,.36],[-.10,.10,.33],[.11,.11,.32],[-.20,.10,.27],[.21,.10,.28]];
  const lick=front.map(([x,z,len],i)=>lock(skull,onto(skull,[x,.50-x*x,z]),(a,b,c)=>[a*1.5,-(.25+c*3),1-c*2.2],len,.072,strand(rgb(0xa84c1a),i%3 ? gold : mix(gold,straw,.35),straw),true));

  // Tusks clad in bark, opened wide like a hug, with rounded golden tips.
  const brown=rgb(0x5f3d2b), plate=rgb(0xbd8a4c), knuckle=rgb(0xe59a86), tip=rgb(0xffdc85);
  const bark=(x,y,z,o,t)=>{ set(o,brown); tint(o,plate,ease(.0,.3,noise(x*9+y*4,y*20,z*9))*.5); tint(o,knuckle,1-ease(.17,.22,t)); tint(o,tip,ease(.76,.82,t)); };
  const upper=limb([[.25,-.17,.30,.085],[.42,-.19,.42,.105],[.58,-.10,.52,.108],[.62,.06,.58,.080],[.55,.19,.62,.030]],bark);
  const lower=limb([[.20,-.33,.28,.072],[.33,-.42,.39,.086],[.47,-.45,.45,.086],[.57,-.37,.48,.062],[.59,-.27,.49,.026]],bark);
  const nose=blend(.05,egg([0,0,0],[.205,.115,.095],rgb(0x8d6a68)),egg([0,-.075,-.01],[.10,.07,.075],rgb(0x8d6a68)));
  const pits=twin(pose(egg([0,0,0],[.050,.036,.06],rgb(0x3b2226)),[.098,.005,.080],[0,.35,-.45]));
  const head=[solid(blend({k:.016,soft:.006},face,...mane,...lick),{cell:.013,rough:.42}),
    solid(blend(.001,twin(upper),twin(lower)),{cell:.012}),
    solid(stick(skull,0,-.045,carve(.02,nose,pits),{straight:.35}),{cell:.009,rough:.26})];
  for(const s of [-1,1]) head.push(solid(stick(skull,s*.215,.125,eye(.136,.168,{look:[-s*.10,-.03],glow:rgb(0xe8821e)}),{straight:.5,sink:.004}),glass));
  return [...all(body,[0,0,0],yaw),...all(head,[.21,.93,.50],[-.15,.03,-.03],1.17)];
}

export function snowkeel() {
  const slate=rgb(0x77738a), dusk=rgb(0x4a4560), cream=rgb(0xfff4e6), claw=rgb(0xffedc6), pink=rgb(0xff6f80), blush=rgb(0xf3c3bb);
  const short=(n,amp,f)=>bump(n,amp*1.6,(x,y,z)=>amp*(noise(x*f,y*f*.6,z*f)+.5*noise(x*f*2.1+5,y*f*1.3,z*f*2.1)));

  // The back rises out of the snow and carries the fin, swept back like a shark's.
  const hide=(x,y,z,o)=>{ set(o,slate); tint(o,dusk,ease(.40,.66,y)*.5); tint(o,cream,ease(.29,.20,y+.03*sin(z*9))); };
  const back=limb([[0,.18,.40,.30],[0,.24,.08,.38],[0,.14,-.32,.36],[0,-.18,-.66,.25],[0,-.48,-.84,.14]],hide);
  const wheel=(y0,z0,R)=>({d:(x,y,z)=>hypot(y-y0,z-z0)-R,c(){},lo:[-.2,y0-R,z0-R],hi:[.2,y0+R,z0+R]});
  const plate={d:(x,y,z)=>max(abs(x)-lerp(.120,.050,ease(.55,1.35,y)),-.65-z),c:(x,y,z,o)=>{ set(o,dusk); tint(o,slate,ease(.78,.52,y)*.8); },lo:[-.13,.05,-.65],hi:[.13,1.5,.55]};
  const fin=overlap(.09,plate,carve(.05,wheel(.27,-.70,1.12),wheel(.99,-1.02,.63)));
  const body=[solid(blend({k:.12,soft:.03},back,fin),{cell:.014})];

  // A mole's face: pointed, whiskerless and very pleased.
  const fur=(x,y,z,o)=>{ set(o,cream); };
  const skull=blend(.16,egg([0,.05,0],[.45,.41,.42],fur),twin(ball([.25,-.14,.14],.23,fur)),limb([[0,-.14,.22,.250],[0,-.15,.50,.165],[0,-.120,.78,.108]],fur));
  const mask=dye(short(skull,.006,12),(x,y,z,o)=>{
    const hood=y-.30-.16*ease(0,.34,abs(x))+.55*max(0,-z)+.10*ease(.10,0,abs(x));
    tint(o,slate,ease(-.035,.035,hood)); tint(o,blush,ease(.46,.74,z)*.75); cheeks(.36,-.10,.10,.8)(x,y,z,o);
  });
  // The smile sits on the underside of the snout, so it is pressed in at that slant.
  const under=.55, face=pose(laugh(pose(mask,[0,0,0],[-under,0,0]),.02,-.045,.185,.165,{deep:.15,curl:.8,soft:.42}),[0,0,0],[under,0,0]);
  const head=[solid(face,{cell:.013}),solid(stick(skull,0,-.105,egg([0,0,0],[.118,.096,.085],pink),{straight:.4,sink:.01}),{cell:.008,rough:.2})];
  for(const s of [-1,1]) {
    head.push(solid(stick(skull,s*.205,.135,eye(.126,.155,{look:[.10-s*.07,-.03]}),{straight:.45,sink:.006}),glass));
    head.push(solid(trail(skull,[[s*.13,.325,.006],[s*.205,.352,.016],[s*.28,.325,.006]],dusk,.004),{cell:.007}));
  }

  // Digging hands, broad as spades, with blunt claws.
  const fan=[-2,-1,0,1,2].map(i=>i*.36), at=(a,r,y,w)=>[sin(a)*r,y,cos(a)*r,w];
  const hand=blend(.045,egg([0,.05,-.03],[.200,.115,.175],dusk),...fan.map(a=>limb([at(a,.10,.055,.068),at(a,.245,.050,.062)],dusk,1)));
  const claws=blend(.001,...fan.map(a=>limb([at(a,.25,.060,.056),at(a,.33,.050,.050),at(a,.395,.020,.030)],claw,3)));
  const arm=(from,to)=>limb([[...from,.19],[(from[0]+to[0])/2,(from[1]+to[1])/2+.07,(from[2]+to[2])/2,.165],[...to,.13]],(x,y,z,o,t)=>{ set(o,slate); tint(o,dusk,ease(.2,.7,t)); });
  const paw=(place,turn)=>all([solid(hand,{cell:.011}),solid(claws,{cell:.008,rough:.24})],place,turn,1.05);
  const left=[-.88,.05,.36], right=[.10,.05,.52];
  return [...all(body,[.07,0,-.06],[0,-1.05,0]),...all(head,[-.38,.63,.31],[-.33,-.36,.05]),
    solid(blend(.02,egg([-.38,.16,.18],[.37,.36,.30],cream),arm([-.58,.22,.16],[left[0]+.02,left[1]+.09,left[2]-.10]),arm([-.14,.22,.20],[right[0]-.02,right[1]+.09,right[2]-.12])),{cell:.014}),
    ...paw(left,[.16,-.42,.10]),...paw(right,[.16,.16,-.05])];
}
