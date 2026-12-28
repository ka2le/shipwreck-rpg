// The gates between the old trees and the walk through them. Out in the valley a gap shows the snow hollow to whoever has
// passed it from the trail and looks back. In the hollow the gaps show the valley, each at a place of its own. Only one
// of these places can be there in full, so the valley follows the walker from gate to gate behind closed ice.
import * as T from 'three';
import { smooth } from '../../valley-01/util.js';
import { loadTree } from '../environment/trees/assets.js';
import { species } from '../environment/trees/species.js';
import { timber } from '../environment/trees/light.js';
import { AWAY, GATES, crossed, gate, inHollow, local, nearest, place } from './places.js';
import { createHollow } from './hollow.js';
import { spill } from './spill.js';
import { across, cover, createView } from './view.js';
import { inner, outer } from './pane.js';
import { choose, waymarks } from './choice.js';
import { voice } from './voice.js';

const { cos, exp, hypot, max, min, sin }=Math;
const NEAR=150;            // metres from which the hollow is prepared
const FAR=[25,33];         // where the snow in a gap can no longer be told from the wood
const SHUT=.18;            // how far the ice of an open gate has melted while nothing stands behind it yet
const PATIENCE=15;         // seconds
// The unseen pictures of a place that has just been gathered: how many metres they reach, and how far round they look.
const REACH=[[9,0],[26,0],[60,0],[140,0],[400,0],[4200,0],[90,1.6],[90,3.1],[90,-1.6]];
const paintings=import.meta.glob('./views/*.webp',{ eager:true,query:'?url',import:'default' });

