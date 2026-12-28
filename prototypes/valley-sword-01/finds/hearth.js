// The Ember emerald. At the back of the boulder cave lies a stone that has never gone cold. The Thorn Prowlers sleep
// around it. It has split down the middle, and what warms it lies in the cleft.
import * as T from 'three';
import { inGrove } from '../../living-grove-01/wildlife/index.js';
import { Geo, Rand, TAU } from '../../valley-01/util.js';
import { Sculpt } from '../sword/sculpt.js';
import { CAVE } from '../environment/valley/gorge.js';
import { HEARTH, firelight, scatter, silt } from '../environment/valley/hearth.js';
import { shale } from '../environment/valley/shale.js';
import { jewel } from './jewel.js';
import { halo, motes } from './light.js';

const { abs, cos, exp, hypot, max, min, sin }=Math, smooth=T.MathUtils.smoothstep;

// A block with worn corners. The cleft runs from front to back and widens upwards, smaller cracks branch off it.
function block() {
  const planes=[[.8,.3,.5,.45],[-.75,.42,.45,.47],[.2,.55,.8,.5],[-.35,.25,.9,.47],[.95,-.1,-.2,.52],[-.98,.05,-.1,.53],[.1,.98,-.1,.44],[.4,.75,-.55,.46]]
    .map(([a,b,c,d])=>{ const l=hypot(a,b,c); return [a/l,b/l,c/l,d]; });
  const whole=(x,y,z)=>{
    const u=(x-.08*y)/1.07, v=(y-.23+.12*x+.15*z)/1.34, w=z+.17*y;
    let d=hypot(u,v,w)-.59;
    for(const [a,b,c,e] of planes) d=max(d,a*u+b*v+c*w-e);
    return d+.012*sin(x*17+z*5)*sin(y*15-x*4)*cos(z*14+y*6);
  };
  const crack=(x,y,z)=>{
    const side=x-.043*sin(z*7+1)-.05*sin(y*8+z*3)-.046;
    const main=abs(side)-(.019+.141*smooth(y,.1,.82));
    const a=max(abs(y-.32-.78*x+.06*sin(z*9+x*7))-.021,-x+.06), b=max(abs(y-.26+.52*x+.06*sin(z*8-x*5))-.023,x+.03);
    const c=max(abs(z-.14+.5*x-.06*sin(y*11))-.016,.16-y);
    return min(main,a,b,c);
  };
  const shape=new Sculpt();
  const bounds=[-.72,-.2,-.76,.74,1.08,.64];
  shape.add((x,y,z)=>max(whole(x,y,z),-crack(x,y,z)),bounds,'#453932',.01);
  const cold=new T.Color('#1d1e23'), dust=new T.Color('#a59176'), burnt=new T.Color('#1c0b07');
  const g=shape.mesh({cell:.024,bounds,paint(c,p,n) {
    const deep=-whole(p.x,p.y,p.z), grain=.5+.5*sin(p.x*41+p.y*23)*sin(p.z*37-p.y*17);
    c.lerp(cold,.35+.4*grain).lerp(dust,.4*smooth(n.y,.3,.9)).lerp(burnt,smooth(deep,.0,.05));
  }});
  const P=g.attributes.position, ember=new Float32Array(P.count);
  for(let i=0;i<P.count;i++) ember[i]=smooth(-whole(P.getX(i),P.getY(i),P.getZ(i)),.012,.17);
  g.setAttribute('aEmber',new T.BufferAttribute(ember,1));
  return g;
}

// The hottest stones have flaked off in fans. The few upright blades are
// behind the cleft, in the talus against the wall. Nothing obstructs the hand.
function spalls(ground,phone) {
  const g=new Geo({color:3,aEmber:1}), R=Rand(9273);
  scatter(phone,(a,d,r,h,lean)=>{
    const x=cos(a)*d,z=sin(a)*d,y=ground(x,z);
    const count=R.pick([5,6,7]), turn=a+R.range(-.41,.41), profile=[];
    const heat=R.range(.08,.41)*smooth(1.47-d,0,.94);
    const narrow=R.range(.47,.86), twist=R.range(.24,.56);
    for(let i=0;i<count;i++){
      const b=turn-i*TAU/count, w=R.range(.73,1.17);
      profile.push([r*w*cos(b),r*w*sin(b)*narrow,R.range(-.27,.33)]);
    }
    const p=[], rows=[[-.73,.63],[.15,1],[.65,.83],[.91,twist],[1.05,0]];
    for(const [t,w] of rows) for(const [u,v,cut] of profile) {
      p.push(x+cos(a)*t*lean+w*u,y+h*(t+cut*w-.13)-.004,z+sin(a)*t*lean+w*v);
    }
    const tone=R.range(.36,.95);
    g.surface(rows.length,count,p,true,()=>[0,0],(i,j)=>{
      const [u,v]=profile[j%count], facing=max(0,-(u*cos(a)+v*sin(a))/r);
      const c=tone*[.001,.004,.014,.033,.026][i];
      return [[c,c*.72,c*.54],[heat*facing*[.05,.81,.26,.04,0][i]]];
    });
  });
  return g.build();
}

