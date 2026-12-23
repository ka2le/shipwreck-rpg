import * as THREE from 'three';
import { TAU, Rand, Geo, sweep, place, chunked, lerp, smooth, clamp } from '../../valley-01/util.js';
import { leafBlade, twig } from '../../valley-01/foliage.js';
import { SUN } from '../../valley-01/layout.js';
import { habitats, waterY } from './terrain.js';

const V = THREE.Vector3;
const reach = {
  'moss-cushions':14, 'fallen-leaves':19, grass:26, sorrel:19,
  'fern-close':19, 'shrub-close':22, 'limb-ferns':22, 'weeping-sprays':24,
  'moonbell':24, mushrooms:17, crosier:20, fungus:18, silverwort:24,
  fern:30, 'fern-far':43, shrub:44, hanging:42, 'sticks':18,
};

// The main forest already grew real leaves, grass, little fungi, etc. Replant
// those exact meshes, with their wind and texture uniforms, in local batches.
export function nursery({root,terrain,flex,seed}, source) {
  const R=Rand(seed*71+90), batches=new Map(), up=new V();
  for(const item of source.children) {
    if(!item.isInstancedMesh) continue;
    if(!batches.has(item.name)) batches.set(item.name,[]);
    const variants=batches.get(item.name);
    if(!variants.some(it=>it.geometry===item.geometry)) {
      variants.push({geometry:item.geometry, material:item.material, items:[], cast:item.castShadow, order:item.renderOrder});
    }
  }
  const chips=new THREE.IcosahedronGeometry(1,1);
  batches.set('gravel',[{geometry:chips,material:batches.get('stone')[0].material,items:[],cast:false,order:1}]);
  function put(name,m,variant=0) {
    const variants=batches.get(name);
    if(!variants) return; // Several small species are absent on Light.
    variants[variant%variants.length].items.push({x:m.elements[12],z:m.elements[14],m});
  }
  function plant(name,x,z,s,align=.45,cover=0) {
    const y=terrain.height(x,z);
    if(y<waterY-.04 && terrain.pond(x,z)<1.02) return;
    if(terrain.gap(x,z)<s*.45 || terrain.blocked(x,z,.035)) return;
    if(name==='fern-close' && !batches.has(name)) name='fern';
    put(name,place(x,y-.025*s,z,R()*TAU,s, terrain.normal(x,z,up),align,s*R.range(.85,1.14)));
    if(cover) flex.addCover(x,z,s*.66,cover);
  }
  function stone(x,z,r,h,depth=r,angle=0,base=terrain.height(x,z)) {
    put(r<.29?'gravel':'stone',place(x,base+.14*h,z,angle,r,null,0,h,depth),Math.floor(R()*3));
    if(h>.39) terrain.solid(x,z,Math.min(r,depth)*.91);
  }
  function finish() {
    for(const [name,variants] of batches) {
      const cell=name==='valley-forest'?125:reach[name] ? (reach[name]<22 ? 11 : 15) : 22;
      for(const {geometry,material,items,cast,order} of variants) {
        if(!items.length) continue;
        chunked(root,geometry,material,items,cell,{name,cast,order});
      }
    }
  }
  return {put,plant,stone,finish};
}

export function prune(children,Q) {
  const factor=Q.name==='phone'?.82:1;
  const list=[], short=[];
  const fades={'moss-cushions':Q.fadeMoss[1],grass:Q.fadeGrass[1],sorrel:Q.fadeSmall[1],
    'fallen-leaves':Q.fadeSmall[1],gravel:16};
  for(const mesh of children) {
    if(fades[mesh.name] && mesh.isInstancedMesh) {
      const {center,radius}=mesh.boundingSphere, range=fades[mesh.name]+.9;
      short.push({mesh,center,max:(range+radius)**2,range:range**2,source:mesh.instanceMatrix.array.slice()});
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      continue;
    }
    if(!reach[mesh.name] || !mesh.boundingSphere) continue;
    // The projected shadows are static, so small plants already faded to
    // nothing don't have to be submitted on every walk or discovery.
    const {center,radius}=mesh.boundingSphere;
    const max=(radius+reach[mesh.name]*factor)**2;
    list.push({mesh,center,max});
  }
  let lastX=Infinity,lastZ=Infinity;
  return eye=>{
    for(const {mesh,center,max} of list) {
      mesh.visible=(eye.x-center.x)**2+(eye.z-center.z)**2<=max;
    }
    // Drop blades that the original distance shader has already shrunk to
    // zero. The guard band keeps the next half metre ready without per-frame
    // matrix uploads while watching a stationary animal.
    if((eye.x-lastX)**2+(eye.z-lastZ)**2<.25) return;
    lastX=eye.x; lastZ=eye.z;
    for(const {mesh,center,max,range,source} of short) {
      mesh.visible=(eye.x-center.x)**2+(eye.z-center.z)**2<=max;
      if(!mesh.visible) continue;
      let n=0;
      const target=mesh.instanceMatrix.array;
      for(let i=0;i<source.length;i+=16) {
        if((source[i+12]-eye.x)**2+(source[i+14]-eye.z)**2>=range) continue;
        for(let j=0;j<16;j++)target[n++]=source[i+j];
      }
      mesh.count=n/16;
      mesh.visible=n>0;
      if(n) mesh.instanceMatrix.needsUpdate=true;
    }
  };
}

