import * as T from 'three';
import {Geo,Noise,TAU,curve,lerp} from '../valley-01/util.js';
import {foothold,bend,legs} from './passage.js';

// Contours along the leg from the sole up. The knuckle is oversized
// so the overlap of the two links stays closed through a deep fold.
const thigh=[[-109,0],[-76,77],[-28,103],[42,116],[69,103],[94,109],[201,121],
  [259,147],[336,154],[391,164],[477,191],[542,146],[565,0]];
const shin=[[-68,0],[-47,65],[-10,82],[57,66],[156,76],[251,91],[337,103],
  [396,102],[423,92],[456,110],[505,95],[552,0]];
const sole=[[-23,0],[-15,98],[-3,108],[34,105],[48,94],[70,92],[120,73],[146,0]];
const up=new T.Vector3(0,1,0);

function part(parent,material,noise,profile,day) {
  const shape=curve(profile),bottom=profile[0][0],top=profile.at(-1)[0];
  const rows=profile.length*2,n=27,g=new Geo(),p=[];
  const offset=profile===sole ? 25 : 0;
  for(let i=0;i<rows;i++) for(let j=0;j<n;j++) {
    const t=i/(rows-1),y=lerp(bottom,top,t),a=j*TAU/n;
    const u=Math.cos(a),v=Math.sin(a);
    const vertical=noise.fbm(3*u+2,3*v);
    const layer=noise.n3(u*2.7,y*.025,v*2.7);
    const r=shape(y)*.9*(1+.22*vertical+.21*layer+.093*Math.sin(7*a+.3));
    p.push(r*u+offset,y+Math.sin(Math.PI*t)*31*vertical,-r*v*.87);
  }
  g.surface(rows,n,new Float32Array(p),true,()=>[day,0],()=>[]);
  const mesh=new T.Mesh(g.build(),material);
  parent.add(mesh);
  return mesh;
}

function join(link,lower,upper) {
  const axis=upper.clone().sub(lower);
  link.position.copy(lower);
  link.scale.y=axis.length()/478;
  link.quaternion.setFromUnitVectors(up,axis.normalize());
}

export function stride(scene,mountain,limb,height) {
  const limbs=legs.map((leg,i)=>{
    const noise=Noise(346+i),day=leg.z>0 ? 1 : .24;
    return {
      hip:new T.Vector3(leg.x,1,leg.z),
      thigh:part(scene,limb,noise,thigh,day),
      shin:part(scene,limb,noise,shin,day),
      foot:part(scene,limb,noise,sole,day)
    };
  });
  return ({x,y,z,roll,bank,waking,phase})=>{
    mountain.position.set(x,y,z);
    mountain.rotation.set(bank,.012*Math.sin(phase*TAU),roll);
    mountain.updateMatrixWorld();
    for(let i=0;i<legs.length;i++) {
      const leg=legs[i],rig=limbs[i];
      const hip=rig.hip.clone().applyMatrix4(mountain.matrixWorld);
      const at=foothold(leg,phase,height);
      rig.foot.position.set(at.x,at.y,at.z);
      rig.foot.rotation.z=at.lift*.24;
      const ankle=new T.Vector3(at.x,at.y+81,at.z);
      const knee=bend(hip,ankle,leg,waking);
      join(rig.thigh,knee,hip);
      join(rig.shin,ankle,knee);
    }
  };
}
