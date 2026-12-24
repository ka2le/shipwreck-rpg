import {BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, Sphere, Vector3} from 'three';

// The canopy casts a baked shadow. Follow the moving belly and the four
// feet with one extra draw per animal, projected onto the uneven trail.
const joints=['hips','chest','footAL','footAR','footBL','footBR'];
const center=new Vector3();
const sides=8;
export function shadow() {
  const geo=new BufferGeometry(), indices=[];
  const count=joints.length*(sides+1);
  const position=new BufferAttribute(new Float32Array(count*3),3);
  const color=new BufferAttribute(new Float32Array(count*4),4);
  for (let i=0;i<joints.length;i++) {
    const base=i*(sides+1);
    for(let k=0;k<sides;k++) indices.push(base,base+1+(k+1)%sides,base+1+k);
  }
  geo.setIndex(indices);
  geo.setAttribute('position',position);
  geo.setAttribute('color',color);
  geo.boundingSphere=new Sphere(new Vector3(),2.3);
  const mesh=new Mesh(geo,new MeshBasicMaterial({
    transparent:true,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }));
  function pose(bones,ground,opacity) {
    mesh.material.opacity=opacity;
    for (let i=0;i<joints.length;i++) {
      const base=i*(sides+1);
      const {x,y,z}=bones[joints[i]].getWorldPosition(center);
      const soil=ground(x,z);
      if(!i) geo.boundingSphere.center.set(x,soil,z);
      position.setXYZ(base,x,soil+.025,z);
      const lift=Math.max(0,y-soil-(i<2 ? .55 : .09));
      const size=i<2 ? .92 : .22;
      color.setW(base,(i<2 ? .54 : .73)/(1+lift*(i<2?2:11)));
      for(let k=0;k<sides;k++) {
        const a=k*2*Math.PI/sides;
        const u=x+size*Math.cos(a),v=z+size*Math.sin(a);
        position.setXYZ(base+1+k,u,ground(u,v)+.025,v);
      }
    }
    position.needsUpdate=color.needsUpdate=true;
  }
  return {mesh,pose};
}