export function createPortals({ scene,world,renderer,quality,shared,sound,pose,seed,open=[] }) {
  const view=createView(renderer), eye=new T.PerspectiveCamera(), beyond=new T.PerspectiveCamera(), aside=new T.PerspectiveCamera(), marks=waymarks(open), say=voice(sound);
  const valley={ height:world.height,constrain:world.constrain,loose:world.loose }, L={}, P={}, ghost={ x:0,y:0,z:0 };
  const group=new T.Group(); group.name='gates'; scene.add(group);
  let hollow=null, building=null, disposed=false, ways=[], inside=false;
  let here=null, came=null;                         // the gate the valley is gathered around, and the one last walked through
  let arrived=false, leaving=false, calm=0, idle=0, stirred=0, waited=0, carry=()=>{}, turned=()=>{}, moved=()=>{}, parted=()=>{};
  const chill={ value:0 };                          // 1 for somebody who stands in the moonlight
  const y0=g=>g.y ??= valley.height(g.x,g.z);
  const outside=(g,u,v)=>{ const { x,z }=place(g,u,v,P); return valley.height(x,z)-y0(g); };
  const passable=g=>inside && g===here && arrived && ways[g.at]?.melt>.6;

  // ---- one ground for the feet, wherever they are ----
  {
    let on='soil';
    const soft=(x,z,to)=>{ const r=.13; to.x=(hollow.floor(x+r,z)-hollow.floor(x-r,z))/(2*r); to.z=(hollow.floor(x,z+r)-hollow.floor(x,z-r))/(2*r); return to; };
    const keep=(x,z)=>{ const q=hollow.constrain(x-AWAY,z); q.x+=AWAY; return q; };
    const own={ soil:(x,z)=>hollow.floor(x-AWAY,z),floor:(x,z)=>hollow.floor(x-AWAY,z),level:()=>-1e4,lean:(x,z,feet,to={})=>soft(x-AWAY,z,to),
      beaten:()=>true,near:()=>true,free:()=>true,fit:keep,walk:keep,fall:keep };
    const loose=Object.create(valley.loose,{ on:{ get:()=>on } });
    for (const [name,there] of Object.entries(own)) loose[name]=(...a)=>{
      if (inHollow(a[0])) { on='soil'; return there(...a); }
      const r=valley.loose[name](...a); on=valley.loose.on; return r;
    };
    world.loose=loose;
    world.height=(x,z)=>inHollow(x) ? hollow.floor(x-AWAY,z) : valley.height(x,z);
    world.constrain=(x,z,ox,oz)=>inHollow(x) ? keep(x,z) : valley.constrain(x,z,ox,oz);
  }

  // ---- making the hollow, a little in every frame ----
  const pause=()=>new Promise(r=>document.hidden ? setTimeout(r,30) : requestAnimationFrame(r));
  async function build() {
    const files=await Promise.all(GATES.map(g=>loadTree(species[g.form])));
    const run=createHollow({ shared,quality,seed,outside,open:passable });
    // A slow machine gets the same share of its time, not of its frames, or it would never be done.
    let s, share=4;
    for (let t=performance.now(); !(s=run.next()).done;) if (performance.now()-t>share) {
      const from=performance.now(); await pause();
      t=performance.now(); share=max(4,min(24,(t-from)*.22));
    }
    if (disposed) { s.value.dispose(); return; }
    const land=s.value, made=[], loader=new T.TextureLoader();
    for (const [i,g] of GATES.entries()) {
      await pause();
      const { limb,gap }=land.raise(g,files[i]), { material }=files[i].wood, y=y0(g);
      const bark=timber({ material:material.clone() },shared,90), foot=new Float32Array([0,0,g.snow ? 1 : 0]);
      limb.setAttribute('aFoot',new T.InstancedBufferAttribute(foot,3));
      const arm=new T.InstancedMesh(limb,bark,1);
      arm.setMatrixAt(0,new T.Matrix4().makeRotationY(g.turn).setPosition(g.x,y,g.z));
      arm.computeBoundingSphere(); arm.castShadow=arm.receiveShadow=true; arm.name='gate-bough';
      const out=outer(gap,g,y,view.uniforms,shared), snow=spill(g,y,outside,shared,quality);
      let painting=null;
      const url=paintings[`./views/${g.id}.webp`];
      if (url) { painting=await loader.loadAsync(url); painting.anisotropy=2; painting.wrapS=painting.wrapT=T.ClampToEdgeWrapping; }
      const back=inner(gap,g,view.uniforms,shared,painting);
      group.add(arm,out.mesh,snow.root); land.scene.add(back.mesh);
      back.mesh.visible=true;
      g.at=i;
      made.push({ g,arm,out,snow,back,box:gap.boundingBox.clone().expandByScalar(.05),melt:0,day:0 });
    }
    group.updateMatrixWorld(true);
    // Shaders are made by the driver on its own time, then everything is handed over in small helpings.
    const there=new T.PerspectiveCamera(100,1,.05,900);
    there.position.set(0,1.6,0); there.updateMatrixWorld();
    for (const w of made) w.out.mesh.visible=true;
    await Promise.all([renderer.compileAsync(land.scene,there),renderer.compileAsync(group,there,scene)]);
    for (const w of made) w.out.mesh.visible=false;
    if (disposed) return;
    for (let k=0; k<8; k++) {
      await pause();
      there.rotation.set(k>5 ? k===6 ? 1.2 : -1.2 : 0,k*Math.PI/3,0,'YXZ'); there.updateMatrixWorld();
      if (k===0) land.moon.shadow.needsUpdate=true;
      moonlit(()=>view.touch(land.scene,there));
    }
    ways=made; hollow=land;
    for (const w of ways) settle(w,1);
  }
  // The valley's shadows are only drawn anew when the valley is.
  function moonlit(render) {
    const { shadowMap }=renderer, was=shadowMap.needsUpdate, moon=hollow?.moon;
    shadowMap.needsUpdate=!moon || moon.shadow.needsUpdate;
    try { render(); } finally { shadowMap.needsUpdate=was; }
  }
  function prepare() { return building ??= build().catch(error=>{ console.warn('The gates stay shut.',error); }); }

  // ---- the ice in the gaps ----
  function settle(w,dt) {
    const awake=marks.has(w.g.id), k=1-exp(-dt/.5), mine=inside && w.g===here && arrived, clear=mine && !leaving;
    w.day+=((awake ? 1 : 0)-w.day)*k;
    w.melt=clear ? min(1,w.melt+dt/1.5) : awake ? max(SHUT,w.melt-dt/.9) : 0;
    const u=w.back.uniforms;
    u.uMelt.value=smooth(0,1,w.melt); u.uAwake.value=w.g===here && inside || w.back.uniforms.uPainting.value ? w.day : 0;
    u.uArrived.value=clear ? min(1,u.uArrived.value+dt/.6) : mine ? smooth(.2,.7,w.melt) : 0;
    hollow.lit(w.g.at,w.day);
  }

  // ---- stepping through ----
  function shift(from,to,dx,dy) {
    local(from,pose.x-(dx<0 ? AWAY : 0),pose.z,L); place(to,L.u,L.v,P);
    const a=to.turn-from.turn, s=sin(a), c=cos(a), { vx,vz }=pose;
    pose.x=P.x+(dx>0 ? AWAY : 0); pose.z=P.z; pose.yaw+=a; pose.y+=dy;
    pose.vx=vx*c+vz*s; pose.vz=vz*c-vx*s;
    carry(pose,dy); turned(a);
  }
  function step(ox,oz) {
    if (!hollow || pose.debugFlight || inside!==inHollow(ox)) return;
    if (!inside) {
      const { g,d }=nearest(pose.x,pose.z);
      if (d>4 || crossed(g,g,ox,oz,pose.x,pose.z)!==1) return;
      shift(g,g.home,1,-y0(g));
      inside=true; here=came=g; arrived=true; leaving=false; idle=0;
      const w=ways[g.at], fresh=marks.wake(g.id);
      w.melt=1; w.back.uniforms.uArrived.value=1;
      say.enter(fresh); moved({ into:true });
    } else {
      const g=here;
      if (!passable(g) || crossed(g,g.home,ox-AWAY,oz,pose.x-AWAY,pose.z)!==-1) return;
      shift(g.home,g,-1,y0(g));
      inside=false; world.behind?.(false);
      say.leave(); moved({ into:false });
      here=null;
    }
  }

  // ---- drawing ----
  const facing=new T.Vector3();
  const spot=(at,y)=>({ x:at.x,y,z:at.z,turn:at.turn });
  function update(time,dt,camera,flying) {
    const seen=inside ? 1 : 0;
    chill.value+=(seen-chill.value)*(1-exp(-dt/.22));
    if (inside) within(time,dt,camera); else without(time,dt,camera,flying);
  }
  function without(time,dt,camera,flying) {
    world.update(time,dt,camera,undefined,flying);
    const { g,d }=nearest(camera.position.x,camera.position.z);
    if (d<NEAR) prepare();
    if (hollow) for (const w of ways) {
      const { mesh,uniforms }=w.out;
      mesh.visible=false;
      w.snow.root.visible=hypot(w.g.x-camera.position.x,w.g.z-camera.position.z)<44;
      if (w.g!==g || d>FAR[1]) continue;
      const v=across(camera,spot(g,y0(g)),spot(g.home,0),eye);
      w.snow.update(time,view.scale(camera));
      say.near(d,v,dt);
      if (v<=0) continue;
      const part=cover(camera,w.box,mesh.matrixWorld);
      if (!part) continue;
      uniforms.uEye.value.set(local(g,camera.position.x,camera.position.z,L).u,camera.position.y-y0(g),v);
      uniforms.uClear.value=1-smooth(FAR[0],FAR[1],d);
      for (const o of ways) { o.back.mesh.visible=o!==w; look(o,eye); settle(o,dt); }
      hollow.scene.getObjectByName('snowfall').material.uniforms.uPx.value=view.scale(camera);
      moonlit(()=>view.draw(hollow.scene,eye,spot(g.home,0),-1,part));
      mesh.visible=true;
    }
    renderer.render(scene,camera);
  }
  function look(w,camera) { local(w.g.home,camera.position.x,camera.position.z,L); w.back.uniforms.uEye.value.set(L.u,camera.position.y,L.v); }

  function within(time,dt,camera) {
    eye.copy(camera,false); eye.position.x-=AWAY; eye.updateMatrixWorld();
    const next=choose(GATES.filter(g=>marks.has(g.id)),here,eye.position,camera.getWorldDirection(facing));
    // Before the land goes elsewhere the ice closes over the last of it.
    leaving=next!==here;
    if (leaving && ways[here.at].melt<=SHUT+.01) { here=next; arrived=leaving=false; calm=waited=0; parted(); }
    const w=ways[here.at];
    const v=across(eye,spot(here.home,0),spot(here,y0(here)),beyond);
    let part=null;
    if (v<0) part=cover(eye,w.box,w.back.mesh.matrixWorld);
    if (!arrived) {
      // Gather the land for somebody who stands before the gap and looks out.
      world.behind?.(true);
      local(here.home,eye.position.x,eye.position.z,L);
      place(here,max(-2.2,min(2.2,L.u)),max(-6,min(-.6,L.v)),P);
      beyond.position.set(P.x,y0(here)+1.62,P.z); beyond.rotation.set(0,here.turn+Math.PI,0); beyond.updateMatrixWorld();
      world.update(time,dt,beyond);
      // On a poor connection a tree may never come. Nobody is kept waiting for it.
      waited+=dt;
      calm=(world.settled?.() ?? true) || waited>PATIENCE ? calm+1 : 0;
      // Once it stands, small pictures send all of it to the graphics card, a little further each time.
      if (calm>1 && calm<=REACH.length+1) glance(...REACH[calm-2]);
      if (calm>REACH.length+1) { arrived=true; idle=stirred=0; world.behind?.(false); }
    } else if (part || (idle+=dt)>.25) {
      world.update(time,part ? dt : idle,beyond);
      idle=0;
    } else shared.uTime.value=time;
    ghost.x=beyond.position.x; ghost.y=beyond.position.y; ghost.z=beyond.position.z;
    for (const o of ways) { settle(o,dt); look(o,eye); o.back.mesh.visible=true; }
    if (arrived && stirred) glance(60,--stirred*T.MathUtils.degToRad(80));
    if (arrived && part) hide(()=>view.draw(scene,beyond,spot(here,y0(here)),1,part));
    hollow.scene.getObjectByName('snowfall').material.uniforms.uPx.value=view.scale(eye);
    say.within(dt,ways,eye);
    moonlit(()=>renderer.render(hollow.scene,eye));
  }
  function glance(reach,round) {
    aside.copy(beyond,false); aside.rotateOnWorldAxis(T.Object3D.DEFAULT_UP,round); aside.updateMatrixWorld();
    hide(()=>view.touch(scene,aside,reach));
  }
  // Nobody sees the hollow through a window through a window.
  function hide(render) {
    for (const w of ways) w.out.mesh.visible=false;
    render();
  }

  return {
    step,update,marks,chill,prepare,
    get inside() { return inside; },
    // Where the walker would be out in the valley. Its animals keep to that.
    get ghost() { return inside ? ghost : null; },
    get ready() { return !!hollow; },
    // An animal has come to the place behind the gap. It is made ready before anybody meets it.
    stir() { stirred=5; },
    // Who has to know: carry(pose,dy) and turned(angle) for what follows the body, moved({ into }) for the step
    // itself and parted() for the moment from which the hollow no longer leads back to where the walker came from.
    tell(on) { ({ carry=carry,turned=turned,moved=moved,parted=parted }=on); },
    // A place in the valley for somebody who comes back after a change of detail.
    outside(p) {
      if (!inside) return p;
      const { x,z }=place(came,0,2.4,P);
      return { x,z,yaw:came.turn+Math.PI,pitch:0 };
    },
    walk(...a) { say.walk(...a); },
    reset() {
      if (inside) say.hush();
      inside=false; here=null; arrived=false; chill.value=0; world.behind?.(false);
    },
    start(name) { const g=name?.startsWith('gate-') && gate(name.slice(5)); if (!g) return null; const { x,z }=place(g,0,-(g.from ?? 9),{}); return { x,z,yaw:g.turn+Math.PI,pitch:-.04 }; },
    state:()=>({ inside,ready:!!hollow,here:here?.id,arrived,calm,open:marks.list(),melt:ways.map(w=>+w.melt.toFixed(2)) }),
    hollow:()=>hollow,
    dispose() { disposed=true; view.dispose(); hollow?.dispose(); group.removeFromParent(); }
  };
}
