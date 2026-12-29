// The lake trail's early depth pass and single-lookup leaves. Weather,
// pressure from a foot and falling debris act on the shoot before sampling
// the moving shadow. All light and haze is evaluated at the four corners.
import * as THREE from 'three';
import { AIR } from '../../../valley-01/materials.js';
import { DODGE_HEAD, GALE, GUST, bent, letGo } from '../leaf.js';
import { GRADE, LEAFLIGHT } from '../valley/cards.js';
import { TURN, SNOW } from '../valley/habitat.js';
import { BEND } from '../valley/forest.js';

export function shoots({geometry,material:{map}},shared,reach,attached=false) {
  geometry.setAttribute('aWind',geometry.attributes.uv1);
  map.colorSpace=THREE.NoColorSpace;
  const surface=new THREE.ShaderMaterial({
    vertexColors:true,lights:true,toneMapped:false,side:THREE.DoubleSide,
    defines:attached?{ATTACHED:1}:{},
    uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),...shared,
      uReach:{value:reach},uMap:{value:map}},
    vertexShader:`
      attribute vec2 aWind;
      uniform float uTime,uReach;
      uniform vec3 uSunC;
      uniform sampler2D uField,uSoil;
      uniform vec4 uFieldR;
      varying vec2 vUv;
      varying vec4 vColorClip;
      ${AIR} ${shared.uTreetop ? GUST + 'uniform float uTreetop;' : GALE} ${DODGE_HEAD} ${BEND} ${TURN} ${SNOW} ${LEAFLIGHT}
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
        uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
      #endif
      void main(){
        vec3 root=instanceMatrix[3].xyz;
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        float phase=aWind.y*6.2832;
        float breeze = sin(uTime*.83 + phase - dot(p.xz,vec2(.3,.2)));
        float flutter = sin(uTime*3.1 + phase*1.9 + p.y*2.);
        #ifdef ATTACHED
          vec2 blown=galeAt(p.xz);
        #else
          vec2 blown=galeAt(root.xz);
        #endif
        float gust=1.+1.5*length(blown);
        ${shared.uTreetop ? 'p.xz+=aWind.x*uTreetop*passingFront(groveGust(p.xz));' : ''}
        p += aWind.x*gust*vec3(.047*breeze+.016*flutter,.019*flutter,.03*breeze-.014*flutter);
        p.xz += aWind.x*.17*blown;
        vec2 off=p.xz-cameraPosition.xz;
        if(dot(off,off)<12. && abs(p.y-cameraPosition.y+.35)<1.8){
          vec2 away=texture2D(uField,(p.xz-uFieldR.xy)*uFieldR.zw).xy*min(aWind.x*1.5,.8);
          p.xz+=away; p.y-=length(away)*.4;
        }
        #ifdef ATTACHED
          float sky=.52+.44*aWind.x;
          float fade=0.;
          if(uDodgeN>0)p.xz+=dodgeAway(root.xz)*bendAt(3.8)*aWind.x;
          // The limb it hangs from leans with the air by its height above the soil.
          vec4 gw=vec4(p,1.);
          ${bent('blown')}
          p=gw.xyz;
        #else
          float sky=clamp(.17+.039*position.y+.09*length(position.xz)+.17*aWind.x,.22,1.);
          float distanceToTree=distance(root.xz,cameraPosition.xz)/${GRADE};
          float fade=smoothstep(.76*uReach,uReach,distanceToTree);
          p.xz+=(dodgeAway(root.xz)+blown)*bendAt(position.y*length(instanceMatrix[1].xyz));
          p.y-=instanceColor.r*aWind.x*.31;
        #endif
        float sun=.7;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec4 sc=directionalShadowMatrix[0]*vec4(p,1.);
          if(all(lessThan(abs(sc.xy-.5),vec2(.5)))) sun=texture(directionalShadowMap[0],vec3(sc.xy,sc.z-.001));
        #endif
        float facing=dot(n,uSunDir);
        float through=max(dot(normalize(p-cameraPosition),uSunDir),0.);
        vec3 light=leafLight(sky,sun,facing,through,uSunC);
        #ifdef ATTACHED
          vec3 tint=leafTint(sky,aWind.y);
        #else
          vec3 tint=leafSeason(leafTint(sky,aWind.y),aWind.y,instanceColor.b,instanceColor.g,instanceColor.r,n.y,sky);
        #endif
        vec3 gain=sqrt(max(vec3(.01),groveAir(color*light*tint*.18,p)/.18));
        float eyeFade=1.-smoothstep(.16,.50,distance(p,cameraPosition));
        vColorClip=vec4(gain,mix(.37,.23,smoothstep(1.,13.,distance(p,cameraPosition)))+(fade+eyeFade)*.8);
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
        if(leaf.a<vColorClip.w)discard;
        gl_FragColor=vec4(leaf.rgb*vColorClip.rgb,1.);
      }
    `
  });
  surface.map=map; surface.alphaTest=.36;
  return surface;
}

// Only the flared foot follows local slope. The anchor at breast height
// still meets the solid trunk. Boughs share the same displacement as leaves.
export function timber(wood,shared,reach) {
  // Matt bark needs no gloss worked out for every pixel of a trunk that fills half the picture.
  const {map,normalMap,normalScale,vertexColors,name}=wood.material, m=new THREE.MeshLambertMaterial({map,normalMap,normalScale,vertexColors,name});
  wood.material.dispose(); wood.material=m;
  m.map.anisotropy=1;
  m.customProgramCacheKey=()=>'valley-treegen-bark';
  m.onBeforeCompile=shader=>{
    const vary='varying vec3 vWP; varying vec2 vKeepSnow;\n';
    Object.assign(shader.uniforms,shared,{uRange:{value:reach}});
    shader.vertexShader=vary+'uniform float uTime;\n'+GALE+DODGE_HEAD+BEND+'attribute vec3 aFoot; uniform float uRange;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`
        vec3 root=instanceMatrix[3].xyz;
        float range=distance(root.xz,cameraPosition.xz)/${GRADE};
        vKeepSnow=vec2(1.-smoothstep(.91*uRange,uRange,range),aFoot.z*smoothstep(-.05,.62,normal.y));
        vWP=(instanceMatrix*vec4(transformed,1.)).xyz;
        vWP.y+=dot(vWP.xz-root.xz,aFoot.xy)*(1.-smoothstep(.17,1.3,position.y));
        vWP.xz+=bendAway(root.xz,position.y*length(instanceMatrix[1].xyz));
        vec4 mvPosition=viewMatrix*vec4(vWP,1.);
        gl_Position=projectionMatrix*mvPosition;`);
    shader.fragmentShader=vary+AIR+shader.fragmentShader
      .replace('#include <clipping_planes_fragment>',letGo('vKeepSnow.x'))
      .replace('#include <alphatest_fragment>','diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.86,.94),smoothstep(.25,.78,vKeepSnow.y));')
      .replace('#include <tonemapping_fragment>',`
        gl_FragColor.rgb=groveAir(gl_FragColor.rgb,vWP);
        #include <tonemapping_fragment>`);
  };
  return m;
}
