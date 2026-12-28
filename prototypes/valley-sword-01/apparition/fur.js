// Fur for a skinned body. The skin is drawn again in thin layers, each a little further out, and every layer only
// keeps what the hairs still fill at that height. All layers are one draw, and far off fewer of them do.
import { DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, MeshStandardMaterial, SkinnedMesh, Vector3 } from 'three';

// A wave of light that turns one animal into another. The rabbit is drawn ahead of the wave and the stag behind it.
// aSeam counts from the nose, 0, to the tail, 1.
export function wave() {
  return { uWave:{ value:-1 }, uLight:{ value:0 }, uGone:{ value:0 }, uTint:{ value:new Vector3(1,.58,.2) } };
}

const HASH=/* glsl */`
  float hash13(vec3 p) { p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  vec3 hash33(vec3 p) { p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  float cloud3(vec3 p) {
    vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z);
  }`;

// Adds to a finished material what the change needs: which side of the wave is drawn, the light along it and the light
// within. old is the animal that goes. grow lets a crown rise from its burrs.
export function changing(material,shine,{ old=false,grow=null,grown=true,key='' }={}) {
  // Where the skins part, one sees into the animal, and there is light in there.
  const skin=key!=='-fur'; if(skin) material.side=DoubleSide;
  const compile=material.onBeforeCompile, name=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>name+'-change-'+old+!!grow+key;
  material.onBeforeCompile=(shader,renderer)=>{
    compile.call(material,shader,renderer);
    Object.assign(shader.uniforms,shine,grow);
    shader.vertexShader=`attribute float aSeam; varying float vSeam; varying vec3 vBind;
      ${grow ? 'uniform float uGrow; varying float vBranch;' : ''}
      `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vSeam=aSeam; vBind=position;
        ${grow ? `{ // From the two burrs outwards. What has not grown yet waits, folded up, just inside the last ring that has.
          vec3 burr=vec3(sign(position.x)*.085,1.47,1.57), way=transformed-burr;
          vBranch=${grown ? 'length(way)' : 'position.y>1.62 ? length(way) : -9.'};
          if (vBranch>0.) transformed=burr+way*mix(.42,1.,smoothstep(0.,1.,uGrow));
        }` : ''}`);
    shader.fragmentShader=`varying float vSeam; varying vec3 vBind; uniform float uWave, uLight, uGone; uniform vec3 uTint;
      ${grow ? 'uniform float uGrow; varying float vBranch;' : ''} ${HASH}
      `+shader.fragmentShader
      .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        ${skin ? 'if (!gl_FrontFacing && uWave<-.5 && uGone<=0.) discard;' : ''}
        float flake=.5, rim=0.;
        if (uWave>-.5 || uLight>0.) flake=cloud3(vBind*9.)*.6+cloud3(vBind*23.)*.4;
        if (uWave>-.5) {
          // The old skin stays a little longer than the new one needs, so that nothing opens between them.
          float front=vSeam+(flake-.5)*.2-uWave;
          if (${old ? 'front<-.1' : 'front>0.'}) discard;
          rim=exp(-abs(front+.02)*34.)+.2*exp(-abs(front)*8.);
        }
        ${grow ? `{ float reach=uGrow*1.75-vBranch+(flake-.5)*.12;
          if (reach<0.) discard;
          if (vBranch>0.) rim=max(rim,exp(-reach*9.)*(1.-smoothstep(.93,1.,uGrow))); }` : ''}
        if (uGone>0.) {
          // From the tail to the crown, in flakes no larger than snow.
          float left=(cloud3(vBind*17.)*.3+cloud3(vBind*61.)*.7)*.46+.54*(1.-vSeam)-uGone*1.06+.03;
          if (left<0.) discard;
          rim=max(rim,exp(-left*26.)*.8);
        }`)
      .replace('#include <opaque_fragment>',`
        ${grow ? '' : `{ // White hair lives by its shadows: blue under the belly and between the legs, none along the back.
          float up=dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz);
          outgoingLight*=mix(vec3(.43,.49,.62),vec3(1.),smoothstep(-.95,.6,up)); }`}
        // Light from within shows at the edges, where one looks through most of the hair. The body keeps its shape.
        float edge=1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight*=mix(vec3(1.),uTint*.62+.4,.6*min(1.,uLight*1.6));
        outgoingLight+=uTint*uLight*(.08+1.8*edge*edge)*(.5+flake)+(uTint*1.7+(uTint*.6+.35)*rim)*rim*2.2;
        ${skin ? 'if (!gl_FrontFacing) outgoingLight=uTint*(1.1+.9*flake)+uTint*.3+.2;' : ''}
        #include <opaque_fragment>`);
  };
  return material;
}

