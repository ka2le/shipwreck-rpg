import * as THREE from 'three';
import { clamp } from '../../shared/walk.js';
import { createGrove } from '../valley-sword-01/environment/grove.js';
import { lerp } from '../valley-01/util.js';
import { offset, ease, length, levels, impactTime } from './flight.js';
import { routes } from './routes.js';
import { woodland } from './woods.js';
import { monsterGrove } from './monster-grove.js';
import { snowPeaks } from './snow-peaks.js';
import { coralReef } from './coral-reef.js';
import { candyLand } from './candy-land.js';
import { createMat } from './mat.js';
import { createOpenings } from './openings.js';
import { createRibbon } from './ribbon.js';
import { createCelebration } from './celebration.js';
import { clayTime } from './clay.js';
import { beat, view } from './shine.js';
import { sharpness } from './pixels.js';

// Draws the parts of a landscape once, a few at a time, into a corner nobody sees. Whatever a graphics card
// puts off until it is first needed has then happened before the riders get there. The target poses as a
// headset's, because only then does every material use the same program as on the canvas.
function rehearsal(renderer,breathe) {
  const corner=new THREE.WebGLRenderTarget(8,8), eye=new THREE.PerspectiveCamera(60,1,.08,4200);
  corner.isXRRenderTarget=true;
  corner.texture.colorSpace=THREE.SRGBColorSpace;
  eye.layers.set(1);
  function show(scene,parts,shadows) {
    const undo=[], set=(o,k,v)=>{ if(o[k]!==v) { undo.push([o,k,o[k]]); o[k]=v; } };
    for(const o of parts) {
      o.layers.enable(1);
      set(o,'frustumCulled',false);
      if(o.isInstancedMesh && !o.count) set(o,'count',1);
      for(let p=o;p;p=p.parent) set(p,'visible',true);
    }
    renderer.shadowMap.needsUpdate=shadows;
    renderer.setRenderTarget(corner);
    renderer.render(scene,eye);
    renderer.setRenderTarget(null);
    for(const [o,k,v] of undo.reverse()) o[k]=v;
    for(const o of parts) o.layers.disable(1);
  }
  return async (scene,at,dressed)=>{
    const parts=[];
    scene.traverse(o=>{ if(o.isLight) o.layers.enable(1); else if(o.isMesh || o.isPoints || o.isLine || o.isSprite) parts.push(o); });
    eye.position.copy(at);
    eye.position.y+=2;
    for(let i=0;i<parts.length;i+=5) {
      dressed(()=>show(scene,parts.slice(i,i+5),true));
      await breathe();
    }
  };
}

