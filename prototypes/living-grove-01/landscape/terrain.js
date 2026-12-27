// Below the old lip, the main trail follows the water. A second path loops back
// along the dry ridge. All clearances are measured from the same world origins
// that wildlife uses for contact, placing scenery and animating the animals.
import * as THREE from 'three';
import { clamp, curve, lerp, smooth } from '../../valley-01/util.js';
import { BOULDERS } from '../../valley-01/layout.js';

export const habitats = {
  mole:     { x: 1,   z: -24, y: -1.24, r: 1.65 },
  bloom:    { x: 6,   z: -32, y: -4.25, r: 1.70 },
  snails:   { x: 11,  z: -41, y: -6.62, r: 2.60 },
  rat:      { x: 1,   z: -51, y: -7.90, r: 3.30 },
  ventback: { x: -12, z: -60, y: -6.88, r: 5.00 },
};
const sites = Object.values(habitats);
export const waterY = -6.80;
export const pool = (x,z) => Math.hypot((x-15.6)/7.6, (z+43.1)/5.8);

const shoreTrail = [
  [2.77,-18], [2.78,-23.5], [2.42,-26.2], [3.65,-29.4], [4.25,-32],
  [5.4,-34.9], [7.6,-37.4], [8.52,-40.7], [7.97,-43.6], [6.8,-46.5],
  [4.56,-49.3], [3.75,-52.7], [1.32,-54.6], [-3.1,-54.9],
  [-7.65,-56.2], [-10,-55.65], [-14.14,-55.5], [-16.95,-57.7],
  [-17.32,-61.1], [-15.34,-64.7], [-11.4,-66.1], [-8.35,-68.5],
];
const hillTrail = [
  [2.42,-26.2], [-1.25,-28.3], [-3.76,-31.45], [-6.65,-33.5],
  [-8.2,-37.3], [-10.65,-41.3], [-9.81,-44.3], [-7.32,-47.6],
  [-6.6,-50.5], [-7.65,-56.2],
];
const segments = [];
for (const path of [shoreTrail, hillTrail]) {
  for (let i=1; i<path.length; i++) {
    const [x,z] = path[i-1], dx = path[i][0]-x, dz = path[i][1]-z;
    segments.push({ x,z,dx,dz, inv:1/(dx*dx+dz*dz), hill:path===hillTrail });
  }
}
function trailDistance(x,z) {
  let nearest = 400;
  for (const s of segments) {
    if (Math.abs(s.z-z)>9 || Math.abs(s.x-x)>9) continue;
    const dx=x-s.x, dz=z-s.z, t=clamp((dx*s.dx+dz*s.dz)*s.inv,0,1);
    const d=(dx-t*s.dx)**2+(dz-t*s.dz)**2;
    nearest=Math.min(nearest,s.hill ? d*1.95 : d);
  }
  return Math.sqrt(nearest);
}
const floor = curve([
  [-19,.53], [-21,-.08], [-24,-1.24], [-27,-2.36], [-32,-4.25],
  [-37,-6.0], [-41,-6.62], [-46,-7.16], [-51,-7.9], [-55,-8.32],
  [-62,-8.74], [-67,-9.6], [-71,-11.1], [-82,-17], [-98,-22],
]);
const west = curve([[-16.5,-11.8], [-20,-10.9],[-27,-13],[-36,-17],
  [-43,-19.5],[-50,-17.5],[-59,-21.6],[-65,-20.3],[-70,-16]]);
const east = curve([[-16.5,10.6],[-21,11],[-28,14.4],[-37,18.3],[-44,19.5],
  [-52,15.2],[-61,11],[-67,9.3],[-70,7.3]]);
const end = x => -71.7 + 0.023*(x+6.6)**2 + .75*Math.sin(.53*x);

