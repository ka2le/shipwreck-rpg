import { curve, lerp, Rand, smooth, TAU } from '../../../valley-01/util.js';
import { path, poolLevel } from '../../../sleeping-hill-02/land.js';
import { shoreline } from '../../../sleeping-hill-03/spring.js';

export const hill={x:-172,y:-82.4,z:-743};
// Continue the slope beneath the standing forest beyond the moving patch.
const shapeRadius=42;
// A long low crown above the ponds. Let the blend into the valley do
// most of the descent so the approach doesn't fall away twice.
const spine=curve([[-30,7],[-16,8.35],[-8,8.6],[-2,8.75],[3,9.54],
  [7,10.04],[11,10.24],[15,10.08],[20,9.38],[28,7.88],[36,6.1]]);

// The drawn surface laps over the coarser valley tiles, then tucks back
// underneath. Leave clearance for their largest triangles below the pools.
export const overlap=d=>.69*smooth(32,23,d)+.84*smooth(19,14,d);

function shape(x,z,p,noise) {
  const u=x-hill.x, v=z-hill.z, d=Math.hypot(u,v);
  const shoulder=Math.hypot(u*.94,v-1.6)+.68*noise.n2(u*.083,v*.092);
  const blend=smooth(shapeRadius,14,lerp(shoulder,d,smooth(16,shapeRadius,d)));
  const turf=smooth(.6,6,path(u,v));
  let y=spine(v)+(.18+.64*turf)*noise.fbm(u*.105,v*.095)
    +(.08+.12*turf)*noise.fbm(u*.42,v*.4);
  const shore=shoreline(u,v,noise);
  if(shore<1.66) {
    const bed=poolLevel+.92*Math.tanh((shore-1)*2.1);
    y=lerp(y,bed,smooth(1.66,1.13,shore)*smooth(.12,.95,Math.abs(u)));
  }
  p.y=lerp(p.y,hill.y+y,blend)-overlap(d);
}

// Old trees along the uphill path, a stand behind each tarn and a broken
// line of younger trunks running out into the woods. Leave the seam open.
const oak=6, ash=0, birch=9, fir=2, beech=10;
export const trees=[
  [-7.8,11.2,oak,1.14],[-13.6,15.2,beech,.86],[-8.7,21.5,birch,.79],
  [-21.8,13.3,fir,1.04],[-24.7,7.6,beech,.83],[-16.4,4.8,ash,1.06],
  [5.8,16.3,birch,.92],[10.4,10.8,beech,1.06],[15.2,14.4,birch,.68],
  [11.8,22.4,ash,1.12],[19.9,8.2,oak,.97],[24.6,4.4,fir,.8],
  [-16.1,-4.2,beech,.98],[-12.6,-12.1,ash,1.11],[-7.6,-14.5,birch,.84],
  [-18.8,-16.2,fir,.94],[-6.3,-23.3,oak,1.04],[-22.3,-7.5,birch,.73],
  [13.1,-3.3,oak,1.08],[18.6,-7.3,birch,.8],[9.1,-13.6,beech,1.13],
  [14.6,-17.8,ash,.84],[21.5,-13.7,fir,.92],[5.3,-20.4,birch,.69]
];

function plantTrees(land,seed) {
  const r=Rand(seed+551), source={x:[],y:[],z:[],form:[],s:[],a:[],h:[],leanX:[],leanZ:[]};
  source.root=i=>land.height(source.x[i],source.z[i])-.13*source.s[i];
  for(const [i,[x,z,form,s]] of trees.entries()) {
    source.x.push(hill.x+x);
    source.z.push(hill.z+z);
    source.form.push(form);
    source.s.push(s);
    source.a.push(r()*TAU);
    source.h.push(r.range(.24,.9));
    source.leanX.push(r.range(-.05,.05));
    source.leanZ.push(r.range(-.05,.05));
    source.y.push(source.root(i));
  }
  return source;
}

export const sites=[{
  id:'sleeping-hill',label:'Sleeping hillside',...hill,r:36,shapeRadius,shape,plantTrees,
  start:{x:hill.x+2.25,z:hill.z+6.6,yaw:.19,pitch:-.42}
}];
