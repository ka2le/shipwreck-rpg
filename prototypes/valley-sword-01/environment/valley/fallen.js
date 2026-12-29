// The windthrows open a small hole in a living canopy. Pick them before the
// shade map is drawn, then lay the timber after the landmarks take their places.
import * as THREE from 'three';
import { Geo, Rand, TAU, lerp, smooth, sweep } from '../../../valley-01/util.js';
import { createWoodland } from './habitat.js';
import { GLADES, KEEPS } from './keeps.js';
import { LAKE, VIEWS } from './geography.js';
import { limb, snapped, sliver, tier } from './deadwood.js';
import { windthrow } from './windthrow.js';
import { still } from './relics.js';
import { inStone } from './rock-garden.js';

const { abs, cos, sin, floor, min, max }=Math;
const overlaps=(sites,x,z,r)=>sites.some(p=>abs(x-p.x)<r+p.r && (x-p.x)**2+(z-p.z)**2<(r+p.r)**2);

export function fallenGaps({land,solids,reserved,seed,camps=[]}) {
  const gaps=[];
  if (!land.paint) return gaps;
  const wood=createWoodland(land,true,[]), R=Rand(seed*71+391);
  const keep=[...GLADES,...KEEPS,...camps,...VIEWS.map(({x,z})=>({x,z,r:5})),
    {x:16,z:-695,r:26},{x:-95,z:-742,r:34}];
  for (let i=0;i<1800 && gaps.length<10;i++) {
    const x=R.range(-394,390), z=R.range(-1120,-173), a=R()*TAU, len=R.range(10.5,14), girth=R.range(.65,.85);
    const r=len*.5+2.7, dx=cos(a), dz=sin(a), p=land.probe(x,z);
    if (p.y<LAKE+2 || p.snow>.18 || p.trail-p.half<r || wood.remote(x,z)>.09 || p.wet<r || wood(x,z,p.y)<.71) continue;
    if (overlaps(keep,x,z,r+3) || overlaps(gaps,x,z,85) || reserved?.(x,z,r+3)) continue;
    const line=[];
    for (let j=0;j<=24;j++) {
      const t=j/24, d=(t-.5)*len, u=x+d*dx, v=z+d*dz, q=land.probe(u,v);
      if (q.trail-q.half<4 || q.wet<4 || q.y<LAKE+1 || q.snow>.25 || solids.hits(u,v,3) || inStone(land,u,q.y,v,1.3)) break;
      const soil=q.y;
      if (j%4===0 && abs(land.height(u-dz,v+dx)-land.height(u+dz,v-dx))>1.17) break;
      const radius=girth*lerp(1,.51,t);
      line.push([u,soil+radius*.79,v,radius]);
    }
    if (line.length<25 || abs(line[0][1]-line[24][1])>len*.34 ||
        line.some((p,j)=>abs(p[1]-lerp(line[0][1],line[24][1],j/24))>.31)) continue;
    // Let the bole settle into the soil rather than follow every ripple.
    for (let j=1;j<24;j++) {
      const p=line[j], h=lerp(line[0][1],line[24][1],j/24);
      p[1]+=min(.095*p[3],.66*(h-p[1]));
    }
    for (let j=0;j<5;j++) line[j][3]*=1+.26*smooth(5,0,j);
    gaps.push({x,z,r,dx,dz,line,seed:seed*239+i});
  }
  return gaps;
}

// A narrow way past the log, continuing in short bends into the thicket
// at either end. Pick the more sheltered bank. Stop at rough or occupied
// ground instead of cutting through a rock, a stream or a den.
function passage({land,room,solids,reserved,woodland},keep,{x,z,dx,dz,seed}) {
  let best=[], score=0, bank=1;
  for (const side of [-1,1]) {
    const points=[];
    let total=0;
    for (const end of [-1,1]) {
      let prev=end===1 ? points.at(-1)?.y : undefined;
      for (let k=end===1 ? 1 : 0;k<37;k++) {
        const d=end*k*.62, bend=sin(d*.34+seed)*(.45+1.6*smooth(4,13,abs(d)));
        const offset=side*(3.25+bend), u=x+d*dx-offset*dz, v=z+d*dz+offset*dx;
        const {y,trail,half,wet,snow}=land.probe(u,v);
        if (y<LAKE+1 || trail-half<3 || snow>.3 || wet<2 || room(u,v)<1.5 || (prev!==undefined && abs(y-prev)>.38) ||
            reserved?.(u,v,2.4) || solids.hits(u,v,1.6) || overlaps(keep,u,v,2.4) || inStone(land,u,y,v,.84)) break;
        const shade=woodland(u,v,y);
        total+=.3+shade;
        points.push({x:u,y,z:v,shade,dx,dz});
        prev=y;
      }
      if (end<0) points.reverse();
    }
    if (total>score) { score=total; best=points; bank=side; }
  }
  return {bank,points:best};
}

