// The Autumn emerald. A small whirlwind has got hold of it and dances on the trail where the golden wood begins. It looks
// like a pillar of leaves, and whoever comes close sees it dart away between the trunks. It never gets farther than the
// foot of the slope. There the wind lets go: it runs once round the hero, and the leaves come down.
import * as T from 'three';
import { cellUV } from '../../valley-01/textures.js';
import { WHIRL } from '../environment/valley/keeps.js';
import { VALLEY_AIR } from '../environment/valley/ground.js';
import { jewel } from './jewel.js';
import { drift, glow, halo, shaft } from './light.js';

const { cos, exp, floor, hypot, max, min, sin, PI }=Math;
const V=(x,y,z)=>new T.Vector3(x,y,z), PAST=12, BEAT=.042, HOVER=1.22, SHY=5.4, ROOM=95;
const ease=u=>u*u*(3-2*u);

// The leaves remember where the stone has been, so the pillar bends and streams after it when it darts.
function leaves(count,tex,shared,uniforms) {
  const seat=[], quad=[], uv=[], index=[];
  for(let i=0;i<count;i++) {
    const a=Math.random()*2*PI, h=i/count, w=Math.random(), r=Math.random();
    for(const [u,v] of [[0,0],[1,0],[0,1],[1,1]]) { seat.push(a,h,r); quad.push((u-.5)*.86,v-.5,w); uv.push(...cellUV('fall'+i%4,u,v)); }
    const b=i*4; index.push(b,b+1,b+2,b+1,b+3,b+2);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(seat,3));
  g.setAttribute('aQ',new T.Float32BufferAttribute(quad,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  const mesh=new T.Mesh(g,new T.ShaderMaterial({name:'whirl-leaves',side:T.DoubleSide,uniforms:{
    uMap:{value:tex.plants},uSunDir:shared.uSunDir,uFogCool:shared.uFogCool,uFogWarm:shared.uFogWarm,uFogP:shared.uFogP,...uniforms},
  vertexShader:`
    attribute vec3 aQ; uniform vec3 uPast[${PAST}], uGem; uniform vec2 uLean; uniform float uTurn, uWide, uFall, uRise;
    varying vec2 vU; varying vec3 vP; varying float vW, vNear;
    void main() {
      float w=aQ.z, h=fract(position.y+uRise*(.6+.7*w)), tall=h*5.2;
      // A funnel: narrow at the foot, wide and loose at the top.
      float r=(.34+1.05*pow(h,1.25))*(.7+.55*position.z)*uWide, a=position.x+uTurn*(1.5-.75*h)*(.8+.4*w);
      float lag=clamp(.1+.55*h+.35*w,0.,1.)*${(PAST-1).toFixed(1)}; int i=int(lag);
      vec3 foot=mix(uPast[i],uPast[min(i+1,${PAST-1})],fract(lag));
      vec3 p=foot+vec3(cos(a)*r,tall-1.05,sin(a)*r);
      // When the wind lets go each leaf rocks down by itself and stays where it lands.
      float fall=clamp((uFall*1.9-.5*w-.25*h)/1.1,0.,1.), t=uTurn*.35+w*40.;
      vec3 rest=foot+vec3(cos(position.x*3.)*(.5+2.1*position.z),0.,sin(position.x*3.)*(.5+2.1*position.z));
      rest.y=foot.y-${HOVER.toFixed(2)}+.035+.02*w+dot(rest.xz-foot.xz,uLean);
      float down=fall*(.45+.55*fall);
      p=vec3(mix(p.x,rest.x,fall)+sin(fall*13.+w*9.)*.4*fall*(1.-fall)*2.,mix(p.y,rest.y,down),mix(p.z,rest.z,fall)+cos(fall*11.+w*5.)*.3*fall*(1.-fall)*2.);
      float air=1.-smoothstep(.82,1.,fall), c=a*1.7+w*9., b=(sin(t*3.)*1.15+.3)*air+1.5708*(1.-air);
      vec3 u=vec3(cos(c),0.,sin(c)), v=vec3(-sin(c)*sin(b),cos(b),cos(c)*sin(b));
      float size=(.13+.11*w)*mix(smoothstep(0.,.07,h)*(1.-smoothstep(.86,1.,h)),1.,smoothstep(0.,.25,fall));
      size*=smoothstep(.35,.8,distance(p,cameraPosition));
      p+=(u*aQ.x+v*aQ.y)*size*1.25;
      vU=uv; vP=p; vW=w; vNear=exp(-.55*dot(p-uGem,p-uGem));
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
  fragmentShader:`
    uniform sampler2D uMap; uniform float uDay, uLit; varying vec2 vU; varying vec3 vP; varying float vW, vNear; ${VALLEY_AIR}
    void main() {
      vec4 t=texture2D(uMap,vU); if(t.a<.4) discard;
      float s=pow(max(dot(normalize(vP-cameraPosition),uSunDir),0.),2.), l=dot(t.rgb,vec3(.4,.45,.15));
      vec3 c=mix(vec3(1.35,.34,.05),vec3(1.3,.80,.12),smoothstep(.1,.6,vW))*(l*1.5+.03);
      c=c*(.85+1.7*s)*uDay+(c*.8+vec3(.05,.03,.004))*vec3(1.7,1.15,.35)*(vNear*3.+.8)*uLit;
      gl_FragColor=vec4(valleyAir(c,vP),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`}));
  mesh.frustumCulled=false; mesh.name='whirl-leaves';
  return mesh;
}

// The light it draws behind it while it darts.
function streak(uniforms) {
  const seat=[], index=[];
  for(let i=0;i<PAST;i++) { seat.push(i,-1,0,i,1,0); if(i) { const o=i*2; index.push(o-2,o-1,o,o-1,o+1,o); } }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(seat,3));
  g.setIndex(index);
  const mesh=new T.Mesh(g,new T.ShaderMaterial({name:'whirl-streak',uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`
      uniform vec3 uPast[${PAST}]; varying vec2 v; varying float vOn;
      void main() {
        int i=int(position.x+.5), a=max(i-1,0), b=min(i+1,${PAST-1}); vec3 p=uPast[i], way=uPast[a]-uPast[b];
        float l=length(way), t=position.x/${(PAST-1).toFixed(1)}; vec3 side=cross(way,cameraPosition-p); float s=length(side);
        v=vec2(position.y,t); vOn=smoothstep(.12,.7,l);
        gl_Position=projectionMatrix*viewMatrix*vec4(p+side/max(s,1e-4)*position.y*.2*(1.-t)*vOn,1.);
      }`,
    fragmentShader:`
      varying vec2 v; varying float vOn;
      void main() { float x=1.-abs(v.x), a=x*x*(1.-v.y)*vOn; gl_FragColor=vec4((vec3(1.,.55,.08)+vec3(.5,.5,.4)*x*x*x)*a*1.2,1.);
        #include <colorspace_fragment>
      }`}));
  mesh.frustumCulled=false; mesh.renderOrder=21; mesh.name='whirl-streak';
  return mesh;
}

export function whirl({ scene, sword, height, shared, tex, quality, player }) {
  const group=new T.Group(), stops=WHIRL.map(({ x,z })=>V(x,height(x,z)+HOVER,z)), last=stops.length-1;
  group.name='whirl';
  const past=Array.from({ length:PAST },()=>stops[0].clone());
  const uniforms={uPast:{value:past},uGem:{value:V(0,0,0)},uLean:{value:new T.Vector2()},uTurn:{value:0},uRise:{value:0},uWide:{value:1},uFall:{value:0},uDay:{value:1},uLit:{value:1}};
  const crowd=leaves(quality==='phone' ? 90 : quality==='high' ? 230 : 170,tex,shared,uniforms);
  const tail=streak({ uPast:uniforms.uPast });
  const gem=jewel('haste',{ size:.27,shine:2.6,strength:.75,spin:3.4 }), shine=halo(0xffa21c,8,.22);
  const pools=stops.map(s=>{
    const ground=s.y-HOVER, pool=glow(0xffa62a,2.9,{ strength:0,fit:(x,z)=>height(s.x+x,s.z+z)-ground+.05 });
    pool.mesh.position.set(s.x,ground,s.z);
    return pool;
  });
  const pillar=shaft({ from:V(0,0,0),to:V(0,6,0),narrow:.7,wide:2.5,colour:0xffb03a,strength:.4 });
  // The whirlwind can outrun the walker. Keep threads of golden light from
  // every visited stump to the next until it gives up the stone.
  const threads=stops.slice(1).map((end,i)=>{
    const path=Array.from({length:12},(_,j)=>{
      const p=stops[i].clone().lerp(end,j/11);
      p.y=height(p.x,p.z)+1.04;
      return p;
    });
    return drift({path,count:44,size:.32,pace:2.1,spread:.52,colour:0xffa623});
  });
  group.add(crowd,tail,gem.group,shine,pillar.mesh,...pools.map(p=>p.mesh),...threads.map(t=>t.points));
  scene.add(group);

  const at=stops[0].clone(), from=V(0,0,0), way=V(0,0,0);
  let stop=0, dart=0, time=1, side=1, rest=0, wild=0, beat=0, rustle=0, taken=false, crown=0, clock=0;
  const lean=p=>uniforms.uLean.value.set((height(p.x+1,p.z)-height(p.x-1,p.z))/2,(height(p.x,p.z+1)-height(p.x,p.z-1))/2);
  function put(i) {
    stop=i; dart=0; rest=0; wild=0;
    at.copy(stops[i]);
    for(const p of past) p.copy(at);
    lean(at);
  }
  const place={
    id:'haste', reach:ROOM, group, call:.9,
    get x() { return at.x; }, get z() { return at.z; }, get y() { return at.y-HOVER; },
    near(p) {
      const dx=at.x-p.x, dz=at.z-p.z, d=hypot(dx,dz);
      return stop===last && !dart && rest>.35 && d<1.6 && (-sin(p.yaw)*dx-cos(p.yaw)*dz)/d>.2;
    },
    take() { taken=true; crown=1e-4; sword.set('haste',gem.from()); sword.sound('dart',at,.7); },
    set(gone) {
      taken=gone; crown=0;
      put(gone ? last : 0);
      uniforms.uWide.value=1;
      uniforms.uFall.value=gone ? 1 : 0;
      uniforms.uLit.value=gone ? 0 : 1;
    },
    // Somebody who gave up finds it where it was first.
    show(on) { if(!on && !taken) put(0); },
    update(dt,{ day,d }) {
      clock+=dt; rest+=dt;
      const k=rate=>1-exp(-rate*dt);
      if(!taken) {
        if(!dart && stop<last && rest>.5 && dt>0 && player.hp>0 && d<SHY && !player.debugFlight) {
          from.copy(at); dart=1e-4; side=stop%2 ? -1 : 1;
          time=.42+hypot(stops[stop+1].x-at.x,stops[stop+1].z-at.z)/24;
          sword.sound('dart',at,1);
        }
        if(dart) {
          dart=min(1,dart+dt/time);
          const to=stops[stop+1], u=ease(dart), bow=sin(PI*u);
          way.copy(to).sub(from); const l=hypot(way.x,way.z);
          at.x=from.x+way.x*u-way.z/l*bow*3*side; at.z=from.z+way.z*u+way.x/l*bow*3*side;
          at.y=height(at.x,at.z)+HOVER+.55*bow;
          if(dart>=1) { stop++; dart=0; rest=0; at.copy(to); lean(at); }
        }
      }
      // It turns faster while it is afraid, and once more round whoever has caught it.
      wild+=((dart ? 1 : crown && crown<1 ? 1.1 : 0)-wild)*k(dart ? 9 : 2.2);
      uniforms.uTurn.value+=dt*(3.1+6.5*wild); uniforms.uRise.value+=dt*(.1+.2*wild);
      const head=V(at.x,at.y+(taken ? 0 : .09*sin(clock*2.2)),at.z);
      if(taken && crown && crown<4.2) {
        crown+=dt;
        const near=ease(min(1,crown/.7));
        if(crown<2.2) { at.x+=(player.x-at.x)*k(4*near); at.z+=(player.z-at.z)*k(4*near); at.y=height(at.x,at.z)+HOVER; lean(at); }
        uniforms.uWide.value+=(2.3-uniforms.uWide.value)*k(5);
        uniforms.uFall.value=max(0,min(1,(crown-1.9)/2.3));
        if(uniforms.uFall.value>0 && uniforms.uFall.value<1) wild*=exp(-3*dt);
      }
      beat+=dt;
      if(beat>BEAT) {
        const steps=min(PAST,floor(beat/BEAT));
        beat-=steps*BEAT;
        for(let n=0;n<steps;n++) { for(let i=PAST-1;i>1;i--) past[i].copy(past[i-1]); past[1].copy(past[0]); }
      }
      past[0].copy(head);
      uniforms.uGem.value.copy(head); uniforms.uDay.value=day;
      uniforms.uLit.value+=((taken ? 0 : 1)-uniforms.uLit.value)*k(taken ? .9 : 4);
      gem.group.position.copy(head); shine.position.copy(head);
      shine.material.opacity=.22*uniforms.uLit.value*(1+.8*wild);
      pools.forEach((p,i)=>{
        const goal=!taken && i===stop && !dart ? .95 : 0;
        p.uniforms.uK.value+=(goal-p.uniforms.uK.value)*k(5);
        p.mesh.visible=p.uniforms.uK.value>.01;
      });
      tail.visible=wild>.03 && !taken;
      threads.forEach(({points,uniforms},i)=>{
        points.visible=i<stop && !taken;
        uniforms.uTime.value=clock;
      });
      const { uA,uB,uK,uTime }=pillar.uniforms, back=past[PAST>>1];
      uA.value.set(head.x,head.y-HOVER,head.z); uB.value.set(back.x,back.y+5.4,back.z);
      uTime.value=clock*3; uK.value=.42*uniforms.uLit.value*(1.35-.35*day);
      gem.update(dt,taken ? 0 : 1);
      if(!taken || crown && crown<2.4) {
        rustle-=dt;
        if(rustle<0 && d<20) { rustle=.16+.12*Math.random(); sword.sound('rustle',at,(1-d/20)*(.55+.6*wild)); }
      }
    }
  };
  put(0);
  return place;
}
