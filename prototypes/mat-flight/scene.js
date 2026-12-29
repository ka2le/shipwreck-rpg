import * as THREE from 'three';
import { clamp } from '../../shared/walk.js';
import { createGrove } from '../valley-sword-01/environment/grove.js';
import { lerp } from '../valley-01/util.js';
import { offset, ease, length as shortLength, levels, impactTime, newFlight } from './flight.js';
import { routes } from './routes.js';
import { monsterGrove } from './monster-grove.js';
import { snowPeaks } from './snow-peaks.js';
import { coralReef } from './coral-reef.js';
import { candyLand } from './candy-land.js';
import { createMat } from './mat.js';
import { createOpenings } from './openings.js';
import { createRibbon } from './ribbon.js';
import { createCelebration } from './celebration.js';
import { createMatWildlife, wildlifeClearings } from './wildlife.js';
import { createLandmarks } from './landmarks.js';
import { createUnderstory, spring } from './understory.js';
import { clearDay, thinHaze } from './daylight.js';
import { beat, view } from './shine.js';
import { sharpness } from './pixels.js';

// Whatever is drawn in here. The valley's first walk lies behind the mountains, a mere stock of plants.
function drawn(root,list=[]) {
  if(root.name==='first-walk') return list;
  if((root.isMesh || root.isPoints || root.isLine) && !root.name.startsWith('shadow-c')) list.push(root);
  for(const child of root.children) drawn(child,list);
  return list;
}

// Draws the parts of a landscape once, a few at a time, into a corner nobody sees. Whatever a graphics card
// puts off until it is first needed has then happened before the riders get there. The target poses as a
// headset's, because only then does every material use the same program as on the canvas.
function rehearsal(renderer) {
  const corner=new THREE.WebGLRenderTarget(8,8), eye=new THREE.PerspectiveCamera(60,1,.08,4200);
  corner.isXRRenderTarget=true;
  corner.texture.colorSpace=THREE.SRGBColorSpace;
  const stage=31; // a layer of its own: the reef and the candy keep what stands still on layer 1
  eye.layers.set(stage);
  function show(scene,parts,firstShadow) {
    const undo=[], set=(o,k,v)=>{ if(o[k]!==v) { undo.push([o,k,o[k]]); o[k]=v; } };
    for(const o of parts) {
      o.layers.enable(stage);
      set(o,'frustumCulled',false);
      if(o.isInstancedMesh && o.instanceMatrix.count) set(o,'count',1);
      for(let p=o;p;p=p.parent) set(p,'visible',true);
    }
    // The tiny warm-up draws only need the shader and its buffers. Rebuilding
    // the valley's entire shadow map for each one starves the visible flight.
    const target=renderer.getRenderTarget(), shadows=renderer.shadowMap.needsUpdate;
    try {
      renderer.shadowMap.needsUpdate=firstShadow;
      renderer.setRenderTarget(corner);
      renderer.render(scene,eye);
    } finally {
      renderer.setRenderTarget(target);
      renderer.shadowMap.needsUpdate=shadows;
      for(const [o,k,v] of undo.reverse()) o[k]=v;
      for(const o of parts) o.layers.disable(stage);
    }
  }
  const whole=o=>{ while(o.parent && !o.parent.isScene) o=o.parent; return o; };
  // The riders and the animals are guests: they come over for a moment while another landscape is on the screen.
  return async (scene,parts,met,at,dressed,pause)=>{
    // The first pass must allocate a depth texture for each shadow sampler.
    let firstShadow=false;
    scene.traverse(o=>{
      if(!o.isLight) return;
      o.layers.enable(stage);
      if(o.castShadow && !o.shadow.map) firstShadow=true;
    });
    eye.position.copy(at);
    eye.position.y+=2;
    for(let i=0,n;i<parts.length;i+=n) {
      const group=whole(parts[i]), home=group.parent;
      // A new material may cost the graphics card 50 ms, so it comes alone.
      for(n=0;n<6 && i+n<parts.length && met.has(parts[i+n].material) && whole(parts[i+n])===group;) n++;
      n||=1;
      met.add(parts[i].material);
      if(home!==scene) scene.add(group);
      try { dressed(()=>show(scene,parts.slice(i,i+n),firstShadow && i===0)); }
      finally { if(home!==scene) home ? home.add(group) : group.removeFromParent(); }
      await pause();
    }
  };
}