export function hearth({ scene, sword, height, shared, tex, quality, noise }) {
  const x=CAVE.x+HEARTH.x, z=CAVE.z+HEARTH.z, y=height(x,z), group=new T.Group();
  group.name='hearth';
  group.position.set(x,y,z);
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.93}), heat={value:1}, time={value:0};
  inGrove(skin,shared,{value:1});
  const grove=skin.onBeforeCompile;
  // Embers behind the broken faces: dark red where the air gets at them, yellow in the depth.
  skin.onBeforeCompile=shader=>{
    grove(shader);
    Object.assign(shader.uniforms,{uHeat:heat,uBeat:time,uRock:{value:shale(tex.rock)}});
    shader.vertexShader='attribute float aEmber; varying vec4 vEmber; varying vec3 vSide;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vEmber=vec4(position,aEmber); vSide=normal;');
    shader.fragmentShader='uniform float uHeat, uBeat; uniform sampler2D uRock; varying vec4 vEmber; varying vec3 vSide;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 w=pow(abs(normalize(vSide)),vec3(4.)), q=vEmber.xyz*1.16; w/=w.x+w.y+w.z;
      vec4 rx=texture2D(uRock,q.zy), ry=texture2D(uRock,q.xz+.35), rz=texture2D(uRock,q.xy+.69);
      vec4 rind=rx*w.x+ry*w.y+rz*w.z;
      diffuseColor.rgb*=.13+1.76*rind.r*rind.r+.31*rind.r;`).replace('#include <normal_fragment_maps>',`
      vec3 ridge = vec3(0.,rx.b-.5,rx.g-.5)*w.x + vec3(ry.g-.5,0.,ry.b-.5)*w.y + vec3(rz.g-.5,rz.b-.5,0.)*w.z;
      normal=normalize(normal+mat3(viewMatrix)*ridge*1.37);`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      {
        float pulse=.5+.5*sin(q.x*21.+uBeat*1.1)*sin(q.y*13.-uBeat*2.7)*sin(q.z*19.+uBeat*.6);
        float fracture = 1.-smoothstep(.07,.22,rind.r);
        float nearSplit = 1.-smoothstep(.11,.49,abs(vEmber.x-.06)+.26*abs(vEmber.z));
        float k = vEmber.w*(.31+.44*pulse+.78*rind.r) + fracture*nearSplit*.47;
        // The wall keeps a trace of warmth after the split stops glowing.
        k*=uHeat*smoothstep(.10,.59,uHeat);
        totalEmissiveRadiance+=vec3(1.,.059,.004)*k*1.64 + vec3(1.,.56,.087)*k*k*k*1.27;
        vec3 fire=vec3(.06,.97,.11)-vEmber.xyz;
        float lit=max(0.,dot(normal,mat3(viewMatrix)*normalize(fire)));
        totalEmissiveRadiance+=vec3(1.,.234,.051)*uHeat*diffuseColor.rgb*(.18+lit*1.91)/(.13+dot(fire,fire));
      }`);
  };
  skin.customProgramCacheKey=()=>'hearth-stone';
  const rock=new T.Mesh(block(),skin);
  rock.name='hearth-stone';
  const ash=(u,v)=>height(x+u,z+v)-y+(noise ? silt(noise,u+HEARTH.x,v+HEARTH.z) : 0);
  const chips=new T.Mesh(spalls(ash,quality==='phone'),skin);
  chips.name='hearth-spalls';
  const gem=jewel('flame',{size:.29,shine:1.26,strength:.35});
  gem.group.position.set(.06,1.035,.035);
  const sparks=motes({count:quality==='phone'?37:62,radius:.47,height:2.6,rise:.59,size:.023,colour:0xff8a3a,swirl:.83});
  sparks.points.position.y=.35;
  const warmth=halo(0xff490f,3.6,.17);
  warmth.position.set(0,.49,.21);
  group.add(rock,chips,gem.group,sparks.points,warmth);
  scene.add(group);

  const residual=.085;
  let clock=0, taken=false, light=1;
  return {
    id:'flame', x,y,z, reach:62, group, call:.8,
    near(p) {
      const dx=x-p.x, dz=z-p.z, d=hypot(dx,dz);
      return d<1.45 && (-sin(p.yaw)*dx-cos(p.yaw)*dz)/d>.35;
    },
    take() { taken=true; sword.set('flame',gem.from()); },
    set(gone) { taken=gone; light=gone ? residual : 1; firelight.value=light; },
    update(dt) {
      clock+=dt;
      light+=((taken ? residual : 1)-light)*(1-exp(-1.1*dt));
      // A fire is never still.
      const flicker=1+.1*sin(clock*7.3)*sin(clock*3.1)+.07*sin(clock*13.7+1);
      firelight.value=light*flicker;
      heat.value=light*(1+.08*sin(clock*2.1));
      time.value=sparks.uniforms.uTime.value=clock;
      const flame=(light-residual)/(1-residual);
      sparks.uniforms.uK.value=1.3*flame;
      warmth.material.opacity=.17*flame*flicker;
      gem.update(dt,taken ? 0 : .81);
    }
  };
}
