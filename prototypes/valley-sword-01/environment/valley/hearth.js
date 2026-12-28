// The stone that never went cold, at the very back of the cave. finds/hearth.js draws it and what lies in it. The rock
// around it carries its light from the start, so the cave needs no lamp.
import { DataTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, RGFormat, Vector3 } from 'three';
import { Rand, smooth } from '../../../valley-01/util.js';

// Metres from the middle of the cave. r is how much room the stone takes up.
export const HEARTH={ x:.12,z:-4.32,r:.52,light:.95 };

// How brightly it burns just now. The rock of the den and the stone itself share this one number.
export const firelight={ value:1 };

// Floor height above the surveyed track, shared by the powder and its chips.
export function silt(noise,x,z) {
  // The prowlers' paw shadows sit 21 mm above the surveyed track.
  const edge=smooth(2.15,3.98,Math.abs(x))*(.16+.1*noise.n2(x*.85,z*.68));
  return .011+edge+.226*smooth(-3.3,-5.1,z)+.004*noise.n2(x,z);
}

// Keep the shadows under the flakes even at the lowest floor resolution.
// The den and the jewel ask for the same scatter at different times.
export function scatter(phone,chip) {
  const R=Rand(9273);
  for(const [a,d,r,h] of [[-2.89,.51,.24,.35],[-2.63,.58,.21,.61],[-2.43,.78,.18,.33],[-.64,.59,.25,.49],[-.35,.58,.16,.32]]) chip(a,d,r,h,h*.62);
  // Leaves of shale from the same break fall together, then diminish into grit.
  for(const [angle,distance] of [[-.17,.67],[.65,.91],[1.68,.74],[2.51,.97],[3.23,.7]]) {
    for(let i=0;i<(phone?12:30);i++) {
      const a=angle+.46*R.gauss(), d=Math.max(.47,distance+.31*R.gauss()+.49*R()**4);
      const r=R.range(.032,.15)*Math.max(.3,1.46-d);
      chip(a,d,r,r*R.range(.37,.96),r*.42);
    }
  }
}

// One imprint for the whole den. Red holds contact in the silt, green the
// little flecks of charcoal and broken grit too small for individual meshes.
export function ashBed(phone) {
  const width=phone?256:512, height=width*1.5, scale=width/10;
  const data=new Uint8Array(width*height*2).fill(255);
  const R=Rand(9278);
  for(let i=1;i<data.length;i+=2) data[i]=128;
  for(let i=0;i<width*39;i++){
    const k=2*(1+Math.floor(R()*(width*(height-1)-2)))+1;
    data[k]=R.range(2,89);
    data[k+width*2]=R.range(173,255);
  }
  function shade(u,v,rx,rz) {
    const x=(u+5)*scale, z=(v+6.5)*scale, w=scale*rx, h=scale*rz;
    for(let j=Math.max(0,Math.floor(z-h));j<Math.min(height,z+h);j++) {
      for(let i=Math.max(0,Math.floor(x-w));i<Math.min(width,x+w);i++) {
        const q=((i+.5-x)/w)**2+((j+.5-z)/h)**2;
        const k=2*(i+width*j);
        data[k]=Math.min(data[k],255*(.26+.74*smooth(.04,1,q)));
      }
    }
  }
  scatter(phone,(a,d,r,h)=>{
    const x=HEARTH.x+Math.cos(a)*(d+.35*h), z=HEARTH.z+Math.sin(a)*(d+.35*h);
    shade(x,z,r*1.72+.012,r*1.42+.012);
  });
  const map=new DataTexture(data,width,height,RGFormat);
  map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return {map,shade};
}

export function warm(meshes,ground) {
  const from=new Vector3(HEARTH.x,ground(HEARTH.x,HEARTH.z)+HEARTH.light,HEARTH.z+.1), way=new Vector3(), n=new Vector3();
  for(const { geometry:{ attributes:{ position:P,normal:N } },geometry } of meshes) {
    const light=new Float32Array(P.count);
    for(let i=0;i<P.count;i++) {
      way.fromBufferAttribute(P,i).sub(from).negate();
      const d2=way.lengthSq();
      if(d2>64) continue;
      const facing=n.fromBufferAttribute(N,i).dot(way)/Math.sqrt(d2+1e-6);
      // The fissure throws most of its light along the chamber.
      const bounce=.18+.82*Math.max(0,facing);
      const beam=.64+.43*Math.abs(way.z)/Math.sqrt(d2+.001);
      light[i]=bounce*beam*9/(.76+d2)*Math.max(0,1-d2/64);
    }
    geometry.setAttribute('aHearth',new Float32BufferAttribute(light,1));
  }
}
