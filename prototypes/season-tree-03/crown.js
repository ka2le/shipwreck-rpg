import * as T from 'three';
import { Rand, TAU, smooth } from '../valley-01/util.js';
import { AIR } from '../valley-01/materials.js';
import { blossomMap } from './blossom.js';

const up=new T.Vector3(0,1,0);

// Reconstruct the curves from the oak's overlapping pairs of crossed sprays.
// A pair can have only one plane. The next interval begins at its new flex
// weight, and each shoot restarts at zero with a fresh phase.
function branches({position,uv1}) {
  const centre=i=>new T.Vector3().fromBufferAttribute(position,i)
    .lerp(new T.Vector3().fromBufferAttribute(position,i+1),.5);
  const shoots=[];
  for(let i=0;i<position.count;i+=4) {
    const start=centre(i), flex=uv1.getX(i);
    if(i && uv1.getX(i-4)===flex && start.distanceToSquared(centre(i-4))<1e-7) continue;
    if(flex===0) shoots.push([]);
    else shoots.at(-1).pop(); // clip the previous interval at this join
    shoots.at(-1).push(start,centre(i+2));
  }
  return shoots;
}

export function instances(parent,name,shape,material,transforms,shadows=false) {
  const m=new T.InstancedMesh(shape,material,transforms.length);
  m.name=name;
  m.receiveShadow=true;
  m.castShadow=shadows;
  transforms.forEach((v,i)=>m.setMatrixAt(i,v));
  parent.add(m);
  return m;
}

// The central crease folds towards the viewer on one side of the leaf and
// away on the other. The top of the original atlas tile holds its petiole.
export function blade() {
  const leaf=new T.PlaneGeometry(1,1,2,1).translate(0,.5,0);
  const {position:p}=leaf.attributes;
  for(let i=0;i<p.count;i++) p.setZ(i,.17*Math.abs(p.getX(i))-.08*p.getY(i));
  leaf.computeVertexNormals();
  return leaf;
}

const growth=/* glsl */`
  uniform vec4 season;
  attribute vec3 aBud;
  varying vec2 vUV;
  varying vec3 vLife;
  vec3 openBud(vec3 p){
    float early=aBud.x, seed=aBud.y;
    float flowers=smoothstep(.22,.94,season.x+.59*(early-.5)+.28*(seed-.5));
    float shed=smoothstep(.06,.68,season.w+.49*(.5-early)+.16*(seed-.5));
    vLife=vec3(flowers,early,seed);
    vUV=uv;
    return p*(1.-shed)*mix(1.,1.24,flowers);
  }
`;
const pigment=/* glsl */`
  uniform vec4 season;
  uniform sampler2D blooms;
  varying vec2 vUV;
  varying vec3 vLife;
  vec4 dress(sampler2D atlas){
    float flower=vLife.x, early=vLife.y, seed=vLife.z;
    vec2 cell=vec2(step(.5,seed),step(.5,fract(seed*2.)));
    vec4 leaf=texture2D(atlas,vUV*.494+.003);
    vec4 petals=texture2D(blooms,vUV*.494+.003+cell*.5);
    float late=smoothstep(.04,.9,season.z+.26*(early-.58));
    float gold=smoothstep(.21,.98,early+.34*(seed-.5));
    vec3 orange=mix(vec3(2.18,.126,.018),vec3(3.13,1.29,.033),gold);
    vec3 green=leaf.rgb*mix(vec3(.48,.84,.72),vec3(1.7,1.66,.47),early);
    vec3 leaves=mix(green,orange*(leaf.g+.02),late)*(.79+.38*seed);
    vec3 pink=petals.rgb*mix(vec3(.81,.26,.45),vec3(1.18,1.09,1.02),gold);
    float coverage=petals.a*flower;
    return vec4(mix(leaves,pink,smoothstep(.06,.39,coverage)),max(leaf.a*(1.-flower),coverage));
  }
`;

