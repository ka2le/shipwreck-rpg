import { MathUtils } from 'three';
import { LAKE } from '../../../environment/valley/geography.js';

const { sin,cos,atan2,hypot,abs,max,PI,exp }=Math;
const { lerp,smoothstep }=MathUtils;
const ink=0x102239, blue=0x117fd1, teal=0x11f5cf, sky=0x63efff, pearl=0xffffef;

function model({tri,fan}) {
  const mm=(x,y,z)=>[x*.001,y*.001,z*.001];
  // Open cells between the spars let the water show through. A ridge
  // catches the light separately on each side of the glassy panels.
  function wing(pair,sections) {
    const ribs=sections.map(([x,front,back])=>{
      const y=pair===1 ? 1 : -1;
      return [mm(x,y,front),mm(x,y+.4,front+2),mm(x,y+2,lerp(front,back,.55)),
        mm(x,y,back-1.6),mm(x,y,back)];
    });
    for(let i=1;i<ribs.length;i++) {
      const a=ribs[i-1], c=ribs[i];
      fan(ink,[a[0],c[0],c[1],a[1]],pair);
      fan(i===4 ? 0xf78523 : i===1 ? teal : pearl,[a[1],c[1],c[2],a[2]],pair);
      fan(blue,[a[3],c[3],c[4],a[4]],pair);
      tri(i===1 ? blue : 0x86ddea,a[2],c[2],a[3],pair);
      if(i!==2) tri(i===4 ? ink : pearl,a[3],c[2],c[3],pair);
    }
  }
  wing(1,[[3,-11,-4],[28,-24,-4],[68,-37,-9],[103,-45,-16],[122,-44,-20],[133,-34,-26]]);
  wing(2,[[3,1,10],[25,4,34],[54,8,41],[91,14,44],[111,20,41],[124,27,34]]);

  // A broad striped thorax and a long, jointed blue abdomen, waisted
  // behind the wings and tipped with a swollen pair of pale clasps.
  function tube(x,y,sections) {
    const ring=([z,r],a)=>mm(x+r*cos(a),y+r*sin(a),z);
    for(let i=1;i<sections.length;i++) for(let j=0;j<6;j++) {
      const a=j*PI/3, c=(j+1)*PI/3, prev=sections[i-1], next=sections[i];
      const paint=j===1 ? next[2] : j<3 ? next[3] : ink;
      fan(paint,[ring(prev,a),ring(prev,c),ring(next,c),ring(next,a)]);
    }
  }
  const body=[[-26,1],[-20,10,blue,teal],[-14,7,teal,ink],[-8,12,sky,blue],
    [1,13,blue,teal],[9,10,teal,blue],[18,6,blue,teal]];
  for(let i=0;i<7;i++) {
    const z=18+14*i, r=6.5-.25*i;
    body.push([z+10,r,sky,blue],[z+14,r-.6,ink,ink]);
  }
  body.push([124,6,teal,sky],[132,5,blue,ink],[138,.5,ink,ink]);
  tube(0,0,body);
  for(const s of [-1,1]) {
    tube(s*8,3,[[-30,.5],[-26,8,teal,blue],[-21,9,pearl,teal],[-14,4,teal,blue]]);
    for(let i=-1;i<=1;i++) {
      const z=7*i;
      const knee=mm(15*s,-9,1.7*z), toe=mm(2*s,-17,z*.65);
      tri(ink,mm(s*5,0,z-2),mm(s*6,0,z+2),knee);
      tri(ink,knee,mm(14*s,-11,1.7*z+1),toe);
    }
    tri(pearl,mm(2*s,1,131),mm(4*s,-1,132),mm(2*s,2,142));
  }
}

// Face the richest stretch of shallows from this particular stem.
function patrol(land,h,seed) {
  let heading=seed*PI*2, depth=0;
  for(let i=0;i<6;i++) {
    const a=seed*PI*2+i*PI/3;
    const p=land.probe(h.x-1.8*sin(a),h.z-1.8*cos(a));
    const d=max(LAKE,p.level)-p.y;
    if(d>depth && !p.dryBed && p.snow<.1) { heading=a; depth=d; }
  }
  return heading;
}

function dash(b,t,mode,bearing,rise,range,duration) {
  const h=b.home;
  const toX=h.x-range*sin(bearing), toZ=h.z-range*cos(bearing);
  b.mode=mode;
  b.leg={
    start:t,duration,cling:b.cling,x:b.x,y:b.y,z:b.z,
    yaw:atan2(b.x-toX,b.z-toZ),toX,toY:b.perch+rise,toZ
  };
}

