import { MathUtils } from 'three';

const {sin,cos,hypot,atan2,PI,max,exp,abs}=Math, {smoothstep,lerp}=MathUtils;
const blue=0x2941a3, dark=0x191733, violet=0x6453cf, ice=0x8feaff, white=0xf5ffff;

// In millimetres. Hooked forewings with a broken white bolt extending into
// the hindwing. Its long ribbon bends back on itself like a skate blade.
function model({fan,tri}) {
  const point=(x,y,z)=>[x*.001,y*.001,z*.001];
  function wing(pair,hex,points,depth=0) {
    const y=pair===1 ? 1 : -1;
    const face=d=>fan(hex,points.map(([x,z])=>point(x,y+d,z)),pair);
    face(depth);
    if(depth) face(-depth);
  }
  wing(1,dark,[[52,-11],[4,-16],[44,-40],[79,-49],[112,-48],[135,-57],[130,-39],
    [111,-13],[116,-10],[96,8],[82,9],[76,17],[53,20],[5,11],[4,-16]]);
  wing(1,blue,[[7,-13],[45,-35],[76,-45],[57,-21],[16,-6]],.4);
  wing(1,violet,[[9,-5],[53,-16],[39,3],[8,6]],.4);
  wing(1,ice,[[9,8],[40,6],[66,15],[40,15]],.4);
  wing(1,white,[[45,3],[61,-21],[87,-45],[77,-19],[83,-19],[68,-5],[70,10]],.4);
  wing(1,ice,[[81,-24],[94,-44],[112,-42],[129,-51],[105,-32]],.4);
  wing(1,blue,[[76,3],[92,-20],[111,-28],[94,-4]],.4);
  for(const [x,z,r] of [[115,-33,4],[101,-12,3],[92,1,3],[32,-20,3.8]]) {
    wing(1,white,[[x-r,z],[x,z-r*1.6],[x+r,z],[x,z+r*1.6]],.8);
  }
  wing(2,dark,[[5,4],[78,6],[83,24],[78,42],[62,58],[36,65],[21,58],[7,33]]);
  wing(2,dark,[[40,60],[59,54],[49,85],[35,103],[28,122],[25,98]]);
  wing(2,violet,[[11,15],[42,19],[38,44],[26,47],[16,34]],.4);
  wing(2,ice,[[16,17],[38,21],[25,30]],.8);
  wing(2,blue,[[46,48],[63,18],[76,20],[72,39],[60,51]],.4);
  wing(2,white,[[49,30],[47,23],[66,18],[55,38],[35,58]],.4);
  wing(2,ice,[[29,106],[33,88],[47,61],[53,57],[42,87]],.4);
  wing(2,white,[[55,41],[63,27],[67,34],[62,43]],.8);

  // The white ruff is wider than the head and the banded abdomen.
  const rings=[[-26,1,dark],[-20,8,dark],[-13,7,dark],[-8,12,white],[4,10,ice],
    [8,7,dark],[15,6,white],[22,5,dark],[29,4,ice],[38,1,dark]];
  function edge(i,j) {
    const [z,r]=rings[i];
    return point(r*cos(j*PI/4),r*sin(j*PI/4),z);
  }
  for(let i=1;i<rings.length;i++) for(let j=0;j<8;j++) {
    fan(rings[i][2],[edge(i-1,j),edge(i-1,j+1),edge(i,j+1),edge(i,j)]);
  }
  for(const s of [-1,1]) {
    const p=(x,y,z)=>point(s*x,y,z);
    tri(dark,p(2,4,-19),p(6,4,-19),p(27,10,-54));
    for(let i=0;i<5;i++) {
      const x=6+4*i, z=-22-6*i;
      tri(dark,p(x,4+i,z),p(x+5,5+i,z-8),p(x+12,7+i,z-2));
    }
    tri(white,p(3,8,-11),p(9,3,-8),p(17,9,10));
    for(const z of [-11,0,9]) tri(dark,p(4,-2,z-3),p(5,-3,z+1),p(13,-15,z*1.5));
  }
}

function takeOff(b,t,angle,flee) {
  b.flight={start:t,angle,flee,x:b.x,y:b.y,z:b.z,cling:b.cling ?? 1,
    duration:flee ? 3.8+b.seed : 3.3+1.5*b.seed};
}

