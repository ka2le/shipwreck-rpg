// Five little planets, one for each course. Same size, same camera and same
// lamps; colour, motif and outline tell them apart.
import {egg,ball,limb,disc,ring,blend,carve,overlap,half,bump,dye,flat,twin,pose,strew,spotted,tint,ease,rgb,noise,Rand} from '../clay.js';
import {solid,glass,stick,trail,eye,cheeks,laugh,cocoa,ivory} from './face.js';

const {hypot,max,min,abs,cos,sin,sqrt,PI,atan2,floor}=Math, TAU=PI*2;
const world=(solids,more)=>({size:[640,640],solids,camera:{turn:0,tilt:15,look:[0,.245,0],away:11,window:[0,0,3.22/11]},...more});
const all=(solids,at,turn,s)=>solids.map(q=>({...q,node:pose(q.node,at,turn,s),cell:q.cell*(s||1)}));
const white=[1,1,1], fluff=(n,amp,f)=>bump(n,amp*1.6,(x,y,z)=>amp*(noise(x*f,y*f,z*f)+.55*noise(x*f*2.1+9,y*f*2.1,z*f*2.1)));
const RX=1.30, RY=.64, MY=-.54;
const planet=(paint,wave=.012)=>bump(egg([0,MY,0],[RX,RY,RX],paint),wave,(x,y,z)=>wave*noise(x*2.4+3,y*2.4,z*2.4));
const ground=(x,z)=>MY+RY*sqrt(max(0,1-(x*x+z*z)/(RX*RX)));

// Foliage out of round puffs, each lit on its own top. Summer trees are round,
// autumn trees taper to a point.
const summer=turn=>[[0,.10,.05,.74],[0,.62,.02,.50],...tier(5,.56,-.02,.50,turn,.10),...tier(4,.42,.40,.42,turn+.6)];
const autumn=turn=>[[0,.05,0,.52],[0,.62,0,.46],...tier(6,.40,-.04,.40,turn,.06),...tier(5,.38,.42,.37,turn+.5,.05),...tier(4,.25,.84,.32,turn+.2,.04),...tier(3,.11,1.20,.24,turn),[.02,1.52,0,.16]];
const tier=(n,out,y,r,turn,wave=0)=>Array.from({length:n},(q,i)=>[cos(turn+i*TAU/n)*out,y+wave*(i%2 ? 1 : -1),sin(turn+i*TAU/n)*out,r]);
function crown([X,Y,Z],r,main,light,dark,turn=0,shape=summer) {
  const puffs=shape(turn);
  return blend({k:r*.13,soft:r*.05},...puffs.map(([x,y,z,q])=>{
    const cy=Y+y*r, R=q*r;
    return ball([X+x*r,cy,Z+z*r],R,(a,b,c,o)=>{
      const t=(b-cy)/R; o[0]=main[0]; o[1]=main[1]; o[2]=main[2];
      tint(o,light,ease(.05,.95,t)); tint(o,dark,ease(-.05,-.9,t)*.8);
    });
  }));
}
const spotsOn=(n,list,r)=>list.map(([x,y])=>{ let z=n.hi[2]+.02; for(let i=0;i<60;i++) z-=n.d(x,y,z)*.9; return [x,y,z,r]; });

function toadstool() {
  const red=rgb(0xf0342f), deep=rgb(0xc4182a), cream=rgb(0xfff1d6);
  const cap=overlap(.06,egg([0,.40,0],[.40,.37,.40],(x,y,z,o)=>{ o[0]=red[0]; o[1]=red[1]; o[2]=red[2]; tint(o,deep,ease(.60,.40,y)*.6); }),half([0,-1,0],-.40));
  const dots=[...spotsOn(cap,[[-.15,.60],[.13,.655],[.235,.50],[.02,.485],[-.29,.465]],.062)];
  return [solid(dye(cap,spotted(dots,white,.008)),{cell:.013}),solid(blend(.05,limb([[0,-.06,0,.17],[0,.16,0,.125],[0,.36,0,.14]],cream),egg([0,.40,0],[.33,.055,.33],rgb(0xf7dcb4))),{cell:.013})];
}

