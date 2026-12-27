import * as THREE from 'three';
import { lakeWalk, loadTrees } from '../treegen-01/trail.js';
import { planting, bark, crown } from '../treegen-01/trees.js';
import { kin } from '../valley-sword-01/environment/leaf.js';
import { grade } from '../valley-sword-01/environment/valley/cards.js';

const start={ x:3.1,z:-689.5,yaw:-1.95,pitch:.27 };

export function createGrove(options) {
  const close=loadTrees(name=>new URL(`./models/${name}.glb`,import.meta.url));
  return lakeWalk(options,start,Promise.all([loadTrees(),close]),plant);
}

// Complementary masks keep a trunk solid while the model changes. The two
// foliage layers use the valley's per-shoot transition instead.
function wood(source,shared,reach,range,near) {
  const material=bark(source,shared,reach), compile=material.onBeforeCompile;
  material.customProgramCacheKey=()=>near?'close-bark':'middle-bark';
  material.onBeforeCompile=shader=>{
    compile(shader);
    shader.uniforms.uDetail={value:range};
    shader.vertexShader='varying float vBlend; uniform vec2 uDetail;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`
        #include <project_vertex>
        vBlend = smoothstep(uDetail.x,uDetail.y,range);
        if (vBlend ${near?'>= 1.':'<= 0.'}) gl_Position = vec4(2.,2.,2.,1.);`);
    shader.fragmentShader='varying float vBlend;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        float pixel = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        if (pixel ${near?'<':'>='} vBlend) discard;
        #include <map_fragment>`);
  };
  return material;
}

function plant(forest,shared,[middle,close],patch,quality) {
  const {chosen,placements}=planting(forest,patch);
  const group=new THREE.Group(), detail=new THREE.Group();
  group.name='treegen'; detail.name='treegen-close';
  group.add(detail); forest.group.add(group);
  const end=quality==='high'?17:quality==='phone'?11:14;
  const blend=new THREE.Vector2(end-4,end);
  const visibleFrom=new THREE.Vector2();
  const batches=[];
  for(const [family,places] of placements.entries()){
    if(!places.length) continue;
    const pair=(model,near)=>['Bark','Leaves'].map(name=>{
      const source=model.getObjectByName(name);
      const surface=name==='Bark'
        ? wood(source,shared,forest.reach,near?blend:visibleFrom,near)
        : kin(crown(source,forest.canopy),near?{fade:[end-4,end,0]}:{near:visibleFrom});
      if(near && quality!=='high' && name==='Leaves') surface.map.anisotropy=1;
      const mesh=new THREE.InstancedMesh(source.geometry,surface,places.length);
      mesh.receiveShadow=true;
      // The middle trees cast the moving shadow map at every range. A
      // second silhouette would double the shade during a transition.
      mesh.castShadow=!near;
      if(near) {
        // Let the closest canopy cover distant terrain and trees before
        // those pixels go through the more expensive landscape shaders.
        mesh.renderOrder=-1;
        mesh.frustumCulled=false;
        mesh.count=0;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        detail.add(mesh);
      } else {
        places.forEach((m,i)=>mesh.setMatrixAt(i,m));
        group.add(mesh);
      }
      return mesh;
    });
    pair(middle[family],false);
    const trees=places.map(matrix=>({
      matrix, x:matrix.elements[12],z:matrix.elements[14],
      radius:end*grade(Math.hypot(matrix.elements[0],matrix.elements[2]))
    }));
    batches.push({trees,pair:pair(close[family],true)});
  }

  return {
    select(mode) {
      group.visible=mode!=='original';
      detail.visible=mode==='detailed';
      if(detail.visible) visibleFrom.copy(blend);
      else visibleFrom.set(-2,-1);
      forest.replaceModels(group.visible?chosen:null);
    },
    update({position:{x,z}}) {
      if(!detail.visible) return;
      for(const batch of batches) {
        let n=0;
        for(const tree of batch.trees) {
          if((tree.x-x)**2+(tree.z-z)**2>tree.radius**2) continue;
          for(const mesh of batch.pair) mesh.setMatrixAt(n,tree.matrix);
          n++;
        }
        for(const mesh of batch.pair) {
          mesh.count=n; mesh.visible=n>0;
          if(n) mesh.instanceMatrix.needsUpdate=true;
        }
      }
    }
  };
}
