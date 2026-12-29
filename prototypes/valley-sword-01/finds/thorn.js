// The Winter emerald. The hollow froze from the middle of the pond outwards, and over the stone that began it the ice
// has grown up into a thorn. A cold blade only chips it, and the frost closes every crack again. A burning one opens it.
import * as T from 'three';
import { TARNS } from '../environment/valley/geography.js';
import { VALLEY_AIR } from '../environment/valley/ground.js';
import { jewel } from './jewel.js';
import { glow, motes, shaft } from './light.js';

const { cos, exp, hypot, max, min, sin, PI }=Math;
const V=(x,y,z)=>new T.Vector3(x,y,z), TAU=2*PI, HEART=1.24, BLOWS=3, PILLAR=.15;

// Six-sided crystals: one tall, wide enough to hold the stone, and rows of smaller ones that lean away from it.
function crystals(random) {
  const pos=[], nor=[], own=[], root=[];
  const blade=(x,z,h,r,lean,way,order)=>{
    const rows=[[-.12,1.06],[.5,.88],[.84,.56],[1,.03]], turn=random()*TAU, seed=random(), dx=cos(way)*lean*h, dz=sin(way)*lean*h;
    const at=(i,j)=>{ const [t,w]=rows[i], a=turn+j/6*TAU, q=r*w*(j%2 ? 1 : .86); return V(x+dx*t*t+cos(a)*q,h*t+(i===2 ? .06*h*sin(a*2+seed*9) : 0),z+dz*t*t+sin(a)*q); };
    const face=(a,b,c,t,s)=>{
      const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      [a,b,c].forEach((p,i)=>{ pos.push(p.x,p.y,p.z); nor.push(n.x,n.y,n.z); own.push(order,max(0,t[i]),seed,s[i]); root.push(x,z); });
    };
    for(let i=0;i<3;i++) for(let j=0;j<6;j++) {
      const a=at(i,j), b=at(i,(j+1)%6), c=at(i+1,(j+1)%6), d=at(i+1,j), t=rows[i][0], u=rows[i+1][0];
      face(a,c,b,[t,u,t],[0,1,1]); face(a,d,c,[t,u,u],[0,0,1]);
    }
  };
  blade(0,0,2.35,.47,.03,1,1);
  for(let k=0;k<6;k++) { const a=k/6*TAU+.3+random()*.4, r=.44+random()*.14; blade(cos(a)*r,sin(a)*r,.72+random()*.36,.2+random()*.08,.22+random()*.12,a,.62+.1*random()); }
  for(let k=0;k<9;k++) { const a=k/9*TAU+random()*.5, r=.8+random()*.3; blade(cos(a)*r,sin(a)*r,.34+random()*.34,.11+random()*.06,.32+random()*.25,a,.3+.15*random()); }
  for(let k=0;k<11;k++) { const a=random()*TAU, r=1.15+random()*.5; blade(cos(a)*r,sin(a)*r,.12+random()*.22,.06+random()*.05,.3+random()*.4,a,.2*random()); }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  g.setAttribute('aOwn',new T.Float32BufferAttribute(own,4)); // when it melts, how high up its blade, which blade, where across a face
  g.setAttribute('aRoot',new T.Float32BufferAttribute(root,2));
  return g;
}