export function forest() {
  const grass=rgb(0x7ed348), deep=rgb(0x2f9440), sand=rgb(0xffe9b4), bark=rgb(0xa2623a), root=rgb(0x7d4527);
  const land=dye(planet((x,y,z,o)=>{ o[0]=grass[0]; o[1]=grass[1]; o[2]=grass[2]; tint(o,deep,ease(-.30,-1.15,y)); }),(x,y,z,o)=>{
    if(z<-.5) return;
    // The path winds down towards us and gets wider on the way.
    const v=y*.966-z*.259, way=.30*sin(v*4.1+.9)+.04, wide=.115+.13*ease(.1,-1.1,v);
    tint(o,sand,1-ease(wide-.018,wide+.018,abs(x-way)));
  });
  const trunk=(x,z,h,r)=>limb([[x,ground(x,z)-.12,z,r*1.7],[x,ground(x,z)+.10,z,r*1.12],[x,h,z,r]],(a,b,c,o)=>{ o[0]=bark[0]; o[1]=bark[1]; o[2]=bark[2]; tint(o,root,ease(.45,.05,b)*.6); });
  const mid=rgb(0x46b13a), top=rgb(0x9be04f), low=rgb(0x1f7f3b), mid2=rgb(0x2fa04c), top2=rgb(0x74d25a), low2=rgb(0x14693c), mid3=rgb(0x6cc437), top3=rgb(0xbfec5e), low3=rgb(0x369338);
  const wing=rgb(0xff6db6), edge=rgb(0x8d4fd0), dot=rgb(0xffe27a);
  const upper=dye(egg([.22,.13,0],[.225,.195,.035],wing),(x,y,z,o)=>{ const r=hypot((x-.22)/.225,(y-.13)/.195); tint(o,edge,ease(.72,.80,r)); tint(o,dot,1-ease(.062,.078,hypot(x-.24,y-.14))); });
  const lower=dye(egg([.165,-.125,0],[.155,.145,.035],wing),(x,y,z,o)=>{ const r=hypot((x-.165)/.155,(y+.125)/.145); tint(o,edge,ease(.70,.80,r)); });
  const wings=[-1,1].map(s=>solid(pose(blend(.03,s>0 ? upper : flip(upper),s>0 ? lower : flip(lower)),[0,0,0],[0,-s*.42,0]),{cell:.011,depth:.03}));
  const fly=[...wings,solid(blend(.01,limb([[0,-.17,.02,.028],[0,0,.03,.042],[0,.15,.03,.050]],cocoa),limb([[.01,.17,.03,.012],[.06,.29,.05,.012],[.10,.31,.05,.020]],cocoa),limb([[-.01,.17,.03,.012],[-.06,.29,.05,.012],[-.10,.31,.05,.020]],cocoa)),{cell:.009})];
  return world([
    solid(land,{cell:.022}),
    solid(blend(.02,trunk(-.50,-.12,.70,.165),trunk(.64,-.30,.55,.135),trunk(.12,-.72,.65,.12)),{cell:.016}),
    solid(crown([-.50,.96,-.12],.70,mid,top,low,.3),{cell:.018}),
    solid(crown([.66,.70,-.30],.53,mid2,top2,low2,1.1),{cell:.017}),
    solid(crown([.17,1.03,-.78],.47,mid3,top3,low3,.7),{cell:.018}),
    ...all(toadstool(),[.56,ground(.56,.70)-.03,.70],[.14,0,-.14],1.12),
    solid(crown([-.80,-.02,.62],.23,mid3,top3,low3,.2),{cell:.012}),
    ...all(fly,[.90,1.36,.45],[-.15,-.25,-.30],1.06),
  ]);
}
const flip=n=>({d:(x,y,z)=>n.d(-x,y,z),c:(x,y,z,o)=>n.c(-x,y,z,o),lo:[-n.hi[0],n.lo[1],n.lo[2]],hi:[-n.lo[0],n.hi[1],n.hi[2]]});

