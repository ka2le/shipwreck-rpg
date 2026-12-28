// The wave's own trees. Everyone grows away from the ground it stands on: up from the crest and the back, straight
// out of the face, and down from the ceiling of the curl, back to back with those above.
import { Rand, clamp } from '../../../valley-01/util.js';
import { GIRTH } from '../valley/timber.js';
import { BREAKER } from './earth.js';

const { PI, abs, cos, hypot, min, sin }=Math;
const OAK=6, ALDER=8, BIRCH=9, BEECH=10, WILLOW=5, BROAD=1;
// Where they stand: the stretch of the path v, the crest x, how many, how large, how far apart and which kinds.
// The first of each list are placed by hand, because they make the picture.
const STANDS=[
  { name:'crest', v:[.665,.80], x:[-22,25], n:9, s:[.62,.86], apart:5.6, kinds:[OAK,BEECH,OAK,BIRCH,ALDER], first:[[-10,.70,BEECH,.80],[-3.4,.642,BIRCH,.62],[11,.639,BIRCH,.66],[3,.71,OAK,.84],[21,.71,BIRCH,.74]] },
  { name:'back', v:[.81,.945], x:[-25,28], n:8, s:[.55,.82], apart:5.8, kinds:[OAK,ALDER,BIRCH,BROAD] },
  { name:'ceiling', v:[.275,.455], x:[-16,15], n:8, s:[.38,.55], apart:4.7, kinds:[OAK,BIRCH,ALDER,OAK,BEECH], first:[[-7.6,.47,BIRCH,.53],[5.6,.46,BIRCH,.48],[3.5,.345,WILLOW,.47],[12,.30,BEECH,.42],[-15,.365,BIRCH,.49]] },
  { name:'face', v:[.125,.225], x:[-19,18], n:5, s:[.24,.38], apart:4.4, kinds:[BIRCH,ALDER,OAK], first:[[-10,.145,BIRCH,.37],[5.5,.185,OAK,.34]] },
  { name:'trough', v:[.02,.075], x:[10,27], n:2, s:[.36,.46], apart:6.5, kinds:[ALDER,BIRCH] },
];
// The shore path enters from one side, crosses the underside diagonally,
// then bends across the crown. Distances are in the unrolled surface.
export const aisle=v=>-22+25*min(.1,v)+52*clamp(v-.1,0,.4)+14*clamp(v-.5,0,.12)
  +145*clamp(v-.62,0,.055)+56*clamp(v-.675,0,.115)+.2*sin(v*34);
const TOP={ [OAK]:13.3,[ALDER]:12.9,[BIRCH]:13.1,[BEECH]:18,[WILLOW]:13.5,[BROAD]:13.1 }, WIDE={ [OAK]:8,[ALDER]:8.7,[BIRCH]:4.6,[BEECH]:7,[WILLOW]:8.1,[BROAD]:7.1 };

export function plantBreaker(breaker,seed=1) {
  const R=Rand(seed*97+41), { wave }=breaker, list=[], w={};
  breaker.trunks.length=0;
  const keys=['x','y','z','s','h','a','leanX','leanZ','tall','tilt','tone','kind','form','autumn'], source=Object.fromEntries(keys.map(k=>[k,[]]));
  const stand=(x,v,kind,s)=>{ const p=wave.at(x,v,{}), uy=cos(p.g), uz=sin(p.g), h=TOP[kind]*s; return { ...p,v,kind,s,uy,uz,h,wide:WIDE[kind]*s,crown:{ x,y:p.y+uy*h*.64,z:p.z+uz*h*.64 } }; };
  function fits(t,apart) {
    if (abs(t.x-aisle(t.v))<2.1+min(3.2,.75*t.wide) || abs(t.x)<2.7) return false;
    for (const o of list) {
      if (hypot(t.x-o.x,t.y-o.y,t.z-o.z)<apart) return false;
      // Crowns that grow towards each other keep a little air between them.
      if (t.uy*o.uy+t.uz*o.uz<.5 && hypot(t.crown.x-o.crown.x,t.crown.y-o.crown.y,t.crown.z-o.crown.z)<.62*(t.wide+o.wide)) return false;
    }
    // Room above it, up to the earth on the other side.
    for (let q=1.5;q<t.h*1.06;q+=.8) if (wave.solid(t.x,t.y+t.uy*q,t.z+t.uz*q)) return false;
    return true;
  }
  for (const { name,v,x,n,s,apart,kinds,first=[] } of STANDS) {
    let count=0;
    for (const [x0,v0,kind,size] of first) { const t=stand(x0,v0,kind,size); t.stand=name; list.push(t); count++; }
    for (let tries=0;count<n && tries<260;tries++) { const t=stand(R.range(...x),R.range(...v),R.pick(kinds),R.range(...s)); if (!fits(t,apart)) continue; t.stand=name; list.push(t); count++; }
  }
  for (const t of list) {
    const deep=.12+.22*t.s, girth=(GIRTH[t.kind] ?? .45)*t.s;
    breaker.world(t.x,t.z-t.uz*deep,w);
    const own={ x:w.x,y:t.y-t.uy*deep,z:w.z,s:t.s,h:R(),a:R()*2*PI,leanX:R.range(-.05,.05),leanZ:R.range(-.05,.05),tall:t.s*R.range(.94,1.05),tilt:t.g,tone:t.stand==='ceiling' || t.stand==='face' ? .62 : 1,kind:t.kind,form:t.kind };
    // A matched pair on either side of the lip sheds gold in both directions.
    if(t.kind===BIRCH && t.v>.34 && t.v<.72) own.autumn=.95;
    for (const k of keys) source[k].push(own[k]);
    breaker.trunks.push({ x:t.x,y:t.y,z:t.z,r:girth });
  }
  source.axis=[BREAKER.ax,BREAKER.az];
  return { source,list };
}
