import {
  Color, DynamicDrawUsage, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh,
  Matrix4, MeshStandardMaterial, Quaternion, Vector3
} from 'three';
import { DODGE_HEAD, GALE } from '../../environment/leaf.js';
import { BEND } from '../../environment/valley/forest.js';

const {sin,cos}=Math;
const jet=0x14101b, legs=0x251920, brass=0xffce65, enamel=[0xf55717,0x10bda5,0xfaa51c];

// All six legs, feelers and plates of every beetle share a single draw.
// Dimensions below are millimetres. +Y is out from the host, +Z is nose first.
export function beetles(scene,shared,limit) {
  const shape=new IcosahedronGeometry(1,1);
  const surface=new MeshStandardMaterial({roughness:.36,metalness:.18});
  const mesh=new InstancedMesh(shape,surface,limit*28);
  mesh.name='bark-and-stone-beetles';
  mesh.receiveShadow=true;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.setColorAt(0,new Color());
  mesh.instanceColor.setUsage(DynamicDrawUsage);
  scene.add(mesh);

  // The same root and bend as the trunk, even in a gust.
  const stem=new InstancedBufferAttribute(new Float32Array(mesh.count*3),3).setUsage(DynamicDrawUsage);
  shape.setAttribute('aStem',stem);
  surface.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared);
    shader.vertexShader='attribute vec3 aStem; uniform float uTime;\n'+GALE+DODGE_HEAD+BEND+'\n'+shader.vertexShader
      .replace('#include <project_vertex>',`
        vec4 p=instanceMatrix*vec4(transformed,1.);
        if(aStem.z>0.) p.xz+=bendAway(aStem.xy,aStem.z);
        vec4 mvPosition=modelViewMatrix*p;
        gl_Position=projectionMatrix*mvPosition;`);
  };
  const frame=new Matrix4(), local=new Matrix4(), world=new Matrix4(), colour=new Color();
  const axis=new Vector3(0,0,1), side=new Vector3(), forward=new Vector3(), turn=new Quaternion();
  const size=new Vector3(), centre=new Vector3(), delta=new Vector3(), root=new Vector3();
  function part(tint) {
    const i=mesh.count++;
    mesh.setMatrixAt(i,world.multiplyMatrices(frame,local));
    mesh.setColorAt(i,colour.setHex(tint));
    stem.setXYZ(i,root.x,root.z,root.y);
  }
  function plate(tint,x,y,z,w,h,d) {
    local.makeScale(w,h,d).setPosition(x,y,z);
    part(tint);
  }
  function limb(tint,x,y,z,X,Y,Z,radius,width=radius) {
    centre.set((x+X)/2,(y+Y)/2,(z+Z)/2);
    delta.set(X-x,Y-y,Z-z);
    size.set(width,radius,delta.length()*.57);
    local.compose(centre,turn.setFromUnitVectors(axis,delta.normalize()),size);
    part(tint);
  }
  function draw(bug,host,time,fade) {
    const {point,normal,flight,step,phase}=bug;
    side.crossVectors(normal,bug.forward).normalize();
    forward.crossVectors(side,normal);
    frame.makeBasis(side,normal,forward).setPosition(point);
    frame.scale(size.setScalar(.001*fade*bug.size));
    root.set(host.x,host.bark && !flight ? point.y-host.y : 0,host.z);
    const bob=sin(step*2)*.7;
    plate(jet,0,9,-7,19,8,27);
    plate(0x143032,0,11+bob,17,17,10,12);
    plate(jet,0,10,29,11,8,10);
    for(const s of [-1,1]) {
      // Alternating tripods, with the leading and trailing legs splayed.
      for(let j=-1;j<=1;j++) {
        const stride=step+(j===0?Math.PI:0), toe=j*24+6*s*cos(stride);
        limb(legs,s*8,9,j*13,s*24,13,j*19,2.4);
        limb(legs,s*24,13,j*19,s*31,1+5*Math.max(0,s*sin(stride)),toe,1.9);
      }
      limb(jet,s*5,12,35,s*(16+5*sin(time*6+phase+s)),14,51,1.45);
      plate(brass,s*9,13,31,3,3,3.8);
      const shell=s*(9+(flight?9:0));
      plate(enamel[bug.colour],shell,14+bob,-10,9.3,9.5,23);
      plate(jet,shell,23+bob,-7,4.2,1.2,5);
      plate(brass,shell,22+bob,-18,3.4,1.3,3.4);
      if(flight) limb(0xffe6ad,s*8,17,6,s*57,22+26*sin(90*flight),-14,2,12);
    }
  }
  mesh.count=0;
  return {
    begin(){mesh.count=0;},
    draw,
    end(){
      mesh.visible=mesh.count>0;
      if(mesh.visible) for(const attr of [mesh.instanceMatrix,mesh.instanceColor,stem]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0,mesh.count*attr.itemSize);
        attr.needsUpdate=true;
      }
    },
    dispose(){mesh.removeFromParent();mesh.dispose();shape.dispose();surface.dispose();}
  };
}
