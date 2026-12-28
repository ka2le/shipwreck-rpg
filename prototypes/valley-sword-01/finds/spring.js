// The Spring emerald waits inside the root library. Only the green star and its pillar
// need to be seen from across the valley. The butterflies keep to the sunny side of the oak.
import * as T from 'three';
import { opening } from '../../root-door-02/scale.js';
import { door, gem, inRoom, scaleAt } from '../wonders/tiny/place.js';
import { jewel } from './jewel.js';
import { glow, halo, motes, shaft } from './light.js';

const { abs, cos, exp, hypot, sin }=Math;
const V=(x,y,z)=>new T.Vector3(x,y,z), lerp=T.MathUtils.lerp, smooth=T.MathUtils.smoothstep;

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

export function spring({ scene, sword, height, player, quality }) {
  const { x,z,lift }=gem, y=height(x,z), scale=scaleAt(x,z);
  const group=new T.Group(), meadow=new T.Group(), stand=new T.Group();
  group.name='spring-garden';
  group.position.set(x,y,z);

  // The cut, the light and the hand-off to the sword all use the real height of
  // the stone. Its reflection stays within the brass rim of the little stand.
  const stone=jewel('life',{ size:.94*scale,shine:2.9*scale,strength:.55,bob:.052*scale,spin:.43 });
  stone.group.position.y=lift;
  const light=glow(0x43f796,.79*scale);
  light.mesh.position.y=.79*scale;
  stand.add(stone.group,light.mesh);

  const live={ uTime:{value:0},uDay:{value:1} };
  const pollen=motes({ count:quality==='phone' ? 22 : 44,radius:3.4,height:3.4,rise:.16,size:.02,colour:0xc8ff9a,swirl:.12 });
  meadow.position.z=door.z-z+3.7;
  meadow.add(pollen.points,butterflies(quality==='phone' ? 6 : 10,live));

  const star=halo(0x5dffa4,3,.8), pillar=shaft({ from:V(x,y+7,z),to:V(x,y+62,z),narrow:.9,wide:4.6,colour:0x3cf07a,strength:.2 });
  // Light alone does not show against snow and a bright sky. So the star has a green heart as well.
  const heart=star.clone();
  heart.material=star.material.clone(); heart.material.blending=T.NormalBlending; heart.material.color.set(0x10b862);
  star.position.y=heart.position.y=34; // clear the 28 m crown at every detail level
  heart.renderOrder=21;
  star.name='spring-star';
  group.add(stand,meadow,heart,star,pillar.mesh);
  scene.add(group);

  let clock=0, taken=false, k=1, bloom=0;
  function update(dt,{d,day}) {
    clock+=dt;
    k+=((taken ? 0 : 1)-k)*(1-exp(-1.2*dt));
    bloom*=exp(-2.7*dt);
    const far=smooth(d,40,900), beam=smooth(d,15,45);
    star.visible=heart.visible=k>.01;
    pillar.mesh.visible=star.visible && beam>0;
    // From far away the star has to be larger than life to be seen at all.
    const size=lerp(1.6,30,far)*(1+.12*sin(clock*1.9)+.05*sin(clock*5.3));
    star.scale.setScalar(size*.7); heart.scale.setScalar(size);
    heart.material.opacity=k*far;
    star.material.opacity=k*lerp(.30,.85,far)*(.86+.14*sin(clock*2.7));
    pillar.uniforms.uTime.value=clock; pillar.uniforms.uK.value=beam*k*lerp(.07,.34,far)*(1.4-.4*day);
    pillar.uniforms.uWide.value.set(lerp(.9,3,far),lerp(4.6,12,far));

    meadow.visible=d<120;
    if(meadow.visible) {
      live.uTime.value=clock; live.uDay.value=day;
      pollen.uniforms.uTime.value=clock; pollen.uniforms.uK.value=.55+.45*k;
    }
    // Match the opening of the actual door, so the jewel can be glimpsed
    // between the jambs but never shines through a closed room.
    stand.visible=d<1 && opening(player.x-door.x,player.z-door.z)>0;
    if(!stand.visible) return;
    // Let the darker green facets show in candlelight.
    stone.update(dt,taken ? 0 : .72);
    light.mesh.visible=!taken || bloom>.01;
    light.uniforms.uK.value=(taken ? 0 : .76+.12*sin(clock*2.3))+1.8*bloom;
  }
  return {
    id:'life', x,y,z, reach:1900, group, call:.9,
    near(p) {
      if(taken || !inRoom(p.x,p.z) || p.scale!==scale || abs(p.y-y-lift)>scale) return false;
      const dx=x-p.x, dz=z-p.z, d=hypot(dx,dz);
      return d<1.85*scale && -sin(p.yaw)*dx-cos(p.yaw)*dz>.25*d;
    },
    take() { taken=true; bloom=1; sword.set('life',stone.from()); },
    set(gone) {
      taken=gone; k=gone ? 0 : 1; bloom=0;
      update(0,{d:hypot(player.x-x,player.z-z),day:1});
    },
    update
  };
}