export function species({player,world,height,quality}) {
  const {land}=world;
  return {
    id:'dragonflies',limit:quality==='phone' ? 5 : 8,range:15,spacing:2.45,
    plants:['cattail'],wind:[.075,.95,.01,.003],field:.75,model,
    find(offer,plants) {
      for(const root of plants) {
        if(root.roll>.34 || root.scale<.72) continue;
        const {y,level,dryBed,pool,snow}=land.probe(root.x,root.z);
        // The abandoned bends have cattails too. Only use stems standing
        // in liquid water, clear of the tarn, snow and thermal pools.
        if(dryBed || pool<1.55 || snow>.08 || max(LAKE,level)<y+.015) continue;
        const {hot,mineral}=land.season(root.x,root.z,snow);
        if(hot>.05 || mineral>.05) continue;
        offer({...root.tip,key:root.key,root,water:max(LAKE,level)});
      }
    },
    pose(b,t,dt) {
      const {home:h,seed}=b, phase=seed*39;
      if(!b.mode) {
        b.heading=patrol(land,h,seed);
        b.mode='perched'; b.cling=1; b.scale=.98+.11*seed;
        b.yaw=b.rest=b.heading+1.17*sin(phase);
        b.y=b.perch=h.y+.017*b.scale;
        // Perches in a clump favour the smallest seed, so make their
        // first departures independent of that order.
        b.until=t+3.1+2.35*sin(phase);
      }
      const near=hypot(player.x-b.x,player.z-b.z)<1.17+.28*seed && abs(player.y-b.y)<1.9;
      if(near && b.mode!=='scattering') {
        // When chased away from the stem, break sideways instead of
        // crossing back through the walker's face to flee again.
        const away=hypot(b.x-h.x,b.z-h.z)>1.45
          ? atan2(h.x-b.x,h.z-b.z)+(seed<.5 ? -1.26 : 1.26)
          : atan2(player.x-h.x,player.z-h.z)+.49*sin(phase+t);
        dash(b,t,'scattering',away,.4+.16*seed,2.7,.45);
        b.hunts=0;
      } else if(b.mode==='perched' && t>=b.until) {
        dash(b,t,'darting',b.heading+.44*sin(phase+t),.22,1.3+.74*seed,.37);
        b.hunts=1;
      } else if(b.mode==='hovering' && t>=b.until) {
        if(b.hunts || hypot(player.x-h.x,player.z-h.z)<1.62) {
          dash(b,t,'darting',b.heading+.95*cos(phase+t*1.6),-.38+.19*sin(phase+t),2.1,.41);
          b.hunts=0;
        } else {
          dash(b,t,'returning',0,0,0,.68);
        }
      }
      const f=b.leg;
      if(f && t>=f.start+f.duration && b.mode!=='hovering') {
        const rest=b.mode==='returning';
        b.mode=rest ? 'perched' : 'hovering';
        b.until=t+(rest ? 3.6+1.3*sin(phase+t) : 1.1+.44*cos(phase+t));
      }
      let yaw=b.rest, bank=0;
      if(b.mode==='perched') {
        b.x=h.x; b.y=b.perch; b.z=h.z;
        b.cling=1; b.leg=null;
      } else {
        const landing=b.mode==='returning', u=(t-f.start)/f.duration;
        const travel=smoothstep(u,0,1), hover=smoothstep(u,1,1.3);
        b.x=lerp(f.x,f.toX,travel)+hover*.035*sin(phase+t*8);
        b.z=lerp(f.z,f.toZ,travel)+hover*.026*sin(t*5-phase);
        const lift=.88*travel*(1-travel)+hover*.025*cos(t*11+phase);
        b.y=max(height(b.x,b.z)+.28,h.water+.24,lerp(f.y,f.toY,travel)+lift);
        b.cling=f.cling*(1-smoothstep(u,0,.25))+(landing ? smoothstep(u,.7,1) : 0);
        yaw=f.yaw+hover*.38*sin(phase+t*3);
        if(landing && u>.52) yaw=b.rest;
        bank=sin(PI*Math.min(u,1));
      }
      const turn=atan2(sin(yaw-b.yaw),cos(yaw-b.yaw));
      b.yaw+=turn*(1-exp(-dt*15));
      b.roll=-.48*bank*sin(turn);
      b.pitch=lerp(.08-.24*bank,.085+.035*sin(t*3+phase),b.cling);
      // Stagger the pairs in flight. Even at a bank the silhouette always
      // has a broad glint, then all four wings level out on the spike.
      const beat=phase+t*(68+6*seed)+.5*sin(t*9);
      b.wing=lerp(.12+.61*sin(beat),.12+.04*sin(t*4+phase),b.cling);
      b.hind=lerp(-.05+.57*cos(beat),-.115+.03*cos(t*4+phase),b.cling);
    }
  };
}
