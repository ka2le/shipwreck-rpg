import { Mesh, MeshBasicMaterial, MeshStandardMaterial, DynamicDrawUsage } from 'three';
import { AIR } from '../../../prototypes/valley-01/materials.js';
import { sculpt } from './sculpt.js';

// Use the grove's noise tile for salt pitting and the same mist as the forest.
function surface(shared) {
  const material=new MeshStandardMaterial({
    vertexColors:true, roughness:.74, bumpMap:shared.uNoise.value, bumpScale:.14
  });
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>', '#include <common>\n'+AIR)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        diffuseColor.rgb *= .48 + texture2D(bumpMap,vBumpMapUv).g;
      `)
      .replace('#include <tonemapping_fragment>', `
        vec3 wp = cameraPosition - vViewPosition*mat3(viewMatrix);
        gl_FragColor.rgb = groveAir(gl_FragColor.rgb,wp);
        #include <tonemapping_fragment>
      `);
  };
  return material;
}

export function createCarrion({scene,height,player,targets,shared},sites) {
  const material=surface(shared);
  const contact=new MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  });
  const piles=sites.map((site,index)=>{
    const {body,shadow,first}=sculpt(site,index,height);
    const fish=new Mesh(body,material), stain=new Mesh(shadow,contact);
    fish.name='Scavenged fish';
    fish.position.copy(site);
    fish.receiveShadow=true;
    fish.add(stain);
    scene.add(fish);
    const position=body.attributes.position.setUsage(DynamicDrawUsage);
    const rest=position.array.slice(first*3);
    return {site,fish,stain,position,first,rest,age:0,rat:null};
  });

  function feeder(site) {
    return targets.find(t=>t.hp && t.meal===site && t.state==='feed');
  }
  function update(dt) {
    for (const p of piles) {
      const {site,fish,stain,position,first,rest}=p;
      const dx=player.x-site.x,dz=player.z-site.z,d2=dx*dx+dz*dz;
      fish.visible=d2<20*20;
      stain.visible=d2<13*13;
      const rat=dt && fish.visible ? feeder(site) : null;
      if(!rat && !p.rat) continue;
      // The jaw dips at 15 rad/s. Lift a strip of meat toward the animal
      // on each upstroke, and release it as soon as the head turns away.
      p.age=rat===p.rat ? p.age+dt : dt;
      p.rat=rat;
      const pull=rat ? Math.max(0,-Math.sin(p.age*15)) : 0;
      const tx=rat ? (rat.x-site.x)*.065 : 0;
      const tz=rat ? (rat.z-site.z)*.065 : 0;
      for(let i=0;i<rest.length;i+=3) {
        const x=rest[i],z=rest[i+2];
        const w=pull*Math.max(0,1-46*(x*x+z*z));
        position.setXYZ(first+i/3,x+tx*w,rest[i+1]+.045*w,z+tz*w);
      }
      position.clearUpdateRanges();
      position.addUpdateRange(first*3,rest.length);
      position.needsUpdate=true;
    }
  }
  function state() {
    return piles.map(({site,fish})=>({...site,visible:fish.visible,feeding:feeder(site)?.id??null}));
  }
  function dispose() {
    for(const {fish,stain} of piles) {
      fish.removeFromParent();
      fish.geometry.dispose();
      stain.geometry.dispose();
    }
    material.dispose();
    contact.dispose();
  }
  update(0);
  return {update,reset:()=>update(0),state,dispose};
}
