// The lake trail's early depth pass and single-lookup leaves. Weather,
// pressure from a foot and falling debris act on the shoot before sampling
// the moving shadow. All light and haze is evaluated at the four corners.
import * as THREE from 'three';
import { AIR } from '../../../valley-01/materials.js';
import { DODGE_HEAD, GALE, bent, letGo } from '../leaf.js';
import { GRADE } from '../valley/cards.js';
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
      ${AIR} ${GALE} ${DODGE_HEAD} ${BEND} ${TURN} ${SNOW}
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
          float fade=smoothstep(.86*uReach,uReach,distanceToTree);
          p.xz+=(dodgeAway(root.xz)+blown)*bendAt(p.y-root.y);
          p.y-=instanceColor.r*aWind.x*.31;
        #endif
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
        #ifndef ATTACHED
          if(instanceColor.g>.003){
            float turn=fract(aWind.y*.45+instanceColor.b*1.7);
            tint=turned(tint,turn,instanceColor.g)*mix(vec3(1.),vec3(1.,.79,.65),instanceColor.g);
          }
          if(instanceColor.r>.003){
            float frost=snowLies(instanceColor.r,aWind.y,n.y,.09,sky);
            tint=mix(tint,vec3(3.35,2.7,4.7),frost);
          }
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
export function timber({material:m},shared,reach) {
  m.side=THREE.FrontSide;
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
        vWP.xz+=bendAway(root.xz,vWP.y-root.y);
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