export async function createScene(canvas) {
  const touch=matchMedia('(pointer:coarse)').matches;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(54,1,.08,4200);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  const pixels=sharpness(renderer,camera,touch);

  // The valley warms up its own look on the way. Every course is prepared as a whole further down.
  const {compile,render}=renderer;
  renderer.compile=()=>new Set();
  renderer.render=()=>{};
  let env;
  const clearings=wildlifeClearings.map(([s,side,r])=>{
    const yaw=routes.forest.heading(s), p=routes.forest.at(s);
    return {x:p.x+side*Math.cos(yaw),z:p.z-side*Math.sin(yaw),r,shade:0};
  });
  const world=await createGrove({
    scene,renderer,quality:'phone',seed:17653,clearings,flightStart:routes.forest.at(0),
    populate(resources) {
      env={...resources,touch,clearings:wildlifeClearings};
      return {update(){},dispose(){}};
    }
  });
  world.look({sky:5.2,sun:7,exposure:1.08});
  clearDay(scene);
  let since=0, active, selected;
  // Lets the course on the screen draw a picture before the work goes on.
  env.breathe=()=>new Promise(done=>{
    const on=()=>setTimeout(()=>{ since=performance.now(); done(); },0);
    active && !document.hidden ? requestAnimationFrame(on) : on();
  });
  env.bough=scene.getObjectByName('canopy');
  env.thaw=spring(scene,env.shared);
  const wildlife=await createMatWildlife(env,camera);
  wildlife.group.removeFromParent(); // the animals travel from course to course with the riders
  Object.assign(renderer,{compile,render});
  async function valleyForest() {
    const understory=createUnderstory(env);
    await env.breathe();
    const landmarks=createLandmarks(env);
    return {scene,update(s,time,dt,camera) {
      world.update(time,dt,camera,routes.forest.at(s+20));
      thinHaze(env.shared);
      understory.update(s,time,dt,camera);
      landmarks(camera);
    }};
  }
  const mat=createMat(), ribbon=createRibbon(), festival=createCelebration(), troupe=[mat.root,ribbon.root,festival.root,wildlife.group];
  const rehearse=rehearsal(renderer);

  // Build each landscape once, on first selection. The two riders and the
  // renderer travel with us between landscapes.
  const worlds={}, pending={}, rests={}, known=new Set();
  const untouched=m=>!m.fog && !m.lights && !m.isMeshStandardMaterial && !m.isMeshLambertMaterial && !(m.transparent && m.side===THREE.DoubleSide && !m.forceSinglePass);
  const make={forest:valleyForest,weave:monsterGrove,rush:snowPeaks,reef:coralReef,candy:candyLand};
  const usual={tone:renderer.toneMapping,exposure:renderer.toneMappingExposure};
  // A course may bring its own way of turning light into colours: look:{tone, exposure}.
  const dress=land=>{ const {tone,exposure}=land?.look ?? usual; renderer.toneMapping=tone; renderer.toneMappingExposure=exposure; };
  const dressed=land=>work=>{ dress(land); try { return work(); } finally { dress(active); } };
  // Only the chosen course spends time on the GPU. Rapid taps can suspend
  // a build midway. Picking it again resumes at the same step, without polling.
  const waiting=new Map(), busy=new Set();
  const turns=level=>async()=>{
    await env.breathe();
    while(level!==selected) await new Promise(resolve=>waiting.set(level,resolve));
  };
  // Compiles whatever is new to a landscape and draws it once out of sight, one material at a time.
  async function warm(land,parts,at,pause) {
    const as=dressed(land), tone=(land.look ?? usual).tone, fresh=parts.filter(o=>!land.warm.has(o));
    const rest=()=>performance.now()-since>12 && pause(); // a pause, if the last one was long ago
    for(const o of fresh) {
      land.warm.add(o);
      const m=o.material, key=[m.uuid,!!o.isInstancedMesh,!!o.instanceColor,o.receiveShadow].join();
      // What neither light nor fog touches keeps the program it has. If it got another one here, the course
      // on the screen would use that at once and stand still until it was ready.
      if(land.keys.has(key) || known.has(key) && untouched(m) && (tone===(active?.look ?? usual).tone || !m.toneMapped)) continue;
      land.keys.add(key);
      known.add(key);
      as(()=>renderer.compile(o,camera,land.scene));
      await rest();
    }
    // Ask every program itself. compileAsync asks for the one a material used last, and for the riders and
    // the animals that is soon the one of the course on the screen again.
    while(renderer.info.programs.some(p=>!p.isReady())) await new Promise(done=>setTimeout(done,16));
    await pause();
    await rehearse(land.scene,fresh,land.met,at,as,rest);
  }
  // What the first picture shows, on any screen.
  const eye=new THREE.PerspectiveCamera(100,1.9,.08,4200), sight=new THREE.Frustum();
  function opening(land,level) {
    const {at,heading}=routes[level], yaw=heading(0);
    eye.position.copy(at(0)).add(new THREE.Vector3(Math.sin(yaw)*6,2,Math.cos(yaw)*6));
    eye.rotation.set(0,yaw,0);
    eye.updateMatrixWorld();
    land.update(0,0,0,eye,shortLength);
    land.openings(newFlight({level}),0);
    land.scene.updateMatrixWorld();
    sight.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
    return drawn(land.scene).filter(o=>{
      for(let p=o;p;p=p.parent) if(!p.visible) return false;
      return !(o.isInstancedMesh && !o.count) && (!o.frustumCulled || sight.intersectsObject(o));
    });
  }
  // The chosen course is there as soon as its first picture is complete.
  function prepare(level) {
    selected=level;
    waiting.get(level)?.();
    waiting.delete(level);
    pending[level]??=(async()=>{
      const pause=turns(level), mine={...env,breathe:pause}, route=routes[level];
      busy.add(level);
      try {
        const land=await make[level](mine);
        await pause();
        land.openings=await createOpenings(land.scene,mine,route,levels.find(l=>l.id===level).longTurns,land.obstacle);
        await wildlife.prepare(level,pause);
        await pause();
        Object.assign(land,{warm:new WeakSet(),keys:new Set(),met:new Set()});
        await warm(land,[...opening(land,level),...troupe.flatMap(root=>drawn(root))],route.at(0),pause);
        worlds[level]=land;
        rests[level]=finish(level,land,route.at(0));
      } catch(error) {
        busy.delete(level);
        delete pending[level];
        throw error;
      }
    })();
    return pending[level];
  }
  // The rest of a course follows while the child looks around or is already flying: what comes into view
  // farther on, and the animals who live there, one by one.
  async function finish(level,land,at) {
    const pause=turns(level);
    try {
      await warm(land,drawn(land.scene),at,pause);
      await wildlife.complete?.(level,{pause,warm:()=>warm(land,drawn(wildlife.group),at,pause)});
    } catch(error) { console.warn('Part of a course is missing',level,error); } finally { busy.delete(level); }
  }
  function select(level) {
    active=worlds[level];
    dress(active);
    active.scene.add(...troupe);
    renderer.shadowMap.needsUpdate=true;
  }
  function restore() {
    // Three re-uploads ordinary buffers. Maps baked into render targets
    // must be drawn again, including the ones for previously visited courses.
    for(const land of Object.values(worlds)) land.scene.userData.restoreShadows?.();
    renderer.shadowMap.needsUpdate=true;
    dress(active);
  }

  // The part of the screen left free for the riders before and after a
  // flight, in CSS pixels. The interface reports it whenever it lays out.
  let free=null;
  const star={x:innerWidth/2,y:innerHeight/2}, spot=new THREE.Vector3();
  // What the friends feel: since when they cheer for a star or have missed one, and where they look.
  const mood={index:0,clock:0,cheered:-9,missed:-9,look:0,up:0,trouble:false};
  function draw(flight,time,dt,{party=null}={}) {
    const {distance:s,turns,level,length}=flight;
    pixels.begin(s>0 && s<length && !busy.has(level));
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
    beat.value=time;
    // The first star comes into view as the friends turn to fly.
    const goal=active.openings({...flight,distance:s-40*cover},time);

    // Independent chase camera. Let the mat lead a turn, then follow it
    // through the opening. The camera, too, ducks under the ship's beams.
    const down=gate?.dir==='Down' ? ease((30-(gate.s-s))/12) * ease((gate.s-s)/12) : 0;
    let lift=0;
    for(const g of turns) if(g.dir==='Up') lift+=ease((s-g.s+33)/10)*ease((g.s+8-s)/14);
    let duck=valley?ease((s-114)/10)*(1-ease((s-153)/9)):0;
    for(const g of turns) if(g.dir==='Down' && (!valley || g.s>shortLength)) duck+=ease((s-g.s+10)/9)*ease((g.s+10-s)/6);
    let arch=0;
    for(const g of turns) if(g.x && (!valley || g.kind==='tree')) arch+=ease((s-g.s+6)/7)*(1-ease((s-g.s-5)/6));
    const falls=valley?ease((s-65)/12)*(1-ease((s-78)/10)):0;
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
    // On a narrow screen, look around the riders at nearby animals while
    // keeping the centre of the mat in view. Ease back for each opening.
    const pan=wildlife.glance?.(level,s) ?? 0;
    let aim=yaw+arc*.36-falls*(.23+.26*portrait)+portrait*pan*(reduced?.5:1);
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
    active.update(s,time,dt,camera,length);
    wildlife.update(level,s,time,dt,camera);
    renderer.render(active.scene,camera);
    pixels.end();
  }
  return {draw,prepare,restore,star,whole:level=>rests[level],frame(rect){ free=rect; }};
}
