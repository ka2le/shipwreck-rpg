// The banks are two exposures of one dipping stack of limestone beds. A second
// set of steep joints breaks across the beds. Both continue down into the pool.
import * as THREE from 'three';
import { Geo, Rand, TAU, clamp, lerp, place, smooth } from '../../../valley-01/util.js';
import { copies, crag, still } from './relics.js';
import { boulder, mineral } from './mineral.js';
import { X, Y, Z, sheet, walls } from './crag.js';
import { BRIDGE, FALLS, SLIDE, slideAt } from './gorge.js';

const { abs, sin, max, ceil }=Math;
const CREST=[0,.07,.17,.34,.49,.65,.82,1];

// Put vertices close together only at a change of slope. The exposed lip of
// one bed often projects much farther than the softer rock immediately above.
function breaks(R,lo,hi,step) {
  const marks=[];
  let lip=R.range(.1,1);
  while (lo<hi) {
    const span=R.range(2.7,9.3), strength=R.range(.48,1.42), next=R.range(-.7,1);
    const edge=R.range(.13,.41), n=ceil((span-2*edge)/step);
    marks.push({t:lo,joint:strength,offset:-strength*.78});
    for (let i=0;i<=n;i++) {
      const k=i/n;
      marks.push({t:lo+edge+k*(span-2*edge),joint:0,offset:lerp(lip,next,k)});
    }
    lo+=span;
    lip=R.range(-.55,1.1);
  }
  return marks;
}

// Columns end at different beds. Join matching levels, then stitch the crest
// separately so a low part of the rim never pulls a seam across a higher one.
function join(g,left,right) {
  const topA=left.length-CREST.length, topB=right.length-CREST.length;
  let a=0,b=0;
  while (a<topA || b<topB) {
    if (b===topB || a<topA && left[a+1].level<right[b+1].level) {
      g.tri(left[a].i,right[b].i,left[a+1].i); a++;
    } else {
      g.tri(left[a].i,right[b].i,right[b+1].i); b++;
    }
  }
  for (;a+1<left.length;a++,b++) {
    g.tri(left[a].i,right[b].i,right[b+1].i);
    g.tri(left[a].i,right[b+1].i,left[a+1].i);
  }
}

function wall(g,env,side,beds,step,ledges,footings) {
  const { land, noise:{ n2 }, seed }=env, head=side===0;
  const cuts=breaks(Rand(seed*7+side*31),head ? -17 : -130,head ? 17 : -43,step);
  if (side>=0) cuts.reverse();
  const id=side*81, bottom=FALLS.pool, wallStart=g.count;
  let last;
  for (const cut of cuts) {
    const line=[], rock=(x,y,z,bed,seam,damp,sky,level=bed)=>{
      line.push({i:g.v(x,y,z,0,0,0,0,0,[bed,seam,damp,sky]),level});
    };
    for (const bed of beds) {
      // Bend the two families of joints independently. The same trough will
      // open, run under a shelf, then pinch out along its length.
      const v=bed.t, u=cut.t;
      const along=u + 1.8*sin(v*.107+id) + .82*n2(u*.107,v*.14+id) + .15*n2(u*.34,v*.57);
      const dip=head ? -.08*along : -.21*(along+92) + 1.7*sin(along*.11);
      const y=v + dip + .75*n2(along*.14,v*.09) + .17*n2(along*.47,v*.36);
      if (y<bottom-4) continue;
      const bond=n2(along*.085+id,v*.14), cleft=n2(along*.15,v*.062+id);
      const joint=cut.joint*smooth(-.62,.35,bond), part=bed.joint*smooth(-.6,.6,cleft);
      const seam=max(joint,part);
      const flake=n2(along*.28+id,v*.41), tooth=n2(along*.88,v*1.03+id);
      const split=.65*bed.offset*(.65+cleft) + .73*cut.offset*(.7+bond);
      const ridge=1.84*n2(along*.081+id,v*.052)+1.2*cleft+.52*flake+.16*tooth;
      const relief=split+ridge-.78*joint-.55*part;
      const bank=4.1*smooth(48,24,along-FALLS.x);
      const landing=smooth(7,1.8,abs(along-BRIDGE.x));
      const high=head ? FALLS.top-.07 : land.probe(along,FALLS.z+side*(12.4+bank)).y;
      const rim=head ? high : high-.51-.62*landing+(1-landing)*(.4*relief+.38*bond);
      const damp=head ? .9-.46*smooth(4,11,abs(along)) : .08+.47*smooth(-84,-122,along)+.47*smooth(bottom+12,bottom+1,y);
      const sky=clamp(.91+.16*ridge-.44*seam-.17*smooth(rim-1,rim-13,y),.15,1);
      // On the headwall, stay behind the falling sheets. The projecting toes of
      // the side walls become dry land above the splash line, under the forest.
      const bow=side===1 ? smooth(-111,-91,along)*smooth(-64,-77,along)*smooth(bottom+7,-40,y) : 0;
      const front=head ? FALLS.x-2.1+.12*(FALLS.top-y)+relief*.88+4*smooth(5.2,11,abs(along))
        : bank+max(3.55,6.32-relief)+1.82*landing+2.35*bow-1.05*smooth(bottom+9,bottom,y);
      if (y<rim-1 || !line.length) {
        if (head) rock(front,y,FALLS.z+along,v,seam,damp,sky);
        else rock(along,y,FALLS.z+side*front,v,seam,damp,sky);
        if (!head && abs(y-bottom)<.43 && !cut.joint && !bed.joint && along<-53) footings.push([along,side,front]);
        continue;
      }
      // Roll the broken crest out under the soil. Every exposed strip has a
      // buried edge even when a cut has taken most of its neighbouring bed away.
      const back=head ? FALLS.x-6 : bank+13.8;
      for (const k of CREST) {
        const depth=lerp(front,back,k);
        const chip=n2(along*.48,depth*.62+id), crest=n2(along*.21,depth*.29+id);
        const rough=(.90*crest+.57*chip)*smooth(0,.22,k);
        const h=lerp(rim,high-1.9,k*k)-.89*(1-k)**14+.15*flake+rough;
        const drift=along+.29*rough+.62*k*sin(depth*1.1+id);
        const tone=[v+h-y,seam*(1-k),damp,lerp(sky,.97,k),Infinity];
        if (head) rock(depth,h,FALLS.z+drift,...tone);
        else rock(drift,h,FALLS.z+side*depth,...tone);
      }
      break;
    }
    if (last) join(g,last,line);
    last=line;
  }
  if (!head) ledges.push([wallStart,g.count,side]);
}

