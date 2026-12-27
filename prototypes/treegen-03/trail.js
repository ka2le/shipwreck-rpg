import * as THREE from 'three';
import { lakeWalk, loadTrees } from '../treegen-01/trail.js';
import { bark, planting } from '../treegen-01/trees.js';
import { grade, GRADE } from '../valley-sword-01/environment/valley/cards.js';
import { AIR } from '../valley-01/materials.js';

const start={ x:3.1,z:-689.5,yaw:-1.95,pitch:.27 };

export function createGrove(options) {
  const assets=loadTrees(name=>new URL(`../treegen-02/models/${name}.glb`,import.meta.url));
  return lakeWalk(options,start,assets,plant);
}

// A shoot shares light and shade along its length. Sample the valley shadow map
// at the corners, together with the wind, haze and backlighting. The atlas and
// this reference-grey gain stay in display space for the one-sample pixel pass.
function leaves({geometry,material:{map}},shared,reach) {
  const {uv1}=geometry.attributes;
  geometry.setAttribute('aWind',uv1);
  map.colorSpace=THREE.NoColorSpace;
  const surface=new THREE.ShaderMaterial({
    vertexColors:true,lights:true,toneMapped:false,side:THREE.DoubleSide,
    uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),...shared,
      uReach:{value:reach},uMap:{value:map}},
    vertexShader:`
      attribute vec2 aWind;
      uniform float uTime,uReach;
      uniform vec3 uSunC;
      varying vec2 vUv;
      varying vec4 vColorClip;
      ${AIR}
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
        uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
      #endif
      void main(){
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        float phase=aWind.y*6.2832;
        float breeze = sin(uTime*.83 + phase - dot(p.xz,vec2(.3,.2)));
        float flutter = sin(uTime*3.1 + phase*1.9 + p.y*2.);
        p += aWind.x*vec3(.047*breeze+.016*flutter,.019*flutter,.03*breeze-.014*flutter);
        float sky=clamp(.17+.039*position.y+.09*length(position.xz)+.17*aWind.x,.22,1.);
        float sun=.7;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec4 sc=directionalShadowMatrix[0]*vec4(p,1.);
          if(all(lessThan(abs(sc.xy-.5),vec2(.5)))) sun=texture(directionalShadowMap[0],vec3(sc.xy,sc.z-.001));
        #endif
        float facing=dot(n,uSunDir);
        float through=max(dot(normalize(p-cameraPosition),uSunDir),0.);
        float warm=.23+.28*abs(facing)+.65*through*through*through;
        vec3 light=vec3(.72,.88,.99)*(.32+.68*sky)+sun*warm*uSunC*vec3(.81,.76,.49);
        vec3 tint=mix(vec3(.94,.88,.57),vec3(1.34,1.12,.73),aWind.y)*(.62+.38*sky);
        vec3 gain=sqrt(max(vec3(.01),groveAir(color*light*tint*.18,p)/.18));
        float distanceToTree=distance(instanceMatrix[3].xz,cameraPosition.xz)/${GRADE};
        float fade=smoothstep(.86*uReach,uReach,distanceToTree);
        vColorClip=vec4(gain,mix(.37,.23,smoothstep(1.,13.,distance(p,cameraPosition)))+fade*.8);
        vUv=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec4 vColorClip;
      void main(){
        vec4 leaf=texture2D(uMap,vUv);
        if(leaf.a<vColorClip.w) discard;
        gl_FragColor=vec4(leaf.rgb*vColorClip.rgb,1.);
      }
    `
  });
  // The shadow pass needs the same cutout as the visible leaf.
  surface.map=map; surface.alphaTest=.36;
  return surface;
}

function plant(forest,shared,models,patch) {
  const group=new THREE.Group(), {chosen,placements}=planting(forest,patch);
  forest.group.add(group);
  const batches=[];
  for (const [family,places] of placements.entries()) {
    if(!places.length) continue;
    const trees=places.map(matrix=>{
      const e=matrix.elements;
      return {matrix,x:e[12],z:e[14],reach:forest.reach*grade(Math.hypot(e[0],e[2]))};
    });
    const meshes=[];
    let visible=0;
    for(const name of ['Bark','Leaves']) {
      const source=models[family].getObjectByName(name);
      const wood=name==='Bark';
      const material=wood?bark(source,shared,forest.reach):leaves(source,shared,forest.reach);
      if(wood) { material.side=THREE.FrontSide; material.map.anisotropy=1; }
      const mesh=new THREE.InstancedMesh(source.geometry,material,places.length);
      // Pack the trees in view first. The sun sees the entire stand when
      // the moving shadow map is refreshed, including off-screen branches.
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.onBeforeShadow=()=>{mesh.count=trees.length;};
      mesh.onAfterShadow=()=>{mesh.count=visible;};
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.renderOrder=wood?-2:-1;
      group.add(mesh);
      meshes.push(mesh);
    }
    const bounds=meshes.map(m=>{m.geometry.computeBoundingSphere(); return m.geometry.boundingSphere;});
    const area=bounds[0].clone().union(bounds[1]);
    area.radius+=.13;
    for(const tree of trees) tree.sphere=area.clone().applyMatrix4(tree.matrix);
    batches.push(({x,z},frustum)=>{
      visible=0;
      let next=trees.length;
      for(const {matrix,sphere,reach,x:tx,z:tz} of trees) {
        const draw=(x-tx)**2+(z-tz)**2<reach**2 && frustum.intersectsSphere(sphere);
        const i=draw ? visible++ : --next;
        for(const mesh of meshes) mesh.setMatrixAt(i,matrix);
      }
      for(const mesh of meshes) {
        mesh.count=visible;
        mesh.instanceMatrix.needsUpdate=true;
      }
    });
  }
  const frustum=new THREE.Frustum(), vp=new THREE.Matrix4();
  return {
    update(camera){
      if(!group.visible) return;
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      for(const batch of batches) batch(camera.position,frustum);
    },
    select(mode) {
      group.visible=mode==='optimized';
      forest.replaceModels(group.visible?chosen:null);
    }
  };
}