// skin wears aFur, the length of its hair in metres of the model, and aSeam. comb is the way the hair lies.
export function fur(skin,material,{ layers=12,cell=.018,comb=[0,-.62,-.78],lie=.75,scale=1,shine,old,root=.5,tip=1.1 }) {
  const { geometry }=skin, coat=new InstancedBufferGeometry(), ring=new Float32Array(layers);
  for(let i=0;i<layers;i++) ring[i]=(i+1)/layers;
  coat.index=geometry.index;
  for(const name of ['position','normal','color','skinIndex','skinWeight','aFur','aSeam']) coat.setAttribute(name,geometry.attributes[name]);
  coat.setAttribute('aRing',new InstancedBufferAttribute(ring,1));
  coat.instanceCount=layers;
  const uniforms={ uComb:{ value:new Vector3(...comb).normalize() },uDrift:{ value:new Vector3() },uCell:{ value:1/cell },uFar:{ value:new Vector3(9,26,scale) } };
  changing(material,shine,{ old,key:'-fur' });
  const compile=material.onBeforeCompile, name=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>name+[lie,root,tip].join();
  material.onBeforeCompile=(shader,renderer)=>{
    compile.call(material,shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=`attribute float aFur, aRing; uniform vec3 uComb, uDrift; varying float vRing, vLong; varying vec3 vRoot;
      `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        { vec3 lay=uComb-normal*dot(uComb,normal);
          vRing=aRing; vLong=aFur; vRoot=position;
          transformed+=(normal*(1.-.32*aRing*${lie.toFixed(2)})+lay*aRing*${lie.toFixed(2)})*aRing*aFur; }`)
      .replace('#include <skinning_vertex>',`#include <skinning_vertex>
        transformed+=uDrift*aRing*aRing*aFur;`);
    shader.fragmentShader=`uniform float uCell; uniform vec3 uFar; varying float vRing, vLong; varying vec3 vRoot;
      `+shader.fragmentShader
      .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        vec3 strand; float far_=smoothstep(uFar.x,uFar.y,vViewPosition.z);
        { // Short hair is fine hair. The two sizes mingle where they meet.
          float full=smoothstep(.012,.03,vLong+(hash13(floor(vRoot*uCell*.9))-.5)*.012);
          vec3 g=vRoot*uCell*(full>.5 ? 1. : 1.9), id=floor(g); strand=hash33(id)-.5;
          vec3 off=fract(g)-.5-strand*.5;
          float tuft=cloud3(vRoot*uCell*.17+7.), high=(.42+.58*hash13(id+11.))*(.55+.75*tuft)*(1.-min(1.,dot(off,off)*2.7));
          if (vRing>mix(high,.34+.3*tuft,far_)) discard;
          strand*=mix(.22,1.,full); }`)
      .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        normal=normalize(normal+strand*.62*(1.-far_));`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        // Locks that lie along the body, and are still there from afar.
        float lock=cloud3(vRoot*vec3(38.,21.,8.)/uFar.z+3.);
        diffuseColor.rgb*=mix(${root.toFixed(2)},${tip.toFixed(2)},pow(vRing,.7))*(1.+strand.x*.12*(1.-far_))*mix(.85,1.08,smoothstep(.25,.75,lock));`);
  };
  const mesh=new SkinnedMesh(coat,material);
  mesh.name='fur'; mesh.frustumCulled=false; mesh.receiveShadow=true;
  mesh.bind(skin.skeleton,skin.bindMatrix);
  return { mesh,uniforms,
    // share 0..1 of the layers. The rest keep their places, so the coat gets thinner and not shorter.
    thin(share) {
      const n=Math.max(0,Math.round(layers*share));
      mesh.visible=n>0;
      if(n===coat.instanceCount || !n) return;
      for(let i=0;i<n;i++) ring[i]=(i+1)/n;
      coat.attributes.aRing.needsUpdate=true; coat.instanceCount=n;
    } };
}

export const coatOf=(options={})=>new MeshStandardMaterial({ vertexColors:true,roughness:.92,...options });