export function weave() {
  const amber=rgb(0xf47a2a), rust=rgb(0xa63c1c), red=rgb(0xe23c2a), gold=rgb(0xffd45a), cherry=rgb(0xc9252f);
  const land=planet((x,y,z,o)=>{ o[0]=amber[0]; o[1]=amber[1]; o[2]=amber[2]; tint(o,rust,ease(-.20,-1.05,y)); });
  const leaves=strew(land,{seed:21,gap:.50,size:.125,keep:(x,y,z)=>z>.35 && y<-.16 && y>-1.0 && abs(x)<1.08});
  const strewn=dye(land,(x,y,z,o)=>{ for(let i=0;i<leaves.length;i++) { const [a,b,c,r]=leaves[i], w=i*2.4, X=(x-a)*cos(w)+(y-b)*sin(w), Y=(y-b)*cos(w)-(x-a)*sin(w); const e=hypot(X,abs(Y)+r*.75)-r*1.25; if(abs(z-c)<.25) { tint(o,i%3===1 ? cherry : gold,1-ease(-.012,.012,e)); if(e<-.02) tint(o,i%3===1 ? rust : amber,(1-ease(.007,.014,abs(Y)))*.9); } } });
  const birch=(x,z,h,r)=>limb([[x,ground(x,z)-.12,z,r*1.5],[x,ground(x,z)+.12,z,r*1.05],[x,h,z,r]],(a,b,c,o)=>{
    o[0]=ivory[0]; o[1]=ivory[1]; o[2]=ivory[2];
    const q=b*7.5+x*3, i=floor(q), f=abs(q-i-.5), side=sin(i*12.9+x*7)*r*.9;
    tint(o,cocoa,(1-ease(.10,.17,f))*(1-ease(r*.45,r*.60,abs(a-x-side)))*.85);
  });

  // The monster: a warm ball of fur with small horns, peeking over the leaves.
  const fur=rgb(0x9a57e0), light=rgb(0xc391ff), belly=rgb(0xe9cdff), horn=rgb(0xffdf80);
  const hair=(x,y,z,o)=>{ o[0]=fur[0]; o[1]=fur[1]; o[2]=fur[2]; tint(o,light,ease(.05,.62,y)*.55); };
  const round=blend(.16,egg([0,0,0],[.66,.62,.56],hair),egg([0,-.42,.02],[.70,.44,.56],hair));
  const mask=dye(round,(x,y,z,o)=>{ tint(o,belly,(1-ease(.40,.52,hypot(x*.92,(y+.09)*1.18)))*ease(.1,.25,z)); cheeks(.40,-.13,.10,.75)(x,y,z,o); });
  const smile=laugh(mask,0,-.165,.215,.20,{deep:.15,curl:.95,soft:.42});
  const furry=bump(smile,.05,(x,y,z)=>{
    const calm=z>.2 ? ease(.40,.60,hypot(x*.92,(y+.09)*1.18)) : 1;
    return calm*(.030*noise(x*10,y*8,z*10)+.018*noise(x*21,y*15,z*21));
  });
  const tooth=s=>limb([[s*.115,-.165,.515,.036],[s*.115,-.215,.520,.026],[s*.112,-.243,.517,.010]],white);
  const crest=blend(.02,limb([[0,.56,.02,.10],[.03,.74,.03,.06],[.10,.86,.02,.018]],light),limb([[-.05,.56,.02,.09],[-.10,.70,.03,.055],[-.19,.76,.02,.016]],light),limb([[.08,.55,.0,.08],[.17,.66,.0,.045],[.25,.69,.0,.014]],light));
  const beast=[solid(furry,{cell:.013,rough:.5}),solid(crest,{cell:.012}),
    solid(twin(limb([[.33,.42,.0,.105],[.44,.60,.0,.080],[.46,.76,.02,.025]],(x,y,z,o,t)=>{ o[0]=horn[0]; o[1]=horn[1]; o[2]=horn[2]; tint(o,rgb(0xf4a93c),ease(.5,0,t)*.7); })),{cell:.012}),
    solid(blend(.001,tooth(-1),tooth(1)),{cell:.008,rough:.25})];
  for(const s of [-1,1]) beast.push(solid(stick(round,s*.205,.115,eye(.150,.182,{look:[-s*.10,-.04]}),{straight:.5,sink:.004}),glass));
  const paws=[-1,1].map(s=>solid(fluff(carve(.03,egg([s*.50,-.36,.60],[.165,.150,.140],light),blend(.001,...[-1,1].map(i=>limb([[s*.50+i*.055,-.28,.72,.010],[s*.50+i*.058,-.40,.745,.015]],fur)))),.008,14),{cell:.012}));
  // Fallen leaves in a pile, just high enough to hide behind.
  const leaf=c=>overlap(.010,egg([0,0,.075],[.200,.034,.155],c),egg([0,0,-.075],[.200,.034,.155],c));
  const tones=[red,rgb(0xff8a2a),gold,rgb(0xf4562a)], pile=[], r=Rand(4);
  for(let i=0;i<40;i++) {
    const row=i%4, a=(floor(i/4)+.5*(row%2)+.3*r())/10-.5, x=a*(1.62-.16*row), h=(1-a*a*3.6)*(.16+.105*row);
    pile.push(pose(leaf(tones[floor(r()*4)]),[x,h-.29,1.17-.10*row-a*a*.95],[1.15-.30*row+.4*(r()-.5),(r()-.5)*2.4,(r()-.5)*1.2],1.12+.35*r()));
  }
  const heap=blend({k:.012,soft:.004},egg([0,-.24,.84],[.66,.34,.24],rgb(0xf0702a)),...pile);
  return world([
    solid(strewn,{cell:.022}),
    solid(blend(.01,birch(-.80,-.24,.60,.125),birch(.84,-.30,.55,.115),birch(.10,-.85,.7,.10)),{cell:.014}),
    solid(crown([-.80,.42,-.22],.68,rgb(0xf4562a),rgb(0xff9d42),rgb(0xb8231f),.3,autumn),{cell:.017}),
    solid(crown([.84,.38,-.26],.63,rgb(0xffb02a),rgb(0xffe06a),rgb(0xe8741e),1.0,autumn),{cell:.017}),
    solid(crown([.10,.72,-.86],.60,rgb(0xd9304a),rgb(0xff7460),rgb(0x941c3c),.6,autumn),{cell:.018}),
    ...all([...beast,...paws],[.02,.55,.34],[.02,-.06,.05],1.0),
    solid(heap,{cell:.012}),
  ]);
}