export function lowerTerrain(original) {
  const {n2} = original.noise;
  const solids = [], trunks = [];
  function solid(x,z,r,tree=false) {
    const item = {x,z,r,tree};
    solids.push(item);
    if(tree) trunks.push(item);
  }
  // The original constrainer takes care of everything above this row.
  for(const [x,z,r] of BOULDERS) if (z<-15) solid(x,z,r*.82);
  const gap = (x,z) => {
    let d=99;
    for(const s of sites) d=Math.min(d,Math.hypot(x-s.x,z-s.z)-s.r);
    return d;
  };
  const pathDist = (x,z) => z>-19 ? original.pathDist(x,z) : trailDistance(x,z);
  const pond = (x,z) => pool(x,z) + .115*n2(x*.33,z*.31) + .038*n2(x*.73,z*.73);
  function height(x,z) {
    if (z>=-19.4 || z<=-98 || Math.abs(x)>=38) return original.height(x,z);
    for(const s of sites) if((x-s.x)**2+(z-s.z)**2<=s.r*s.r) return s.y;

    const d=trailDistance(x,z), shoulder=smooth(.3,2.25,d);
    const side=Math.max(0,west(z)-x+4.3,x-east(z)+3.6);
    let y=floor(z) + side*side/(side+5.4) * (.66+.26*n2(x*.045,z*.045));
    y += .72*Math.max(0,-x-1)/(Math.abs(x)+2) * smooth(-24,-31,z);
    y += (1.85+1.1*n2(x*.12,z*.1))*Math.exp(-((x+12)**2/55+(z+40)**2/112));
    y += 1.2*Math.exp(-((x+.4)**2/15+(z+37)**2/70));
    y += .33*shoulder-.083 + (.32+.68*shoulder)*(
      .58*n2(x*.117+4,z*.12)+.19*n2(x*.32,z*.31)+.052*n2(x*1.3,z*1.22));
    // The scree shelf rises gently out of the return path.
    const ledge=Math.hypot(x+12,z+60);
    y=lerp(y,-7.15+.34*n2(x*.3,z*.2),smooth(12,5.3,ledge)*.92);
    if(x>4 && z<-31 && z>-55) {
      const q=pond(x,z);
      const basin=waterY-.38+.19*q*q+.024*n2(x*2,z*2);
      const shoreHeight=waterY+.26+.6*(q-1)+.09*n2(x*.71,z*.64);
      y=lerp(y,shoreHeight,smooth(1.56,1.07,q));
      y=lerp(y,basin,smooth(1.07,.91,q));
      // Leave a raised rim where the pond meets lower ground on its far side.
      y=Math.max(y,waterY+.23-2.0*Math.abs(q-1.026)-5*Math.max(0,q-1.2));
    }
    for (const s of sites) {
      const sep=Math.hypot(x-s.x,z-s.z)-s.r;
      y=lerp(s.y,y,smooth(0,s===habitats.ventback ? 4.7 : s===habitats.snails ? 1.54 : 2.4,sep));
    }
    const f=smooth(-19.4,-22.3,z)*smooth(-98,-77,z)*smooth(38,24,Math.abs(x));
    return f===1 ? y : lerp(original.height(x,z),y,f);
  }
  function normal(x,z,out=new THREE.Vector3(),e=.17) {
    return out.set(height(x-e,z)-height(x+e,z),2*e,height(x,z-e)-height(x,z+e)).normalize();
  }
  function blocked(x,z,pad=0) {
    return solids.some(c=>(x-c.x)**2+(z-c.z)**2<(c.r+pad)**2);
  }
  const trunkDist = (x,z) => {
    let d=9;
    for (const c of trunks) d=Math.min(d,Math.hypot(x-c.x,z-c.z)-c.r);
    return d;
  };
  // Match the old boundary at the narrowest part of the neck. Continue using
  // the original solver throughout the wake-up grove, including its buttresses.
  function constrain(x,z,ox,oz,skip) {
    if(z>=-16.5) return original.constrain(x,z,ox,oz,skip);
    let worst=0;
    for(let i=0;i<5;i++){
      z=Math.max(z,end(x)); x=clamp(x,west(z),east(z)); worst=0;
      for(const c of solids) {
        const dx=x-c.x, dz=z-c.z, r=c.r+.30, d2=dx*dx+dz*dz;
        if(d2>=r*r || skip?.(c)) continue;
        const d=Math.sqrt(d2); worst=Math.max(worst,r-d);
        if(d<1e-4) x=c.x+r;
        else {x=c.x+r*dx/d; z=c.z+r*dz/d;}
      }
      if(worst<.0001) break;
    }
    if(worst>.03 && Number.isFinite(ox) && Number.isFinite(oz)) return {x:ox,z:oz};
    return {x,z};
  }
  return {height,normal,pathDist,pond,solid,solids:[solids,original.solids],gap,blocked,trunkDist,constrain,east,west,end};
}

