// Three friends, three speeds: a sleepy tortoise, a hopping rabbit and a
// cheetah at full stretch. They walk along +z; the camera stands at their right.
import {egg,ball,brick,limb,ring,blend,carve,overlap,half,bump,dye,flat,twin,pose,strew,spotted,stroke,tint,ease,rgb,noise} from '../clay.js';
import {solid,glass,stick,trail,eye,lid,cheeks,laugh,ear,toes,cocoa,ivory,rose} from './face.js';

const {hypot,max,min,abs,cos,sin,PI,atan2}=Math;
const size=[512,512];
const all=(solids,at,turn,s)=>solids.map(q=>({...q,node:pose(q.node,at,turn,s),cell:q.cell*(s||1)}));

export function gentle() {
  const skinny=rgb(0xc4d65c), deep=rgb(0x8fb544), pale=rgb(0xe9ec9a), groove=rgb(0x8a4422), plate=rgb(0xee8428), sunny=rgb(0xffb84a), rim=rgb(0xffd787), nail=rgb(0xfff0cf);
  const green=(x,y,z,o)=>{ o[0]=skinny[0]; o[1]=skinny[1]; o[2]=skinny[2]; };

  // Big plump plates laid out like a honeycomb over the dome.
  const seeds=[[0,1,.02],[0,.62,.86],[0,.62,-.86]];
  for(const s of [-1,1]) seeds.push([s*.78,.72,.44],[s*.78,.72,-.42],[s*.72,.30,1.08],[s*.72,.30,-1.06],[s*1.08,.13,.02]);
  for(const s of seeds) { const l=hypot(...s); s.forEach((v,i)=>s[i]=v/l); }
  const C=[0,.55,0], Q=[.86,.82,1.02];
  const edge=(x,y,z)=>{
    x=(x-C[0])/Q[0]; y=(y-C[1])/Q[1]; z=(z-C[2])/Q[2];
    const l=1/(hypot(x,y,z)||1); x*=l; y*=l; z*=l;
    let a=-2, s=null;
    for(const q of seeds) { const d=x*q[0]+y*q[1]+z*q[2]; if(d>a) { a=d; s=q; } }
    let e=9;
    for(const q of seeds) if(q!==s) { const u=s[0]-q[0], v=s[1]-q[1], w=s[2]-q[2]; e=min(e,(x*u+y*v+z*w)/hypot(u,v,w)); }
    return e;
  };
  const dome=bump(egg(C,Q,(x,y,z,o)=>{
    const e=edge(x,y,z); o[0]=groove[0]; o[1]=groove[1]; o[2]=groove[2];
    const c=[...plate]; tint(c,sunny,ease(.12,.36,e)); tint(o,c,ease(.035,.085,e));
  }),.07,(x,y,z)=>{ const e=min(edge(x,y,z)/.24,1); return .07*(1-(1-e)**3); });
  const shell=blend({k:.02,soft:.008},
    overlap(.05,dome,half([0,-1,0],-.50)),
    bump(flat(ring([0,.52,0],.88,.115,rim),1.17),.02,(x,y,z)=>.016*cos(14*atan2(x,z/1.17))));
  const belly=egg([0,.47,0],[.76,.24,.94],rgb(0xf5dc9a));

  const leg=(s,hip,foot,lift=0,tip=0)=>{
    const X=s*.55, sole=pose(blend(.05,egg([0,.02,0],[.215,.14,.25],green),
      ...[-1,0,1].map(i=>egg([i*.118,-.035,.205-abs(i)*.035],[.058,.052,.06],nail))),[X,.12+lift,foot],[tip,0,0]);
    return blend({k:.13,soft:.012},limb([[s*.46,.52,hip,.25],[s*.53,.34,(hip+foot)/2,.215],[X,.18+lift,foot-.02,.19]],green),sole);
  };
  const body=blend({k:.1,soft:.03},belly,
    limb([[0,.60,.62,.30],[0,.74,.98,.27],[0,.92,1.22,.27]],green),
    leg(-1,.60,.94,.07,-.42), leg(1,.56,.44), leg(-1,-.56,-.40), leg(1,-.60,-.88,.02,.2),
    limb([[0,.50,-.9,.13],[0,.46,-1.13,.10],[.03,.42,-1.34,.035]],green));

  // Head, turned a little towards us.
  const freckles=[[-.16,.47,.20,.062],[.05,.52,.10,.075],[-.33,.38,.02,.075],[-.10,.46,-.16,.085],[.22,.45,.12,.055],[-.45,.20,-.12,.065],[-.40,.04,-.24,.05]];
  const skull=dye(blend(.2,egg([0,.05,0],[.50,.47,.47],green),egg([0,-.13,.24],[.40,.27,.30],green),twin(ball([.27,-.13,.15],.21,green))),
    (x,y,z,o)=>{
      tint(o,pale,ease(-.16,-.34,y)*.8); tint(o,deep,ease(.30,.52,y)*.45);
      spotted(freckles,deep,.012)(x,y,z,o);
      cheeks(.38,-.115,.12,.85)(x,y,z,o);
    });
  const smile=trail(skull,[[-.27,-.095,.013],[-.20,-.185,.02],[-.08,-.235,.021],[.08,-.235,.021],[.20,-.185,.02],[.27,-.095,.013]],cocoa,-.002);
  const face=carve(.02,skull,smile);
  const W=.170, H=.202, ex=.225, ey=.125, at={straight:.35,sink:.012}, turn=[-.12,-.52,.05], place=[.02,1.27,1.42];
  const solids=[solid(shell),solid(body),solid(pose(face,place,turn),{cell:.014})];
  for(const s of [-1,1]) {
    solids.push(solid(pose(stick(skull,s*ex,ey,eye(W,H,{look:[-s*.13,-.10]}),at),place,turn),glass));
    solids.push(solid(pose(stick(skull,s*ex,ey,lid(W,H,.52,rgb(0xb4d055),{slope:s*.10,line:.075,edge:rgb(0x6d8c33)}),at),place,turn),{cell:.010}));
    solids.push(solid(pose(twinDot(skull,s*.055,.0,.020,rgb(0x7a9136)),place,turn),{cell:.005}));
  }
  return {size,solids,camera:{turn:57,tilt:11,look:[0,.8,.2],away:11,margin:.03,room:[0,0,.03,0]},floor:{}};
}
const twinDot=(n,x,y,r,paint)=>stick(n,x,y,egg([0,0,0],[r,r*1.1,r*.5],paint));

