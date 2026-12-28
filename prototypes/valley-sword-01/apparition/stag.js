// The stag the rabbit turns into. It is the Rime Antler's skeleton at twice the size, in a coat of pearl with a long
// mane, and with antlers that carry light. One unit of its own space is two metres of the world.
import { Float32BufferAttribute, Group, Quaternion, Vector3 } from 'three';
import { lerp, smooth } from '../../valley-01/util.js';
import { stag as rig } from '../../../game/wildlife/rimeantler/rig.js';
import { plainBones } from '../../../game/wildlife/arrive.js';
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
    const { material }=skin, g=skin.geometry=skin.geometry.clone(), { position:p,color }=g.attributes, n=p.count;
    const horn=name==='Mineral', tone=new Float32Array(n*3);
    // A stag's tail is a narrow one.
    if(name==='Rime' || name==='Guard') for(let i=0;i<n;i++) if(p.getY(i)>.85) p.setX(i,p.getX(i)*lerp(1,.5,smooth(-.97,-1.07,p.getZ(i))));
    for(let i=0;i<n;i++) {
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i), r=color.getX(i), v=color.getY(i), b=color.getZ(i), grey=r*.35+v*.45+b*.2;
      let c=[r,v,b];
      if(name==='Rime' || name==='Guard') {
        // Pearl. The shade the painter gave stays, its colour goes. Warm along the back, a little blue below, dark socks no more.
        const light=lerp(.62,1,smooth(.02,.62,grey)), low=smooth(1.35,.95,y);
        c=[light*lerp(1,.9,low),light*lerp(.965,.94,low),light*lerp(.9,.98,low)];
      } else if(horn) {
        const up=smooth(1.5,2.55,y), light=.5+.75*grey;
        c=[light*lerp(.98,.62,up),light*lerp(.9,.86,up),light*lerp(.74,1,up)];
      }
      else if(name==='Soft') {
        // Slate for the nose, silver for the hooves, and no dark line around the mouth.
        const hoof=smooth(.2,.1,y), nose=smooth(1.86,1.9,z);
        c=c.map((v,j)=>lerp(lerp(v,[.42,.4,.42][j],.72*(1-nose)),[.17,.165,.19][j]+.4*v,nose));
        c=c.map((v,j)=>lerp(v,[.5,.52,.57][j]*(.55+.9*grey),hoof));
      } else if(name==='Gloss' && r>1.35*b && r>.1) {
        // Amber no more: the eyes are pale as ice, and so are the small shells that grow among the tines.
        c=y>1.62 ? [.8*r+.3,.8*r+.34,.7*r+.4] : [.14*r+.02,.42*r+.04,.66*r+.07];
      }
      tone.set(c,i*3);
    }
    g.setAttribute('color',new Float32BufferAttribute(tone,3));
    g.setAttribute('aSeam',new Float32BufferAttribute(new Float32Array(n),1));
    if(name==='Rime') {
      const long=new Float32Array(n), normal=g.attributes.normal;
      for(let i=0;i<n;i++) long[i]=hair(p.getX(i),p.getY(i),p.getZ(i));
      g.setAttribute('aFur',new Float32BufferAttribute(long,1));
      material.map=null; material.bumpScale=.12; material.roughness=.9;
    }
    if(horn) { material.map=null; material.roughness=.3; material.metalness=0; }
    material.name='Stag '+name;
    surface(material);
    if(horn) veined(material,grow);
    changing(material,shine,{ grow:horn || name==='Gloss' ? grow : null,grown:horn,key:name });
    skin.receiveShadow=true;
    skin.frustumCulled=false;
  }
  const coat=coatOf({ name:'Stag fur' });
  surface(coat);
  const pelt=fur(skins.Rime,coat,{ layers,cell:.0085,comb:[0,-.62,-.78],lie:.82,shine,root:.55,tip:1.08 });
  deer.body.add(pelt.mesh);

  // In the air nothing pins the hooves. The fore legs fold and then reach, the hind legs trail and then swing under.
  const turn=new Quaternion(), legs=[];
  for(const [s,k] of [[-1,'R'],[1,'L']]) for(const [name,fly,land] of [
    ['Fore',-.62+s*.17,-.7],['ForeUpper',-.42,-.12],['ForeLower',1.35+s*.2,.12],['ForeFoot',.9,.3],
    ['Rear',.78+s*.12,.12],['RearUpper',.28,-.1],['RearLower',-.35,-.25],['RearFoot',.95,.5]])
    legs.push({ bone:bones[name+k],fly,land });
  function fly(weight,landing) {
    if(weight<=0) return;
    for(const { bone,fly,land } of legs) bone.quaternion.slerp(turn.setFromAxisAngle(X,lerp(fly,land,landing)),weight);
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
    shader.vertexShader='varying vec3 vHorn;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vHorn=position;');
    shader.fragmentShader='varying vec3 vHorn; uniform float uSap, uFlow;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      { float out_=distance(vHorn,vec3(sign(vHorn.x)*.085,1.47,1.57)), vein=0.;
        #ifdef USE_BUMPMAP
          vein=smoothstep(.6,.96,texture2D(bumpMap,vBumpMapUv).g);
        #endif
        float run=.5+.5*sin(out_*9.-uFlow*2.6), tip=smoothstep(.55,1.5,out_);
        vec3 sap=mix(vec3(1.,.78,.46),vec3(.5,.86,1.),smoothstep(.1,1.1,out_));
        totalEmissiveRadiance+=sap*uSap*(.05+.22*tip+vein*(.35+.65*run)); }`);
  };
}