// A second generation of trees below the lip leans out over the clearing.
// The final pair shelter a path behind the steam vents.
const ancients = [
  [-6.6,-25.5,.87,12.0,  1.8,-28.3],
  [10.6,-26.7,.76,11.4,  3.2,-27.9],
  [-2.4,-36.4,.89,7.2,  6.7,-35.3],
  [-13.6,-38.7,1.31,18, -7.5,-39.4],
  [-4.5,-44.6,.93,11.2, -8.7,-46.5],
  [10.5,-51.8,1.18,10.7, 5.2,-47.3],
  [-12.4,-50.5,.82,13.8,-7.8,-52.4],
  [-4.35,-61.1,.94,12.4,-3.3,-55],
  [-20.5,-61.4,1.14,17, -16.3,-62.9],
];
export function buildWood({root,terrain,seed,noise,Q,mats,trails},{put}) {
  const R=Rand(391*seed+9), light=Q.name==='phone', high=Q.name==='high';
  const up=new V(0,1,0);
  const solid=(g,mat,name,cast=true)=>{
    const m=new THREE.Mesh(g.build(),mat); m.name=name; m.castShadow=cast; m.receiveShadow=true;
    root.add(m);
  };
  const clearings=Object.values(habitats);
  function crown(p,size) {
    const m=place(p.x,p.y,p.z,R()*TAU,size,
      new V(R.gauss()*.4,1,R.gauss()*.4).normalize(),1,size*R.range(.76,1.16));
    const variant=R()>.5?1:0;
    for (const site of clearings) {
      const t=(p.y-site.y-.5)/SUN.y;
      if(t>0 && Math.hypot(p.x-SUN.x*t-site.x,p.z-SUN.z*t-site.z)<size*.85+site.r*.55) return;
    }
    // Thin the uphill face of each crown, keeping the snowy crest between
    // the two gateway trees. From the pool the branches still meet overhead.
    const dx=Math.abs(p.x+(.07*p.z)-.1);
    if(dx<.162*(-p.z)+size*.5 && p.y>2.65+dx*.42) {
      if(dx<4.2) return;
      m.scale(new V(.59,.53,.59));
    }
    put('canopy',m,variant);
  }
  function limb(g,pts,r0,r1,moss=.51) {
    const n=r0>.20 ? high?14:10 : 6, phase=R()*TAU;
    const tiles=Math.max(1,Math.round(r0*5.2));
    sweep(g,pts,(t,a)=>lerp(r0,r1,t)*(1+.09*Math.sin(3*a+6*t+phase)+.055*Math.cos(23*t+phase)),
      n,(t,u,l)=>[u*tiles,l*.44+phase],(t,a)=>[[0,.73+.24*Math.cos(a),moss*(.65+.35*Math.cos(a)),.52]]);
  }
  for(const [x,z,r,H,tipX,tipZ] of ancients) {
    const g=new Geo({aBark:4}), ivy=new Geo({aFx:4});
    const y=terrain.height(x,z), phase=R()*TAU, leanX=R.range(-1.8,1.8), leanZ=R.range(-1.8,1.8);
    terrain.solid(x,z,r*1.17,true);
    const center=h=>new V(x+leanX*(h/H)**2+.13*Math.sin(.53*h),y+h,z+leanZ*(h/H)**2+.12*Math.sin(.73*h));
    function bark(a,h,offset=0) {
      const wave=Math.cos(a*7+Math.sin(h*.55+phase)*.71+phase)*.086
        +Math.sin(a*11-.36*h)*.033+.067*noise.n3(Math.sin(a),h*.88,Math.cos(a));
      const fin=Math.max(0,Math.cos(5*a+phase+h*.09))**5;
      const radius=r*((1+wave)*(1-.68*h/H)+(.20+1.06*fin)*Math.exp(-Math.max(0,h)*1.24))+offset;
      return center(h).add(new V(Math.cos(a)*radius,0,-Math.sin(a)*radius));
    }
    const rings=high?42:light?21:32, cols=high?60:light?28:43;
    const pos=[], levels=[];
    for(let i=0;i<rings;i++) {
      const h=-.84+(H+.84)*(i/(rings-1))**1.67;
      levels.push(h);
      for(let j=0;j<cols;j++) bark(j*TAU/cols,h).toArray(pos,pos.length);
    }
    g.surface(rings,cols,pos,true,(i,j)=>[j/cols*Math.round(r*6.4),levels[i]/2.3],
      (i,j)=>[[smooth(1.9,-.35,levels[i])*.75,.47+.51*smooth(-.2,1.7,levels[i]),
        .16+.47*smooth(5,.1,levels[i])+.18*Math.cos(j*TAU/cols),.33]]);
    for(let i=0;i<5;i++) {
      const a=(i*TAU-phase)/5, dir=new V(Math.cos(a),0,-Math.sin(a));
      const len=r*R.range(2.45,3.8), pts=[];
      for(let j=0;j<=11;j++) {
        const t=j/11,p=center(.6).addScaledVector(dir,r*.68+len*t);
        p.x+=.17*Math.sin(7*t+phase); p.z+=.14*Math.sin(4*t+phase);
        p.y=terrain.height(p.x,p.z)+.68*r*(1-t)**3-.13*t**4;
        if(terrain.gap(p.x,p.z)<.55) {p.y-=.53; pts.push(p); break;}
        pts.push(p);
        if(j===2) terrain.solid(p.x,p.z,.23*r);
        if(j<9) {
          const s=.33*r*(1-t)+.03;
          for(let k=0;k<(light?1:3);k++) {
            put('moss-cushions',place(p.x+R.gauss()*.09,p.y+.91*s,p.z+R.gauss()*.09,R()*TAU,R.range(.83,1.52)));
          }
          if(R()<.21) put('limb-ferns',place(p.x,p.y+s*.7,p.z,R()*TAU,R.range(.7,1.33)));
        }
      }
      if(pts.length>1) limb(g,pts,.35*r,.019,.78);
    }
    // Rooted ivy and a small cluster of bracket fungi grow on the trail side.
    const face=Math.atan2(z-tipZ,tipX-x);
    for(let i=0;i<(light?1:3);i++) {
      let a=face+R.range(-.9,.9);
      const points=[];
      for(let h=.24;h<4.2;h+=.145) {
        a+=R.gauss()*.095;
        const p=bark(a,h,.012); points.push(p);
        const normal=new V(Math.cos(a),.12,-Math.sin(a));
        const dir=normal.clone().multiplyScalar(.42).addScaledVector(up,-1)
          .addScaledVector(new V(Math.sin(a),0,Math.cos(a)),R.gauss());
        const size=R.range(.095,.174),tint=R();
        leafBlade(ivy,R()>.4?'ivyA':'ivyB',p,dir,size,size,1,
          {face:normal,droop:0,fold:.08},t=>[[.32*t,tint,.6+.4*t,0]]);
        if(R()<.095) put('fungus',place(p.x,p.y,p.z,a+Math.PI/2,R.range(.085,.18)));
      }
      twig(ivy,points,.011,.003,3,()=>[[0,.3,.68,0]]);
    }
    // The eye-height pendants are attached to a continuous, high fork.
    const tip=new V(tipX,terrain.height(tipX,tipZ)+3.42,tipZ);
    const start=center(3.55);
    const arch=[start,start.clone().lerp(tip,.29).add(new V(-.26,.78,.28)),
      start.clone().lerp(tip,.72).add(new V(.15,.43,-.23)),tip];
    const branch=new THREE.CatmullRomCurve3(arch).getPoints(18);
    limb(g,branch,r*.30,.034,.75);
    for(let k=4;k<=18;k++) {
      const p=branch[k], s=R.sign();
      if(k%2===0) {
        const q=p.clone().add(new V(R.gauss()*.58,R.range(-.32,.37),s*R.range(.55,1.2)));
        limb(g,[p,p.clone().lerp(q,.44).addScaledVector(up,.14),q],.047,.012);
        put('weeping-sprays',place(q.x,q.y,q.z,R()*TAU,R.range(.92,1.48)));
        crown(q,R.range(.64,1.12));
        trails.push({p:q,len:R.range(.68,1.55)});
      }
      if(k%3===0 || k===17) {
        const len=k===17 ? 2.26 : R.range(.92,1.93);
        trails.push({p,len});
      }
      if(k%4===0) put('limb-ferns',place(p.x,p.y+.15*r,p.z,R()*TAU,.87));
    }
    // Crooked crown branches fork twice above the understorey.
    for(let k=0;k<8;k++) {
      const a=k*2.39+phase, h=H*(.39+k*.083);
      const p=center(h), l=R.range(4.5,6.6)*(1-k*.087)*Math.min(1,H/11);
      const tip=p.clone().add(new V(l*Math.cos(a),l*R.range(.24,.84),l*Math.sin(a)));
      const mid=p.clone().lerp(tip,.53).add(new V(R.gauss()*.61,.5,R.gauss()*.61));
      limb(g,new THREE.CatmullRomCurve3([p,mid,tip]).getPoints(6),r*.24,.046);
      for(const s of [-1,1]) {
        const q=tip.clone().add(new V(Math.sin(a)*s*1.36,R.range(-.4,.84),-Math.cos(a)*s*1.36));
        limb(g,[mid,mid.clone().lerp(q,.43).addScaledVector(up,.35),q],.096,.021);
        for(let i=0;i<(light?2:4);i++) crown(q.clone().lerp(mid,i*.2),R.range(1.48,2.52));
      }
      crown(tip,2.2);
      put('hanging',place(mid.x,mid.y,mid.z,R()*TAU,1.25,null,0,R.range(1,2.6)));
    }
    crown(center(H),2.6);
    solid(g,mats.bark,'ridge-wood'); solid(ivy,mats.ivy,'ridge-ivy',false);
  }

  // Replant the outlying individuals from the original grove, with a more
  // open gap above the pools and a near-continuous boundary on both slopes.
  const planted=[];
  for(let i=0;i<780 && planted.length<(light?49:72);i++){
    const z=R.range(-76,-23), x=R.range(-28,29);
    const outer=x<terrain.west(z)-.4 || x>terrain.east(z)+.4 || z<terrain.end(x);
    if(!outer && (terrain.gap(x,z)<2.7 || terrain.pathDist(x,z)<3.35 || R()>.66)) continue;
    if(x>-8.5 && x<12 || terrain.pond(x,z)<1.46) continue;
    if(terrain.blocked(x,z,2.3) || planted.some(p=>(x-p.x)**2+(z-p.z)**2<12)) continue;
    const y=terrain.height(x,z), s=R.range(.68,1.19)*(z < -57 && x<17 && x>-14 ? .71 : 1);
    // The most densely fluted model reads best within walking distance.
    const v=outer ? Math.floor(R()*3) : 1;
    planted.push({x,z});
    put('forest-trunks',place(x,y-(outer ? .85 : .28),z,R()*TAU,s),v);
    terrain.solid(x,z,[.51,.7,.42][v]*s,true);
    const h=[16,18,14][v]*s;
    put('canopy',place(x,y+h,z,x,.95*s*2.35));
    for(let j=0;j<27;j++) {
      const t=j/27, a=j*2.4, radius=R.range(1.4,3.8)*(1-t*.58)*s;
      crown(new V(x+Math.cos(a)*radius,y+h*(.46+.64*t),z+Math.sin(a)*radius),R.range(1.83,2.8)*s);
    }
  }

  // The farther viewpoint looks over a second belt of pines on the flank.
  // These use the existing forest atlas and sit below the mountain skyline.
  const distant=Rand(seed*71+191);
  for(let i=0;i<620;i++) {
    const x=distant.range(-57,64),z=distant.range(-185,-95);
    if(noise.n2(x*.065,z*.052)<-.12 && distant()>.13) continue;
    const y=terrain.height(x,z),h=distant.range(4.6,14)*smooth(-85,-124,z);
    put('valley-forest',place(x,y-.13,z,0,h*.93,null,0,h,distant.pick([1,2,3,7,8])));
  }
}

