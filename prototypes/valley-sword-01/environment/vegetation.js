import * as THREE from 'three';
import { Geo, Rand, TAU } from '../../valley-01/util.js';

// Keep placement independent of the view. Only the list sent to the GPU
// depends on it. Pad the four side planes for the motion allowed between
// submissions, including a change of pitch, aspect or field of view.
export const STEP=1.5;
export function plantView(step=STEP,turn=.1) {
  const next=new THREE.Frustum(), vp=new THREE.Matrix4();
  const sides=Array.from({length:4},()=>new THREE.Plane());
  const from=new THREE.Vector3(Infinity,0,0);
  return {
    update(eye,camera,force=false) {
      next.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      if (!force && from.distanceToSquared(eye)<step*step &&
        sides.every((p,i)=>p.normal.dot(next.planes[i].normal)>1-turn*turn*.5)) return false;
      from.copy(eye);
      sides.forEach((p,i)=>p.copy(next.planes[i]));
      return true;
    },
    includes(x,y,z,radius,height=0) {
      // The product with the plane normal can change by at most the
      // distance times the turn. Tall trees use a cylinder, herbs a sphere.
      const pad=step+turn*(Math.sqrt((x-from.x)**2+(y-from.y)**2+(z-from.z)**2)+height);
      for (const plane of sides) {
        const n=plane.normal;
        const extent=height?Math.abs(n.y)*height+Math.sqrt(1-n.y*n.y)*radius:radius;
        if (n.x*x+n.y*y+n.z*z+plane.constant < -pad-extent) return false;
      }
      return true;
    },
  };
}

// A persistent skirt of shorter, broader blades at each grass root. The
// fine curved blades can thin away on top without leaving a ring of bare
// earth. One triangle per blade, with the same wind, contact and colours.
export function shortGrass() {
  const g=new Geo({aFx:4,aCol:3}), R=Rand(81);
  for (let i=0;i<10;i++) {
    const a=TAU*(i+R())/10, dx=Math.sin(a), dz=Math.cos(a);
    const r=R.range(.04,.25), tip=r+R.range(.04,.22), h=R.range(.16,.33)-.28*r, phase=R();
    const width=R.range(.014,.028);
    const b=g.count;
    for (const w of [-width,width]) {
      g.v(dx*r+dz*w,-.03,dz*r-dx*w,-dx*.5,.86,-dz*.5,0,0,[0,phase,.35,0],[.018,.032,.009]);
    }
    g.v(dx*tip,h,dz*tip,-dx*.5,.86,-dz*.5,0,0,[.72,phase,1,0],[R.range(.08,.14),.165,.032]);
    g.tri(b,b+1,b+2);
  }
  return g.build();
}
