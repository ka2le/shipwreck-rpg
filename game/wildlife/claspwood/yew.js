// A fluted stem with twisting seams and an open scar. The outer ribs turn
// into separate buttresses and finally disappear into the sampled terrain.
import {CatmullRomCurve3, Group, MeshBasicMaterial, Vector3} from 'three';
import {Geo, Noise, Rand, TAU, lerp, smooth, sweep, wrapPi} from '../../../prototypes/valley-01/util.js';
import {batch, crown, frond, surfaces} from './boughs.js';

function bole(wood, green, rng, noise, light) {
  function surface(q,y) {
    const t = Math.max(y/7.87,0);
    const x = .42*t - .28*Math.sin(y*.78) + .11*Math.sin(2.42*y);
    const z = .097*Math.cos(y*1.41)-.16;
    const a = q+.14*Math.sin(y*2.15+q)-.18*Math.cos(y*1.29)+.32*t;
    const groove = Math.abs(Math.sin(q*5.5+.45*Math.cos(y*1.57+3*q)));
    const ribs = .044*Math.sin(q*6+y*2.1)+.031*Math.sin(q*19-y*1.3)+.024*Math.sin(q*31+y*3);
    const hollow = smooth(.48,0,Math.abs(wrapPi(q+.27))) * smooth(.14,.79,y)*smooth(2.72,1.51,y);
    const swell = 1+.47*Math.exp(-y*1.56);
    const chip = noise.n3(Math.sin(q)*13,y*4.3,Math.cos(q)*13);
    const r = (.9*(1-t)**.64+.008)*swell*(.8+.24*groove**.43+ribs+.037*chip-.46*hollow);
    return new Vector3(x+r*Math.sin(a),y,z+r*Math.cos(a));
  }
  const n = light ? 58 : 90, layers = light ? 30 : 44;
  const xyz = new Float32Array(3*n*layers), colors = [], heights = [];
  for (let i=0; i<layers; i++) {
    const y = heights[i] = -.45 + 8.32*(i/(layers-1))**1.43;
    for (let j=0; j<n; j++) {
      const q = TAU*j/n, p = surface(q,y);
      const front = Math.abs(wrapPi(q+.27));
      const gap = smooth(.6,.15,front)*smooth(.18,.7,y)*smooth(2.72,1.5,y);
      const shadow = (1-.91*gap)*(.55+.35*smooth(-.12,1.9,y))*(.63+.29*Math.abs(Math.sin(q*5.5)));
      const c = shadow*(.95+.13*noise.n3(p.x*3,p.y*3,p.z*3));
      colors.push([c,.99*c,.93*c]);
      p.toArray(xyz,(i*n+j)*3);
    }
  }
  wood.surface(layers,n,xyz,true,(i,j)=>[j/n*6,heights[i]/1.72],(i,j)=>[colors[i*n+j%n]]);

  // Thin lifted scales drift apart around the black seam. Each is seated
  // on the actual helical surface, including those on the far side.
  for (let i=0; i<(light ? 97 : 261); i++) {
    const q = TAU*rng(), h = rng.range(.16,3.8);
    const width = rng.range(.026,.087), length = rng.range(.07,.39);
    const b = wood.count, u = rng(), v = rng(), tint = rng.range(.58,1.21);
    for (let j=0; j<4; j++) {
      const t = j/3;
      for (let k=0; k<2; k++) {
        const a = q+width*(k-.5)*(1-.67*t*t);
        const y = h+length*t+(k ? .015 : 0), p = surface(a,y);
        const lift = -.024+.058*t+.012*rng();
        p.x += lift*Math.sin(a);
        p.z += lift*Math.cos(a);
        const c = tint*(.4+.68*t);
        wood.v(p.x,p.y,p.z,Math.sin(a),-.2,Math.cos(a),
          u+width*k,v+length*t*.55,[c,c*.91,c*.83]);
      }
      if (!j) continue;
      const s = b+j*2;
      wood.tri(s-2,s-1,s);
      wood.tri(s-1,s+1,s);
    }
  }
  for (let i=0; i<77; i++) {
    const q = -1.32+rng.gauss()*.66, h = rng.range(.11,2.4);
    tufts(green,rng,surface(q,h),.06);
  }
}

