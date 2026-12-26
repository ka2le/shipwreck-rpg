import * as THREE from 'three';
import { AIR } from '../valley-01/materials.js';
import { kin, letGo } from '../valley-sword-01/environment/leaf.js';
import { GRADE } from '../valley-sword-01/environment/valley/cards.js';

// Map TreeGen's per-shoot wind weight and phase onto the same shader as the
// valley's broadleaf crowns, including backlight, contact and distant fade.
export function crown({geometry,material},canopy) {
  const {uv1:wind,position}=geometry.attributes;
  const fx=new THREE.BufferAttribute(new Float32Array(wind.count*4),4);
  // The inside and underside of a crown see less sky than its outside tips.
  const top=geometry.boundingBox.max.y;
  for(let i=0;i<wind.count;i++) {
    const r=Math.hypot(position.getX(i),position.getZ(i));
    const sky=Math.min(1,.17+.5*position.getY(i)/top+.09*r+.17*wind.getX(i));
    fx.setXYZW(i,wind.getX(i),wind.getY(i),sky,0);
  }
  geometry.setAttribute('aFx',fx);
  const {map}=material;
  map.anisotropy=4;
  const leaves=kin(canopy,{map,alphaTest:.45,tintA:[.98,.86,.54],tintB:[1.42,1.08,.7]});
  leaves.vertexColors=true;
  return leaves;
}

// Preserve the generator's bark grain and normal map under Shipwreck's haze.
// Give way to the same distant portraits as the valley at the same distance.
export function bark({material},shared,reach) {
  material.map.anisotropy=4;
  material.customProgramCacheKey=()=>'treegen-bark';
  material.onBeforeCompile=shader=>{
    const vary='varying vec3 vWP; varying float vKeep;';
    Object.assign(shader.uniforms,shared,{uRange:{value:reach}});
    shader.vertexShader=vary+'uniform float uRange;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`
        float range = distance(instanceMatrix[3].xz,cameraPosition.xz)/${GRADE};
        vKeep = 1.-smoothstep(.91*uRange, uRange, range);
        vWP = (instanceMatrix * vec4(transformed,1.)).xyz;
        #include <project_vertex>`);
    shader.fragmentShader=vary+AIR+shader.fragmentShader
      .replace('#include <clipping_planes_fragment>',letGo('vKeep'))
      .replace('#include <tonemapping_fragment>',`
        gl_FragColor.rgb = groveAir(gl_FragColor.rgb, vWP);
        #include <tonemapping_fragment>`);
  };
  return material;
}

export function planting(forest,patch) {
  const chosen=new Set(), placements=[[],[],[]];
  forest.eachModel(patch.x,patch.z,patch.r,(index,kind,matrix)=>{
    // Leave the firs, cedars and deadwood in place.
    if(![0,1,5,6].includes(kind)) return;
    chosen.add(index);
    placements[kind===5 ? 2 : kind===1 ? 1 : 0].push(matrix);
  });
  return {chosen,placements};
}

export function plant(forest,shared,models,patch) {
  const group=new THREE.Group(), {chosen,placements}=planting(forest,patch);
  group.name='treegen';
  forest.group.add(group);
  for (const [family,places] of placements.entries()) {
    if(!places.length) continue;
    for (const part of ['Bark','Leaves']) {
      const mesh=models[family].getObjectByName(part);
      const material=part==='Bark' ? bark(mesh,shared,forest.reach) : crown(mesh,forest.canopy);
      const batch=new THREE.InstancedMesh(mesh.geometry,material,places.length);
      places.forEach((m,i)=>batch.setMatrixAt(i,m));
      batch.castShadow=batch.receiveShadow=true;
      group.add(batch);
    }
  }
  return enabled=>{
    group.visible=enabled;
    forest.replaceModels(enabled ? chosen : null);
  };
}