export function escarpment(env) {
  const {parent,root,mats,seasons,seed,Q,bare,noise,land}=env;
  const R=Rand(seed*71+23), g=new Geo({aFault:4}), group=new THREE.Group(), hanging=[], ferns=[];
  group.name='ravine'; parent.add(group);
  const phone=Q.name==='phone', step=phone ? 1.03 : Q.name==='high' ? .43 : .65;
  const beds=breaks(Rand(seed*17),-79,8,step), ledges=[], footings=[], parts=[];
  for (const side of [-1,1,0]) { const from=g.i.length; wall(g,env,side,beds,step,ledges,footings); parts.push([from,g.i.length]); }
  // Angular debris rests against the cliff, half buried in the pool.
  for (let k=0;k<34 && footings.length;k++) {
    const [x,side,d]=R.pick(footings), r=R.range(.44,2.4);
    boulder(g,noise,k+seed,phone ? 6 : 9,phone ? 9 : 15,{
      x,y:FALLS.pool-.42,z:FALLS.z+side*(d-.35*r),rx:r,ry:r*R.range(.66,1.64),rz:r*.77,yaw:R()*TAU,damp:.75,
    });
  }
  // More of it lines the slide, clear of the middle where one climbs.
  for (let x=SLIDE.foot-1.5,k=0;x<SLIDE.head-4;x+=R.range(1.1,2.9),k++) {
    const r=R.range(.35,1.25), side=k&1 ? 1 : -1, z=FALLS.z+side*(1.75+r+R.range(0,.9));
    boulder(g,noise,k+seed+90,phone ? 5 : 8,phone ? 8 : 13,{
      x,y:max(land.probe(x,z).y,FALLS.pool-1)-.2*r,z,rx:r,ry:r*R.range(.55,.95),rz:r*R.range(.7,1),yaw:R()*TAU,damp:.62-.5*smooth(0,9,slideAt(x)),
    });
  }
  const geometry=g.build();
  geometry.computeVertexNormals();
  const { position,normal }=geometry.attributes;
  // Plant only on actual ledges. Short, uneven drifts at the lip give way to a
  // few long sprays in the cracks, well clear of the trunk crossing.
  for (const [from,to,side] of ledges) for (let i=from;i<to;i++) {
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
    if (normal.getY(i)<.52 || abs(x-BRIDGE.x)<3 || y<FALLS.pool+5 || x>-54 || x<-118) continue;
    if (noise.n2(x*.26,y*.21+side)<-.09 || R()>step*.28) continue;
    const size=R.range(.63,1.68);
    ferns.push(place(x,y-.07,z,R()*TAU,size));
    if (R()<.47) hanging.push(place(x,y+.01,z-side*.08,R()*TAU,size*.74,null,0,R.range(1.3,4.2)));
  }
  still(group,geometry,crag(mineral(mats.rock),seasons),'gorge-cliff');
  // Whoever falls past the walls meets the same rock.
  const [south,north,head]=parts, solid={position:geometry.attributes.position,index:geometry.index};
  land.crags?.push(walls(sheet(solid,[X,Z,Y]),[
    {face:sheet(solid,[X,Y,Z],1,...south),axis:Z,way:1},
    {face:sheet(solid,[X,Y,Z],-1,...north),axis:Z,way:-1},
    {face:sheet(solid,[Z,Y,X],1,...head),axis:X,way:1},
  ],(x,z)=>x<FALLS.x-4 || abs(z-FALLS.z)>9+4.1*smooth(48,24,x-FALLS.x)));
  const plants=[copies(root,group,'hanging',hanging),copies(root,group,'limb-ferns',ferns)].filter(Boolean);
  for (let x=FALLS.x;x<=-49;x+=6) bare.push({x,z:FALLS.z,r:9.5,shade:x<-66 ? .65 : .17});
  for (let x=-46;x<=SLIDE.head;x+=3) bare.push({x,z:FALLS.z,r:3.1,shade:.1});
  return {group,x:BRIDGE.x,z:BRIDGE.z,reach:430,near:[[plants,60]]};
}