// Continue from the exact vertices of the old lip. Warp into a second dense
// grid under the walk and return to widely spaced samples on the far slopes.
export function extendGround({root,terrain,noise,Q,mats,tex}, original) {
  const old=original.geometry, p=old.attributes.position, a=old.attributes.aGround;
  const nx=Q.gx, w=nx+1;
  let row=0;
  while(p.getZ(row*w)<-19.36) row++;
  const split=row*w, seam=p.getZ(split), step=Q.name==='high'?.265:Q.name==='low'?.36:.49;
  const near=Math.ceil((74+seam)/step), nz=near+24;
  const pos=[], ground=[], index=[];
  for(let j=0;j<=nz;j++){
    // Reach below the first ring of the moving mountains even as the last
    // overlook comes into view. The old 177 m mesh ended short of that ring.
    const z=j<=near ? lerp(seam,-74,j/near) : -74-step*(j-near)-(262-24*step)*((j-near)/24)**2.4;
    for(let i=0;i<=nx;i++) {
      const k=j*w+i, o=split+i, u=i/nx*2-1;
      if(j===0) {
        pos.push(p.getX(o),p.getY(o),seam);
        ground.push(a.getX(o),a.getY(o),a.getZ(o),a.getW(o)); continue;
      }
      const x=lerp(p.getX(o),u*29+106*u**9,smooth(0,5,seam-z));
      const y=terrain.height(x,z);
      pos.push(x,y,z);
      const d=terrain.pathDist(x,z), td=terrain.trunkDist(x,z);
      const path=1-smooth(.40,1.34,d+.39*noise.n2(x*.92,z*.88));
      const bank=smooth(1.32,.90,terrain.pond(x,z));
      const wet=.27+.16*noise.n2(x*.42,z*.4)+bank*.55;
      const moss=clamp(.43+.51*noise.n2(x*.14+2,z*.13-6)+.25*smooth(3,.3,td)-.68*path,0,1);
      const ao=(1-.57*Math.exp(-((Math.max(0,td)/.85)**2)))*(1-.18*smooth(1,5,d));
      ground.push(path,wet,moss,ao);
      if(i) index.push(k-w-1,k-w,k-1,k-1,k-w,k);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('aGround',new THREE.Float32BufferAttribute(ground,4));
  geometry.setIndex(index); geometry.computeVertexNormals();
  for(let i=0;i<=nx;i++) {
    const n=old.attributes.normal;
    geometry.attributes.normal.setXYZ(i,n.getX(split+i),n.getY(split+i),n.getZ(split+i));
  }
  // Red iron seams in the flatter stone over the hot spring.
  const rockFloor=mats.ground.clone();
  rockFloor.customProgramCacheKey=()=> 'living-grove-shelf';
  rockFloor.onBeforeCompile=shader=>{
    mats.ground.onBeforeCompile(shader);
    shader.uniforms.uSlab={value:tex.rock};
    shader.fragmentShader='uniform sampler2D uSlab;\n'+shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',`
        float shelf = 1.-smoothstep(4.3, 7.3, length(gp+vec2(12.,60.))+(gMac.b-.5)*3.);
        vec4 slab=texture2D(uSlab,gp*.7);
        float seam=sin(dot(gp,vec2(3.2,5.)) + slab.r*4. + gMac.g*8.);
        vec3 basalt=mix(vec3(.021,.017,.016),vec3(.20,.17,.13),slab.r);
        basalt+=vec3(.058,.021,.006)*smoothstep(.72,1.,seam)*slab.a;
        diffuseColor.rgb=mix(diffuseColor.rgb,basalt,shelf);
        #include <normal_fragment_begin>`).replace('gN2 *=','gN2=mix(gN2,slab.gb*2.-1.,shelf); gN2 *=');
  };
  const mesh=new THREE.Mesh(geometry,rockFloor);
  mesh.name='scree-and-shore'; mesh.receiveShadow=true; mesh.renderOrder=2;
  root.add(mesh);
  const cut=row*nx*6;
  return revealed=>old.setDrawRange(revealed?cut:0,old.index.count-(revealed?cut:0));
}
