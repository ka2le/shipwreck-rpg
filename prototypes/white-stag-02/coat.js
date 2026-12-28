import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, SkinnedMesh,
  Uint16BufferAttribute, Vector3 } from 'three';
import { Rand } from '../valley-01/util.js';

// Work in the bind pose so the darker folds stay with the joints, even in flight.
export function paint(geometry, dye) {
  const { position:p, normal:n, color:original }=geometry.attributes;
  const tint=new Color(), colors=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i++){
    if(original) tint.fromBufferAttribute(original,i);
    else tint.set(0xffffff);
    dye(tint,p.getX(i),p.getY(i),p.getZ(i),n.getY(i),i);
    colors.setXYZ(i,tint.r,tint.g,tint.b);
  }
  geometry.setAttribute('color',colors);
}

// Tapered locks along the silhouette, combed away from the face. The base
// and point share a normal and skin weights so the coat moves as one piece.
export function fringe(surface,count,length) {
  const {geometry:g}=surface, {position,normal,color,skinIndex,skinWeight}=g.attributes;
  const p=new Vector3(), n=new Vector3(), tip=new Vector3(), side=new Vector3(), tint=new Color();
  const rnd=Rand(2131), points=[], normals=[], dyes=[], joints=[], weights=[];
  for(let k=0;k<count;k++){
    const i=Math.floor(rnd()*position.count);
    p.fromBufferAttribute(position,i);
    const reach=length(p.x,p.y,p.z)*rnd.range(.52,1.22);
    if(reach<=0)continue;
    n.fromBufferAttribute(normal,i).normalize();
    tip.set(rnd.range(-.24,.24),-.85,rnd.range(-.77,-.32));
    tip.addScaledVector(n,-tip.dot(n)+rnd.range(.21,.56)).normalize();
    side.crossVectors(tip,n).normalize().multiplyScalar(reach*rnd.range(.05,.13));
    p.addScaledVector(n,-.004);
    tip.multiplyScalar(reach).add(p);
    points.push(p.x-side.x,p.y-side.y,p.z-side.z, p.x+side.x,p.y+side.y,p.z+side.z, tip.x,tip.y,tip.z);
    tint.fromBufferAttribute(color,i).multiplyScalar(rnd.range(.76,1.12));
    for(let j=0;j<3;j++){
      if(j===2)tint.multiplyScalar(1.37);
      dyes.push(tint.r,tint.g,tint.b);
      normals.push(n.x,n.y,n.z);
      if(skinIndex)for(let l=0;l<4;l++){
        joints.push(skinIndex.getComponent(i,l));
        weights.push(skinWeight.getComponent(i,l));
      }
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
  geometry.setAttribute('color',new Float32BufferAttribute(dyes,3));
  const material=new MeshStandardMaterial({name:'Tufts',roughness:.9,vertexColors:true});
  if(skinIndex){
    geometry.setAttribute('skinIndex',new Uint16BufferAttribute(joints,4));
    geometry.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
    const mantle=new SkinnedMesh(geometry,material);
    mantle.bind(surface.skeleton,surface.bindMatrix);
    mantle.boundingSphere=surface.boundingSphere.clone();
    surface.parent.add(mantle);
  }else surface.add(new Mesh(geometry,material));
}

// Grazing light picks out the backs of the fibres, while the sides take
// their colour from the sky. Apply this underneath the moving seam.
export function winterLight(root) {
  const coats=new Set();
  root.traverse(({material:m})=>{
    if(m?.name==='Tufts'||m?.name==='Guard'||m?.name==='Rime')coats.add(m);
  });
  for(const material of coats){
    const seam=material.onBeforeCompile, key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'-winter';
    material.onBeforeCompile=shader=>{
      seam(shader);
      shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        vec3 furN = inverseTransformDirection(normal, viewMatrix);
        float light = smoothstep(-.56,.84,dot(furN,vec3(-.69,.71,.13)));
        float halo = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
        reflectedLight.indirectDiffuse *= mix(vec3(.48,.62,.86),vec3(1.42,1.3,1.13),light);
        reflectedLight.indirectDiffuse += diffuseColor.rgb *
          (vec3(.76,.52,.27)*light*light + vec3(1.,.88,.55)*halo*max(0.,furN.y+.54));
      `);
    };
  }
}
