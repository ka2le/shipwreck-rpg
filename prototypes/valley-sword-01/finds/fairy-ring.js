import * as T from 'three';
import { halo, motes } from './light.js';
import { inwardStep, STEP_TIME } from './ring-step.js';

const {abs,cos,hypot,sin,PI}=Math;
const RADIUS=1.65, FORGE=5, END=STEP_TIME+FORGE, GRACE=1;
const ease=T.MathUtils.smoothstep;

// Try dry, clear ground ahead first. Test the walk to the centre as well
// as the rim. A good patch across a cliff, trunk or pool is no use.
export function ringSite({player:p,world,height,terrain,constrain,clearPath,sky,targets,obstacles,practice}) {
  const floor=height(p.x,p.z);
  if(p.debugFlight || p.steady===false || p.scale<.99 || abs(p.y-1.62-floor)>1) return;
  function free(x,z) {
    const q=constrain(x,z);
    return hypot(q.x-x,q.z-z)<.1 && terrain.pond(x,z)>.94 && !(world.land?.breaker?.within(x,z)>0);
  }
  const bodies=targets.concat(obstacles).filter(t=>t.hp!==0 && t.bodyRadius!==0);
  // In the grove the first patch is under a low branch. Put the practice
  // circle a step beyond it so the walker can see the suspended wreckage.
  const distances=practice?.active==='fairy-ring' ? [8.5,6.8,5.25,4] : [6.8,5.25,8.5,4];
  for(const angle of [0,.24,-.24,.5,-.5,.87,-.87,1.32,-1.32,1.85,-1.85,2.4,-2.4,PI]) {
    const a=angle+p.yaw;
    for(const d of distances) {
      const dx=-sin(a)*d,dz=-cos(a)*d,x=p.x+dx,z=p.z+dz,y=height(x,z);
      if(!free(x,z) || abs(y-floor)>d*.68 || !sky.clear(x,z,RADIUS) ||
        !clearPath(p.x,p.z,x,z) || bodies.some(t=>hypot(t.x-x,t.z-z)<(t.bodyRadius ?? .3)+RADIUS)) continue;
      let ok=true,last=floor;
      for(let i=1;i<=16;i++) {
        const u=p.x+dx*i/16,v=p.z+dz*i/16,h=height(u,v);
        if(!free(u,v) || abs(h-last)>.49 || h>floor+(y-floor)*i/16+.92 ||
          bodies.some(t=>hypot(t.x-u,t.z-v)<(t.bodyRadius ?? .3)+.32)) { ok=false;break; }
        last=h;
      }
      if(!ok) continue;
      for(let i=0;i<12;i++) {
        const u=x+cos(i*PI/6)*RADIUS,v=z+sin(i*PI/6)*RADIUS;
        if(!free(u,v) || abs(height(u,v)-y)>1.05) { ok=false; break; }
      }
      if(ok) return {x,y,z};
    }
  }
}

