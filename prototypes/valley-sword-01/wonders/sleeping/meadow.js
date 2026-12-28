import * as T from 'three';
import { Rand, place, TAU } from '../../../valley-01/util.js';
import { path, pools } from '../../../sleeping-hill-02/land.js';
import { plantView } from '../../environment/vegetation.js';
import { hill } from './place.js';

// Borrow the valley's planted models. Their wind, footprints, sunlight
// and distance fades use world coordinates, even here on the moving soil.
export function meadow({scene,quality,seed,noise},terrain) {
  const cover=scene.getObjectByName('valley-cover'), root=new T.Group();
  const groups=new Map(), r=Rand(seed+721), batches=[], view=plantView();
  const density=quality==='phone'?.56:quality==='high'?1.32:1;
  root.name='Hillside undergrowth';
  scene.add(root);
  function grow(name,x,z,size,tilt=.46) {
    if(x*x+z*z>36**2 || terrain.shore(x,z)<.94) return;
    const n=terrain.normal(x,z), y=terrain.height(x,z);
    const m=place(x+hill.x,y+hill.y-size*.035,z+hill.z,r()*TAU,size,n,tilt);
    if(!groups.has(name)) groups.set(name,[]);
    groups.get(name).push({m,lift:terrain.swell(x,z)});
  }
  for(let i=0;i<9400*density;i++) {
    const a=TAU*r(), d=36*r()**.63, x=d*Math.cos(a), z=d*Math.sin(a);
    if(path(x,z)<r.range(.34,1.42) || terrain.shore(x,z)<1.02) continue;
    const k=r.range(.68,1.6)*(.92+.67*noise.fbm(x*.16,z*.23));
    grow(r()<.7?'short-grass':'grass',x,z,k,.7);
  }
  for(let i=0;i<330*density;i++) {
    const u=r.range(-35,35), v=r.range(-35,35);
    const kind=r.pick(['anemone','sedge','bracken','shuttlecock','butterbur','dogwood','fern']);
    const size=kind==='anemone'?1.6:kind==='dogwood'?.77:1;
    for(let j=0;j<(kind==='anemone'?9:4);j++) {
      const x=u+r.gauss()*.84,z=v+r.gauss()*.7;
      if(path(x,z)<r.range(.8,2.2) || terrain.shore(x,z)<1.08) continue;
      grow(kind,x,z,size*r.range(.63,1.39));
    }
  }
  for(const p of pools) for(let i=0;i<300*density;i++) {
    const x=p.x+r.range(-5.4,5.4), z=p.z+r.range(-4.3,4.3);
    if(terrain.shore(x,z)<1.24 && noise.n2(x*.49,z*.39)>-.18)
      grow(r.pick(['kingcup','sedge','butterbur']),x,z,r.range(.65,1.12));
  }
  // Open the shoulders in different directions so the next ridge, the
  // long flank and the break in the rocks all give views of the ponds.
  for(const [x,z] of [[-5,21],[7,26],[14,12],[-12,8],[17,-4],[-14,-9],
    [-7,-17],[13,-20],[-23,13],[25,8],[-18,-23],[5,-26],[-25,-9]]) {
    grow(r.pick(['beech','spruce']),x,z,r.range(1.38,2.34),.09);
    terrain.shade(x,z,1.4);
    for(let i=0;i<8;i++) grow(r.pick(['hazel','fern','bracken']),x+r.gauss()*2,z+r.gauss()*2,r.range(.71,1.34),.22);
  }
  for(const [name,list] of groups) {
    const stem=cover.getObjectByName('valley-'+name);
    if(!stem) continue;
    const mesh=new T.InstancedMesh(stem.geometry,stem.material,list.length);
    const base=new Float32Array(list.length), lift=new Float32Array(list.length);
    mesh.name='Hillside '+stem.name;
    mesh.receiveShadow=true;
    mesh.castShadow=stem.castShadow;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    list.forEach((p,i)=>{
      mesh.setMatrixAt(i,p.m);
      base[i]=p.m.elements[13];
      lift[i]=p.lift;
    });
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius+=4;
    root.add(mesh);
    batches.push({mesh,base,lift,list});
  }
  let last=-1;
  return {
    move(t,near,camera) {
      root.visible=near;
      if(!near) return;
      camera.updateMatrixWorld();
      const changed=view.update(camera.position,camera);
      if(!changed && t===last) return;
      last=t;
      for(const {mesh,base,lift,list} of batches) {
        const matrix=mesh.instanceMatrix;
        // Keep all casters, even behind the eye. Repack the rest only
        // after a turn or several steps, as in the surrounding woodland.
        if(changed) {
          mesh.count=0;
          for(const p of list) {
            const a=p.m.elements;
            if(!mesh.castShadow && !view.includes(a[12],a[13]+p.lift*.5,a[14],3.7)) continue;
            mesh.setMatrixAt(mesh.count,p.m);
            base[mesh.count]=a[13];
            lift[mesh.count++]=p.lift;
          }
        }
        for(let i=0;i<mesh.count;i++) matrix.array[16*i+13]=base[i]+lift[i]*t;
        matrix.clearUpdateRanges();
        matrix.addUpdateRange(0,mesh.count*16);
        matrix.needsUpdate=true;
      }
    },
    dispose() {
      root.removeFromParent();
      for(const {mesh} of batches) mesh.dispose();
    }
  };
}