export function rush() {
  const snow=rgb(0xfbfdff), ice=rgb(0x7fc4ff), deep=rgb(0x3f86df), frost=rgb(0xb5f0ff);
  const land=planet((x,y,z,o)=>{
    o[0]=snow[0]; o[1]=snow[1]; o[2]=snow[2];
    const a=atan2(x,z), line=-.55+.08*cos(a*7+.6)+.038*cos(a*13);
    const c=[...ice]; tint(c,deep,ease(-.6,-1.3,y)); tint(o,c,1-ease(line-.012,line+.012,y));
  });
  const peak=(x,z,h,w,tilt,rock,shade)=>{
    const b=ground(x,z)-.25, H=h-b;
    return dye(bump(limb([[x,b,z,w*1.10],[x+tilt,h-.12,z,.13]],rock,1),.09,(X,Y,Z)=>.075*cos(3*atan2(X-x-tilt*.6,Z-z)+x*5+Y*1.3)*ease(.08,.55,hypot(X-x-tilt*.6,Z-z))),(X,Y,Z,o)=>{
      const a=atan2(X-x-tilt*.7,Z-z), t=(Y-b)/H;
      tint(o,shade,ease(.55,.15,t)*.7);
      const line=.60+.085*cos(a*5+x*5)+.035*cos(a*10+1);
      tint(o,snow,ease(line-.012,line+.012,t));
    });
  };
  // Half a ring of clear blue ice to fly through.
  const bow=[[.47,-.42,0,.18]]; for(let i=0;i<=8;i++) { const a=PI*i/8; bow.push([cos(a)*.46,-.10+sin(a)*.80,0,.168-.012*sin(a)]); }
  bow.push([-.47,-.42,0,.18]);
  const arch=bump(limb(bow,(x,y,z,o)=>{ o[0]=frost[0]; o[1]=frost[1]; o[2]=frost[2]; tint(o,rgb(0x3fb4ff),ease(.45,-.10,y)*.8); const cap=.58+.05*cos(x*16); tint(o,snow,ease(cap-.015,cap+.015,y+abs(z)*.2)); }),.02,(x,y,z)=>.018*noise(x*6,y*6,z*6));

  const coal=rgb(0x2b2030), carrot=rgb(0xff8a24), scarf=rgb(0xff3f5c);
  const man=blend({k:.03,soft:.01},ball([0,.20,0],.27,snow),ball([0,.565,.01],.215,snow)), top=ball([0,.565,.01],.215,snow);
  const snowman=[solid(man,{cell:.014}),
    solid(limb([[0,.555,.20,.052],[.0,.545,.32,.034],[0,.540,.43,.010]],carrot),{cell:.009}),
    solid(blend(.03,pose(ring([0,0,0],.175,.062,scarf),[0,.40,.01],[.10,0,.05]),limb([[.12,.39,.15,.055],[.17,.27,.24,.062],[.16,.14,.275,.058]],scarf)),{cell:.010}),
    solid(trail(top,[[-.085,.505,.010],[-.045,.478,.013],[.045,.478,.013],[.085,.505,.010]],coal,.002),{cell:.006}),
    solid(blend(.02,disc([0,.752,0],.20,.022,.018,rgb(0x6f2f86)),limb([[0,.77,0,.125],[0,.93,0,.118]],rgb(0x6f2f86))),{cell:.010}),
    solid(ring([0,.80,0],.123,.024,rgb(0xffcf4a)),{cell:.008})];
  for(const s of [-1,1]) snowman.push(solid(stick(top,s*.078,.622,eye(.036,.046,{look:[0,0]}),{straight:.4}),{...glass,cell:.004}));
  const blue=rgb(0x5a8ff0), dusk=rgb(0x3a5fc8), lilac=rgb(0x7d8cf2), plum=rgb(0x5358c8);
  return world([
    solid(land,{cell:.022}),
    solid(peak(-.22,-.34,1.72,.82,.05,blue,dusk),{cell:.018}),
    solid(peak(.52,-.42,1.16,.52,.05,lilac,plum),{cell:.018}),
    solid(peak(-.76,-.10,.72,.35,-.04,lilac,plum),{cell:.016}),
    solid(pose(arch,[.38,ground(.38,.62)+.02,.62],[0,-.06,-.03],.92),{cell:.013,rough:.12,shine:1.8,depth:.10,glow:.05}),
    ...all(snowman,[-.52,ground(-.52,.72)-.05,.72],[.06,.22,.06],.90),
  ],{});
}

