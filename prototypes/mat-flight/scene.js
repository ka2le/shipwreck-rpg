import * as THREE from 'three';
import { resolution, clamp } from '../../shared/walk.js';
import { createGrove } from '../valley-sword-01/environment/grove.js';
import { Rand, lerp } from '../valley-01/util.js';
import { offset, ease, length, levels, impactTime } from './flight.js';
import { routes } from './routes.js';
import { monsterGrove } from './monster-grove.js';
import { snowPeaks } from './snow-peaks.js';
import { coralReef } from './coral-reef.js';
import { candyLand } from './candy-land.js';
import { createMat } from './mat.js';
import { createOpenings } from './openings.js';
import { createMatWildlife, wildlifeClearings } from './wildlife.js';
import { createLandmarks } from './landmarks.js';
import { createUnderstory } from './understory.js';

function sparkles(mat) {
  const count=140, r=Rand(4), dummy=new THREE.Object3D();
  const dust=new THREE.InstancedMesh(new THREE.OctahedronGeometry(),new THREE.MeshBasicMaterial({toneMapped:false}),count);
  dust.frustumCulled=false;
  mat.add(dust);
  const seeds=Array.from({length:count},(_,i)=>{
    dust.setColorAt(i,new THREE.Color(r.pick(['#ffe657','#ff95dc','#fffbd5','#4ffff0'])));
    return {x:r.sign()*(.65+r()*.5), t:r(), y:r.gauss(), z:r.gauss()};
  });
  return (time,burst)=>{
    dust.count=burst<1 ? count : 40;
    for(let i=0;i<dust.count;i++){
      const p=seeds[i], u=(p.t+time*1.1)%1;
      if(i<40){
        dummy.position.set(p.x+.15*p.z*u,-.08+.28*p.y*u,1+1.5*u);
        dummy.scale.setScalar(.038*(1-u));
      }else{
        dummy.position.set(p.x*(.18+p.t*3.1*burst),(.75+p.y)*burst*3+2*burst*(1-burst),p.z*burst);
        dummy.scale.setScalar(.094*(1-burst));
      }
      dummy.rotation.set(0,i,time*5);
      dummy.scale.y*=1.8;
      dummy.updateMatrix();
      dust.setMatrixAt(i,dummy.matrix);
    }
    dust.instanceMatrix.needsUpdate=true;
  };
}

