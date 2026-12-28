import { Geo, Rand, TAU, place } from '../valley-01/util.js';
import { FALLS } from '../valley-sword-01/environment/valley/gorge.js';
import { swap } from '../valley-sword-01/environment/valley/ground.js';
import { boulder } from '../valley-sword-01/environment/valley/mineral.js';
import { copies, still } from '../valley-sword-01/environment/valley/relics.js';

// Light off the white water fills the wet joints. On the rocks at the
// waterline project the same caustics as in the pool up onto the stone.
function wetRock(material,{uWater,uImpact}) {
  const base=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-wet-bank';
  material.onBeforeCompile=(shader,renderer)=>{
    base(shader,renderer);
    Object.assign(shader.uniforms,{uWater,uImpact});
    shader.fragmentShader='uniform sampler2D uWater; uniform vec3 uImpact;\n'+shader.fragmentShader;
    swap(shader,'fragmentShader','#include <lights_fragment_end>',`#include <lights_fragment_end>
      {
        vec3 p=vWP-uImpact;
        vec3 view=normalize(cameraPosition-vWP);
        vec3 wetN=normalize(mix(rWN,inverseTransformDirection(normal,viewMatrix),.54));
        vec3 R=reflect(-view,wetN);
        float fall=1.-smoothstep(10.,49.,p.x);
        float seam=smoothstep(.35,.68,stain+bz.g*.32-.14);
        float river=1.-smoothstep(.0,4.2,p.y);
        float wet=(.32+.68*seam)*max(river,damp)*vFault.w*(1.-joint*.87)*(1.-mw*.83);
        float sky=smoothstep(.33,.87,R.y-.64*abs(R.z));
        float cascade=(1.-smoothstep(.12,.42,abs(R.z+p.z/max(10.,p.x))))*max(-R.x,0.);
        float glare=sky+.91*cascade;
        vec3 veil=vec3(.017,.056,.061)*fall*max(.15,-rWN.z*sign(p.z));
        vec3 gloss=vec3(.087,.16,.21)*glare*glare+veil;
        vec2 st=vec2(along*.25+p.y*.028,p.y*.39)+.072*bz.gb+.032*rk.gb;
        float flicker=texture2D(uWater,st+vec2(.13,.027)*uTime).a;
        gloss+=vec3(.054,.14,.16)*flicker*flicker*(river+.075*fall);
        reflectedLight.indirectDiffuse+=wet*gloss;
      }`);
  };
  material.needsUpdate=true;
}

export function dressBanks(scene,land,quality,seed) {
  const R=Rand(seed*139), phone=quality==='phone';
  const fernChance=phone ? .071 : quality==='high' ? .027 : .041;
  const cliff=scene.getObjectByName('gorge-cliff'), shoal=scene.getObjectByName('wet-shoal');
  const group=shoal.parent, plants=scene.getObjectByName('first-walk');
  const {uniforms}=scene.getObjectByName('gorge-falls').material;
  const ferns=[], grass=[], hanging=[], stones=new Geo({aFault:4});
  const {x:X,z:Z,top}=FALLS;
  for(const rock of [cliff,shoal]) {
    wetRock(rock.material,uniforms);
    const {position,normal}=rock.geometry.attributes;
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
      if(normal.getY(i)<.6 || x>X+42 || y<FALLS.pool+.43) continue;
      const side=Math.sign(z-Z);
      if(rock===cliff) {
        if(Math.abs(z-Z)<5 || y>top-2 || R()>fernChance) continue;
        ferns.push(place(x,y-.05,z,R()*TAU,R.range(.42,1.21)));
        if(R()<.49) hanging.push(place(x,y,z-side*.08,R()*TAU,.73,null,0,R.range(1.13,3.8)));
      } else if(Math.abs(z-Z)>3.5 && R()<.093) {
        grass.push(place(x,y-.05,z,R()*TAU,R.range(.53,1.38)));
        if(R()<.21) ferns.push(place(x,y-.04,z,R()*TAU,R.range(.5,.91)));
      }
    }
  }

  // Tufts, shingle and low fronds along the broken lip and its two bars.
  // Scatter against the same bed as the walk, clear of the landing.
  for(const [dx,dz] of [[-5.3,-4.9],[-6.3,1.2],[-3.4,4.8],[-4.7,7.3],[-7.3,9.3],[-8.8,5.1]]) {
    for(let i=0;i<(phone ? 17 : 32);i++) {
      const x=X+dx+R.gauss()*1.23, z=Z+dz+R.gauss()*.77, y=land.height(x,z);
      if(y<top+.32 || Math.hypot(x-X+7.5,z-Z-6.6)<1.07) continue;
      const r=R.range(.055,.25);
      boulder(stones,land.noise,R()*1e6,5,7,{x,y:y-.06*r,z,rx:r,rz:r*.77,ry:r*R.range(.48,1),yaw:R()*TAU,damp:.73});
      if(y<top+.8) continue;
      grass.push(place(x,y-.027,z,R()*TAU,R.range(.67,1.55)));
      if(i%5===0) ferns.push(place(x,y-.045,z,R()*TAU,R.range(.46,1.03)));
    }
  }
  still(group,stones.build(),shoal.material,'rim-shingle',{cast:false});
  copies(plants,group,phone ? 'fern-far' : 'fern',ferns);
  copies(plants,group,'hanging',hanging);
  copies(plants,group,'grass',grass);
}