export async function createScene(canvas) {
  const touch=matchMedia('(pointer:coarse)').matches;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(54,1,.08,4200);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  const pixels=sharpness(renderer,camera,touch);

  // The valley lends its ground, water, noise and materials. It would also compile its own look on the way,
  // which nobody gets to see here.
  const {compile,render}=renderer;
  renderer.compile=()=>new Set();
  renderer.render=()=>{};
  let env;
  const start=routes.forest.at(0);
  const world=await createGrove({
    scene,renderer,quality:'phone',seed:17653,flightStart:start,
    clearings:[{x:start.x,z:start.z,r:700,shade:0}], // one great clearing: none of the deep wood's undergrowth
    populate(resources) {
      env={...resources,touch,clearings:[]};
      return {update(){},dispose(){}};
    }
  });
  Object.assign(renderer,{compile,render});
  world.look({sky:3.6,sun:6,exposure:1.08});
  env.breathe=()=>new Promise(done=>setTimeout(done,0));
  env.ahead=routes.forest.at;
  env.bough=scene.getObjectByName('canopy');
  const mat=createMat(), ribbon=createRibbon(), festival=createCelebration(), troupe=[mat.root,ribbon.root,festival.root];
  const rehearse=rehearsal(renderer,env.breathe);

  // Build each landscape once, on first selection. The two riders and the
  // renderer travel with us between landscapes.
  const worlds={}, pending={};
  const make={forest:env=>woodland(env,world),weave:monsterGrove,rush:snowPeaks,reef:coralReef,candy:candyLand};
  const usual={tone:renderer.toneMapping,exposure:renderer.toneMappingExposure};
  let active;
  // A course may bring its own way of turning light into colours: look:{tone, exposure}.
  const dress=land=>{ const {tone,exposure}=land?.look ?? usual; renderer.toneMapping=tone; renderer.toneMappingExposure=exposure; };
  const dressed=land=>work=>{ dress(land); try { return work(); } finally { dress(active); } };
  // Build in steps while the current landscape keeps flying. Safe to call again.
  function prepare(level) {
    return pending[level]??=(async()=>{
      const land=await make[level](env), route=routes[level], as=dressed(land), jobs=[];
      await env.breathe();
      land.openings=await createOpenings(land.scene,env,route,levels.find(l=>l.id===level).turns,land.obstacle);
      await env.breathe();
      eye.position.copy(route.at(0)); eye.position.y+=2;
      eye.rotation.set(0,route.heading(0),0);
      eye.updateMatrixWorld();
      land.update(0,0,0,eye);
      for(const part of [...troupe,...land.scene.children]) {
        if(part.isLight) continue;
        jobs.push(as(()=>renderer.compileAsync(part,camera,land.scene)));
        await env.breathe();
      }
      await Promise.all(jobs);
      await rehearse(land.scene,route.at(0),as);
      worlds[level]=land;
    })();
  }
  const eye=new THREE.PerspectiveCamera(60,1,.08,4200);
  function select(level) {
    active=worlds[level];
    dress(active);
    active.scene.add(...troupe);
    renderer.shadowMap.needsUpdate=true;
  }

  // The part of the screen left free for the riders before and after a
  // flight, in CSS pixels. The interface reports it whenever it lays out.
  let free=null;
  const star={x:innerWidth/2,y:innerHeight/2}, spot=new THREE.Vector3();
  // What the friends feel: since when they cheer for a star or have missed one, and where they look.
  const mood={index:0,clock:0,cheered:-9,missed:-9,look:0,up:0,trouble:false};
  function draw(flight,time,dt,{party=null}={}) {
    const {distance:s,turns,level}=flight;
    pixels.begin(s>0 && s<length);
    if(!active || active!==worlds[level]) select(level);
    const {at,heading}=routes[level], valley=level==='forest';
    const portrait=clamp((1.22-camera.aspect)/.75,0,1);
    const launch=1-ease(s/10), finish=ease((s-length+16)/16);
    const cover=launch+finish;
    const deck=valley?ease((s-210)/12)*(1-ease((s-266)/15)):0;
    const {x,y,lean,pitch}=offset(flight);
    const yaw=heading(s);
    const arc=heading(s+6)-heading(s-4);
    const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
    const center=at(s);
    // Let the mat bounce away from the obstacle before the next approach.
    const impact=1-flight.crash/impactTime;
    const kick=reduced ? 0 : Math.sin(impact*Math.PI*3)*(1-impact);
    const bank=(lean+clamp(arc*.18,-.16,.16))*(reduced?.5:1)+kick*.28;
    const bob=reduced?0:.066*Math.sin(2.4*time);
    mat.root.position.copy(center).addScaledVector(right,x);
    mat.root.position.y+=y+bob+Math.abs(kick)*.36;
    if(flight.crash) {
      const recoil=ease(impact*3)*.95;
      mat.root.position.x+=Math.sin(yaw)*recoil;
      mat.root.position.z+=Math.cos(yaw)*recoil;
    }
    mat.root.rotation.set(pitch+kick*.22+(reduced?0:.035*Math.sin(3*time)),yaw+cover*2.88+lean*.57,bank+.03*Math.cos(time*2.4),'YXZ');
    const gate=turns[flight.index], ahead=gate ? ease((34-gate.s+s)/9) : 0;
    if(flight.index===mood.index+1 && time-mood.clock<.5) mood.cheered=time;
    else if(flight.index<mood.index) mood.cheered=mood.missed=-9;
    const trouble=!!(flight.retry || flight.crash);
    if(trouble && !mood.trouble) mood.missed=time;
    const glide=1-Math.exp(-dt*5);
    mood.look+=((gate ? Math.sign(gate.x)*ahead : 0)-mood.look)*glide;
    mood.up+=((gate && !gate.x ? Math.sign(gate.y)*ahead : 0)-mood.up)*glide;
    Object.assign(mood,{index:flight.index,clock:time,trouble});
    mat.update(time,dt,bank,{look:mood.look*(1-cover),up:mood.up*(1-cover),wind:1-.65*cover,cheer:time-mood.cheered,oops:time-mood.missed,party,star:flight.index});
    ribbon.update(routes[level],s,time,{x,y,bob,stars:flight.index,total:turns.length,calm:reduced,fade:1-Math.min(1,cover*1.6)});
    clayTime(time);
    beat.value=time;
    const goal=active.openings(flight,time);

    // Independent chase camera. Let the mat lead a turn, then follow it
    // through the opening. The camera, too, ducks under the ship's beams.
    const down=gate?.dir==='Down' ? ease((30-(gate.s-s))/12) * ease((gate.s-s)/12) : 0;
    let lift=0;
    for(const g of turns) if(g.dir==='Up') lift+=ease((s-g.s+33)/10)*ease((g.s+8-s)/14);
    let duck=valley?ease((s-114)/10)*(1-ease((s-153)/9)):0;
    if(!valley) for(const g of turns) if(g.dir==='Down') duck+=ease((s-g.s+10)/9)*ease((g.s+10-s)/6);
    let arch=0;
    for(const g of turns) if(g.x && (!valley || g.kind==='tree')) arch+=ease((s-g.s+6)/7)*(1-ease((s-g.s-5)/6));
    const spring=valley?ease((s-65)/12)*(1-ease((s-78)/10)):0;
    camera.fov=lerp(56+20*portrait,48+29*portrait,cover);
    // Fit the turned mat with its tassels, some 3.8 metres across, and the
    // riders, 1.9 metres tall, inside the free part.
    const room=free ?? {left:0,top:innerHeight*.28,width:innerWidth,height:innerHeight*.5};
    const metre=Math.min(room.width/3.8,room.height/1.9);
    const portraitOf=innerHeight/(2*Math.tan(camera.fov*Math.PI/360)*metre);
    const d=lerp(4.5+.7*portrait,clamp(portraitOf,3,9),cover);
    // At altitude the trail can climb right out of frame. Drop behind
    // the mat on ascents and look down over it on a plunge.
    const climb=valley?0:(at(s+14).y-at(s-4).y)/18;
    const low=land=>land.eye ?? 1.53; // before and after a flight the friends stand against the sky
    const h=valley?lerp(2.83+.18*portrait-.86*deck-1.38*lift-1.75*duck-.86*arch+.48*duck*down,low(active),cover):
      lerp(clamp(2.25+.14*portrait-climb*4.4-.92*lift-1.26*duck-.38*arch,.91,4),low(active),cover);
    let aim=yaw+arc*.36-spring*(.23+.26*portrait);
    // Sight along the bend to the middle of the trail. The opening stays
    // on the correct side even where the lake curves the other way.
    if(gate && gate.s-s<33) {
      const toward=at(gate.s).sub(center), gap=gate.s-s;
      aim=lerp(aim,Math.atan2(-toward.x,-toward.z),ease((33-gap)/13)*ease(gap/9));
    }
    const lag=(flight.hidden?.28:.48)*(1-portrait*.68) * (1-deck*.5);
    camera.position.copy(center).addScaledVector(right,x*(1-lag));
    camera.position.x+=Math.sin(aim)*d;
    camera.position.z+=Math.cos(aim)*d;
    camera.position.y+=h+y*(1-lag*.72+(deck+duck)*lag*.72);
    const eye=lerp(.766-.05*portrait-.06*deck-.03*lift-.06*duck-.1*down*(1-portrait),
      (room.top+room.height/2+.42*metre)/innerHeight,cover);
    const tilt=Math.atan(h/d)-Math.atan((eye-.5)*2*Math.tan(camera.fov*Math.PI/360));
    camera.rotation.set(-tilt,aim,0,'YXZ');
    // Turned as they are, the mat reaches a little farther to the left.
    const shift=cover*(innerWidth/2-room.left-room.width/2-.2*metre);
    camera.setViewOffset(innerWidth,innerHeight,shift,0,innerWidth,innerHeight);
    camera.updateMatrixWorld();
    view.value=renderer.domElement.height*.5*camera.projectionMatrix.elements[5];
    // Half the free width, and the free height above and below the mat, in metres where the friends are.
    festival.update(party,{position:mat.root.position,camera,calm:reduced,wide:room.width/metre/2,
      high:room.height/2/metre+.42,low:room.height/2/metre-.42});
    if(goal && gate && gate.s-s>2) {
      goal.getWorldPosition(spot).project(camera);
      star.x=(spot.x*.5+.5)*innerWidth;
      star.y=(.5-spot.y*.5)*innerHeight;
    }
    active.update(s,time,dt,camera);
    renderer.render(active.scene,camera);
    pixels.end();
  }
  return {draw,prepare,star,has:level=>!!worlds[level],frame(rect){ free=rect; }};
}
