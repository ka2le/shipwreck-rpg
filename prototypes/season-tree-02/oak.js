import * as T from 'three';
import { smooth } from '../valley-01/util.js';
import { AIR } from '../valley-01/materials.js';
import { drift } from './drift.js';
import { pendants } from './pendants.js';
import { crown } from './crown.js';

function bark(mesh,shared,season) {
  const mat=mesh.material;
  mat.map.anisotropy=4;
  mat.onBeforeCompile=shader=>{
    const vary='varying vec3 vOak,vBarkNormal;\n';
    Object.assign(shader.uniforms,shared,{season});
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vOak=(modelMatrix*vec4(position,1.)).xyz;
      vBarkNormal=normalize(mat3(modelMatrix)*normal);
    `);
    shader.fragmentShader=vary+AIR+'uniform vec4 season; uniform sampler2D uNoise;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 n=normalize(vBarkNormal);
        vec2 st=vOak.xz+vOak.y*vec2(.36,.6);
        float dust=texture2D(uNoise,st*.28).g;
        float flecks=texture2D(uNoise,st*1.7).b;
        float snow=season.w*smoothstep(.04,.48,n.y+(dust-.5)*.62+(flecks-.5)*.21);
        vec3 coat=vec3(.62,.74,.92)*(.8+.41*flecks);
        diffuseColor.rgb=mix(diffuseColor.rgb,coat,snow);
      `)
      .replace('#include <tonemapping_fragment>',`
        gl_FragColor.rgb=groveAir(gl_FragColor.rgb,vOak);
        #include <tonemapping_fragment>
      `);
  };
}

function light(scene,world,shared) {
  const sun=scene.getObjectByProperty('isDirectionalLight',true);
  const fill=scene.getObjectByProperty('isHemisphereLight',true);
  const warm=shared.uFogWarm.value;
  const sky=scene.getObjectByName('sky').material;
  const tint=sky.uniforms.uAirTone={value:new T.Vector3(1,1,1)};
  sky.fragmentShader='uniform vec3 uAirTone;\n'+sky.fragmentShader.replace(
    '#include <tonemapping_fragment>', 'gl_FragColor.rgb*=uAirTone;\n#include <tonemapping_fragment>');
  return ({x:spring,y:summer,z:fall,w:winter},range)=>{
    const air=1-smooth(18,50,range);
    const bloom=spring*air, heat=summer*air, gold=fall*air, ice=winter*air;
    tint.value.set(1+.26*gold-.56*ice,1-.23*gold-.36*ice,1-.52*gold-.06*ice);
    world.look({sun:7+heat*.26-gold*.44-2.85*ice,sky:2.9+.38*bloom-.44*gold-.25*ice,
      mist:.0115+.0025*bloom+.005*gold+.015*ice});
    sun.color.setRGB(1-.39*ice,.85-.31*gold-.05*ice,.64-.38*gold+.36*ice+.11*bloom);
    fill.color.setRGB(.6+.25*bloom+.24*gold-.24*ice,.75-.21*gold-.14*ice,.9-.39*gold+.16*ice);
    fill.groundColor.setRGB(.23+.14*gold-.04*ice,.245-.045*gold,.13+.24*ice);
    warm.setRGB(1.05-.48*ice,.84-.28*gold-.12*ice,.54+.38*ice-.33*gold);
  };
}

// Opposite points favour opposite seasons. Squared direction cosines sum
// to one and ease through the compass points with no angular seam.
export function bearing(x,z,out=new T.Vector4()) {
  const eastWest=x*x/(x*x+z*z || 1), northSouth=1-eastWest;
  return out.set(z>=0?northSouth:0,x>0?eastWest:0,z<0?northSouth:0,x<0?eastWest:0);
}

export function floweringOak({scene,oak,shared,root,world}) {
  const tree=oak.scene;
  tree.position.set(root.x,world.height(root.x,root.z)-.09,root.z);
  tree.scale.set(1.32,.90,1.32);
  const season={value:new T.Vector4()};
  crown(oak.leaves,shared,season);
  drift(tree,oak.leaves,season,shared.uTime);
  const grow=pendants(tree,oak.wood,season);
  bark(oak.wood,shared,season);
  oak.leaves.castShadow=oak.leaves.receiveShadow=oak.wood.castShadow=oak.wood.receiveShadow=true;
  scene.add(tree);
  const shine=light(scene,world,shared);
  let lastShadow=-1;
  return (x,z)=>{
    const distance=Math.hypot(x,z);
    bearing(x,z,season.value);
    grow(season.value);
    shine(season.value,distance);
    const shadow=Math.round(season.value.w*6);
    if(shadow!==lastShadow && distance<42) {
      world.rebakeShadows();
      lastShadow=shadow;
    }
  };
}
