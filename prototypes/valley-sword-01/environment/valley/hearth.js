// The stone that never went cold, at the very back of the cave. finds/hearth.js draws it and what lies in it. The rock
// around it carries its light from the start, so the cave needs no lamp.
import { Float32BufferAttribute, Vector3 } from 'three';

// Metres from the middle of the cave. r is how much room the stone takes up.
export const HEARTH={ x:.12,z:-4.32,r:.52,light:.5 };

// How brightly it burns just now. The rock of the den and the stone itself share this one number.
export const firelight={ value:1 };

export function warm(meshes,ground) {
  const from=new Vector3(HEARTH.x,ground(HEARTH.x,HEARTH.z)+HEARTH.light,HEARTH.z+.1), way=new Vector3(), n=new Vector3();
  for(const { geometry:{ attributes:{ position:P,normal:N } },geometry } of meshes) {
    const light=new Float32Array(P.count);
    for(let i=0;i<P.count;i++) {
      way.fromBufferAttribute(P,i).sub(from).negate();
      const d2=way.lengthSq();
      if(d2>64) continue;
      const facing=n.fromBufferAttribute(N,i).dot(way)/Math.sqrt(d2+1e-6);
      light[i]=Math.max(0,.22+.78*facing)*1.15/(.3+d2)*Math.max(0,1-d2/64);
    }
    geometry.setAttribute('aHearth',new Float32BufferAttribute(light,1));
  }
}