export function reef() {
  const aqua=rgb(0xa8fff0), sea=rgb(0x2fdcdf), depth=rgb(0x18a9cf), foam=rgb(0xe6fffb), sand=rgb(0xffe6ad), dune=rgb(0xf3c376);
  // A ball of sea, cut open towards us.
  const C=[0,.10,0], R=1.58, cut=half([0,.46,.888],-.02);
  const shell={d:(x,y,z)=>abs(hypot(x-C[0],y-C[1],z-C[2])-R+.06)-.06,c(x,y,z,o){
    o[0]=sea[0]; o[1]=sea[1]; o[2]=sea[2];
    tint(o,aqua,ease(.25,1.5,y)); tint(o,depth,ease(.1,-1.2,y));
    // Light shafts slanting down from the surface.
    const u=x*.9+y*.42, r=hypot(x-C[0],y-C[1],z-C[2]);
    if(r<R-.06) for(const [a,w] of [[-.55,.13],[.02,.09],[.50,.16]]) tint(o,foam,(1-ease(w*.4,w,abs(u-a)))*ease(-.5,1.1,y)*.55);
    tint(o,foam,ease(-.10,-.03,y*.46+z*.888+.0)*.9);
  },lo:C.map(v=>v-R),hi:C.map(v=>v+R)};
  const bowl=overlap(.07,shell,cut);
  const floorY=(x,z)=>-.66+.07*sin(x*2.6+.7)+.05*cos(z*3.1+x);
  const bed=overlap(.06,ball([0,.10,0],R-.08,(x,y,z,o)=>{ o[0]=sand[0]; o[1]=sand[1]; o[2]=sand[2]; tint(o,dune,ease(.02,-.35,y-floorY(x,z)+.0)*.8); }),{d:(x,y,z)=>(y-floorY(x,z))*.93,lo:[-2,-2,-2],hi:[2,-.5,2]});

  const pink=rgb(0xff5f9e), rose=rgb(0xffa3c4), orange=rgb(0xff8636), peach=rgb(0xffbd78), grape=rgb(0xa45fe0), lilac=rgb(0xd7a6ff);
  const tone=(a,b,from,to)=>(x,y,z,o)=>{ o[0]=a[0]; o[1]=a[1]; o[2]=a[2]; tint(o,b,ease(from,to,y)); };
  const knob=(n,amp,f)=>bump(n,amp,(x,y,z)=>amp*max(0,noise(x*f+5,y*f,z*f)));
  const arch=knob(limb([[-1.0,-.80,-.30,.25],[-.94,-.20,-.38,.20],[-.66,.34,-.42,.19],[-.12,.60,-.44,.19],[.42,.42,-.40,.18],[.74,-.05,-.34,.19],[.84,-.75,-.28,.25]],tone(pink,rose,-.2,.75)),.06,7);
  const branch=(x,z,s,c)=>blend(.05*s,limb([[x,-.80,z,.12*s],[x,-.45,z,.10*s],[x-.02,-.10+.1*s,z,.085*s],[x-.05*s,.02+.18*s,z,.10*s]],c),limb([[x,-.52,z,.09*s],[x+.22*s,-.30,z+.03,.08*s],[x+.30*s,-.12+.12*s,z+.04,.095*s]],c),limb([[x,-.58,z,.09*s],[x-.24*s,-.42,z+.04,.08*s],[x-.33*s,-.24+.12*s,z+.05,.095*s]],c));
  const tubes=blend(.02,...[[.98,.30,.15],[1.12,.12,.12],[.82,.44,.105]].map(([x,z,r],i)=>carve(.03,limb([[x,-.8,z,r*.9],[x,-.36-.13*i,z,r]],tone(grape,lilac,-.7,-.3)),limb([[x,-.40-.13*i+r*.8,z,r*.52],[x,-.2-.13*i+r,z,r*.6]],rgb(0x6b2f9e)))));

  // Clownfish, nose to the right.
  const fin=rgb(0xff7418), fire=rgb(0xff8f2a), ink=rgb(0x3a2230);
  const bands=(x,y,z,o)=>{ for(const [a,w] of [[.20,.062],[-.10,.070],[-.375,.045]]) { const e=abs(x-a-.05*cos(y*7)); tint(o,ink,1-ease(w+.018,w+.030,e)); tint(o,white,1-ease(w-.006,w+.006,e)); } };
  const coat=(x,y,z,o)=>{ o[0]=fin[0]; o[1]=fin[1]; o[2]=fin[2]; tint(o,fire,ease(-.05,.3,y)); };
  const paddle=(at,size,turn)=>pose(dye(egg([0,0,0],size,coat),(x,y,z,o)=>tint(o,ink,ease(.80,.90,hypot(x/size[0],y/size[1])))),at,turn);
  const hull=blend(.10,egg([0,0,0],[.44,.315,.235],coat),egg([.20,-.02,0],[.27,.255,.225],coat));
  const fish=[solid(dye(dye(hull,bands),(x,y,z,o)=>tint(o,rgb(0xff5a52),.75*Math.exp(-(((x-.215)/.045)**2+((y+.105)/.036)**2)))),{cell:.012}),
    solid(blend(.02,paddle([-.52,.10,0],[.17,.125,.045],[0,0,-.75]),paddle([-.52,-.10,0],[.17,.125,.045],[0,0,.75])),{cell:.010}),
    solid(paddle([-.02,.315,0],[.25,.135,.045],[0,0,.10]),{cell:.010}),
    solid(paddle([-.04,-.300,.02],[.13,.10,.04],[0,0,-.5]),{cell:.010}),
    solid(paddle([.02,-.07,.235],[.135,.095,.035],[0,.35,.55]),{cell:.010}),
    solid(trail(hull,[[.405,-.075,.011],[.370,-.128,.018],[.315,-.150,.019],[.255,-.130,.012]],ink,.004),{cell:.006}),
    solid(pose(eye(.104,.116,{look:[.10,.0]}),[.300,.070,.170],[0,.62,0]),{...glass,cell:.007}),
    solid(pose(eye(.098,.108,{look:[.0,.0]}),[.372,.070,-.115],[0,1.75,0]),{...glass,cell:.007})];

  // Sea turtle, gliding past on wide flippers.
  const skin=rgb(0xb9e05c), moss=rgb(0x7fb944), hide=rgb(0xb4652c), plate=rgb(0xf0a550);
  const green=(x,y,z,o)=>{ o[0]=skin[0]; o[1]=skin[1]; o[2]=skin[2]; };
  const spots=[[0,.27,0,.115],[.21,.21,.08,.095],[-.21,.21,.08,.095],[.05,.17,.20,.09],[-.14,.14,.20,.075],[.24,.10,.17,.07],[-.31,.12,.12,.06]];
  const tortoise=[solid(dye(blend(.03,overlap(.04,egg([0,.02,0],[.41,.27,.32],hide),half([0,-1,0],.0)),flat(ring([0,.0,0],.33,.055,rgb(0xffd98c)),.82)),spotted(spots,plate,.014)),{cell:.011}),
    solid(blend(.06,egg([0,-.02,0],[.36,.10,.27],rgb(0xf6e3a0)),limb([[.28,.02,.0,.105],[.44,.08,.02,.100]],green),
      pose(egg([.15,0,.0],[.27,.045,.115],green),[.18,-.02,.20],[.35,-.95,.0]),pose(egg([.15,0,.0],[.27,.045,.115],green),[.18,-.02,-.18],[-.35,.95,.25]),
      pose(egg([-.10,0,.0],[.16,.04,.085],green),[-.26,-.02,.14],[.2,.5,0]),pose(egg([-.10,0,.0],[.16,.04,.085],green),[-.26,-.02,-.12],[-.2,-.5,.2])),{cell:.011}),
    solid(dye(egg([.545,.125,.03],[.170,.150,.150],green),(x,y,z,o)=>tint(o,moss,ease(.20,.28,y)*.6)),{cell:.010}),
    solid(pose(eye(.058,.068,{look:[.05,0]}),[.595,.150,.155],[0,.45,0]),{...glass,cell:.005}),
    solid(limb([[.690,.075,.085,.007],[.650,.050,.128,.011],[.590,.055,.160,.007]],cocoa),{cell:.005})];
  const bubble=(x,y,z,r)=>ball([x,y,z],r,(X,Y,Z,o)=>{ o[0]=foam[0]; o[1]=foam[1]; o[2]=foam[2]; tint(o,rgb(0x8fe9f2),ease(.2,-.9,(Y-y)/r)); });
  const small=list=>all(list,[0,.10,0],[0,0,0],.955);
  return world(small([
    solid(bowl,{cell:.022,depth:.08,glow:.34}),solid(bed,{cell:.020,glow:.08}),
    solid(arch,{cell:.015,glow:.16}),
    solid(branch(-.62,.36,.86,tone(orange,peach,-.5,.1)),{cell:.013}),
    solid(tubes,{cell:.012}),
    ...all(fish.map(q=>({...q,glow:.10})),[.02,-.10,.55],[-.05,-.46,.10],1.26),
    ...all(tortoise,[.36,.98,-.16],[.42,-.36,.18],1.12),
    solid(blend(.001,bubble(.92,.32,.12,.085),bubble(1.04,.55,.0,.055),bubble(-.82,.92,-.35,.095),bubble(-.62,1.12,-.42,.055)),{cell:.010,rough:.08,shine:2,depth:.05,glow:.12}),
  ]));
}

