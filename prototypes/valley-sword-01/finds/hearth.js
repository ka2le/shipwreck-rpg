// The Ember emerald. At the back of the boulder cave lies a stone that has never gone cold. The Thorn Prowlers sleep
// around it. It has split down the middle, and what warms it lies in the cleft.
import * as T from 'three';
import { inGrove } from '../../living-grove-01/wildlife/index.js';
import { Sculpt } from '../sword/sculpt.js';
import { CAVE } from '../environment/valley/gorge.js';
import { HEARTH, firelight } from '../environment/valley/hearth.js';
import { jewel } from './jewel.js';
import { halo, motes } from './light.js';

const { abs, cos, exp, hypot, max, min, sin }=Math, smooth=T.MathUtils.smoothstep;

// A block with worn corners. The cleft runs from front to back and widens upwards, smaller cracks branch off it.
function block() {
  const planes=[[.8,.3,.5,.45],[-.75,.42,.45,.47],[.2,.55,.8,.5],[-.35,.25,.9,.47],[.95,-.1,-.2,.52],[-.98,.05,-.1,.53],[.1,.98,-.1,.44],[.4,.75,-.55,.46]]
    .map(([a,b,c,d])=>{ const l=hypot(a,b,c); return [a/l,b/l,c/l,d]; });
  const whole=(x,y,z)=>{
    const u=x/1.12, v=(y-.16)/.98, w=z;
    let d=hypot(u,v,w)-.56;
    for(const [a,b,c,e] of planes) d=max(d,a*u+b*v+c*w-e);
    return d+.012*sin(x*17+z*5)*sin(y*15-x*4)*cos(z*14+y*6);
  };
  const crack=(x,y,z)=>{
    const side=x-.045*sin(z*7+1)-.05*sin(y*8+z*3)-.03;
    const main=abs(side)-(.012+.115*smooth(y,.1,.62));
    const a=max(abs(y-.3-.55*x+.05*sin(z*9+x*7))-.016,-x+.06), b=max(abs(y-.24+.42*x+.06*sin(z*8-x*5))-.017,x+.03);
    const c=max(abs(z-.14+.5*x-.05*sin(y*11))-.014,.16-y);
    return min(main,a,b,c);
  };
  const shape=new Sculpt();
  shape.add((x,y,z)=>max(whole(x,y,z),-crack(x,y,z)),[-.7,-.25,-.62,.7,.68,.62],'#574a3f',.01);
  const cold=new T.Color('#2c2623'), dust=new T.Color('#7a6a58'), burnt=new T.Color('#120b08');
  const g=shape.mesh({cell:.0255,bounds:[-.7,-.2,-.62,.7,.68,.62],paint(c,p,n) {
    const deep=-whole(p.x,p.y,p.z), grain=.5+.5*sin(p.x*41+p.y*23)*sin(p.z*37-p.y*17);
    c.lerp(cold,.35+.4*grain).lerp(dust,.4*smooth(n.y,.3,.9)).lerp(burnt,smooth(deep,.0,.05));
  }});
  const P=g.attributes.position, ember=new Float32Array(P.count);
  for(let i=0;i<P.count;i++) ember[i]=smooth(-whole(P.getX(i),P.getY(i),P.getZ(i)),.012,.17);
  g.setAttribute('aEmber',new T.BufferAttribute(ember,1));
  return g;
}

export function hearth({ scene, sword, height, shared, tex }) {
  const x=CAVE.x+HEARTH.x, z=CAVE.z+HEARTH.z, y=height(x,z), group=new T.Group();
  group.name='hearth';
  group.position.set(x,y,z);
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.93}), heat={value:1}, time={value:0};
  inGrove(skin,shared,{value:1});
  const grove=skin.onBeforeCompile;
  // Embers behind the broken faces: dark red where the air gets at them, yellow in the depth.
  skin.onBeforeCompile=shader=>{
    grove(shader);
    Object.assign(shader.uniforms,{uHeat:heat,uBeat:time,uRock:{value:tex.rock}});
    shader.vertexShader='attribute float aEmber; varying vec4 vEmber; varying vec3 vSide;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vEmber=vec4(position,aEmber); vSide=normal;');
    shader.fragmentShader='uniform float uHeat, uBeat; uniform sampler2D uRock; varying vec4 vEmber; varying vec3 vSide;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      { vec3 w=pow(abs(normalize(vSide)),vec3(4.)), q=vEmber.xyz*1.7; w/=w.x+w.y+w.z;
        float r=texture2D(uRock,q.zy).r*w.x+texture2D(uRock,q.xz).r*w.y+texture2D(uRock,q.xy).r*w.z;
        diffuseColor.rgb*=.35+1.5*r*r+.25*r; }`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      { float w=.5+.5*sin(vEmber.x*31.+uBeat*1.1)*sin(vEmber.y*27.-uBeat*.8)*sin(vEmber.z*29.+uBeat*.6);
        float k=vEmber.w*(.62+.5*w)*uHeat;
        totalEmissiveRadiance+=vec3(1.,.13,.012)*k*1.7+vec3(1.,.62,.16)*k*k*k*1.9; }`);
  };
  skin.customProgramCacheKey=()=>'hearth-stone';
  const rock=new T.Mesh(block(),skin);
  rock.name='hearth-stone';
  const gem=jewel('flame',{size:.24,shine:1.3,strength:.5});
  gem.group.position.set(.05,.77,.05);
  const sparks=motes({count:30,radius:.26,height:1.9,rise:.42,size:.017,colour:0xff8a3a,swirl:.7});
  sparks.points.position.y=.35;
  const warmth=halo(0xff5a1c,2.6,.2);
  warmth.position.set(0,.5,.1);
  group.add(rock,gem.group,sparks.points,warmth);
  scene.add(group);

  let clock=0, taken=false, light=1;
  return {
    id:'flame', x,y,z, reach:62, group, call:.8,
    near(p) {
      const dx=x-p.x, dz=z-p.z, d=hypot(dx,dz);
      return d<1.45 && (-sin(p.yaw)*dx-cos(p.yaw)*dz)/d>.35;
    },
    take() { taken=true; sword.set('flame',gem.from()); },
    set(gone) { taken=gone; light=gone ? .16 : 1; },
    update(dt) {
      clock+=dt;
      light+=((taken ? .16 : 1)-light)*(1-exp(-1.1*dt));
      // A fire is never still.
      const flicker=1+.1*sin(clock*7.3)*sin(clock*3.1)+.07*sin(clock*13.7+1);
      firelight.value=light*flicker;
      heat.value=light*(1+.08*sin(clock*2.1));
      time.value=sparks.uniforms.uTime.value=clock;
      sparks.uniforms.uK.value=1.3*light;
      warmth.material.opacity=.2*light*flicker;
      gem.update(dt,taken ? 0 : 1);
    }
  };
}
