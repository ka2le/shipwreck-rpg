// The wave's own trees. Everyone grows away from the ground it stands on: up from the crest and the back, straight
// out of the face, and down from the ceiling of the curl, back to back with those above.
import { Rand } from '../../../valley-01/util.js';
import { GIRTH } from '../valley/timber.js';
import { BREAKER } from './earth.js';

const { PI, abs, cos, hypot, min, sin }=Math;
const OAK=6, ALDER=8, BIRCH=9, BEECH=10, WILLOW=5, BROAD=1;
// Where they stand: the stretch of the path v, the crest x, how many, how large, how far apart and which kinds.
// The first of each list are placed by hand, because they make the picture.
const STANDS=[
  { name:'crest', v:[.665,.80], x:[-22,25], n:9, s:[.62,.86], apart:5.6, kinds:[OAK,BEECH,OAK,BIRCH,ALDER], first:[[-9,.70,BEECH,.80],[8.5,.685,OAK,.90],[17,.71,BIRCH,.74]] },
  { name:'back', v:[.81,.945], x:[-25,28], n:8, s:[.55,.82], apart:5.8, kinds:[OAK,ALDER,BIRCH,BROAD] },
  { name:'ceiling', v:[.275,.455], x:[-15,14.5], n:9, s:[.44,.58], apart:4.7, kinds:[OAK,BIRCH,ALDER,OAK,BEECH], first:[[-6.5,.345,OAK,.60],[6.2,.40,WILLOW,.50],[10.5,.30,BEECH,.42],[-12.5,.42,BIRCH,.50]] },
  { name:'face', v:[.125,.225], x:[-19,18], n:6, s:[.24,.38], apart:4.4, kinds:[BIRCH,ALDER,OAK], first:[[-10,.155,BIRCH,.40],[5.5,.185,OAK,.34]] },
  { name:'trough', v:[.02,.075], x:[10,27], n:2, s:[.36,.46], apart:6.5, kinds:[ALDER,BIRCH] },
];
// A way through that stays open, all the way round.
export const aisle=v=>1.2+2.1*sin(v*9.5+.6);
const TOP={ [OAK]:13.3,[ALDER]:12.9,[BIRCH]:13.1,[BEECH]:18,[WILLOW]:13.5,[BROAD]:13.1 }, WIDE={ [OAK]:8,[ALDER]:8.7,[BIRCH]:4.6,[BEECH]:7,[WILLOW]:8.1,[BROAD]:7.1 };

export function plantBreaker(breaker,seed=1) {
  const R=Rand(seed*97+41), { wave }=breaker, list=[], w={};
  breaker.trunks.length=0;
  const keys=['x','y','z','s','h','a','leanX','leanZ','tall','tilt','tone','kind','form'], source=Object.fromEntries(keys.map(k=>[k,[]]));
  const stand=(x,v,kind,s)=>{ const p=wave.at(x,v,{}), uy=cos(p.g), uz=sin(p.g), h=TOP[kind]*s; return { ...p,v,kind,s,uy,uz,h,wide:WIDE[kind]*s,crown:{ x,y:p.y+uy*h*.64,z:p.z+uz*h*.64 } }; };
  function fits(t,apart) {
    if (abs(t.x-aisle(t.v))<1.2+min(2.7,.5*t.wide)) return false; // nor do its boughs hang into it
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
    for (const k of keys) source[k].push(own[k]);
    breaker.trunks.push({ x:t.x,y:t.y,z:t.z,r:girth });
  }
  source.axis=[BREAKER.ax,BREAKER.az];
  return { source,list };
}
