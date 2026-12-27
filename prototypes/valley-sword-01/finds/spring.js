// The Spring emerald. On the highest summit, behind the standing stones, one small garden never freezes. In the middle
// of it something has begun to grow, and it holds the stone between its leaves like a seed. A green star over the
// stones shows the place from far down in the valley. The garden itself grows with the valley, see keeps.js.
import * as T from 'three';
import { inGrove } from '../../living-grove-01/wildlife/index.js';
import { GARDEN } from '../environment/valley/keeps.js';
import { jewel } from './jewel.js';
import { glow, halo, motes, shaft } from './light.js';

const { abs, cos, exp, hypot, max, min, sin, PI }=Math;
const V=(x,y,z)=>new T.Vector3(x,y,z), lerp=T.MathUtils.lerp, smooth=T.MathUtils.smoothstep, SEED=.98;

// Two broad seed leaves on a short stem, younger ones between them, and a few tendrils feeling their way upwards.
function sprout() {
  const pos=[], col=[], lit=[], index=[], c=new T.Color(), young=new T.Color('#5f9c26'), ripe=new T.Color('#1c6420'), vein=new T.Color('#93c552'), root=new T.Color('#8a5a4a');
  const put=(p,colour)=>{ pos.push(p.x,p.y,p.z); col.push(colour.r,colour.g,colour.b); lit.push(exp(-2.4*((p.x)**2+(p.y-SEED)**2+(p.z)**2))); return pos.length/3-1; };
  const leaf=(way,length,wide,from,to,start,cup)=>{
    const rows=18, cols=11, base=pos.length/3; let r=.02, y=start;
    for(let i=0;i<=rows;i++) {
      const u=i/rows, tilt=lerp(from,to,u**1.25), step=length/rows;
      if(i) { r+=sin(tilt)*step; y+=cos(tilt)*step; }
      const w=wide*Math.pow(sin(PI*Math.pow(.04+.96*u,.72)),.85)+.006*(1-u);
      for(let j=0;j<cols;j++) {
        const v=j/(cols-1)*2-1, fold=cup*w*v*v+.012*sin(u*17+v*4)*abs(v), out=r-cos(tilt)*fold, up=y+sin(tilt)*fold*.35+fold*.55, side=v*w;
        const p=V(cos(way)*out-sin(way)*side,up,sin(way)*out+cos(way)*side);
        c.copy(young).lerp(ripe,smooth(u,.05,.8)*(.75+.25*sin(v*3+u*5)));
        const rib=exp(-900*(v*w)**2)*.8+.35*Math.pow(max(0,cos((u*15-abs(v)*3.2)*2*PI*.5)),18)*(1-abs(v));
        put(p,c.lerp(vein,min(.85,rib)));
      }
    }
    for(let i=0;i<rows;i++) for(let j=0;j<cols-1;j++) { const a=base+i*cols+j; index.push(a,a+cols,a+1,a+1,a+cols,a+cols+1); }
  };
  const tube=(points,radius,a,b)=>{
    const n=points.length, ring=7, base=pos.length/3;
    points.forEach((p,i)=>{
      const t=i/(n-1), way=points[min(n-1,i+1)].clone().sub(points[max(0,i-1)]).normalize(), x=V(1,0,.01).cross(way).normalize(), z=way.clone().cross(x);
      for(let j=0;j<ring;j++) { const k=j/ring*2*PI; put(p.clone().addScaledVector(x,cos(k)*radius(t)).addScaledVector(z,sin(k)*radius(t)),c.copy(a).lerp(b,t)); }
    });
    for(let i=0;i<n-1;i++) for(let j=0;j<ring;j++) { const o=base+i*ring+j, q=base+i*ring+(j+1)%ring; index.push(o,q,o+ring,q,q+ring,o+ring); }
  };
  tube(Array.from({length:8},(_,i)=>V(.02*sin(i*.9),-.12+i*.07,.015*cos(i*1.3))),t=>lerp(.062,.036,t),root,young);
  leaf(.55,1.02,.27,.42,2.05,.33,.62); leaf(.55+PI*.97,.94,.25,.5,2.2,.35,.6);
  leaf(2.05,.6,.13,.28,1.35,.38,.8); leaf(2.05+PI*1.02,.56,.12,.3,1.45,.38,.8); leaf(3.3,.42,.085,.16,.9,.38,.9);
  for(const [way,l,turns] of [[1.2,.75,1.3],[4.4,.62,1.6],[5.6,.5,1.2]]) {
    tube(Array.from({length:22},(_,i)=>{ const t=i/21, q=.05+.24*t, curl=smooth(t,.55,1), a=way+turns*t*t*2, r=q+.07*curl*cos(t*17); return V(cos(a)*r,.36+l*t+.07*curl*sin(t*17),sin(a)*r); }),t=>lerp(.011,.004,t),ripe,young);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setAttribute('aSeed',new T.Float32BufferAttribute(lit,1));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

// Small butterflies that keep to the garden.
function butterflies(count,uniforms) {
  const wing=[], fly=[], index=[];
  // One wing, from the body outwards: a large forewing and a rounder hind wing.
  const outline=[[0,.16],[.62,.62],[1,.5],[.84,.06],[.4,-.02],[.72,-.3],[.42,-.62],[0,-.22]];
  for(let i=0;i<count;i++) for(const side of [-1,1]) {
    const base=wing.length/3, own=[Math.random(),Math.random(),Math.random(),i/count];
    wing.push(0,0,side); fly.push(...own);
    for(const [x,y] of outline) { wing.push(x,y,side); fly.push(...own); }
    for(let k=1;k<outline.length;k++) index.push(base,base+k,base+k+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(wing,3));
  g.setAttribute('aFly',new T.Float32BufferAttribute(fly,4));
  g.setIndex(index);
  const mesh=new T.Mesh(g,new T.ShaderMaterial({name:'butterflies',uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 aFly; uniform float uTime; varying vec2 v; varying float vW;
      vec3 way(float t) { return vec3(cos(t*.61+aFly.x*40.)*(1.+1.9*aFly.y)+.5*sin(t*1.7+aFly.z*9.),.75+.9*aFly.z+.34*sin(t*1.31+aFly.x*17.)+.12*sin(t*5.),sin(t*.53+aFly.z*31.)*(1.+1.9*aFly.y)+.5*cos(t*1.9+aFly.y*7.)); }
      void main() {
        float t=uTime*(.75+.5*aFly.w); vec3 c=way(t), d=way(t+.12)-c; vec2 f=normalize(d.xz+vec2(1e-4));
        // A few beats, then a short glide.
        float beat=sin(uTime*21.+aFly.x*60.)*smoothstep(-.55,.15,sin(uTime*1.9+aFly.y*30.)), a=.35+beat*1.05, size=.062+.03*aFly.y;
        vec3 p=c+(vec3(f.x,0.,f.y)*position.y+vec3(-f.y,0.,f.x)*position.x*position.z*cos(a)+vec3(0.,1.,0.)*position.x*sin(a))*size;
        v=position.xy; vW=aFly.w;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float uDay; varying vec2 v; varying float vW;
      void main() {
        float rim=smoothstep(.62,.95,length(v*vec2(.95,1.25)));
        vec3 c=mix(vW<.4 ? vec3(.95,.86,.30) : vW<.75 ? vec3(.62,.95,.74) : vec3(.93,.96,.98),vec3(.10,.16,.12),rim*.8);
        gl_FragColor=vec4(c*(.42+.58*uDay),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
  mesh.frustumCulled=false; mesh.name='butterflies';
  return mesh;
}

export function spring({ scene, sword, height, shared, quality }) {
  const { x,z }=GARDEN, y=height(x,z), group=new T.Group(), near=new T.Group(), live={ uTime:{value:0},uDay:{value:1} }, seed={value:1};
  group.name='spring-garden';
  group.position.set(x,y,z);
  const skin=new T.MeshStandardMaterial({ vertexColors:true,roughness:.52,side:T.DoubleSide });
  inGrove(skin,shared,{value:1});
  const grove=skin.onBeforeCompile;
  // Sun and the light of the stone come through the leaves.
  skin.onBeforeCompile=shader=>{
    grove(shader);
    Object.assign(shader.uniforms,{ uSeed:seed,uDay:live.uDay });
    shader.vertexShader='attribute float aSeed; varying float vSeed;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vSeed=aSeed;');
    shader.fragmentShader='uniform float uSeed, uDay; varying float vSeed;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*(.10*uDay+vSeed*uSeed*vec3(.10,.62,.24));`);
  };
  skin.customProgramCacheKey=()=>'spring-sprout';
  const plant=new T.Mesh(sprout(),skin);
  plant.name='spring-sprout'; // it shines by itself and throws no shadow
  const gem=jewel('life',{ size:.3,shine:1.7,strength:.5 });
  gem.group.position.y=SEED;
  const pool=glow(0x36e07c,2.7,{ strength:.8,fit:(u,v)=>height(x+u,z+v)-y+.06 });
  const pollen=motes({ count:quality==='phone' ? 22 : 44,radius:3.4,height:3.4,rise:.16,size:.02,colour:0xc8ff9a,swirl:.12 });
  const guests=butterflies(quality==='phone' ? 6 : 10,live);
  near.add(plant,gem.group,pool.mesh,pollen.points,guests);
  // The star stands above the stones, and a faint pillar joins it to the ground.
  const star=halo(0x5dffa4,3,.8), top=27, pillar=shaft({ from:V(x,y+1.3,z),to:V(x,y+62,z),narrow:.9,wide:4.6,colour:0x3cf07a,strength:.2 });
  // Light alone does not show against snow and a bright sky. So the star has a green heart as well.
  const heart=star.clone();
  heart.material=star.material.clone(); heart.material.blending=T.NormalBlending; heart.material.color.set(0x10b862);
  star.position.y=heart.position.y=top; heart.renderOrder=21;
  group.add(near,heart,star);
  scene.add(group,pillar.mesh);

  let clock=0, taken=false, k=1, bloom=0;
  return {
    id:'life', x,y,z, reach:1900, group, call:.9,
    near(p) {
      const dx=x-p.x, dz=z-p.z, d=hypot(dx,dz);
      return d<1.65 && (-sin(p.yaw)*dx-cos(p.yaw)*dz)/d>.25;
    },
    take() { taken=true; bloom=1; sword.set('life',gem.from()); },
    set(gone) { taken=gone; k=gone ? 0 : 1; bloom=0; },
    show(on) { pillar.mesh.visible=on; },
    update(dt,{ d,day }) {
      clock+=dt;
      k+=((taken ? 0 : 1)-k)*(1-exp(-1.2*dt));
      bloom*=exp(-1.1*dt);
      near.visible=d<120;
      const far=smooth(d,40,900);
      star.visible=heart.visible=pillar.mesh.visible=k>.01;
      // From far away the star has to be larger than life to be seen at all.
      const size=lerp(1.6,30,far)*(1+.12*sin(clock*1.9)+.05*sin(clock*5.3));
      star.scale.setScalar(size*.7); heart.scale.setScalar(size);
      heart.material.opacity=k*far;
      star.material.opacity=k*lerp(.30,.85,far)*(.86+.14*sin(clock*2.7));
      pillar.uniforms.uTime.value=clock; pillar.uniforms.uK.value=k*lerp(.07,.34,far)*(1.4-.4*day);
      pillar.uniforms.uWide.value.set(lerp(.9,3,far),lerp(4.6,12,far));
      if(!near.visible) return;
      live.uTime.value=clock; live.uDay.value=day; seed.value=k*(1+.12*sin(clock*2.3))+bloom*2;
      plant.rotation.set(.018*sin(clock*1.1),0,.022*sin(clock*.9+1));
      pool.uniforms.uK.value=(.8*k+.12)*(1+.08*sin(clock*2.3))+2.2*bloom;
      pollen.uniforms.uTime.value=clock; pollen.uniforms.uK.value=.55+.45*k+bloom;
      gem.update(dt,taken ? 0 : 1);
    }
  };
}