export function breezy() {
  const fur=rgb(0xf9dcc0), snow=rgb(0xffffff), pink=rgb(0xff97ab), nose=rgb(0xff6f8e);
  const coat=(x,y,z,o)=>{ o[0]=fur[0]; o[1]=fur[1]; o[2]=fur[2]; };
  const fluff=(n,amp,f)=>bump(n,amp*1.5,(x,y,z)=>amp*(noise(x*f,y*f,z*f)+.5*noise(x*f*2.1+9,y*f*2.1,z*f*2.1)));
  const front=(s,up,ahead)=>blend(.07,limb([[s*.25,1.12,.34,.20],[s*.29,.92+up*.5,.66+ahead*.5,.155],[s*.28,.90+up,.90+ahead,.135]],coat),
    toes(egg([s*.28,.91+up,1.00+ahead],[.155,.14,.195],coat),[s*.28,.93+up,1.18+ahead],.052,.10));
  // Long hind feet that have just pushed off.
  const hind=(s,back,up)=>blend(.07,egg([s*.41,.88,-.27],[.27,.40,.45],coat),
    limb([[s*.40,.72,-.40,.26],[s*.42,.60+up*.4,-.72-back*.4,.185],[s*.41,.59+up*.8,-.96-back*.8,.145]],coat),
    toes(limb([[s*.41,.61+up*.8,-.95-back*.8,.145],[s*.42,.42+up,-1.13-back,.165],[s*.42,.20+up,-1.32-back,.178],[s*.42,.10+up,-1.42-back,.170]],coat),[s*.42,.03+up,-1.30-back],.055,.11,.014));
  const body=dye(blend(.11,
    limb([[0,.98,-.34,.51],[0,1.06,-.06,.51],[0,1.20,.22,.44],[0,1.36,.44,.35]],coat),
    front(-1,.02,.10),front(1,-.10,-.06),hind(-1,0,0),hind(1,-.02,.14)),(x,y,z,o)=>{
    // White belly, chest and paws under a warm coat.
    tint(o,snow,ease(1.04,.80,y-z*.42+abs(x)*.25)*ease(-.75,-.35,z)); tint(o,snow,max(ease(.84,.98,z)*ease(1.12,.98,y),ease(.42,.26,y+max(0,z+.4)*2)));
  });
  const tail=fluff(ball([0,1.18,-.88],.27,snow),.032,8.5);

  const puffs=twin(ball([.092,-.155,.44],.142,snow));
  const base=dye(blend(.17,egg([0,.02,0],[.58,.52,.51],coat),twin(ball([.28,-.17,.19],.26,coat)),egg([0,-.32,.27],[.22,.15,.2],snow)),
    (x,y,z,o)=>{ tint(o,snow,ease(.02,-.22,y-z*.12)*ease(-.1,.2,z)); tint(o,snow,(1-ease(.05,.15,abs(x)-.03*(1-y)))*ease(.1,.3,z)); cheeks(.42,-.14,.13,.85)(x,y,z,o); });
  const skull=blend(.07,base,puffs), face=laugh(base,0,-.205,.155,.20,{deep:.15,curl:.5,lip:puffs,melt:.06});
  const place=[0,1.84,.86], turn=[-.02,-.46,-.05], s0=1.08;
  const long=(s,lean,out)=>pose(ear([[0,0,0,.11],[0,.22,-.02,.165],[0,.52,-.08,.195],[0,.82,-.20,.17],[0,1.04,-.34,.10]],coat,pink,{thin:.44,cup:.62}),[s*.19,.42,-.10],[lean,s>0 ? -.10 : -.45,-s*out],1.04);
  const solids=[solid(body),solid(tail,{rough:.6}),solid(pose(blend({k:.06,soft:.01},face,long(-1,-.66,.20),long(1,-.52,.36)),place,turn,s0),{cell:.014})];
  solids.push(solid(pose(stick(skull,0,-.03,blend(.05,egg([0,.012,0],[.082,.048,.052],nose),egg([0,-.022,0],[.042,.042,.047],nose)),{straight:.3}),place,turn,s0),{cell:.008,rough:.25}));
  solids.push(solid(pose(twin(brick([.030,-.292,.475],[.029,.045,.022],.016,snow)),place,turn,s0),{cell:.006,rough:.25}));
  for(const s of [-1,1]) {
    solids.push(solid(pose(stick(skull,s*.258,.085,eye(.146,.182,{look:[-s*.12,-.02]}),{straight:.35,sink:.012}),place,turn,s0),glass));
    solids.push(solid(pose(trail(skull,[[s*.17,.335,.006],[s*.245,.366,.018],[s*.32,.340,.006]],rgb(0xc79a88),.006),place,turn,s0),{cell:.007}));
  }
  return {size,solids:all(solids,[0,.12,0],[-.10,0,0]),camera:{turn:57,tilt:9,look:[0,1.1,0],away:11,margin:.03,room:[0,0,.09,0]},floor:{y:-.10,strength:.40}};
}