function foliage(atlas,season,shared) {
  const uniforms={season,blooms:{value:blossomMap()}};
  const surface=new T.ShaderMaterial({
    side:T.DoubleSide, lights:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...shared,...uniforms,atlas:{value:atlas}},
    vertexShader:/* glsl */`
      ${AIR}
      ${growth}
      uniform float uTime;
      uniform vec3 uSunC;
      varying vec3 vLit,vP;
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
        uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
      #endif
      void main(){
        vec3 local=(instanceMatrix*vec4(openBud(position),1.)).xyz;
        vec3 p=(modelMatrix*vec4(local,1.)).xyz;
        float phase=aBud.x*6.28;
        float wind=sin(phase+p.x*.45+p.z*.33-uTime*1.21);
        float flutter=sin(aBud.y*11.+p.y*2.+3.1*uTime);
        p+=uv.y*vec3(.039*wind+.016*flutter,.026*flutter,.027*wind-.014*flutter);
        vec3 n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
        float sun=.52;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec4 sc=directionalShadowMatrix[0]*vec4(p,1.);
          if(all(lessThan(abs(sc.xy-.5),vec2(.5)))) sun=texture(directionalShadowMap[0],vec3(sc.xy,sc.z-.001));
        #endif
        float through=max(dot(normalize(p-cameraPosition),uSunDir),0.);
        float face=abs(dot(n,uSunDir));
        float sky=clamp(.17+.034*local.y+.067*length(local.xz)+.14*aBud.z,.26,1.);
        vec3 blue=mix(vec3(.32,.33,.51),vec3(1.21,1.27,1.39),sky);
        vLit=(.67+.34*uv.y)*(blue*sky+sun*uSunC*(.14+.24*face+.41*through*through*through));
        vP=p;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:/* glsl */`
      ${AIR}
      ${pigment}
      uniform sampler2D atlas;
      varying vec3 vLit,vP;
      void main(){
        vec4 c=dress(atlas);
        if(c.a < .34) discard;
        gl_FragColor=vec4(groveAir(c.rgb*vLit,vP),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  // Three copies the cast surface's alpha settings on each shadow pass.
  surface.map=atlas;
  surface.alphaTest=.34;
  const depth=new T.MeshDepthMaterial({side:T.DoubleSide,map:atlas,alphaTest:.34,depthPacking:T.RGBADepthPacking});
  depth.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=growth+shader.vertexShader.replace('#include <begin_vertex>','vec3 transformed=openBud(position);');
    shader.fragmentShader=pigment+shader.fragmentShader.replace('#include <map_fragment>','diffuseColor=dress(map);');
  };
  return {surface,depth};
}

export function crown(tree,leaves,season,shared,quality) {
  const rand=Rand(812);
  const stems=[],spurs=[],blades=[],buds=[],snow=[];
  const low=quality==='phone';
  const thin=new T.CylinderGeometry(.41,1,1,quality==='high'?5:3,1,true).translate(0,.5,0);
  function stem(a,b,r) {
    const d=b.clone().sub(a);
    const scale=new T.Vector3(r,d.length()+.005,r);
    const q=new T.Quaternion().setFromUnitVectors(up,d.normalize());
    stems.push(new T.Matrix4().compose(a.clone().addScaledVector(d,-.005),q,scale));
  }
  function leaf(at,dir,early,flex) {
    const size=rand.range(.147,.246)*(low?1.21:1.04);
    const x=new T.Vector3().crossVectors(dir,up).normalize().applyAxisAngle(dir,rand.range(-1.3,1.3));
    const z=new T.Vector3().crossVectors(x,dir);
    const m=new T.Matrix4().makeBasis(x,dir,z).setPosition(at);
    blades.push(m.scale(new T.Vector3(size*rand.range(.55,.78),size,size)));
    buds.push(early,rand(),flex);
  }

  for(const path of branches(leaves.geometry.attributes)) {
    const early=rand();
    const tip=path.at(-1), reach=Math.hypot(tip.x,tip.z);
    const lowBough=smooth(2,5,reach)*smooth(8,3,tip.y);
    // Outer boughs bow under their own weight, a few trailing below their neighbours.
    const pull=rand()**3*lowBough;
    if(pull>.25) {
      tip.y-=.19*pull;
      const extension=tip.clone().sub(path.at(-2)).multiplyScalar(.42);
      extension.y-=.58*pull;
      path.push(tip.clone().add(extension));
    }
    let angle=rand()*TAU;
    for(let i=1;i<path.length;i++){
      const a=path[i-1], b=path[i], axis=b.clone().sub(a).normalize(), flex=i/(path.length-1);
      const side=new T.Vector3().crossVectors(axis,up).normalize();
      stem(a,b,.024-.011*flex);
      const n=low?2:quality==='high'?4:3;
      if(Math.abs(axis.y)<.79 && rand()<.62) {
        const centre=a.clone().lerp(b,.54);
        centre.y+=.014;
        const m=new T.Matrix4().makeBasis(axis,new T.Vector3().crossVectors(side,axis),side).setPosition(centre);
        snow.push(m.scale(new T.Vector3(a.distanceTo(b)*rand.range(.37,.52),rand.range(.017,.039),rand.range(.024,.061))));
      }
      for(let j=0;j<n;j++){
        angle+=rand.range(2,2.77);
        const point=a.clone().lerp(b,(j+rand.range(.53,1))/n);
        const out=side.clone().applyAxisAngle(axis,angle);
        const dir=out.clone().addScaledVector(axis,rand.range(.48,1.25)).normalize();
        const end=point.clone().addScaledVector(dir,rand.range(.123,.27));
        stem(point,end,.009);
        leaf(end,dir,early,flex);
        for(const lateral of [-1,1]){
          const blade=dir.clone().addScaledVector(side,lateral*1.12);
          blade.y+=rand.range(-.59,.48)-.17;
          leaf(end.clone().lerp(point,rand.range(.08,.38)),blade.normalize(),early,flex);
        }
      }
      if(b.y<9 && b.y>2.5 && reach>1.75 && rand()<.16) spurs.push(b);
    }
  }

  const material=new T.MeshLambertMaterial();
  material.onBeforeCompile=shader=>{
    shader.uniforms.season=season;
    shader.fragmentShader='uniform vec4 season;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float top=(vec4(normalize(vNormal),0.)*viewMatrix).y;
      vec3 frost=mix(vec3(.104,.086,.091),vec3(.54,.65,.82),smoothstep(-.57,.31,top));
      diffuseColor.rgb=mix(vec3(.12,.052,.025),frost,season.w);
      totalEmissiveRadiance+=season.w*vec3(.095,.12,.17);
    `);
    shader.vertexShader='uniform vec4 season;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n transformed.xz*=1.+season.w*.57;');
  };
  instances(tree,'oak-twigs',thin,material,stems);
  const crust=new T.SphereGeometry(1,6,6).rotateZ(Math.PI/2);
  const c=crust.attributes.position, underside=[];
  for(let i=0;i<c.count;i++){
    const x=c.getX(i), y=c.getY(i), z=c.getZ(i);
    c.setXYZ(i,x,y*(.86+.25*Math.sin(13*x+z*2)),z*(.83+.18*Math.cos(8*x)));
    underside.push(.63+.36*y,.76+.24*y,.89+.1*y);
  }
  crust.setAttribute('color',new T.Float32BufferAttribute(underside,3));
  crust.computeVertexNormals();
  const cap=instances(tree,'oak-snow',crust,
    new T.MeshLambertMaterial({vertexColors:true,emissive:0x526279}),snow);
  cap.material.onBeforeCompile=shader=>{
    shader.uniforms.season=season;
    shader.vertexShader='uniform vec4 season;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n transformed*=smoothstep(.43,.88,season.w);');
  };
  const {surface,depth}=foliage(leaves.material.map,season,shared);
  const shape=blade();
  shape.setAttribute('aBud',new T.InstancedBufferAttribute(new Float32Array(buds),3));
  const foliageMesh=instances(tree,'oak-blades',shape,surface,blades,true);
  foliageMesh.customDepthMaterial=depth;
  tree.remove(leaves);
  return {spurs,dress({w:winter}){
    foliageMesh.visible=winter<.991;
    cap.visible=winter>.43;
  }};
}