// Only cells near a way pay for the distance test. The forest keeps hard
// wood away. In the soft cover both the model and its portrait are shortened
// on the tread, and taller canes and fronds reach over from the sides.
function passages(paths) {
  const cells=new Map(), key=(i,j)=>i*4096+j, near=(x,z)=>cells.get(key(floor(x/12),floor(z/12)));
  for (const path of paths) for (const p of path) {
    const i=floor(p.x/12), j=floor(p.z/12);
    for (let a=i-1;a<=i+1;a++) for (let b=j-1;b<=j+1;b++) {
      const k=key(a,b);
      if (!cells.has(k)) cells.set(k,[]);
      cells.get(k).push(p);
    }
  }
  const inside=(x,z,r)=>near(x,z)?.some(p=>(x-p.x)**2+(z-p.z)**2<r*r);
  const tracks=(x,z,r)=>inside(x,z,r+1.04);
  tracks.near=(x,z)=>{
    const list=near(x,z);
    if (!list) return;
    return (u,v,height)=>{
      let d=1;
      for (const p of list) d=min(d,(u-p.x)**2+(v-p.z)**2);
      return lerp(.32/height,1,smooth(.21,.88,d));
    };
  };
  tracks.fringe=(x0,z0,C,R,set,mid)=>{
    const list=near(x0+C/2,z0+C/2);
    if (!list) return;
    for (const p of list) {
      if (p.x<x0 || p.x>=x0+C || p.z<z0 || p.z>=z0+C || p.shade<.24) continue;
      const d=R.range(.86,1.36)*R.sign(), x=p.x-d*p.dz, z=p.z+d*p.dx;
      if (!inside(x,z,.76)) set(R()<.66 ? 'swordfern' : 'berrybush',x,z,R.range(.95,1.42),mid);
    }
  };
  return tracks;
}