function tufts(g, rng, p, size) {
  for (let j=0; j<3; j++) {
    const s = rng.range(.58,1.32)*size;
    frond(g,3,p,rng()*TAU,rng.range(.62,1.15),s,s*1.83,.21,rng.range(-.61,.62),rng.range(.42,.89),1);
  }
}

// A raised, ragged layer on just the damp stretches of a rib. The mats and
// peeling tips use the swept positions, including their twists and flutes.
function ageRib(wood, start, rows, sides, moss, green, noise, rng, light) {
  const cols = sides+1;
  const wet = [], map = [];
  function seat(i) {
    const p = new Vector3().fromArray(wood.p,i*3);
    const n = new Vector3().fromArray(wood.n,i*3);
    return {p,n};
  }
  for (let k=0; k<rows*cols; k++) {
    const i = start+k, {p,n} = seat(i);
    const damp = .44*n.y - .23*p.x - .41*p.y + .85*noise.n3(p.x*3,p.y*3,p.z*3);
    const alpha = smooth(-.24,.39,damp + .21*noise.n3(p.x*14,p.y*14,p.z*14));
    wet.push(alpha);
    if (alpha>.89 && n.y>-.2 && rng()<.16) tufts(green,rng,p,.069);
  }
  function vertex(k) {
    if (map[k]!==undefined) return map[k];
    const i = start+k, {p,n} = seat(i), a = wet[k];
    p.addScaledVector(n,.006+.036*a*a);
    const c = .71+.14*rng()+.11*n.y;
    return map[k] = moss.v(p.x,p.y,p.z,n.x,n.y,n.z,wood.u[i*2]*1.7,wood.u[i*2+1]*3,[c,c,c,a]);
  }
  for (let i=0; i<rows-1; i++) for (let j=0; j<sides; j++) {
    const k = i*cols+j;
    if (Math.max(wet[k],wet[k+1],wet[k+cols],wet[k+cols+1])<.37) continue;
    moss.tri(vertex(k),vertex(k+1),vertex(k+cols));
    moss.tri(vertex(k+1),vertex(k+cols+1),vertex(k+cols));
  }
  for (let j=0; j<(light ? 14 : 54); j++) {
    const row = Math.floor(rng()*(rows-4)), col = Math.floor(rng()*sides);
    const i = start+row*cols+col, b = wood.count;
    const u = rng(), v = rng(), tint = rng.range(.61,1.44);
    for (let a=0; a<3; a++) for (let s=0; s<2; s++) {
      const {p,n} = seat(i+a*cols+s);
      if (s) p.lerp(seat(i+a*cols).p,a===2?.72:.29);
      p.addScaledVector(n,-.009+.016*a);
      const c = tint*(.51+.31*a);
      wood.v(p.x,p.y,p.z,n.x,n.y,n.z,u+s*.056,v+a*.1,[c,c*.87,c*.79]);
    }
    for (const k of [b,b+2]) {
      wood.tri(k,k+1,k+2);
      wood.tri(k+1,k+3,k+2);
    }
  }
}

