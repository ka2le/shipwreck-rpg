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

// A raised middle surrounded by a fan of older, arching blades. The short
// outer leaves stay behind when the crown thins out. Both layers use the
// same vertex and triangle counts as the original tufts.
export function broadGrass(blades, skirt=false) {
  const g=new Geo({aFx:4,aCol:3}), R=Rand(skirt ? 308 : 307);
  // Distance up the blade, half-width multiplier, pigment in linear light.
  const profile=skirt ? [[0,1,.025,.048,.012],[1,0,.148,.222,.036]] : [
    [0,.89,.020,.038,.009], [.34,1,.078,.147,.020],
    [.68,.62,.178,.255,.029], [1,0,.29,.375,.047],
  ];
  for (let i=0;i<blades;i++) {
    const side=skirt ? 1 : (i%3+R())/3;
    const a=TAU*(i+R())/blades, dx=Math.sin(a), dz=Math.cos(a);
    const r=skirt ? R.range(.08,.19) : .016+.105*side;
    const length=skirt ? R.range(.26,.39) : R.range(.42,.52)-.07*side;
    const lean=R.range(-.13,.14)+.21*side, curl=R.range(.29,.64)+(skirt ? .48 : .88*side);
    const width=R.range(.015,.028), twist=R.range(-.58,.58), phase=R();
    const lime=R.range(.70,1.12), light=R.range(.74,1.09);
    const b=g.count;
    for (const [t,w,red,green,blue] of profile) {
      const arc=lean+curl*t*.5, sweep=r+length*t*Math.sin(arc), h=length*t*Math.cos(arc)-.027;
      const turn=a+twist*t, sx=Math.cos(turn), sz=-Math.sin(turn);
      // Borrow normals from a rounded stalk. At the edges they turn
      // around the blade, and along its length they follow the bent tip.
      const tilt=.79-.57*curl*t, inward=Math.sin(tilt), up=Math.cos(tilt);
      const color=[red*lime*light,green*light,blue*light];
      const fx=[t**1.65*(skirt ? .68 : 1),phase,.35+.65*t,0];
      const edge=s=>{
        const x=-dx*inward+sx*s*.84, z=-dz*inward+sz*s*.84, k=1/Math.hypot(x,up,z);
        g.v(dx*sweep+sx*width*w*s,h,dz*sweep+sz*width*w*s,x*k,up*k,z*k,0,0,fx,color);
      };
      if (w) { edge(-1); edge(1); } else edge(0);
    }
    for (let j=b;j<g.count-3;j+=2) {
      g.tri(j,j+1,j+2); g.tri(j+1,j+3,j+2);
    }
    g.tri(g.count-3,g.count-2,g.count-1);
  }
  return g.build();
}