function ice(shared,uniforms) {
  return new T.ShaderMaterial({name:'winter-thorn',transparent:true,uniforms:{
    uNoise:shared.uNoise,uSunDir:shared.uSunDir,uFogCool:shared.uFogCool,uFogWarm:shared.uFogWarm,uFogP:shared.uFogP,...uniforms},
  vertexShader:`
    attribute vec4 aOwn; attribute vec2 aRoot; uniform float uMelt; uniform vec3 uGem;
    varying vec4 vOwn; varying vec3 vP, vN, vV, vG, vAt;
    void main() {
      // The outermost go first. They sink, and what is left of them gets thin.
      float gone=clamp((uMelt*1.3-aOwn.x)/.3,0.,1.), late=gone*gone;
      vec3 p=position; p.xz=aRoot+(p.xz-aRoot)*(1.-.8*gone); p.y*=1.-late;
      vP=p; vN=normal; vOwn=vec4(gone,aOwn.yzw); vG=uGem;
      vec4 w=modelMatrix*vec4(p,1.); vAt=w.xyz;
      vV=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-p;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
  fragmentShader:`
    ${VALLEY_AIR}
    uniform sampler2D uNoise; uniform float uDay, uLit, uChip, uHeat, uTime; uniform vec3 uColour;
    varying vec4 vOwn; varying vec3 vP, vN, vV, vG, vAt;
    void main() {
      vec3 n=normalize(vN), v=normalize(vV);
      vec2 q=vec2(vP.x*.8+vP.z*.6+vOwn.z*3.,vP.y*.55);
      vec4 a=texture2D(uNoise,q*.55), b=texture2D(uNoise,q*1.9+a.rg*.12);
      n=normalize(n+(b.rgb-.5)*.32);
      float f=pow(1.-max(0.,dot(n,v)),3.);
      // How close this look into the ice passes by the stone, and how much of its light has come up to here.
      vec3 o=vG-vP; float t=dot(o,-v); vec3 miss=o+v*t;
      float heart=exp(-dot(miss,miss)*7.)*step(0.,t)+.35*exp(-dot(o,o)*1.6);
      float line=abs(a.r-.5+.12*(b.g-.5)), crack=(1.-smoothstep(.006,.03+fwidth(line),line))*smoothstep(.35,.7,b.b);
      float fine=(1.-smoothstep(.0,.05,abs(b.r-.5)))*smoothstep(.45,.62,a.b);
      float frost=smoothstep(.55,.0,vOwn.y+.35*(b.g-.5))*.75+smoothstep(.7,1.,vOwn.y)*.4;
      vec3 deep=mix(vec3(.02,.15,.29),vec3(.20,.52,.70),.35*a.g+.65*b.r);
      // Light gathers along the edges.
      float rim=min(vOwn.w,1.-vOwn.w), edge=1.-smoothstep(.0,.05+fwidth(vOwn.w)*1.2,rim+.02*(b.b-.5));
      float sun=pow(max(0.,dot(-v,uSunDir)),2.)*.5+.5*max(0.,dot(n,uSunDir));
      vec3 c=deep*(.45+.55*sun)+vec3(.60,.82,.93)*(f*.7+frost*.38+crack*.5+edge*.62);
      vec3 r=reflect(-v,n);
      c+=vec3(1.,.97,.9)*pow(max(0.,dot(r,uSunDir)),60.)*.9+vec3(.5,.66,.78)*smoothstep(.2,.95,r.y)*.16;
      c*=.34+.66*uDay;
      c+=uColour*heart*uLit*1.5+uColour*(crack+.5*fine+edge)*uLit*.25;
      // A blow runs through all of it, cold and white or hot and red.
      c+=vec3(.75,.93,1.)*(crack+fine)*uChip*1.3+vec3(1.,.34,.06)*(crack*1.6+fine*.8+edge*.7+.9*exp(-6.*(vP.y-1.)*(vP.y-1.)))*uHeat*1.5;
      float alpha=clamp(.68+f*.4+frost*.3+crack*.3+edge*.3-heart*.34,0.,.97)*(1.-smoothstep(.75,1.,vOwn.x));
      gl_FragColor=vec4(valleyAir(c,vAt),alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
}

export function thorn({ scene, gear, sword, height, shared, quality }) {
  const pond=TARNS.find(t=>t.id==='ice'), x=pond.x+6.1, z=pond.z+1.7, y=height(x,z), group=new T.Group();
  group.name='winter-thorn';
  group.position.set(x,y,z);
  let state=7; const random=()=>(state=(state*16807)%2147483647)/2147483647;
  const uniforms={uMelt:{value:0},uChip:{value:0},uHeat:{value:0},uLit:{value:1},uDay:{value:1},uTime:{value:0},uGem:{value:V(0,HEART,0)},uColour:{value:new T.Color(0x3ba6ff)}};
  const block=new T.Mesh(crystals(random),ice(shared,uniforms));
  block.name='winter-ice'; block.renderOrder=9; block.frustumCulled=false;
  const gem=jewel('reach',{size:.34,shine:1.7,strength:.55});
  gem.group.position.y=HEART;
  // Frost in still air stands above a light like a pillar.
  const pillar=shaft({from:V(x,y+1.4,z),to:V(x,y+13,z),narrow:.62,wide:.3,colour:0x3f9dff,strength:PILLAR});
  const pool=glow(0x3f9dff,3.1,{strength:.7,fit:()=>.05});
  const glitter=motes({count:quality==='phone' ? 24 : 46,radius:1.7,height:3.2,rise:-.12,size:.016,colour:0xd6f1ff,swirl:.05});
  const steam=motes({count:26,radius:.55,height:2.6,rise:1.5,size:.2,colour:0xb9d4e2,swirl:.6});
  steam.uniforms.uK.value=0;
  group.add(block,gem.group,pool.mesh,glitter.points,steam.points);
  scene.add(group,pillar.mesh);

  let clock=0, taken=false, free=0, melt=0, vapour=0;
  // It stands among the living things that can be struck, but nobody lunges at it and it keeps no treasure.
  const target={ id:'winter-thorn',kind:'ice',prop:true,empty:true,hp:BLOWS,maxHp:BLOWS,radius:.6,bodyRadius:.66,engaged:false,state:'stands',x,y:y+1.1,z,chips:new T.Color(0xbfe6ff),
    hit({ kind,heavy,flame }) {
      if(!target.hp) return 'miss';
      const hot=kind!=='fist' && (flame ?? gear.has('flame'));
      // One hot cut or two cold blows per layer. Fists can free it too.
      target.hp=Math.max(0,target.hp-(hot ? 1 : .5));
      if(hot) {
        uniforms.uHeat.value=1.2;
        vapour=target.hp ? .8 : 1.6;
      } else uniforms.uChip.value=heavy ? 1.3 : 1;
      return 'hit';
    },
    rings(pan,{ heavy,kind,flame }) { sword.sound(!target.hp ? 'shatter' : kind==='fist' || !(flame ?? gear.has('flame')) ? 'clink' : 'sizzle',pan,heavy); }
  };
  return {
    id:'reach', x,y,z, reach:150, group, call:.7, target,
    // Once the ice is gone the stone comes to the hand that freed it.
    near(p) { return free>.7 && !sword.attacking && hypot(x-p.x,z-p.z)<4.2; },
    take() { taken=true; sword.set('reach',gem.from()); },
    set(gone) {
      taken=gone; free=0; vapour=0;
      target.hp=gone ? 0 : BLOWS;
      melt=uniforms.uMelt.value=gone ? 1 : 0;
      uniforms.uChip.value=uniforms.uHeat.value=0;
    },
    update(dt,{ d,day }) {
      clock+=dt;
      const k=rate=>1-exp(-rate*dt), goal=1-target.hp/BLOWS;
      melt+=(goal-melt)*k(goal>.99 ? 2.6 : 1.8);
      uniforms.uMelt.value=melt;
      uniforms.uChip.value*=exp(-4*dt); uniforms.uHeat.value*=exp(-1.9*dt);
      uniforms.uDay.value=day; uniforms.uTime.value=clock;
      if(target.hp<=0 && !taken) free+=dt;
      const light=taken ? 0 : 1;
      uniforms.uLit.value+=(light*(1+.16*sin(clock*1.3))-uniforms.uLit.value)*k(5);
      // A burning blade close by makes the ice sweat. That is the hint.
      const near=gear.has('flame') && !taken ? max(0,1-d/4.5) : 0;
      vapour*=exp(-.9*dt);
      steam.uniforms.uK.value=.09*min(1,vapour+near*.4);
      steam.points.visible=steam.uniforms.uK.value>.002;
      for(const part of [pillar,glitter,steam]) part.uniforms.uTime.value=clock;
      pillar.uniforms.uK.value=PILLAR*uniforms.uLit.value*(1.6-.6*day);
      pool.uniforms.uK.value=.7*uniforms.uLit.value;
      glitter.uniforms.uK.value=.5+.5*light;
      block.visible=melt<.985;
      gem.update(dt,light);
    },
    show(on) { pillar.mesh.visible=on; }
  };
}
