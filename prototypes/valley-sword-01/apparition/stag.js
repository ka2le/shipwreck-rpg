// The stag the rabbit turns into. It is the Rime Antler's skeleton at twice the size, in a coat of pearl with a long
// mane, and with antlers that carry light. One unit of its own space is two metres of the world.
import { Float32BufferAttribute, Group, Quaternion, Vector3 } from 'three';
import { lerp, smooth } from '../../valley-01/util.js';
import { stag as rig } from '../../../game/wildlife/rimeantler/rig.js';
import { plainBones } from '../../../game/wildlife/arrive.js';
import { winterStag } from '../../white-stag-02/stag.js';
import { winterLight } from '../../white-stag-02/coat.js';
import { changing, coatOf, fur } from './fur.js';

const { max }=Math;
export const SIZE=2;
const X=new Vector3(1,0,0);

// How long the hair is, in the metres of the rig. The neck lies straight ahead in the pose it was sculpted in.
function hair(x,y,z) {
  const legs=smooth(1.02,1.2,y), face=smooth(1.42,1.3,z), neck=smooth(.34,.62,z)*face, under=smooth(1.46,1.2,y);
  const body=.03+.012*smooth(-.5,-.9,z), mane=.045+.12*under*smooth(.4,.75,z)*smooth(1.42,1.2,z)+.05*smooth(1.5,1.62,y);
  const tail=smooth(-.93,-1.02,z)*.018, feather=.022*smooth(.62,.5,y)*smooth(.22,.36,y);
  return lerp(.006+feather,lerp(body,mane,neck)+tail,max(legs,tail>0 ? smooth(.9,1,y) : 0))*lerp(.14,1,face);
}

export async function stag({ ctx,height,surface=()=>{},shine,layers=14,grow }) {
  const root=new Group(), deer=rig(ctx,(x,z)=>height(x*SIZE,z*SIZE)/SIZE);
  root.name='white-stag';
  root.scale.setScalar(SIZE);
  await deer.ready;
  // The study supplies the winter ruff, face, amber eyes and branching opal crown.
  // The Full world rig still plants the hooves and drives both skins through the leap.
  const winter=winterStag(deer.body);
  plainBones(deer.body);
  root.add(deer.body);
  const skins={}, bones={};
  let pads;
  deer.body.traverse(o=>{ if(o.isBone) bones[o.name]=o; });
  for(const o of deer.body.children) {
    if(o.isSkinnedMesh) skins[o.material.name]=o;
    else if(o.material?.isMeshBasicMaterial) pads=o;
  }
  for(const [name,skin] of Object.entries(skins)) {
    const { material,geometry:g }=skin, { position:p }=g.attributes, n=p.count;
    const horn=name==='Mineral';
    // A stag's tail is a narrow one.
    if(['Rime','Guard','Tufts'].includes(name)) for(let i=0;i<n;i++) if(p.getY(i)>.85) p.setX(i,p.getX(i)*lerp(1,.5,smooth(-.97,-1.07,p.getZ(i))));
    g.setAttribute('aSeam',new Float32BufferAttribute(new Float32Array(n),1));
    if(name==='Rime') {
      const long=new Float32Array(n);
      for(let i=0;i<n;i++) long[i]=hair(p.getX(i),p.getY(i),p.getZ(i));
      g.setAttribute('aFur',new Float32BufferAttribute(long,1));
      material.roughness=.9;
    }
    if(horn) { material.map=null; material.roughness=.3; material.metalness=0; }
    surface(material);
    if(horn) veined(material,grow);
    changing(material,shine,{ grow:horn ? grow : null,key:name });
    skin.receiveShadow=true;
    skin.frustumCulled=false;
  }
  winterLight(deer.body);
  const coat=coatOf({ name:'Stag fur' });
  surface(coat);
  const pelt=fur(skins.Rime,coat,{ layers,cell:.0085,comb:[0,-.62,-.78],lie:.82,shine,root:.55,tip:1.08 });
  deer.body.add(pelt.mesh);

  // In the air nothing pins the hooves. The fore legs fold and then reach, the hind legs trail and then swing under.
  const turn=new Quaternion(), legs=[];
  for(const [s,k] of [[-1,'R'],[1,'L']]) for(const [name,fly,land] of [
    ['Fore',-.62+s*.17,-.7],['ForeUpper',-.42,-.12],['ForeLower',1.35+s*.2,.12],['ForeFoot',.9,.3],
    ['Rear',.78+s*.12,.12],['RearUpper',.28,-.1],['RearLower',-.35,-.25],['RearFoot',.95,.5]])
    legs.push({ bone:bones[name+k],length:bones[name+k].position.length(),fly,land });
  function fly(weight,landing) {
    winter.pose(weight*(1-landing));
    if(weight<=0) return;
    for(const { bone,fly,land,length } of legs) {
      bone.quaternion.slerp(turn.setFromAxisAngle(X,lerp(fly,land,landing)),weight);
      // The ground solver can extend the last joint. Bring it back to its rest length in flight.
      if(bone.name.includes('Foot')) bone.position.setLength(lerp(bone.position.length(),length,weight));
    }
  }
  return { root,body:deer.body,head:deer.head,bones,skins,pads,pelt,pose:deer.pose,feet:deer.feet,fly,dispose:deer.dispose };
}

// Light runs in the grain of the antlers, from the burrs to the tips.
function veined(material,grow) {
  const compile=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-veined';
  material.onBeforeCompile=(shader,renderer)=>{
    compile.call(material,shader,renderer);
    Object.assign(shader.uniforms,grow);
    shader.vertexShader='attribute float aGrowth; varying float vBeam;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vBeam=aGrowth;');
    shader.fragmentShader='varying float vBeam; uniform float uSap, uFlow;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      { float vein=0.;
        #ifdef USE_BUMPMAP
          vein=smoothstep(.6,.96,texture2D(bumpMap,vBumpMapUv).g);
        #endif
        float run=.5+.5*sin(vBeam*13.-uFlow*2.6), tip=smoothstep(.49,.92,vBeam);
        float pulse=1.-smoothstep(0.,.26,abs((uGrow-.31)*1.92-vBeam));
        totalEmissiveRadiance+=vec3(.86,.64,.27)*tip+vec3(2.4,1.56,.54)*pulse*uSap;
        totalEmissiveRadiance+=vec3(.5,.86,1.)*uSap*(.05+vein*(.35+.65*run)); }`);
  };
}