export function candy() {
  const icing=rgb(0xff8cc8), blush=rgb(0xffb7de), sponge=rgb(0xffe0ae), crumb=rgb(0xf0b56c);
  const drip=a=>-.62+.13*cos(a*5+.5)+.055*cos(a*9+2);
  const cake=planet((x,y,z,o)=>{ o[0]=sponge[0]; o[1]=sponge[1]; o[2]=sponge[2]; tint(o,crumb,ease(-.7,-1.35,y)*.8); },.008);
  const glaze=blend(.03,overlap(.07,egg([0,MY,0],[RX+.07,RY+.065,RX+.07],(x,y,z,o)=>{ o[0]=icing[0]; o[1]=icing[1]; o[2]=icing[2]; tint(o,blush,ease(-.3,.15,y)*.7); }),{d:(x,y,z)=>(drip(atan2(x,z))-y)*.72,lo:[-9,-9,-9],hi:[9,9,9]}));
  const colors=[rgb(0xffffff),rgb(0xffd83d),rgb(0x35cfc6),rgb(0xff4f92),rgb(0x9b6bff)];
  const grains=(n,opt,len,r)=>{
    const spots=strew(n,{size:r,...opt}), e=.01;
    return blend(.001,...spots.map(([x,y,z],i)=>{
      const g=[n.d(x+e,y,z)-n.d(x-e,y,z),n.d(x,y+e,z)-n.d(x,y-e,z),n.d(x,y,z+e)-n.d(x,y,z-e)], l=hypot(...g)||1, a=i*2.4;
      let t=[cos(a),sin(a),.3*sin(a*3)]; const k=(t[0]*g[0]+t[1]*g[1]+t[2]*g[2])/(l*l); t=t.map((v,j)=>v-g[j]*k); const q=len/hypot(...t);
      return limb([[x-t[0]*q,y-t[1]*q,z-t[2]*q,r],[x+t[0]*q,y+t[1]*q,z+t[2]*q,r]],colors[i%5],1);
    }));
  };
  const hot=rgb(0xff2f86), stickc=rgb(0xfffaf2);
  const swirl=pose(disc([0,0,0],.68,.155,.13,(x,y,z,o)=>{
    const r=hypot(x,z), a=atan2(z,x)/TAU*5+r*2.5-.25*sin(r*4), f=abs(a-floor(a)-.5)*2;
    o[0]=1; o[1]=.985; o[2]=.96; tint(o,hot,ease(.47,.53,f));
  }),[0,0,0],[PI/2,0,0]);
  const lolly=[solid(swirl,{cell:.017,rough:.14,shine:1.8,depth:.06}),solid(limb([[0,-1.35,-.02,.062],[0,-.55,-.02,.062]],stickc),{cell:.013})];

  const dough=rgb(0xeba65a), choc=rgb(0x5e2c1c), cocoaTop=rgb(0x7c4026);
  const loop=ring([0,0,0],.31,.180,dough), glazed=overlap(.03,ring([0,.012,0],.31,.192,(x,y,z,o)=>{ o[0]=choc[0]; o[1]=choc[1]; o[2]=choc[2]; tint(o,cocoaTop,ease(.05,.2,y)*.6); }),{d:(x,y,z)=>(.015+.030*cos(atan2(x,z)*7)-y)*.9,lo:[-9,-9,-9],hi:[9,9,9]});
  const doughnut=[solid(loop,{cell:.013}),solid(glazed,{cell:.013,rough:.30,shine:1.4}),solid(grains(glazed,{seed:5,gap:.115,keep:(x,y,z)=>y>.10},.036,.019),{cell:.008,rough:.3})];

  // Soft ice cream winds up to a peak with a cherry on it.
  const cream=rgb(0xfff4da), berry=rgb(0xffc2d8), coil=[];
  for(let i=0;i<=34;i++) { const t=i/34, a=t*TAU*3.1+.6, r=.40*(1-t)**.85; coil.push([cos(a)*r,.12+t*1.02,sin(a)*r,.245*(1-t)**.8+.055]); }
  const cone=blend(.05,limb(coil,(x,y,z,o,t)=>{ o[0]=cream[0]; o[1]=cream[1]; o[2]=cream[2]; tint(o,berry,ease(.55,.0,t)*.65); },3),limb([[0,-.05,0,.54],[0,.30,0,.46],[0,.62,0,.33],[0,.95,0,.17]],cream));
  const cherry=[solid(egg([0,1.25,0],[.165,.150,.165],rgb(0xe8172f)),{cell:.010,rough:.12,shine:1.6}),solid(limb([[0,1.36,0,.018],[.04,1.47,.0,.017],[.13,1.55,.0,.022]],rgb(0x4d8b2f)),{cell:.007})];
  return world([
    solid(cake,{cell:.022}),solid(glaze,{cell:.018,rough:.20,shine:1.6}),
    solid(grains(glaze,{seed:9,gap:.36,keep:(x,y,z)=>z>.35 && y>drip(atan2(x,z))+.17 && !(x>.05 && z>.5 && y>-.55)},.070,.034),{cell:.011,rough:.3}),
    ...all(lolly,[-.44,1.00,.0],[-.02,.10,.10]),
    ...all(doughnut,[.56,-.02,.96],[1.08,-.22,0],.98),
    ...all([solid(cone,{cell:.015}),...cherry],[.55,-.02,-.10],[0,0,-.05],1.02),
  ]);
}
