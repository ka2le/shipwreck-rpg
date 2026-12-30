// Only Full world uses the angled distant canopy. Studies keep the original
// side views, as do phones and walks where the extra sheet was unavailable.
import * as THREE from 'three';
import { nursery as plants } from './assets.js';
import { GALE } from '../leaf.js';
import { AIR_AT, VALLEY_AIR } from '../valley/ground.js';
import { CARD_VIEW, LEAFLIGHT } from '../valley/cards.js';
import { TURN, SNOW } from '../valley/habitat.js';
import { directions, elevation } from './horizon-layout.js';
import { treeStrip } from './strips.js';
import { species } from './species.js';
import { trial } from '../../performance-trials.js';
import { compressedHorizon } from './compressed.js';

export { opening, plant } from './index.js';

async function horizon(renderer) {
  if(trial(15) && renderer?.extensions.has('WEBGL_compressed_texture_s3tc') && globalThis.DecompressionStream) {
    try {
      const response=await fetch(new URL('./models/horizon.bc3',import.meta.url));
      if(!response.ok)throw Error('HTTP '+response.status);
      const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
      return compressedHorizon(await new Response(stream).arrayBuffer());
    } catch(error) {
      console.warn('Using the WebP forest instead of the compressed sheet.',error);
    }
  }
  return new THREE.TextureLoader().loadAsync(new URL('./models/horizon.webp',import.meta.url).href);
}

export async function nursery(Q,renderer){
  if(Q.name==='phone')return plants(Q);
  const mode=new URLSearchParams(globalThis.location?.search).get('crowns');
  const extra=Q.fullWorld && Q.extraHigh;
  const [art,sheet,sprays]=await Promise.all([
    plants(Q),
    horizon(renderer).catch(error=>console.warn('Using side views for the distant forest.',error)),
    extra && mode==='sprays' && new THREE.TextureLoader().loadAsync(new URL('./models/willow-sprays.webp',import.meta.url).href)
      .catch(error=>console.warn('Using the original willow portraits.',error)),
  ]);
  if(sheet){
    sheet.flipY=false;
    art.plates.horizon={sheet,vertexShader,fragmentShader};
  }
  if(trial(2))art.plates.strip=treeStrip();
  if(sprays) {
    sprays.flipY=false;
    sprays.colorSpace=THREE.SRGBColorSpace;
    art.plates.willow={kind:species.indexOf('willow'),sprays};
  }
  art.plates.boughLight=mode==='shade';
  art.plates.fine=extra && !['classic','shade','sprays'].includes(mode);
  art.plates.parallax=trial(3);
  return art;
}

const varyings=/* glsl */`
  varying vec4 vFirst, vAir, vTint;
  varying vec2 vLast;
  varying vec3 vBlend, vSun, vCrown;
`;
const vertexShader=/* glsl */`
  ${varyings}
  ${VALLEY_AIR} ${AIR_AT}
  uniform float uTime;
  uniform vec2 uAxis;
  ${GALE}
  const float steps=${directions}., rise=${elevation};
  vec2 portrait(vec2 angle){
    vec2 cell=vec2(instanceMatrix[2].z,mod(angle.x,steps)+angle.y*steps);
    return (cell+vec2(.5+position.x*.99,.005+.99*position.y))/vec2(float(KINDS),steps*3.);
  }
  void main(){
    vec3 o=instanceMatrix[3].xyz;
    float turn=instanceMatrix[0].y, sy=instanceMatrix[1].y, span=instanceMatrix[0].x;
    ${CARD_VIEW}
    // Split each rectangle on the sphere into two triangles. Their shared
    // edge uses just the same two views whichever triangle we arrived from.
    float pitch=min(asin(clamp(f.y,0.,1.)),2.*rise);
    vec2 angle=vec2((atan(f.x,f.z)-turn)*(steps/6.2831853),pitch/rise);
    vec2 cell=vec2(floor(angle.x),min(1.,floor(angle.y))), t=angle-cell;
    vec2 stepTo=t.x>t.y ? vec2(1.,0.) : vec2(0.,1.);
    vBlend=vec3(1.-max(t.x,t.y),abs(t.x-t.y),min(t.x,t.y));
    vFirst=vec4(portrait(cell),portrait(cell+stepTo));
    vLast=portrait(cell+1.);

    // Project the whole tree box around its centre. A pine seen from above
    // gets shorter while a wide oak still presents its full crown.
    vec3 up=f.y>0. ? cross(f,side) : vec3(0.,1.,0.);
    vec2 pitches=vec2(cell.y,cell.y+1.)*rise;
    vec2 heights=sy*cos(pitches)+span*sin(pitches);
    float y=(position.y-.5)*mix(heights.x,heights.y,t.y);
    vec3 p=side*position.x*span+up*y+vec3(0.,sy*.5,0.);
    p.xz+=instanceMatrix[1].xz*position.y;
    p=o+T*p;
    p.xz+=galeAt(o.xz)*bendAt(position.y*sy);
    vec3 sun=uSunDir*T;
    vSun=vec3(dot(side,sun),dot(up,sun),dot(cross(side,up),sun));
    vCrown=vec3(position.x*2.,(position.y-.58)*2.25,max(dot(normalize(p-cameraPosition),uSunDir),0.));
    float dist=distance(o.xz,cameraPosition.xz);
    vTint=vec4(instanceMatrix[0].z,instanceMatrix[0].w*mix(1.,.58,smoothstep(140.,480.,dist)),
      instanceMatrix[1].w,1.-.7*instanceMatrix[2].w*(1.-position.y));
    if(tilt!=0.)vTint.w*=instanceMatrix[2].x;
    vAir=airAt(p);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`;

const fragmentShader=/* glsl */`
  ${varyings}
  uniform sampler2D uHorizon;
  uniform vec3 uSunC;
  ${TURN} ${SNOW} ${LEAFLIGHT}
  void main(){
    vec4 t=texture2D(uHorizon,vFirst.xy)*vBlend.x+
      texture2D(uHorizon,vFirst.zw)*vBlend.y+texture2D(uHorizon,vLast)*vBlend.z;
    #ifdef SOFT_EDGE
      float edge=clamp((t.a-.39)/max(fwidth(t.a),1e-4)+.5,0.,1.);
      if(edge<=0.)discard;
    #else
      float edge=1.;
      if(t.a<.39)discard;
    #endif
    // At the thinnest tips the compressed RGB may bleed into clear texels.
    // Limit the gain there, especially on snow with alpha-to-coverage.
    vec3 leaf=t.rgb/max(t.a,.57);
    // Baked shade between sprays, larger shadows from the crown shape.
    vec3 n=vec3(vCrown.xy,sqrt(max(.05,1.-dot(vCrown.xy,vCrown.xy))));
    float facing=dot(n,vSun), sky=clamp(.88+.38*n.y,.26,1.);
    float sun=(.15+.77*smoothstep(-.34,.66,facing))*vTint.w;
    float who=clamp(.2+.8*leaf.g,.1,.9);
    vec3 tint=leafTint(sky,who)*(.42+.58*vTint.w);
    #ifdef SEASONS
      tint=leafSeason(tint,who,vTint.x,vTint.z,vTint.y,n.y+.18,sky);
    #endif
    vec3 lit=leafLight(sky,sun,facing,vCrown.z,uSunC)*tint;
    gl_FragColor=vec4(vAir.rgb,edge);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb=sqrt(leaf*leaf*lit*vAir.a+gl_FragColor.rgb*gl_FragColor.rgb);
  }
`;