export function floorCover({terrain,seed,Q,noise},{plant,stone}) {
  const R=Rand(seed*479+91), factor=Q.name==='phone'?.59:Q.name==='high'?1.35:1;
  // Drifts run across the hill, with more ferns at the foot of the trees.
  for(let i=0;i<385*factor;i++) {
    const z0=R.range(-72,-20), x0=R.range(terrain.west(z0)-3,terrain.east(z0)+3);
    const species=R.pick(['grass','grass','grass','sorrel','fern-far','shrub','silverwort']);
    const n=species==='grass'?19:species==='sorrel'?15:species==='silverwort'?5:7;
    for(let j=0;j<n;j++) {
      const x=x0+R.gauss()*1.34, z=z0+R.gauss()*1.5;
      if(z>-20.35) continue;
      const d=terrain.pathDist(x,z), gap=terrain.gap(x,z);
      if(d<.58 || gap<.19 || Math.hypot(x+12,z+60)<5.5) continue;
      const size=R.range(.65,1.34)*clamp((d+.47)*.56,.54,1);
      if(species==='shrub' && (d<2.7 || gap<1.85)) continue;
      plant(species,x,z,species==='shrub'?size*1.31:size,.49,species==='grass'?.3:.78);
    }
  }
  for(let i=0;i<5000*factor;i++){
    const z=R.range(-70,-20.4), x=R.range(terrain.west(z),terrain.east(z));
    const d=terrain.pathDist(x,z), gap=terrain.gap(x,z);
    if(d>4.6 || gap<.03 || terrain.pond(x,z)<.98) continue;
    if(d<1.17){
      if(R()<.32) plant('fallen-leaves',x,z,R.range(.61,1.48),1);
      if(R()<.09 && gap>.35) stone(x,z,R.range(.045,.15),R.range(.025,.065));
      if(d>.56) plant('grass',x,z,R.range(.3,.84),.6,.29);
      continue;
    }
    const s=R.range(.55,1.12), patch=noise.n2(x*.26,z*.26);
    if(R()<.13 && gap>.55) {
      const foliage=d<2.63 && R()<.5?'fern-close':'fern';
      plant(foliage,x,z,s,.39,.94);
    } else if (d>1.92 && gap>1.34 && R()<.09) {
      plant('shrub-close',x,z,s*1.16,.22,.85);
    } else if (patch>.22) plant('sorrel',x,z,s,1,.23);
    else if (patch>-.2) plant('grass',x,z,s,.66,.28);
  }
  for(const [x,z] of [[4.7,-23.9],[-1.42,-27.8],[2.65,-32.6],[9.2,-37.4],
    [6.45,-42.6],[4.3,-46],[3.3,-54.4],[-5.8,-55.2],[-9,-42],[-14,-36],[-8,-67]]) {
    for(let j=0;j<14;j++) {
      const a=x+R.gauss()*.72, b=z+R.gauss()*.69;
      if(terrain.pathDist(a,b)>.6) plant(j<8?'moonbell':j<11?'crosier':'mushrooms',a,b,R.range(.71,1.26),.37,.26);
    }
  }
  for(const s of Object.values(habitats)) {
    for(let i=0;i<36;i++) {
      const angle=R()*TAU,l=s.r+R.range(.1,1.1),x=s.x+l*Math.cos(angle),z=s.z+l*Math.sin(angle);
      if(terrain.pathDist(x,z)<.97 || z>s.z && Math.abs(x-s.x)<s.r*.94) continue;
      plant('grass',x,z,.82,.6,.34);
      if(i%3===0) plant('fern-close',x,z,R.range(.46,.79),.23,.7);
    }
  }
  // The last metres open between stone and knee-high fans, with the trail
  // disappearing in the grass before the exposed drop.
  for(let i=0;i<185;i++) {
    const x=R.range(-21,14), z=terrain.end(x)+R.range(-5.4,.91), s=R.range(.77,1.67);
    plant(i%2?'fern-far':'shrub',x,z,s,.2,.6);
  }
}
