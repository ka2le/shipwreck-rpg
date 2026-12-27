import * as T from 'three';
import {Noise, smooth} from '../valley-01/util.js';
import {makeTextures} from '../valley-01/textures.js';
import {createMaterials, createShared} from '../valley-01/materials.js';
import {createEdges} from '../valley-sword-01/edges.js';
import {calendar, path, radius} from './circle.js';
import {saplings, woodland, meadow} from './forest.js';
import {hamlet} from './hamlet.js';
import {atmosphere} from './weather.js';

const detail={
  high:{tile:512,plants:1536,shadow:2048,grass:5200,pines:150},
  low:{tile:256,plants:1024,shadow:1280,grass:2400,pines:72},
  phone:{tile:256,plants:768,shadow:768,grass:1650,pines:49}
};

async function paint(Q,seed,noise) {
  const tiles=makeTextures(Q,seed,noise,Q.aniso,{worn:true});
  for(let tile=tiles.next();;tile=tiles.next()) {
    if(tile.done) return tile.value;
    await new Promise(resolve=>setTimeout(resolve,0));
  }
}

function ground(scene,tex,noise,weather) {
  function height(x,z) {
    const d=Math.hypot(x,z);
    return smooth(8,17,d)*noise.fbm(x*.34,z*.34)*.93+
      smooth(14,39,d)*(4+7*noise.fbm(x*.12,z*.12))+smooth(31,58,d)*18;
  }
  const geo=new T.PlaneGeometry(112,112,175,175).rotateX(-Math.PI/2);
  const {position:p,uv}=geo.attributes;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i);
    p.setY(i,height(x,z));
    uv.setXY(i,x,z);
  }
  geo.computeVertexNormals();
  const mat=new T.MeshLambertMaterial({bumpMap:tex.earth,bumpScale:.042});
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{moss:{value:tex.moss},litter:{value:tex.litter},weather,radius:{value:radius}});
    shader.fragmentShader='uniform sampler2D moss,litter; uniform vec4 weather; uniform float radius;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      vec2 p=vBumpMapUv;
      vec4 dirt=texture2D(bumpMap,p);
      vec4 lawn=texture2D(moss,p*1.14);
      vec4 leaves=texture2D(litter,p*.51);
      float edge=abs(length(p)-radius)+(lawn.a-.53)*.63+(leaves.a-.5)*.49;
      float green=smoothstep(.72,1.34,edge);
      vec3 soil=mix(vec3(.073,.037,.021),vec3(.44,.29,.15),dirt.r);
      vec3 turf=mix(vec3(.03,.07,.012),vec3(.18,.26,.055),lawn.r);
      vec3 c=mix(soil,turf,green);
      c=mix(c,leaves.rgb*(1.+weather.z*vec3(1.46,.57,.17)),clamp(leaves.a*(.22+1.35*weather.z+green*.56),0.,1.));
      vec3 snow=mix(vec3(.36,.51,.73),vec3(.92,.97,.99),lawn.r);
      c=mix(c,snow,smoothstep(.16,1.,weather.w+.26*(green-.6)+.24*(dirt.r-.3)));
      diffuseColor.rgb=c*mix(.49,1.,smoothstep(3.2,5.6,length(p)));
    `);
  };
  const land=new T.Mesh(geo,mat);
  land.receiveShadow=true;
  scene.add(land);
  return height;
}

export async function createGrove({scene,renderer,quality,seed}) {
  const Q={name:quality,aniso:4,bark:256,litter:512,leafTex:128,spray:128,farCell:64,...detail[quality]};
  const noise=Noise(seed);
  const [tex,trees]=await Promise.all([paint(Q,seed,noise),saplings()]);
  const shared=createShared(tex);
  shared.uSunDir.value.set(.82,.93,.49).normalize();
  const mats=createMaterials(tex,shared,Q,false);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  scene.fog=new T.FogExp2(0xe4ddbd,.04);
  const sun=new T.DirectionalLight(0xffe6bc,4.1);
  sun.position.copy(shared.uSunDir.value).multiplyScalar(68);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(Q.shadow);
  sun.shadow.normalBias=.026;
  sun.shadow.bias=-.00034;
  Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:1,far:105});
  sun.shadow.camera.updateProjectionMatrix();
  const fill=new T.HemisphereLight(0xd2ecff,0xd3c8a9,2.38);
  scene.add(sun,sun.target,fill);

  const weather={value:new T.Vector4()};
  const height=ground(scene,tex,noise,weather);
  const houses=hamlet(scene,tex,weather);
  const grow=woodland(scene,trees,mats,weather,shared.uTime,Q,height);
  const undergrowth=meadow(scene,mats,tex,Q,height,weather);
  atmosphere(scene,weather,shared.uTime,tex.noise);
  const label=document.getElementById('season');
  const edges=renderer.getContextAttributes().antialias ? null : createEdges(renderer);
  let lastDistance,shadowTurn=-1;
  return {
    ...path,
    positionCamera(camera,p) {
      path.positionCamera(camera,p);
      if(lastDistance===p.z) return;
      lastDistance=p.z;
      const {turns,years,name,spring,summer,autumn,winter}=calendar(-p.z);
      const text=years?`${name} · ${years} years on`:name;
      if(label.textContent!==text) label.textContent=text;
      weather.value.set(spring,summer,autumn,winter);
      scene.fog.density=.039-.006*summer+.02*winter;
      scene.fog.color.setRGB(.63+.33*autumn,.73-.25*autumn,.72-.48*autumn+.22*winter);
      sun.color.setRGB(1-.36*winter,.81-.31*autumn,.5-.34*autumn+.5*winter);
      fill.color.setRGB(.69+.26*spring+.24*autumn-.27*winter,.84-.2*autumn-.17*winter,1-.54*autumn);
      fill.groundColor.setRGB(.63-.27*winter,.48,.31+.53*winter);
      undergrowth();
      const age=Math.min(turns,3.55);
      grow(age);
      houses(age);
      if(Math.abs(shadowTurn-age)>.038 || age===0) {
        renderer.shadowMap.needsUpdate=true;
        shadowTurn=age;
      }
    },
    afterRender:edges?.draw,
    update(time) { shared.uTime.value=time; }
  };
}
