import {DoubleSide,MeshLambertMaterial} from 'three';
import {worldSites} from '../../routes.js';
import {prints,moults} from './runs.js';
import {relief,tileFloor} from './ground.js';
import {scars,strip} from './bark.js';

// Trunks on the approaches from Winter Way and the shore trail.
// If a tree is missing (for instance after repainting), leave no trace.
const browsed=[
  ['barkjaw-spring',112.38,-329.4,-.23],
  ['barkjaw-spring',124.14,-328.73,.19],
  ['barkjaw-spring',110.02,-332.17,.54],
  ['barkjaw-bay',237.4,-601.46,1.57],
  ['barkjaw-bay',236.35,-608.26,1.46]
];

export function create(ctx) {
  const {scene}=ctx, wood=scene.getObjectByName('treegen-woods');
  const material=new MeshLambertMaterial({vertexColors:true,side:DoubleSide});
  const floorAt=tileFloor(ctx), marks=[],trees=[];
  let bark,next=0;
  function add(owner,kind,mesh,count,host) {
    if(!mesh) return;
    mesh.name=kind+'-'+owner.id;
    mesh.visible=false;
    mesh.geometry.computeBoundingSphere();
    const centre=host ? host.mesh.position : mesh.geometry.boundingSphere.center.clone();
    mesh.castShadow=kind==='scales';
    scene.add(mesh);
    marks.push({mesh,centre,count,host});
  }
  for(const site of worldSites) {
    if(!site.forage) continue;
    const run=prints(ctx,site), drawing=relief(floorAt,material,site.seed);
    run.forEach(drawing.print);
    add(site,'tracks',drawing.mesh(),run.length);
  }
  for(const {nest,plates} of moults(ctx)) {
    const drawing=relief(floorAt,material,nest.seed);
    plates.forEach(drawing.scale);
    add(nest,'scales',drawing.mesh(),plates.length);
  }
  for(const [id,x,z,yaw] of browsed) {
    const site=worldSites.find(s=>s.id===id);
    if(site?.kind==='barkjaw' && Math.hypot(site.x-x,site.z-z)<16) trees.push({site,x,z,yaw});
  }
  function browse(t) {
    for(const host of wood.children) {
      if(!host.visible || !host.name.endsWith('-bark')) continue;
      const data=host.instanceMatrix.array;
      for(let i=0;i<host.count;i++) {
        const k=16*i;
        if(Math.abs(data[k+12]-t.x)>.01 || Math.abs(data[k+14]-t.z)>.01) continue;
        bark??=scars(ctx.shared);
        t.mesh=strip(host,i,t.yaw,bark);
        const litter=relief(floorAt,material,Math.floor(t.x*1000));
        litter.chips(t.x,t.z,t.yaw);
        t.model=host.name;
        add(t.site,'gnawed',t.mesh,1,t);
        add(t.site,'shavings',litter.mesh(),34,t);
        return;
      }
    }
  }
  return {
    reset() { next=0; },
    view(time,dt,camera) {
      const {x,z}=camera.position;
      if(time>=next) {
        next=time+.25;
        for(const tree of trees) if(!tree.mesh && (tree.x-x)**2+(tree.z-z)**2<14**2) browse(tree);
      }
      for(const {mesh,centre,host} of marks) {
        mesh.visible=centre.distanceToSquared(camera.position)<(host?13**2:22**2) &&
          (!host || !!wood.getObjectByName(host.model));
      }
    },
    state:()=>marks.filter(m=>m.mesh.visible).map(({mesh,count})=>({id:mesh.name,count})),
    dispose() {
      for(const {mesh} of marks) { mesh.removeFromParent(); mesh.geometry.dispose(); }
      material.dispose();
      bark?.map.dispose();
      bark?.dispose();
    }
  };
}
