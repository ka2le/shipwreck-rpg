import * as T from 'three';
import { bearing } from '../season-tree-02/oak.js';
import { drift } from '../season-tree-02/drift.js';
import { smooth, Geo, Rand, sweep, TAU } from '../valley-01/util.js';
import { AIR } from '../valley-01/materials.js';
import { crown } from './crown.js';
import { orchardFruit } from './fruit.js';
import { windfalls } from './windfalls.js';

function bole(tree,wood,world,shared,season) {
  const rand=Rand(213);
  const roots=new Geo({color:3});
  const base=tree.position;
  // Sweep tapering buttresses under the trunk, then follow the bank down
  // until each tip passes under the turf.
  for(let i=0;i<9;i++){
    const angle=(i+rand()*.65)*TAU/9, length=rand.range(1.23,2.18);
    const thick=rand.range(.18,.31);
    const points=[];
    for(let j=0;j<=11;j++){
      const t=j/11, a=angle+.13*Math.sin(6*t+angle*2), d=(length+.23)*t;
      const x=Math.sin(a)*d,z=Math.cos(a)*d;
      const floor=(world.height(base.x+x*tree.scale.x,base.z+z*tree.scale.z)-base.y)/tree.scale.y;
      points.push(new T.Vector3(x,floor+.96*(1-t)**3-.06*t,z));
    }
    sweep(roots,points,(t,a)=>thick*(1-.9*t)*(1+.12*Math.sin(a*4+t*3)),10,
      (t,u,length)=>[u*.68,length*.57],()=>[[.72,.69,.65]]);
  }
  const geo=roots.build();
  geo.computeTangents();
  const mesh=new T.Mesh(geo,wood.material);
  mesh.name='oak-buttresses';
  mesh.castShadow=mesh.receiveShadow=wood.castShadow=wood.receiveShadow=true;
  tree.add(mesh);

  const mat=wood.material;
  mat.map.anisotropy=mat.normalMap.anisotropy=4;
  mat.normalScale.multiplyScalar(1.18);
  mat.onBeforeCompile=shader=>{
    const vary='varying vec3 vOak,vBarkNormal; varying float vHeight;\n';
    Object.assign(shader.uniforms,shared,{season});
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vHeight=position.y;
      vOak=(modelMatrix*vec4(position,1.)).xyz;
      vBarkNormal=normalize(mat3(modelMatrix)*normal);
    `);
    shader.fragmentShader=vary+AIR+'uniform vec4 season; uniform sampler2D uNoise;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 n=normalize(vBarkNormal);
        vec2 st=vOak.xz+vOak.y*vec2(.36,.6);
        float patchiness=texture2D(uNoise,st*.28).g;
        float flecks=texture2D(uNoise,st*1.7).b;
        float ridges=texture2D(map,vMapUv*3.71).r;
        diffuseColor.rgb*=.72+2.25*ridges;
        float growth=patchiness+.35*flecks+.41*n.y-.19*vHeight;
        float moss=smoothstep(.63,.91,growth);
        vec3 velvet=mix(vec3(.016,.043,.008),vec3(.21,.32,.052),flecks);
        diffuseColor.rgb=mix(diffuseColor.rgb,velvet*(.59+2.7*ridges),moss*.68);
        float rime=season.w*smoothstep(-.05,.42,n.y+(patchiness-.5)*.81+(flecks-.5)*.37);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.8,.93)*(.67+.68*flecks),rime);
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
  const sky=scene.getObjectByName('sky').material;
  const tint=sky.uniforms.uAirTone={value:new T.Vector3(1,1,1)};
  sky.fragmentShader='uniform vec3 uAirTone;\n'+sky.fragmentShader.replace(
    '#include <tonemapping_fragment>', 'gl_FragColor.rgb*=uAirTone;\n#include <tonemapping_fragment>');
  return ({x:spring,y:summer,z:fall,w:winter},range)=>{
    const air=1-smooth(18,50,range);
    const bloom=spring*air, heat=summer*air, gold=fall*air, ice=winter*air;
    tint.value.set(1+.39*gold-.56*ice,1-.23*gold-.35*ice,1-.56*gold-.05*ice);
    world.look({sun:7+heat*.26-gold*.44-2.85*ice,sky:2.9+.38*bloom-.44*gold+.18*ice,
      mist:.0115+.0022*bloom+.004*gold+.015*ice});
    sun.color.setRGB(1-.39*ice,.85-.29*gold-.05*ice,.64-.38*gold+.36*ice+.11*bloom);
    fill.color.setRGB(.6+.2*bloom+.24*gold-.22*ice,.75-.21*gold-.12*ice,.9-.39*gold+.16*ice);
    fill.groundColor.setRGB(.23+.14*gold-.04*ice,.245-.045*gold,.13+.24*ice);
    shared.uFogWarm.value.setRGB(1.05-.48*ice,.84-.28*gold-.12*ice,.54+.38*ice-.33*gold);
  };
}

// Dust catches the afternoon light just below the fruit. The other three
// seasons keep Test 2's falling petals, leaves and snow.
function pollen(tree,season,clock) {
  const rand=Rand(714);
  const positions=[];
  for(let i=0;i<320;i++) {
    const a=rand()*TAU,r=rand.range(1.2,6.6);
    positions.push(Math.sin(a)*r,rand.range(1.32,6.2),Math.cos(a)*r);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const motes=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{season,clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform vec4 season;
      uniform float clock;
      varying float glint;
      void main(){
        float phase=clock*.83+position.x*9.;
        vec3 p=position+.28*vec3(sin(phase),cos(phase*.47),cos(phase*.82));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        glint=season.y*smoothstep(.86,2.,-mv.z)*(.53+.37*sin(phase*1.6));
        gl_PointSize=clamp(35./max(-mv.z,.1),1.,12.);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying float glint;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.79,.31,glint*(1.-smoothstep(.067,.49,r)));
      }`
  }));
  motes.name='oak-pollen';
  tree.add(motes);
  return motes;
}

export function orchard({scene,oak,shared,root,world,quality}) {
  const tree=oak.scene;
  tree.position.set(root.x,world.height(root.x,root.z)-.09,root.z);
  tree.scale.set(1.32,.88,1.32);
  scene.add(tree);
  const season={value:new T.Vector4()};
  const {spurs,dress}=crown(tree,oak.leaves,season,shared,quality);
  bole(tree,oak.wood,world,shared,season);
  drift(tree,oak.leaves,season,shared.uTime);
  const motes=pollen(tree,season,shared.uTime);
  const grow=orchardFruit(tree,spurs,season);
  const settle=windfalls(scene,world,root,oak.leaves.material.map,season,quality);
  const shine=light(scene,world,shared);
  let lastShadow=-1,lastPose,lastTime=0;
  return (pose,active)=>{
    const x=pose.x-root.x,z=pose.z-root.z;
    const distance=Math.hypot(x,z);
    bearing(x,z,season.value);
    motes.visible=season.value.y>.01 && distance<42;
    grow(season.value);
    shine(season.value,distance);
    dress(season.value);
    const time=shared.uTime.value;
    settle(active?Math.max(0,time-lastTime):0,distance,pose!==lastPose);
    lastTime=time;
    lastPose=pose;
    const shadow=Math.round(season.value.w*6);
    if(shadow!==lastShadow && distance<42) {
      world.rebakeShadows();
      lastShadow=shadow;
    }
  };
}