// A lifted root plate at one end and a splintered, tapering break at the
// other. A single bark mesh carries torn fibres, branch stubs and moss.
function uprooted({Q,solids,land},{line,seed,dx,dz},bank) {
  const R=Rand(seed), wood=new Geo({aBark:4});
  const pts=line.map(([x,y,z])=>new THREE.Vector3(x,y,z)), girth=line[0][3];
  const fork=tier(Q,10,8,6), cols=tier(Q,28,21,14);
  const axis=new THREE.Vector3(dx,0,dz), side=new THREE.Vector3(-dz,0,dx);
  const radius=t=>line[Math.round(t*24)][3];
  const ridge=(t,a)=>sin(a*5+4*t+seed)*.052+cos(a*9-6*t)*.045;
  const strips=t=>smooth(.1,.34,t)*smooth(.97,.65,t);
  sweep(wood,pts,(t,a)=>radius(t)*(1+ridge(t,a)),cols,
    (t,u,length)=>[u*4+sin(t*8)*.04,length/2.5],
    (t,a)=>[[.21+strips(t)*max(0,cos(3*a+sin(t*8)))*.57,.8+.19*cos(a),
      .31+.23*cos(t*15+a*4)+.11*cos(a),.12-.94*ridge(t,a)]]);
  // A ragged plate of exposed roots trails behind the pitch of the fall.
  // Branches that still stand tall keep to the far side of the passage.
  function arm(start,along,out,rise,r,splinters) {
    const tip=start.clone().addScaledVector(axis,along).addScaledVector(side,out);
    tip.y+=rise;
    const mid=start.clone().lerp(tip,.57).addScaledVector(side,out*.14);
    mid.y+=R.range(-.13,.19);
    const stem=[start,mid,tip], end=r*R.range(.26,.65);
    limb(wood,stem,r,end,fork,{moss:.52,flare:.22});
    snapped(wood,R,tip,tip.clone().sub(mid).normalize(),end,splinters,r*1.35);
    if (r>.13) {
      land.holds.limb(stem.map((p,j)=>[p.x,p.y,p.z,lerp(r,end,j/2)]));
      for (let j=0;j<3;j++) solids.add(stem[j].x,stem[j].z,lerp(r,end,j/2)).hold=true;
    }
    return mid;
  }
  for (let j=0;j<7;j++) {
    const a=lerp(-1.85,1.85,(j+R.range(-.34,.34))/6), span=R.range(1.34,2.21);
    const at=arm(pts[1],R.range(-1.62,-.91),span*sin(a)*.86,span*cos(a),girth*.325,6);
    arm(at,-.73,R.range(-.36,.36),R.range(-.64,.52),.091,4);
  }
  for (let j=4;j<24;j+=2+floor(3*R())) {
    const r=radius(j/24), short=R()<.52, out=r*(short ? bank : -bank);
    const at=arm(pts[j],R.range(.43,1.32),out*(short ? 1.38 : 2.45),R.range(.34,1.65),r*.36,6);
    if (!short) arm(at,.84,out*.86,R.range(-.38,.67),r*.15,4);
  }
  // Long cracks lift thin strips of the bark. Keep the low end embedded.
  for (let j=0;j<9;j++) {
    const k=R.pick([2,4,8,11,14,17,19]), s=R.sign();
    const foot=pts[k].clone().addScaledVector(side,s*line[k][3]*.71);
    const tip=pts[k+3].clone().addScaledVector(side,s*line[k+3][3]*1.09);
    foot.y+=line[k][3]*.44;
    tip.y+=line[k+3][3]*.72;
    sliver(wood,foot,tip,side,.16,.045,{moss:.21,bow:s*.12});
  }
  for (const [j,k] of [[0,1],[24,23]]) {
    snapped(wood,R,pts[j],pts[j].clone().sub(pts[k]).normalize(),line[j][3],tier(Q,17,13,9),.67);
  }
  const mesh=wood.build(), grain=mesh.attributes.aBark;
  // The cut ends are drier and much paler than the rain-blackened bark.
  for (let i=0;i<grain.count;i++) {
    if (grain.getX(i)===1) {
      grain.setY(i,.85+.4*grain.getY(i));
      grain.setW(i,grain.getW(i)*.1);
    } else grain.setY(i,.48+.58*grain.getY(i));
  }
  // The windthrow shader only reads a knot on a worn face.
  const knots=new THREE.BufferAttribute(new Float32Array(mesh.attributes.position.count*3),3);
  for (let i=0;i<25;i++) for (let j=0;j<=cols;j++) {
    const u=j/cols, a=u>.5 ? u-1 : u;
    const k=i<9 ? 5 : i<16 ? 12 : 20;
    knots.setXYZ(i*(cols+1)+j,(a-(k===12 ? -.23 : .16))*12,(i-k)*.63,abs(a)<.39 ? 1 : 0);
  }
  mesh.setAttribute('aKnot',knots);
  return mesh;
}

export function plantFallen(env,gaps) {
  const {parent,solids,land,bare,mats,camps}=env;
  const keep=[...GLADES,...KEEPS,...camps,...bare], paths=[];
  const group=new THREE.Group(), bark=windthrow(mats.bark);
  group.name='valley-windthrows';
  parent.add(group);
  for (const gap of gaps) {
    const {line}=gap;
    if (line.some(([x,,z])=>solids.hits(x,z,2) || overlaps(bare,x,z,2))) continue;
    const {bank,points}=passage(env,keep,gap);
    if (points.length>16) paths.push(points);
    still(group,uprooted(env,gap,bank),bark,'windthrow');
    land.holds.limb(line);
    for (const [x,,z,r] of line) solids.add(x,z,r).hold=true;
  }
  env.tracks=passages(paths);
  return {dispose() { group.children.forEach(m=>m.geometry.dispose()); bark.dispose(); group.removeFromParent(); }};
}
