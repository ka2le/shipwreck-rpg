// An emerald that is still in its place: the stone and the shine around it.
import * as T from 'three';
import { emerald } from '../sword/gear.js';
import { gemMaterial, stone } from '../sword/gems.js';
import { halo } from './light.js';

let shape;

// size is the height of the stone in metres, shine the width of the light around it.
export function jewel(id,{ size=.17,shine=1.2,strength=.55,spin=.5,bob=.022 }={}) {
  const look=emerald(id), group=new T.Group(), mesh=new T.Mesh(shape ??= stone(),gemMaterial(look,1.2)), light=halo(look.colour,shine,strength);
  mesh.scale.setScalar(size);
  mesh.name=id+'-emerald';
  group.name=id+'-jewel';
  group.add(mesh,light);
  let clock=Math.random()*9;
  return {
    group,mesh,light,
    // For the hands that come to take it, see sword/moments.js.
    from() {
      mesh.updateWorldMatrix(true,false);
      return { at:new T.Vector3().setFromMatrixPosition(mesh.matrixWorld),size,turn:mesh.rotation.y };
    },
    // k is how much of its light gets out: 0 for a stone that is gone.
    update(dt,k=1) {
      clock+=dt;
      group.visible=k>.001;
      if(!group.visible) return;
      mesh.rotation.y+=spin*dt;
      mesh.position.y=bob*Math.sin(clock*1.7);
      mesh.material.uniforms.time.value=clock;
      mesh.material.uniforms.lit.value=(1.15+.2*Math.sin(clock*2.3))*k;
      light.material.opacity=strength*k*(.86+.14*Math.sin(clock*2.3));
    }
  };
}