export function speedy() {
  const gold=rgb(0xffb02e), honey=rgb(0xf79a1c), cream=rgb(0xfff0d2), dark=rgb(0x5b2c1b);
  const coat=(x,y,z,o)=>{ o[0]=gold[0]; o[1]=gold[1]; o[2]=gold[2]; };
  const reachLeg=(s,up,ahead)=>blend(.08,limb([[s*.22,1.02,.42,.26],[s*.28,.92+up*.4,.84,.175],[s*.28,.84+up*.8,1.18+ahead*.6,.135],[s*.27,.80+up,1.44+ahead,.125]],coat),
    toes(egg([s*.27,.79+up,1.57+ahead],[.17,.145,.205],coat),[s*.27,.81+up,1.76+ahead],.058,.11,.016));
  const pushLeg=(s,up,back)=>blend(.07,egg([s*.30,1.0,-.52],[.25,.37,.41],coat),
    limb([[s*.27,.88,-.70,.25],[s*.31,.70+up*.3,-1.02,.18],[s*.30,.64+up*.7,-1.32-back*.6,.128],[s*.29,.49+up,-1.58-back,.12]],coat),
    egg([s*.29,.44+up,-1.67-back],[.145,.15,.175],coat));
  const trunk=blend(.11,limb([[0,1.05,-.56,.36],[0,1.13,-.22,.285],[0,1.05,.12,.35],[0,1.07,.38,.39],[0,1.28,.64,.31]],coat),
    twin(egg([.24,1.04,.40],[.22,.30,.30],coat)),reachLeg(-1,.08,.10),reachLeg(1,-.24,-.12),pushLeg(-1,0,0),pushLeg(1,.20,.08));
  const plain=dye(trunk,(x,y,z,o)=>{ tint(o,honey,ease(1.24,1.46,y)*.6); tint(o,cream,ease(.86,.68,y+.10*abs(z))*ease(.85,.5,abs(z))); });
  const dots=strew(trunk,{seed:7,gap:.235,size:.070,keep:(x,y,z)=>(y>.86 || abs(z)>.7) && !(z>.6 && abs(x)<.27 && y>1.0) && z<1.34 && z>-1.4});
  const body=dye(plain,spotted(dots,dark));
  const tail=limb([[0,1.16,-.82,.12],[0,1.34,-1.12,.115],[0,1.68,-1.28,.115],[0,2.02,-1.40,.128],[0,2.22,-1.68,.145],[0,2.14,-1.96,.13]],(x,y,z,o,t)=>{
    coat(x,y,z,o);
    for(const a of [.50,.66,.82]) tint(o,dark,1-ease(.032,.042,abs(t-a)));
    tint(o,cream,ease(.905,.915,t));
  },9);

  const puffs=twin(ball([.108,-.150,.42],.160,cream));
  const base=dye(blend(.15,egg([0,.04,0],[.55,.50,.49],coat),twin(ball([.28,-.15,.17],.235,coat)),egg([0,.01,.35],[.13,.14,.2],coat),egg([0,-.33,.26],[.22,.15,.2],cream)),
    (x,y,z,o)=>{
      const X=abs(x);
      tint(o,cream,(1-ease(.23,.31,hypot(X-.12,(y+.24)*1.05)))*ease(0,.15,z));
      tint(o,cream,(1-ease(.13,.18,hypot(X-.25,(y-.27)*1.3)))*ease(0,.15,z)*.85);
      cheeks(.42,-.13,.12,.6)(x,y,z,o);
    });
  const skull=blend(.08,base,puffs);
  const crown=strew(skull,{seed:3,gap:.155,size:.040,keep:(x,y,z)=>y>.32 && z<.30 && (z>.02 || y>.42) && abs(x)<.42});
  const tears=(x,y,z,o)=>{ if(z>.1 && o[0]>.3) tint(o,dark,1-ease(.021,.031,stroke(abs(x),y,[[.150,-.01],[.190,-.095],[.262,-.185],[.290,-.285]]))); };
  const face=dye(laugh(dye(base,spotted(crown,dark,.009)),0,-.215,.20,.27,{deep:.19,curl:.7,lip:puffs,melt:.05,soft:.36}),tears);
  const place=[0,1.74,1.02], turn=[-.02,-.50,-.05], s0=1.2;
  const round=s=>pose(ear([[0,0,0,.12],[0,.12,-.015,.18],[0,.24,-.05,.15]],(x,y,z,o)=>{ coat(x,y,z,o); tint(o,dark,ease(.02,-.03,z)*ease(.06,.12,y)); },cream,{thin:.5,cup:.66}),[s*.345,.34,-.06],[-.40,-s*.30,-s*.62]);
  const solids=[solid(body,{cell:.015}),solid(tail),solid(pose(blend({k:.05,soft:.008},face,round(-1),round(1)),place,turn,s0),{cell:.014})];
  solids.push(solid(pose(stick(skull,0,.01,blend(.06,egg([0,.02,0],[.108,.058,.06],rgb(0x4b2226)),egg([0,-.028,0],[.05,.05,.055],rgb(0x4b2226))),{straight:.3}),place,turn,s0),{cell:.008,rough:.22}));
  for(const s of [-1,1]) {
    solids.push(solid(pose(stick(skull,s*.250,.105,eye(.146,.180,{look:[-s*.12,.0]}),{straight:.35,sink:.012}),place,turn,s0),glass));
    solids.push(solid(pose(trail(skull,[[s*.165,.352,.007],[s*.25,.382,.021],[s*.335,.345,.007]],dark,.006),place,turn,s0),{cell:.007}));
  }
  // A puff of dust where the hind paws took off.
  const dust=rgb(0xfff7ea);
  const lift=all(solids,[0,.1,0],[-.17,0,0]);
  lift.push(solid(blend(.09,ball([-.32,.0,-1.14],.13,dust),ball([-.34,.03,-1.38],.19,dust),ball([-.30,.02,-1.66],.14,dust),ball([-.12,-.02,-1.30],.15,dust)),{rough:.7}));
  lift.push(solid(blend(.05,ball([-.30,.06,-2.02],.10,dust),ball([-.30,.02,-2.14],.065,dust)),{rough:.7}));
  return {size,solids:lift,camera:{turn:61,tilt:8,look:[0,1.1,0],away:12,margin:.025,room:[0,0,.05,0]},floor:{y:-.13,strength:.36}};
}
