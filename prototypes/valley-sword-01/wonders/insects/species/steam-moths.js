import { MathUtils } from 'three';
import { beds } from '../../steam-moths/beds.js';

const {sin,cos,hypot,atan2,PI,exp,max,abs}=Math;
const {lerp,smoothstep}=MathUtils;
const wine=0x5c163c, pink=0xf02a62, rose=0xff7593, honey=0xffb31b, lemon=0xfff883, down=0xffecd0;

function model({tri,fan}) {
  const mm=(x,y,z)=>[x*.001,y*.001,z*.001];
  // Follow the folds across the span. Each sulphur band turns sharply
  // at the ridge of the wing and shows through from below.
  function wing(pair,sections) {
    let prev;
    for(const [x,front,tip,back,top,bottom] of sections) {
      const y=pair===1 ? 2 : -2;
      const next=[mm(x,y,front),mm(x,y,front+2),mm(tip,y+4,lerp(front,back,.45)),
        mm(x,y,back-3),mm(x,y,back)];
      if(prev) for(let j=0;j<4;j++) {
        fan([wine,top,bottom,wine][j],[prev[j],next[j],next[j+1],prev[j+1]],pair);
      }
      prev=next;
    }
  }
  // Rounded leading edge and trailing fins like a split flame.
  wing(1,[
    [4,-16,5,10],[25,-23,18,19,pink,wine],[44,-27,34,32,rose,pink],
    [59,-28,48,38,lemon,honey],[71,-26,64,46,pink,wine],
    [93,-12,79,51,honey,lemon],[103,3,95,49,pink,rose],[105,24,106,38,rose,pink],
    [103,34,103,39,down,lemon]
  ]);
  wing(2,[
    [4,5,4,36],[19,10,20,61,pink,wine],[30,11,34,73,lemon,pink],
    [42,12,43,69,honey,lemon],[49,14,51,60,pink,honey],
    [57,14,57,65,pink,rose],[70,16,67,61,lemon,pink],[81,22,80,40,pink,wine]
  ]);

  // A stout banded abdomen and a thick golden collar. The hind legs
  // carry little clumps of pollen-coloured spores between the cups.
  const body=[[-32,.6],[-26,9,wine],[-20,10,pink],[-16,15,lemon],
    [-7,16,honey],[6,13,down],[13,10,pink],[21,9,wine],[29,7,rose],[38,2,wine]];
  const rim=([z,r],a)=>mm(r*cos(a),r*sin(a),z);
  for(let i=1;i<body.length;i++) for(let j=0;j<8;j++) {
    const a=PI*j/4,c=a+PI/4, p=body[i-1], q=body[i];
    fan(q[2],[rim(p,a),rim(p,c),rim(q,c),rim(q,a)]);
  }
  for(const s of [-1,1]) {
    const p=(x,y,z)=>mm(s*x,y,z);
    tri(wine,p(1,6,-25),p(5,5,-25),p(27,19,-48));
    for(let i=0;i<5;i++) {
      const x=6+4*i,y=8+2*i,z=-29-4*i;
      tri(i===4 ? lemon : honey,p(x,y,z),p(x+5,y+3,z-5),p(x+12,y,z+1));
    }
    for(let i=-1;i<=1;i++) {
      const z=11*i;
      tri(wine,p(5,-3,z-4),p(6,-3,z+2),p(16,-17,1.4*z));
    }
    fan(honey,[p(9,-10,14),p(16,-13,9),p(20,-16,15),p(14,-15,21)]);
    tri(lemon,p(4,13,-17),p(15,4,-12),p(17,9,8));
  }
}

function launch(b,t,scatter,player) {
  // Peel away across the chimney. Even a walker standing exactly on
  // the current cup sends the moth back into the plume.
  const {cx,cz}=b.home;
  const away=atan2((cx+b.x)*.5-player.x,(cz+b.z)*.5-player.z)+.48*sin(b.seed*31);
  b.flight={
    start:t,scatter,x:b.x,y:b.y,z:b.z,
    dx:cx-b.x+(scatter ? 1.48*sin(away) : 0),
    dz:cz-b.z+(scatter ? 1.48*cos(away) : 0),
    duration:4.4+b.seed, to:b.perch===b.home ? b.home.other : b.home
  };
}