function limbs(wood, green, moss, rng, noise, ground, light) {
  // Contour the shoulders independently. The forward ones end underneath
  // the flexible wood, leaving the central fork open at eye height.
  const spurs = [
    [[-.52,3.18,-.21,.38],[-.84,2.2,.09,.31],[-.89,1.35,.17,.35],[-1.27,.54,.11,.29],[-1.87,.17,.41,.21],[-2.63,.02,.56,.11],[-3.72,-.09,.24,.02]],
    [[-.28,2.83,.18,.26],[-.48,2.1,.42,.29],[-.8,1.34,.66,.23],[-.85,.59,.79,.38],[-1.26,.19,1.39,.24],[-1.77,.11,1.66,.14],[-2.48,-.06,2.31,.04]],
    [[-.21,2.72,.21,.31],[-.48,1.94,.5,.21],[-.57,1.41,.84,.19],[-.49,.78,.9,.29],[-.72,.32,1.18,.26],[-.73,.14,1.48,.142],[-.66,-.1,1.8,.063]],
    [[.18,3.54,.04,.16],[.49,2.52,.41,.38],[.13,1.64,.72,.28],[.32,.81,.81,.32],[.55,.38,1.07,.26],[.51,.1,1.39,.16],[.64,-.09,1.66,.08]],
    [[.47,2.92,-.13,.37],[.61,2.11,.2,.29],[.51,1.29,.42,.26],[.79,.65,.49,.35],[1.26,.23,.7,.27],[1.94,.13,1.15,.17],[2.78,.036,1.27,.11],[3.62,-.09,1.62,.038]],
    [[.39,4.23,-.2,.11],[.63,3.28,-.33,.28],[.48,2.25,-.29,.33],[.82,1.52,-.17,.23],[.88,.8,-.25,.25],[1.36,.18,-.38,.29],[2.47,.07,-.29,.11],[3.17,-.14,-.83,.04]],
    [[-.05,4.65,-.08,.38],[.24,3.81,-.24,.4],[.59,2.41,-.49,.36],[.48,1.43,-.93,.27],[.71,.43,-1.23,.32],[1.39,.13,-1.59,.18],[2.16,-.06,-2.62,.05]],
    [[-.56,3.07,-.3,.28],[-.03,1.78,-.92,.26],[-.39,.77,-.92,.31],[-.59,.29,-1.56,.26],[-.79,.12,-2.16,.2],[-.69,-.12,-3.44,.05]],
    [[-.16,3.54,-.07,.15],[-.77,2.8,-.44,.24],[-.71,1.81,-.73,.28],[-1.11,.79,-.56,.27],[-1.57,.28,-1.21,.21],[-2.16,.1,-1.39,.16],[-2.83,-.14,-2.36,.03]]
  ];
  const shade = [];
  function rib(path, branch) {
    const spline = new CatmullRomCurve3(path.map(([x,y,z])=>new Vector3(x,y,z)));
    const points = spline.getPoints((path.length-1)*(branch ? 2 : light ? 3 : 5));
    const phase = rng()*TAU, count = points.length-1;
    const size = t => {
      const step = t*(path.length-1), i = Math.min(path.length-2,Math.floor(step));
      return lerp(path[i][3],path[i+1][3],step-i);
    };
    points.forEach((p,i)=>{
      const r = size(i/count);
      const h = p.y;
      p.y += ground(p.x,p.z)*smooth(1.38,.12,h);
      if (h>r+.27 || h<-.03) return;
      if (!branch) shade.push([p.x,p.z,r]);
      if (rng() < (branch?.24:.73)) {
        const q = p.clone();
        q.y += .88*r;
        tufts(green,rng,q,Math.min(.11,r*.93));
      }
    });
    const radius = (t,a) => size(t)*(1+.051*Math.sin(t*46+phase)+.086*Math.sin(a*4+t*19)+.064*Math.sin(2*a+t*7+phase)+.051*Math.sin(a*9+phase+t*8));
    const repeats = branch ? 1 : 2;
    const start = wood.count, sides = branch ? 7 : light ? 12 : 22;
    sweep(wood,points,radius,sides,
      (t,u,l)=>[u*repeats,phase+l/(branch ? .94 : 1.28)],
      (t,a)=>{
        const c = (.65+.12*Math.cos(a+phase)+.15*Math.sin(9*a+phase+t*8))*smooth(1.06,.87,t);
        return [[c,c,c]];
      });
    if (!branch) ageRib(wood,start,points.length,sides,moss,green,noise,rng,light);
  }
  for (const path of spurs) {
    rib(path,false);
    const [x,y,z,r] = path.at(-3);
    if (y>.3) continue;
    for (const sign of [-1,1]) {
      const points = [[x,y,z,r*.58]];
      let a = Math.atan2(x,z)+sign*rng.range(.41,1.11);
      for (let k=1; k<=6; k++) {
        a += rng.range(-.48,.48);
        const prev = points[k-1], length = rng.range(.17,.34);
        const h = rng.range(.01,.08)-.13*(k/6)**3;
        points.push([prev[0]+Math.sin(a)*length,h,prev[2]+Math.cos(a)*length,r*(.58-.086*k)]);
      }
      rib(points,true);
    }
  }
  return shade;
}

