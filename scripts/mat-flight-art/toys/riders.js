// Ellie and Lumi on their mat: the game's own models, photographed in the same
// studio as the toys. Only the page can load this, since the mat paints itself.
import {Color,Matrix3,Vector3} from 'three';
import {createMat} from '../../../prototypes/mat-flight/mat.js';

export function riders() {
  const mat=createMat(), t=2.62, p=[], n=[], c=[], uv=[], i=[], owner=[], solids=[], v=new Vector3(), turn=new Matrix3();
  mat.update(t,0,.05); mat.root.updateMatrixWorld(true);
  let picture=null;
  mat.root.traverse(mesh=>{
    if(!mesh.isMesh) return;
    const {position,normal,color,uv:place}=mesh.geometry.attributes, index=mesh.geometry.index, first=p.length/3, m=mesh.material;
    const flat=m.color || new Color(1,1,1); turn.getNormalMatrix(mesh.matrixWorld);
    for(let k=0;k<position.count;k++) {
      v.fromBufferAttribute(position,k).applyMatrix4(mesh.matrixWorld); p.push(v.x,v.y,v.z);
      v.fromBufferAttribute(normal,k).applyMatrix3(turn).normalize(); n.push(v.x,v.y,v.z);
      if(m.vertexColors && color) c.push(color.getX(k),color.getY(k),color.getZ(k)); else c.push(flat.r,flat.g,flat.b);
      if(place) uv.push(place.getX(k),place.getY(k)); else uv.push(0,0);
    }
    const count=index ? index.count : position.count;
    for(let k=0;k<count;k++) i.push(first+(index ? index.getX(k) : k));
    for(let k=0;k<count/3;k++) owner.push(solids.length);
    if(m.map) {
      const {width,height}=m.map.image, pixels=m.map.image.getContext('2d').getImageData(0,0,width,height).data;
      const data=new Float32Array(new SharedArrayBuffer(pixels.length*4)), one=new Color();
      for(let k=0;k<pixels.length;k+=4) { one.setRGB(pixels[k]/255,pixels[k+1]/255,pixels[k+2]/255,'srgb'); data[k]=one.r; data[k+1]=one.g; data[k+2]=one.b; }
      picture={data,width,height};
    }
    solids.push(m.map ? {rough:.6,shine:.7,glow:.10,picture:true} : {rough:.40,shine:1.2,depth:.012});
  });
  const mesh={p:new Float32Array(p),n:new Float32Array(n),c:new Float32Array(c),uv:new Float32Array(uv),i:new Uint32Array(i),owner:new Uint16Array(owner)};
  return {size:[640,480],mesh,solids,picture,camera:{turn:189,tilt:10,look:[0,.4,0],away:6,margin:.02}};
}