export function species({player,world,scene,height,quality}) {
  const {land}=world;
  let colony;
  return {
    id:'steam-moths',limit:quality==='phone' ? 5 : 7,range:13,spacing:0,model,
    find(offer) {
      // Only resolve the volcanic rock surfaces on approaching the springs.
      if(!colony && hypot(player.x-91,player.z+1121)<40) colony=beds(scene,land);
      colony?.find(offer,player);
    },
    reset() { colony?.reset(); },
    dispose() { colony?.dispose(); },
    pose(b,t,dt) {
      const {home:h,seed}=b, phase=seed*31;
      if(!b.mode) {
        b.perch=h;
        b.scale=1+.22*seed;
        b.y=h.y+.017*b.scale;
        b.yaw=atan2(h.x-h.cx,h.z-h.cz);
        b.lift=t+3.6*sin(seed*15);
      }
      const startle=1.17+.19*seed;
      const near=hypot(player.x-b.x,player.z-b.z)<startle && abs(player.y-b.y)<1.95;
      if(near && (!b.flight?.scatter || b.mode==='landing')) launch(b,t,true,player);
      else if(!b.flight && t>=b.lift) launch(b,b.lift,false,player);

      const f=b.flight;
      if(f && t>=f.start+f.duration) {
        b.perch=f.to;
        b.lift=t+3.2+1.6*sin(t+phase);
        b.flight=null;
      }
      const at=b.flight?.to ?? b.perch;
      const rest=atan2(at.x-h.cx,at.z-h.cz), y=at.y+.017*b.scale;
      let yaw=rest, lift=0, bank=0;
      if(b.flight) {
        // Into the updraft, spiral above the mouth, then peel off and
        // descend on the neighbouring patch. Let a walker pass underneath.
        if(f.scatter && t-f.start>f.duration*.5 && t-f.start<f.duration*.55 &&
            hypot(player.x-at.x,player.z-at.z)<startle+.1) f.start+=dt;
        const u=(t-f.start)/f.duration;
        const up=smoothstep(u,0,f.scatter ? .15 : .32), down=smoothstep(u,.59,1);
        lift=up*(1-down);
        const swirl=phase+t*(seed>.5 ? 2.85 : -2.54), radius=.51+.11*sin(phase+t*5);
        const x=lerp(f.x,at.x,down)+lift*(f.dx+radius*cos(swirl));
        const z=lerp(f.z,at.z,down)+lift*(f.dz+radius*sin(swirl));
        const crest=h.y+.79+.46*seed+.14*cos(t*5+phase)+.055*sin(t*12);
        const top=max(height(x,z),land.holds.under(x,z,Infinity));
        const face=atan2(b.x-x,b.z-z);
        yaw=face+atan2(sin(rest-face),cos(rest-face))*down;
        bank=.44*lift*sin(b.yaw-face);
        b.x=x; b.z=z;
        b.y=max(lerp(lerp(f.y,crest,up),y,down),top+.05+.085*lift);
        b.mode=u>.84 ? 'landing' : u>.59 ? 'returning' : f.scatter && u<.27 ? 'scattering' : 'circling';
      } else {
        b.mode='perched';
        b.x=at.x; b.y=y; b.z=at.z;
      }
      b.yaw+=atan2(sin(yaw-b.yaw),cos(yaw-b.yaw))*(1-exp(-dt*12));
      b.roll=bank;
      b.pitch=.08+lift*(.29+.17*cos(phase+t*5));
      const beat=t*(47+8*seed)+phase+.43*cos(t*6);
      const tremor=.42+.17*cos(phase+t*3)+.1*sin(beat)*smoothstep(sin(t*4+phase),.5,1);
      const flutter=smoothstep(lift,0,.2);
      b.wing=lerp(tremor,.33+.88*sin(beat),flutter);
      b.hind=lerp(tremor*.7,.21+.79*sin(beat-.35),flutter);
    }
  };
}