// Soft canopy shade and contact darkening under the uneven buttresses.
function duff(parent, green, rng, noise, ground, shade, light) {
  const g = new Geo({color:4}), n = light ? 29 : 52;
  for (let j=0; j<=n; j++) for (let i=0; i<=n; i++) {
    const x = 7.8*(i/n-.5), z = 7.8*(j/n-.5), y = ground(x,z);
    const r = Math.hypot(x,z);
    let dark = (.45+.2*noise.n2(x*3,z*3))*smooth(3.84,.49,r);
    for (const [u,v,w] of shade) {
      dark = Math.max(dark,.68*smooth(w*2.1+.18,0,Math.hypot(x-u,z-v)));
    }
    const a = g.v(x,y+.014,z,0,1,0,0,0,[.01,.008,.004,dark]);
    if (i<n && j<n) {
      g.tri(a,a+n+1,a+1);
      g.tri(a+1,a+n+1,a+n+2);
    }
  }
  batch(parent,'Canopy shade',g.build(),new MeshBasicMaterial({
    transparent:true, depthWrite:false, vertexColors:true, polygonOffset:true, polygonOffsetFactor:-1
  }));
  for (let i=0; i<(light ? 186 : 432); i++) {
    const r = rng.range(1.13,3.91), a = rng()*TAU;
    const x = r*Math.sin(a), z = r*Math.cos(a);
    const p = new Vector3(x,ground(x,z)+.021,z);
    const s = rng.range(.054,.165);
    frond(green,rng.pick([4,5,5,5,6]),p,rng()*TAU,rng.range(-.07,.21),s,s*.71,.05,
      rng.range(-.44,.47),rng.range(.25,.78),1);
  }
  for (let i=0; i<31; i++) {
    const r = rng.range(1.27,3.29), a = rng()*TAU;
    const x = r*Math.sin(a), z = r*Math.cos(a);
    if (Math.abs(x)<1.42 && z>0) continue;
    const p = new Vector3(x,ground(x,z),z);
    tufts(green,rng,p,.148);
    if (rng()>.68) continue;
    const s = rng.range(.29,.64);
    for (let k=0; k<10; k++) {
      frond(green,2,p,k*2.4+i,rng.range(.89,1.63),s*rng.range(.63,1.18),s*.48,
        rng.range(.74,1.06),rng.range(-.64,.64),rng.range(.57,1.22),5);
    }
  }
}

export function growYew(site, quality, graft) {
  const root = new Group(), parent = new Group();
  root.name = 'Claspwood';
  parent.position.copy(site.point(0,0));
  parent.rotation.y = site.yaw;
  root.add(parent);
  const ground = (x,z)=>site.point(x,z).y-parent.position.y;
  const light = quality==='phone', rng = Rand(site.seed), noise = Noise(site.seed);
  const {wood,leaves,moss,ready} = surfaces(), timber = new Geo({color:3}), green = new Geo({color:3});
  const mats = new Geo({color:4});
  bole(timber,green,rng,noise,light);
  const shade = limbs(timber,green,mats,rng,noise,ground,light);
  duff(parent,green,Rand(site.seed+5),noise,ground,shade,light);
  if(graft)graft(parent,.16,.17,-.14,1.34,1.55);
  else crown(parent,timber,leaves,Rand(site.seed+65),light);
  batch(parent,'Buttresses',timber.build(),wood).castShadow = true;
  batch(parent,'Cushion moss',mats.build(),moss);
  const details = batch(parent,'Moss and bracken',green.build(),leaves);
  return {root,parent,wood,leaves,details,ground,ready};
}
