import { Group, Vector3 } from 'three';
import { createMaterials } from '../../../valley-01/materials.js';
import { Geo, Rand, TAU, chunked, place, smooth } from '../../../valley-01/util.js';
import { blade } from '../../../valley-01/foliage.js';
import { woodland } from '../../../root-door-02/grove.js';
import { meadow } from '../../../root-door-02/meadow.js';
import { garden } from '../../../root-door-03/garden.js';
import { library } from '../../../root-door-03/library.js';
import { finishSurfaces } from '../../../root-door-03/surfaces.js';
import { door } from './place.js';

const detail={
  high:{ferns:690,blades:2590,grit:3800},
  low:{ferns:450,blades:1920,grit:2700},
  phone:{ferns:270,blades:1240,grit:1390}
};

// The study draws the trunk in to fit the roots. That also pinches its
// branches away from their leaves. The surrounding oaks still share the
// original mesh. Restore just the limbs, in the door tree's own pose.
function restoreBranches(root,bark) {
  const wood=root.children.find(m=>!m.isInstancedMesh && m.material===bark).geometry;
  const p=wood.attributes.position;
  const oak=root.children.find(m=>m.isInstancedMesh && m.material===bark && m.geometry.attributes.position.count===p.count);
  const source=oak.geometry.attributes.position, pose=place(0,-.074,-1.91,-.71,1.86), tip=new Vector3();
  for(let i=0;i<p.count;i++) {
    if(p.getY(i)<4.4) continue; // keep the buttresses and ivy under the first fork
    tip.fromBufferAttribute(source,i).applyMatrix4(pose);
    p.setXYZ(i,tip.x,tip.y,tip.z);
  }
  wood.computeVertexNormals();
  wood.computeBoundingSphere();
}

// Keep the study's close model of the oak and its hollow. Beyond the bed
// of fine soil it is the real valley slope, trees and snow underfoot.
function oak(root,mats,ctx,Q,solids) {
  woodland(root,mats,ctx.tex,{...Q,ferns:0},ctx.seed,ctx.noise,()=>0,solids);
  restoreBranches(root,mats.bark);
  for(const item of [...root.children]) {
    if(item.isInstancedMesh) item.removeFromParent(); // the study's enclosing ring of woodland
    if(item.material!==mats.ground) continue;
    const g=item.geometry, pos=g.attributes.position;
    const triangles=[], indices=g.index.array;
    for(let i=0;i<pos.count;i++) {
      const d=Math.hypot(pos.getX(i),pos.getZ(i));
      pos.setY(i,.0016-.051*smooth(3.76,4.2,d));
    }
    for(let i=0;i<indices.length;i+=3) {
      if(pos.getY(indices[i])>-.049) triangles.push(indices[i],indices[i+1],indices[i+2]);
    }
    g.setIndex(triangles);
    g.computeVertexNormals();
    // Let the moss of the mountain show through again at the edge,
    // before this little surface disappears beneath the larger tiles.
    mats.ground.transparent=true;
    mats.ground.depthWrite=false;
    item.renderOrder=-2;
  }
}

// The wide track turns left or right outside the shrinking ring. Keep
// the lane down its middle clear even as the walker's eye drops to it.
function verge(root,mats,height,Q) {
  const r=Rand(8235), frond=new Geo({aFx:4}), ferns=[],grass=[];
  for(let i=0;i<8;i++) {
    blade(frond,i%2?'frondA':'frondB',{yaw:i*2.4,L:r.range(.55,.94),W:.34,p0:r.range(1.09,1.58),
      curl:r.range(1.1,2.36),fold:-.09,rows:6,rnd:r(),twist:r.range(-.45,.45)});
  }
  for(let i=0;i<Q.ferns*5;i++) {
    const a=TAU*r(),d=r.range(2.94,13.2),x=d*Math.cos(a),z=.34+d*Math.sin(a);
    if(Math.abs(d-10.69-.16*Math.sin(5*a))<1 || z>0 && Math.abs(x)<.31+.12*d) continue;
    const s=r.range(.29,1.22)*(.32+.68*smooth(3,7,d));
    const tufts=i>=Q.ferns;
    (tufts ? grass : ferns).push({x,z,m:place(x,height(x,z)-.053*s,z,r()*TAU,s)});
  }
  chunked(root,frond.build(),mats.fern,ferns,4.9,{cast:true});
  const tuft=root.children.find(m=>m.material===mats.grass && m.name==='underfoot');
  chunked(root,tuft.geometry,mats.grass,grass,5.6);
}

