import { Group } from 'three';
import { Rand } from '../../../valley-01/util.js';
import { installed, sites } from './place.js';
import { paint } from './rig.js';
import { tidewheel } from './wheel.js';
import { windsock } from './windsock.js';

// The helm has no second berth. Cut the other two pieces out of different
// bolts of sailcloth, once per world, before any streamed tile can visit.
export function rigging(seed) {
  const roll=Rand(seed*59+227);
  const bolts=[
    {dark:0x173961,bright:0x099eae,trim:0xff6026,scallop:true},
    {dark:0x72234b,bright:0xe5472b,trim:0xffae34,scallop:false}
  ];
  return sites.map(site=>({
    site,pattern:site.craft==='helm'?null:bolts.splice(Math.floor(roll()*bolts.length),1)[0]
  }));
}

export const create=installed ? raiseMasts : null;

export function raiseMasts({seed,scene,player,terrain,shared,tex,forest}) {
  const material=paint(shared,tex), cloth=paint(shared,tex,true);
  const models=rigging(seed).map(({site,pattern})=>{
    const {x,z,id,craft,start}=site, helm=craft==='helm';
    const group=new Group();
    group.name=id;
    group.position.set(x,terrain.height(x,z),z);
    group.rotation.y=helm ? start.yaw : -Math.atan2(.55,.83);
    scene.add(group);
    // Only the mast touches the ground. Leave the trail and the space
    // under the moving spars open from every direction.
    terrain.solid(x,z,helm ? .17 : .1,true);
    const turn=helm ? tidewheel(group,material,forest,player) : windsock(group,material,cloth,craft,pattern);
    return {site,group,turn};
  });
  return {
    view(time,dt) {
      for(const {group,turn,site} of models) {
        group.visible=(player.x-site.x)**2+(player.z-site.z)**2<220**2;
        if(group.visible) turn?.(time,dt);
      }
    },
    state:()=>models.filter(m=>m.group.visible).map(m=>m.site.id),
    dispose() {
      for(const {group} of models) {
        group.removeFromParent();
        group.traverse(part=>part.geometry?.dispose());
      }
      material.dispose();
      cloth.dispose();
    }
  };
}
