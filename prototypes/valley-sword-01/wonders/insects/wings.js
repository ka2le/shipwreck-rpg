import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Float32BufferAttribute,
  InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, Vector3, Vector4
} from 'three';
import { GUST, SWAY } from '../../environment/leaf.js';

// Draw a right wing once. Its mirror shares the same body frame, beat and
// hinge. The number distinguishes the front and back pairs from fixed parts.
function anatomy(model) {
  const positions=[], colours=[], joints=[], colour=new Color();
  function tri(hex,a,b,c,pair=0) {
    colour.setHex(hex);
    for (const [x,y,z] of [a,b,c]) {
      positions.push(x,y,z);
      joints.push(pair);
      colours.push(colour.r,colour.g,colour.b);
    }
    if (pair) for (const [x,y,z] of [c,b,a]) {
      positions.push(-x,y,z);
      joints.push(-pair);
      colours.push(colour.r,colour.g,colour.b);
    }
  }
  function fan(hex,points,pair) {
    for(let i=2;i<points.length;i++) tri(hex,points[0],points[i-1],points[i],pair);
  }
  model({tri,fan});
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('color',new Float32BufferAttribute(colours,3));
  g.setAttribute('aJoint',new Float32BufferAttribute(joints,1));
  g.computeVertexNormals();
  return g;
}

// While feeding, apply exactly the same breeze and passing foot to every
// part of an insect as to the single point where it holds the flower.
const perch=`
  attribute vec3 aStem;
  attribute vec4 aPerch;
  uniform vec4 uWind, uFieldR;
  uniform sampler2D uField;
  uniform float uTime, uFieldK;
  ${GUST}
  vec3 cling() {
    if(aPerch.w<=0.) return vec3(0.);
    vec3 gw=aPerch.xyz;
    vec2 aFx=vec2(aStem.z,0.);
    float uLoose=0., rnd=fract(sin(dot(aStem.xy,vec2(12.9898,78.233)))*43758.5453);
    ${SWAY(false)}
    vec2 uv=(mix(aStem.xy,gw.xz,.6)-uFieldR.xy)*uFieldR.zw;
    vec4 fd=texture2D(uField,uv);
    float b=min(aFx.x*uFieldK,1.2);
    gw.xz+=fd.xy*b;
    gw.y-=(length(fd.xy)*.55+fd.z*.25)*b;
    return (gw-aPerch.xyz)*aPerch.w;
  }`;

export function wings({scene,shared},{id,model,wind,field},limit) {
  const g=anatomy(model);
  const surface=new MeshLambertMaterial({vertexColors:true,side:DoubleSide});
  surface.customProgramCacheKey=()=>wind?'feeding-insect':'winged-insect';
  surface.onBeforeCompile=shader=>{
    if(wind) Object.assign(shader.uniforms,shared,{
      uWind:{value:new Vector4(...wind)},uFieldK:{value:field}
    });
    shader.vertexShader=`
      attribute float aJoint;
      attribute vec2 aBeat;
      ${wind ? perch : ''}
    `+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        float angle=sign(aJoint)*(abs(aJoint)>1.5 ? aBeat.y : aBeat.x);
        float c=cos(angle), s=sin(angle);
        mat2 fold=mat2(c,s,-s,c);
        objectNormal.xy=fold*objectNormal.xy;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed.xy=fold*transformed.xy;`);
    if(wind) shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
      mvPosition.xyz+=cling();
      mvPosition=modelViewMatrix*mvPosition;
      gl_Position=projectionMatrix*mvPosition;`);
  };
  const mesh=new InstancedMesh(g,surface,limit);
  mesh.name=id;
  mesh.receiveShadow=true;
  mesh.visible=false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  scene.add(mesh);
  function attribute(name,n) {
    const a=new InstancedBufferAttribute(new Float32Array(limit*n),n).setUsage(DynamicDrawUsage);
    g.setAttribute(name,a);
    return a;
  }
  const beat=attribute('aBeat',2), stem=wind && attribute('aStem',3), point=wind && attribute('aPerch',4);
  const matrix=new Matrix4(), size=new Vector3(), euler=new Euler(0,0,0,'YXZ');
  return {
    begin(){mesh.count=0;},
    draw(b,fade) {
      const i=mesh.count++, scale=b.scale*fade;
      matrix.makeRotationFromEuler(euler.set(b.pitch,b.yaw,b.roll)).scale(size.setScalar(scale));
      mesh.setMatrixAt(i,matrix.setPosition(b.x,b.y,b.z));
      beat.setXY(i,b.wing,b.hind ?? b.wing);
      if(wind) {
        const h=b.home;
        stem.setXYZ(i,h.root.x,h.root.z,h.flex ?? h.root.flex);
        point.setXYZW(i,h.x,h.y,h.z,b.cling ?? 0);
      }
    },
    end() {
      mesh.visible=mesh.count>0;
      if(!mesh.visible) return;
      mesh.instanceMatrix.needsUpdate=beat.needsUpdate=true;
      if(wind) stem.needsUpdate=point.needsUpdate=true;
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius+=.7;
    },
    dispose(){mesh.removeFromParent();mesh.dispose();g.dispose();surface.dispose();}
  };
}