// The gills shine through the margin. Fine radial ridges from underneath
// continue onto the cap. A single instanced mesh grows the entire circle.
function mushroom() {
  const profile=[
    [0,-.08,0x263742],[.072,-.07,0x485367],[.05,.11,0x9abaaa],[.034,.32,0xc3ebcc],
    [.05,.4,0xfffedd],[.09,.38,0xc9f9ee],[.205,.34,0x86ffe2],[.246,.33,0xffffda],
    [.236,.36,0xbbffed],[.2,.43,0x45e6d9],[.16,.5,0x1e8ca3],[.08,.54,0x305482],[0,.557,0x68b4ad]
  ];
  const geometry=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),36);
  const points=geometry.attributes.position,colours=[];
  for(let i=0;i<points.count;i++) {
    const j=i%profile.length,a=Math.floor(i/profile.length)*PI/18;
    const gill=j===6 || j===7;
    points.setY(i,points.getY(i)+(j>=5 ? .008*sin(3*a)+.008*cos(5*a) : 0));
    points.setX(i,points.getX(i)+Math.max(0,points.getY(i))**2*.26);
    const c=new T.Color(profile[j][2]).multiplyScalar(gill ? 1+.43*cos(18*a) : 1);
    colours.push(c.r,c.g,c.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  return geometry;
}

// Threads of light wind up from the mushrooms. Leave the air between
// them clear so the player can watch the storm moving beyond the circle.
function veil() {
  const mesh=new T.Mesh(new T.CylinderGeometry(2.15,RADIUS,2.65,72,1,true),new T.ShaderMaterial({
    side:T.BackSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{time:{value:0},shine:{value:0},finish:{value:0}},
    vertexShader:`
      varying vec2 at;
      void main(){ at=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`
      uniform float time,shine,finish;
      varying vec2 at;
      void main(){
        float u=6.2831853*at.x,h=at.y;
        float wave=sin(5.*u-time*2.+h*3.)*.03+sin(u*3.+time*1.65)*.065;
        float rays=pow(.5+.5*cos(u*18.+h*2.+wave*4.),12.);
        float thread=abs(h-.45-wave-.18*sin(2.*u+time*1.8));
        float light=.014+.16*rays*(1.-h)+.07*exp(-thread*35.)+.56*exp(-thread*440.);
        vec3 hue=mix(vec3(.24,1.,.86),vec3(1.,.78,.26),finish);
        gl_FragColor=vec4(hue,shine*light*(1.-smoothstep(.64,1.,h)));
        #include <colorspace_fragment>
      }`
  }));
  mesh.position.y=1.22;
  return mesh;
}

export function fairyRing(ctx) {
  const {scene,gear,player,height}=ctx;
  const group=new T.Group(),caps=new T.InstancedMesh(mushroom(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),36);
  const mist=motes({count:116,radius:1.75,height:2.55,rise:.36,colour:0xb5fff7,size:.041,swirl:.66});
  const soul=halo(0x66ffcb,4.7,.26);
  group.name='Mushroom circle';
  const ward=veil();
  group.add(caps,mist.points,soul,ward);
  scene.add(group);
  const stem=new T.Object3D();
  const lamps=Array.from({length:18},(_,i)=>{
    const light=halo(i%3 ? 0x6dffe4 : 0xe9ffb7,1.45,.5);
    group.add(light);
    return light;
  });
  let ready,spot,age,search,step,time,grace;
  function reset() {
    group.visible=false;
    spot=null;
    ready=[];
    ward.visible=false;
    step=null;
    age=search=time=grace=0;
  }
  reset();
  function start() {
    spot=ringSite(ctx) ?? null;
    if(!spot) return;
    group.visible=true;
    group.position.copy(spot);
    soul.position.y=.57;
    lamps.forEach((lamp,i)=>{
      const a=i*PI/9,r=RADIUS+.09*sin(i*14);
      const x=r*cos(a),z=r*sin(a);
      lamp.position.set(x,height(spot.x+x,spot.z+z)-spot.y,z);
    });
    ctx.sword.call('life',spot,1.2);
  }
  function storm() {
    if(step) return;
    reset();
    ready=gear.ready();
    if(ready.length) start();
  }
  // Only the feet are bound. Looking remains live, even when a creature
  // or a gust tries to push the walker between movement and rendering.
  function hold() {
    if(!step) return;
    Object.assign(player,step.anchor);
    player.vx=player.vz=0;
  }
  function update(dt) {
    if(!player.hp || !(dt>0)) return;
    grace=Math.max(0,grace-dt);
    if(!ready.length) return;
    // On a wave, a tiny garden or an exposed ledge, wait for the next
    // safe patch. A later storm renews a missed circle near the walker.
    if(!spot) {
      search-=dt;
      if(search>0) return;
      search=.6;
      start();
      if(!spot) return;
    }
    age+=dt;
    const d=hypot(player.x-spot.x,player.z-spot.z);
    if(step) {
      if(time<STEP_TIME) step.advance(time+dt);
      time+=dt;
      hold();
      if(time>=END) {
        ctx.sword.call('life',spot,.9);
        reset();
        grace=GRACE;
        return;
      }
    } else if(d<RADIUS && !player.debugFlight && !ctx.bites?.captured &&
      player.scale>=.99 && abs(player.y-1.62-height(player.x,player.z))<.72) {
      step=inwardStep(ctx,spot);
      // Commit at contact. A reset, pause or reload can neither take away
      // the prize nor run the spending step again.
      if(!gear.forge(ready).length) { reset(); return; }
      ctx.footing?.release();
      hold();
      ctx.sword.sound('drawn',spot);
      ward.visible=true;
    }
    const fade=ease(time,END-.5,END),finish=ease(time,END-1.6,END-.68);
    group.visible=d<85;
    if(!group.visible) return;
    const flash=step ? Math.exp(-3*time)+.62*finish : 0;
    ward.material.uniforms.time.value=ctx.reduced ? 0 : time;
    ward.material.uniforms.shine.value=ease(time,0,.24)*(1-fade);
    ward.material.uniforms.finish.value=finish;
    soul.material.opacity=(.25+flash*.45)*(1-fade);
    mist.uniforms.uTime.value=age;
    mist.uniforms.uK.value=((step ? 2.8 : 1.15)+flash*6)*(1-fade);
    for(const [i,lamp] of lamps.entries()) {
      const k=T.MathUtils.smoothstep(age-i*.023,0,.49)*(1-fade);
      const size=(1.1+.34*cos(i*4.3))*k;
      lamp.material.opacity=(.47+.14*sin(age*4+i*.52)+flash*.4)*k;
      for(let side=0;side<2;side++) {
        stem.rotation.set(.13*sin(i),i*2.7+side,.19*cos(i*7));
        stem.scale.setScalar(size*(side ? .53 : 1));
        stem.position.copy(lamp.position);
        if(side) {
          stem.position.x+=.28*sin(i*1.72);
          stem.position.z+=.28*cos(i*1.72);
        }
        stem.position.y=height(spot.x+stem.position.x,spot.z+stem.position.z)-spot.y;
        if(!side) lamp.position.y=stem.position.y+.38*size;
        stem.updateMatrix();
        caps.setMatrixAt(i*2+side,stem.matrix);
      }
    }
    caps.instanceMatrix.needsUpdate=true;
    caps.boundingSphere=null;
  }
  return {storm,reset,update,hold,
    get locked() { return !!step; },
    get stepping() { return !!step && time<STEP_TIME; },
    get safe() { return !!step || grace>0; },
    get progress() { return Math.max(0,time-STEP_TIME)/FORGE; },
    get remaining() { return step ? Math.min(FORGE,END-time) : 0; },
    get rate() {
      // The approach and the protected exit absorb both changes of speed.
      // The full five seconds between them stay at eight percent.
      return 1-.92*(step ? ease(time,0,.23) : ease(grace,GRACE-.34,GRACE));
    },
    covers:(x,z,r)=>!!spot && hypot(x-spot.x,z-spot.z)<RADIUS+r+.3,
    state() { return {spot,ready,spent:!!step,locked:this.locked,stepping:this.stepping,
      safe:this.safe,rate:this.rate,time,remaining:this.remaining,grace}; },
    dispose() {
      group.removeFromParent();
      caps.dispose();
      for(const child of group.children) {
        if(!child.isSprite) child.geometry.dispose();
        child.material.dispose();
      }
    }
  };
}