// The study's detail shaders are written about the threshold. In the
// valley use local coordinates for the stamped shadows and wood grain,
// world coordinates for the ripple of wind, sun and camera distances.
function suit(mat,key,origin,textures) {
  const compile=mat.onBeforeCompile;
  const prior=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>'root-'+key+'-'+prior;
  mat.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    shader.uniforms.uRoot={value:origin};
    shader.vertexShader='uniform vec3 uRoot;\n'+shader.vertexShader
      .replace('gw = modelMatrix * gw;', 'org=(modelMatrix*vec4(org,1.)).xyz; gw = modelMatrix * gw;')
      .replace('cameraPosition.y*.31','(cameraPosition.y-uRoot.y)*.31')
      .replace('(modelMatrix*vec4(position,1.)).xyz/', '(mat3(modelMatrix)*position+(modelMatrix[3].xyz-uRoot))/');
    shader.fragmentShader='uniform vec3 uRoot;\n'+shader.fragmentShader
      .replace('vec2 gp = vWP.xz;', 'vec2 gp = vWP.xz-uRoot.xz;')
      .replace('float damp =',`
        float fringe=length(gp)+.16*(gLit.a-.5)+.22*(grit.a-.5);
        diffuseColor.a*=1.-smoothstep(2.82,3.54,fringe);
        float damp =`)
      .replace('if(abs(vWP.x)<.22 && vWP.z<-.012 && vWP.z>-.54 && vWP.y<.33)',
        'vec3 patchP=vWP-uRoot; if(abs(patchP.x)<.22 && patchP.z<-.012 && patchP.z>-.54 && patchP.y<.33)')
      .replace('outgoingLight*=light;',`
        // Candle glow on the brass, cool light reflected in the enamel.
        float pool=exp(-length(vec3(p.x,p.y-.95,p.z+4.33))*1.12);
        float lamps=exp(-length(vec3(abs(p.x)-1.38,p.y-1.6,p.z-.37))*1.42);
        vec3 amber=vec3(1.,.51,.18);
        vec3 bounceRoom=amber*(.23+1.6*candle)*chamber;
        bounceRoom+=amber*lamps*2.5+vec3(.08,.51,.28)*pool*1.6;
        float alcove=1.-chamber*(.14+.26*shelving+.13*floorMask);
        outgoingLight=(outgoingLight*light+diffuseColor.rgb*bounceRoom)*alcove;`);
    if(shader.uniforms.uContact) textures.add(shader.uniforms.uContact.value);
  };
}

export function grow(ctx,solids) {
  const {world,quality,renderer,tex,shared,scene}=ctx;
  const root=new Group();
  root.name='Whiteback oak';
  root.position.set(door.x,world.height(door.x,door.z),door.z);
  const origin=root.position, textures=new Set();
  const Q={...detail[quality],name:quality,close:true,border:0,a2c:quality==='high'};
  // Share the valley's textures and sunlight. The changed scale of bark,
  // grass and gravel is local to this tree.
  const mats=createMaterials(tex,shared,Q,renderer.getContextAttributes().antialias);
  const height=(x,z)=>Math.hypot(x,z)<4.5 ? .0016 : world.height(door.x+x,door.z+z)-origin.y;
  oak(root,mats,ctx,Q,solids);
  scene.add(root);
  const path=new Group(), room=new Group();
  path.add(root.children.find(item=>item.material===mats.ground));
  let field,open;
  function plant() {
    field=meadow(path,mats,height,Q);
    verge(path,mats,height,Q);
    // Test 3 drapes ivy over the actual bark. Let it see the roots while
    // it grows, then cull its small details with the rest of the meadow.
    const trunks=root.children.filter(item=>item.material===mats.bark);
    path.add(...trunks);
    garden(path,height,solids,mats,Q);
    root.add(...trunks);
    finishSurfaces(path,mats,Q);
    open=library(room,ctx.forest,mats,tex);
    const chamber=room.children[0];
    const inside=chamber.children.find(part=>part.isGroup);
    // The amber seed was the only moving group inside. Spring now uses
    // the same stand and its own persistent pickup in finds/.
    inside.children.find(part=>part.isGroup).removeFromParent();
    // Adding and removing point lights would recompile the entire valley
    // on arrival. The candles and lamps light the wood in its own shader.
    for(const light of chamber.children.filter(part=>part.isLight)) light.removeFromParent();
    const finishes=new Set();
    chamber.traverse(part=>{
      if(part.material?.isMeshStandardMaterial) finishes.add(part.material);
    });
    for(const mat of finishes) suit(mat,'library',origin,textures);
    root.add(path,room);
  }
  const local=new Vector3();
  return {
    view(d,camera,time) {
      root.visible=d<650;
      if(!root.visible) return;
      if(!field && d<46) {
        plant();
        for(const key of ['ground','rock','bark','ivy','grass','leaf','fern','moss']) {
          suit(mats[key],key,origin,textures);
          mats[key].needsUpdate=true;
        }
      }
      if(!field) return;
      path.visible=d<38;
      room.visible=d<21;
      if(!path.visible) return;
      local.copy(camera.position).sub(origin);
      if(room.visible) open(local.x,local.z,time);
      field.update(time,local,renderer.shadowMap.needsUpdate);
    },
    dispose() {
      root.removeFromParent();
      const materials=new Set(), geometry=new Set(), shared=new Set(Object.values(tex));
      root.traverse(part=>{
        if(part.geometry) geometry.add(part.geometry);
        if(part.material) materials.add(part.material);
        if(part.isInstancedMesh) part.dispose();
      });
      for(const geo of geometry) geo.dispose();
      for(const mat of materials) {
        if(mat.map && !shared.has(mat.map)) textures.add(mat.map);
        mat.dispose();
      }
      for(const map of textures) map.dispose();
    }
  };
}