export async function createScene(canvas) {
  const touch=matchMedia('(pointer:coarse)').matches;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(54,1,.08,4200);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:!touch,powerPreference:'high-performance'});
  const resize=()=>{
    camera.aspect=innerWidth/innerHeight;
    renderer.setPixelRatio(resolution(innerWidth,innerHeight,devicePixelRatio,touch?'phone':'low'));
    renderer.setSize(innerWidth,innerHeight,false);
  };
  resize();
  addEventListener('resize',resize);

  const {at,heading}=routes.forest;
  const clearings=wildlifeClearings.map(([s,side,r])=>{
    const yaw=heading(s), p=at(s);
    return {x:p.x+side*Math.cos(yaw),z:p.z-side*Math.sin(yaw),r,shade:0};
  });
  let env;
  const world=await createGrove({
    scene,renderer,quality:'phone',seed:17653,clearings,flightStart:at(0),
    populate(resources) {
      env={...resources,touch,clearings:wildlifeClearings};
      return {update(){},dispose(){}};
    }
  });
  world.look({sky:3.6,sun:6,exposure:1.08});
  const wildlife=await createMatWildlife(env,camera);
  const understory=createUnderstory(env);
  const landmarks=createLandmarks(env);
  const mat=createMat(), sparkle=sparkles(mat.root);
  const forest={
    scene,
    update(s,time,dt,camera) {
      world.update(time,dt,camera,at(s+20));
      understory.update(s,time,dt,camera);
      landmarks(camera);
    }
  };
  // Build each landscape once, on first selection. The two riders, animated
  // creatures, textures and renderer travel with us between landscapes.
  const worlds={}, pending={};
  const make={forest:()=>forest,weave:monsterGrove,rush:snowPeaks,reef:coralReef,candy:candyLand};
  env.breathe=()=>new Promise(done=>setTimeout(done,0));
  // Build in steps while the current landscape keeps flying. Safe to call again.
  function prepare(level) {
    return pending[level]??=(async()=>{
      const land=await make[level](env);
      await env.breathe();
      land.openings=createOpenings(land.scene,env.mats.bark,routes[level],levels.find(l=>l.id===level).turns,land.obstacle);
      await renderer.compileAsync(land.scene,camera);
      worlds[level]=land;
    })();
  }
  let active;
  function select(level) {
    active=worlds[level];
    active.scene.add(mat.root,wildlife.group);
    renderer.shadowMap.needsUpdate=true;
  }

  // The part of the screen left free for the riders before and after a
  // flight, in CSS pixels. The interface reports it whenever it lays out.
  let free=null;
  const star={x:innerWidth/2,y:innerHeight/2}, spot=new THREE.Vector3();
  function draw(flight,time,dt,{burst=1,party=null}={}) {
    const {distance:s,turns,level}=flight;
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
    mat.update(time,dt,bank,party);
    sparkle(time,reduced?1:burst);
    const goal=active.openings(flight,time);

    // Independent chase camera. Let the mat lead a turn, then follow it
    // through the opening. The camera, too, ducks under the ship's beams.
    const gate=turns[flight.index];
    const down=gate?.dir==='Down' ? ease((30-(gate.s-s))/12) * ease((gate.s-s)/12) : 0;
    let lift=0;
    for(const g of turns) if(g.dir==='Up') lift+=ease((s-g.s+33)/10)*ease((g.s+8-s)/14);
    let duck=valley?ease((s-114)/10)*(1-ease((s-153)/9)):0;
    if(!valley) for(const g of turns) if(g.dir==='Down') duck+=ease((s-g.s+10)/9)*ease((g.s+10-s)/6);
    let arch=0;
    for(const g of turns) if(g.x && (!valley || g.kind==='tree')) arch+=ease((s-g.s+6)/7)*(1-ease((s-g.s-5)/6));
    const spring=valley?ease((s-65)/12)*(1-ease((s-78)/10)):0;
    camera.fov=lerp(56+20*portrait,48+29*portrait,cover);
    // Fit mat and riders, some 2.9 by 1.9 metres, inside the free part.
    const room=free ?? {left:0,top:innerHeight*.28,width:innerWidth,height:innerHeight*.5};
    const metre=Math.min(room.width/2.9,room.height/1.9);
    const portraitOf=innerHeight/(2*Math.tan(camera.fov*Math.PI/360)*metre);
    const d=lerp(4.5+.7*portrait,clamp(portraitOf,3,9),cover);
    // At altitude the trail can climb right out of frame. Drop behind
    // the mat on ascents and look down over it on a plunge.
    const climb=valley?0:(at(s+14).y-at(s-4).y)/18;
    const h=valley?lerp(2.83+.18*portrait-.86*deck-1.38*lift-1.75*duck-.86*arch+.48*duck*down,1.53,cover):
      lerp(clamp(2.25+.14*portrait-climb*4.4-.92*lift-1.26*duck-.38*arch,.91,4),level==='rush'?.79:1.53,cover);
    // On a narrow screen, look around the riders at nearby animals while
    // keeping the centre of the mat in view. Ease back for each opening.
    const glance=(s0,span)=>ease((s-s0+span)/span)*ease((s0+span-s)/span);
    const pan=valley?.39*glance(8,9)-.36*glance(43,7)-.32*glance(158,9)-.28*glance(279,10):
      level==='weave'?.24*glance(6,7)-.24*glance(49,7)+.21*glance(209,8):0;
    let aim=yaw+arc*.36-spring*(.23+.26*portrait)+portrait*pan*(reduced?.5:1);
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
    const shift=cover*(innerWidth/2-room.left-room.width/2);
    camera.setViewOffset(innerWidth,innerHeight,shift,0,innerWidth,innerHeight);
    camera.updateMatrixWorld();
    if(goal && gate && gate.s-s>2) {
      goal.getWorldPosition(spot).project(camera);
      star.x=(spot.x*.5+.5)*innerWidth;
      star.y=(.5-spot.y*.5)*innerHeight;
    }
    active.update(s,time,dt,camera);
    wildlife.update(level,s,time,dt,camera);
    renderer.render(active.scene,camera);
  }
  return {draw,prepare,star,has:level=>!!worlds[level],frame(rect){ free=rect; }};
}