const turn=(from,to)=>atan2(sin(to-from),cos(to-from));

export function species({player,world,height,quality}) {
  return {
    id:'snow-moths',limit:quality==='phone' ? 5 : 8,range:13,spacing:.95,
    plants:['frostrose'],wind:[.02,1.5,.008,.003],field:.4,model,
    find(offer,plants) {
      for(const root of plants) {
        if(root.roll>.09 || root.scale<.8) continue;
        const {snow,y,level}=world.land.probe(root.x,root.z);
        if(snow<.84 || y<=level || world.land.season(root.x,root.z,snow).hot>.04) continue;
        offer({...root.tip,key:root.key,root});
      }
    },
    pose(b,t,dt) {
      const {home:h,seed}=b, phase=seed*29;
      b.scale=.93+.15*seed;
      const perch=h.y+.014*b.scale, rest=atan2(h.x-h.root.x,h.z-h.root.z);
      if(!b.mode) {
        b.x=h.x; b.y=perch; b.z=h.z; b.yaw=rest;
        b.next=t+3.3-7*seed;
      }
      const close=hypot(player.x-b.x,player.z-b.z)<1.07+.24*seed && abs(player.y-b.y)<2.05;
      if(close && (!b.flight?.flee || b.mode==='landing' || b.mode==='returning')) {
        takeOff(b,t,atan2(player.x-b.x,player.z-b.z)+.49*sin(phase),true);
      } else if(!b.flight && t>=b.next) {
        takeOff(b,b.next,rest,false);
      }
      const f=b.flight;
      // The wings settle nearly flat, with a shiver moving through the tails.
      const tremor=smoothstep(sin(phase+t*2.9),.43,1);
      const beat=phase+t*(40+7*seed)+.7*sin(t*5+phase);
      const spread=.08+.07*cos(t*3+phase)+tremor*(.25+.23*sin(beat));
      if(!f || t>=f.start+f.duration) {
        if(f) { b.flight=null; b.next=t+3.6+1.6*sin(t+phase); }
        b.mode='perched'; b.cling=1;
        b.x=h.x; b.y=perch; b.z=h.z;
        b.yaw=rest; b.pitch=-.04; b.roll=0;
        b.wing=spread; b.hind=.05+.65*spread;
        return;
      }

      // Rise almost vertically, then rock from side to side on the descent.
      // Keep swaying above the drift until the walker leaves the flower.
      if(f.flee && t-f.start>f.duration*.46 && t-f.start<f.duration*.53 &&
          hypot(player.x-h.x,player.z-h.z)<1.42) f.start+=dt;
      const u=(t-f.start)/f.duration;
      const rise=smoothstep(u,0,f.flee ? .16 : .32), land=smoothstep(u,.53,1);
      const air=rise*(1-land), sway=sin(phase+t*4.1);
      const side=air*(.37*sway+.16*sin(t*2.3+phase));
      const out=air*((f.flee ? 1.65 : .41)+.23*sin(t*2.8+phase));
      const lift=air*((f.flee ? 1.28 : 1.09)+.15*cos(phase+t*3.1)+.09*sway*sway);
      const x=lerp(f.x,h.x,rise)-sin(f.angle)*out+cos(f.angle)*side;
      const z=lerp(f.z,h.z,rise)-cos(f.angle)*out-sin(f.angle)*side;
      const yaw=atan2(b.x-x,b.z-z);
      b.yaw+=lerp(turn(b.yaw,yaw),turn(b.yaw,rest),land)*(1-exp(-dt*10));
      b.pitch=.48*air-.04;
      b.roll=.45*air*sway;
      b.x=x; b.z=z; b.y=max(lerp(f.y,perch,rise)+lift,height(x,z)+.16);
      b.cling=f.cling*(1-smoothstep(u,0,.06))+smoothstep(u,.91,1);
      b.wing=lerp(.29+.94*sin(beat),spread,b.cling);
      b.hind=lerp(.24+.78*sin(beat-.4),.05+.65*spread,b.cling);
      b.mode=u>.8 ? 'landing' : u>.53 ? 'returning' : f.flee && u<.27 ? 'scattering' : 'fluttering';
    }
  };
}
